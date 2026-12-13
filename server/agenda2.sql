-- Tahap 2 (13 Des 2026): perjalanan dinas, batas 3 janji/hari, konfirmasi H-1, tamu tanpa janji

-- ============ PERJALANAN (pesawat/bus/kereta) ============
create table if not exists public.perjalanan(
  id bigint generated always as identity primary key,
  agenda_id bigint references public.agenda(id) on delete cascade,
  moda text not null check (moda in ('pesawat','bus','kereta','kapal','mobil','lain')),
  nomor text,            -- nomor penerbangan / nama bus
  dari text not null,
  ke text not null,
  berangkat timestamptz not null,
  tiba timestamptz,
  booking text,
  catatan text,
  tiket text,            -- path foto/PDF tiket di bucket foto
  ingat_berangkat boolean not null default false,
  ingat_tiba boolean not null default false,
  dibuat_oleh uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists perjalanan_berangkat on public.perjalanan(berangkat);
alter table public.perjalanan enable row level security;
drop policy if exists pj_tim on public.perjalanan;
create policy pj_tim on public.perjalanan for all using (public.is_tim()) with check (public.is_tim());
grant select, insert, update, delete on public.perjalanan to authenticated;

-- Pengingat perjalanan: 3 jam sebelum berangkat & saat tiba (untuk penjemputan)
create or replace function public.perjalanan_pengingat() returns void
language plpgsql security definer set search_path to 'public' as $f$
declare r record; ik text;
begin
  for r in select * from public.perjalanan where not ingat_berangkat and berangkat between now() and now() + interval '3 hours' loop
    ik := case r.moda when 'pesawat' then '✈️' when 'bus' then '🚌' when 'kereta' then '🚆' when 'kapal' then '⛴️' else '🚗' end;
    perform push_kirim(ik || ' Bapak berangkat ' || to_char(r.berangkat at time zone 'Asia/Jakarta','HH24:MI'),
      concat_ws(' · ', r.nomor, r.dari || ' → ' || r.ke, case when r.tiba is not null then 'tiba ' || to_char(r.tiba at time zone 'Asia/Jakarta','HH24:MI') end), './#agenda', array['admin','master'], null, null);
    update public.perjalanan set ingat_berangkat = true where id = r.id;
  end loop;
  for r in select * from public.perjalanan where not ingat_tiba and tiba is not null and tiba between now() - interval '15 minutes' and now() + interval '45 minutes' loop
    perform push_kirim('🛬 Bapak tiba ' || to_char(r.tiba at time zone 'Asia/Jakarta','HH24:MI') || ' di ' || r.ke, concat_ws(' · ', r.nomor, 'Siapkan penjemputan bila perlu'), './#agenda', array['admin','master'], null, null);
    update public.perjalanan set ingat_tiba = true where id = r.id;
  end loop;
end $f$;
revoke execute on function public.perjalanan_pengingat() from public, anon, authenticated;

-- ============ JANJI: konfirmasi, tanpa janji ============
alter table public.janji_temu add column if not exists konfirmasi text check (konfirmasi in ('hadir'));
alter table public.janji_temu add column if not exists tanpa_janji boolean not null default false;
alter table public.janji_temu add column if not exists tindak_lanjut text;
update public.pengaturan set nilai = nilai || '{"maks_per_hari":3,"maks_tidak_hadir":2}'::jsonb where kunci = 'janji';

-- Slot kosong + batas 3 janji per hari (untuk warga)
create or replace function public.slot_kosong(p_tgl date, p_kecuali_janji bigint default null)
returns table(mulai timestamptz) language plpgsql stable security definer set search_path to 'public' as $f$
declare c jsonb; s jsonb; t timestamptz; dur int; tz text := 'Asia/Jakarta'; n int;
begin
  if auth.uid() is null then return; end if;
  select nilai into c from public.pengaturan where kunci = 'janji';
  dur := coalesce((c->>'durasi')::int, 60);
  if not public.is_tim() then
    if not (extract(isodow from p_tgl)::int in (select jsonb_array_elements_text(c->'hari')::int)) then return; end if;
    if p_tgl > (now() at time zone tz)::date + coalesce((c->>'maks_hari')::int,30) then return; end if;
    select count(*) into n from public.janji_temu jt where jt.status in ('menunggu','disetujui','diubah') and not jt.tanpa_janji
      and (jt.mulai at time zone tz)::date = p_tgl and (p_kecuali_janji is null or jt.id <> p_kecuali_janji);
    if n >= coalesce((c->>'maks_per_hari')::int, 3) then return; end if;
  end if;
  for s in select * from jsonb_array_elements(c->'sesi') loop
    for t in select g from generate_series((p_tgl + (s->>0)::time) at time zone tz,
                                           (p_tgl + (s->>1)::time) at time zone tz - make_interval(mins => dur),
                                           make_interval(mins => dur)) g loop
      if t >= now() + make_interval(hours => coalesce((c->>'min_jam')::int,3)) and not public.jadwal_sibuk(t, t + make_interval(mins => dur), p_kecuali_janji) then
        mulai := t; return next;
      end if;
    end loop;
  end loop;
end $f$;

create or replace function public.janji_baru() returns trigger
language plpgsql security definer set search_path to 'public' as $f$
declare c jsonb; dur int; n int; ok boolean;
begin
  select nilai into c from public.pengaturan where kunci = 'janji';
  dur := coalesce((c->>'durasi')::int, 60);
  new.selesai := new.mulai + make_interval(mins => dur);
  new.konfirmasi := null;
  if not public.is_tim() then
    if public.sedang_perawatan() then raise exception 'PERAWATAN'; end if;
    if public.fitur('janji') <> 'aktif' then raise exception 'FITUR_NONAKTIF'; end if;
    new.tamu_nama := null; new.tamu_hp := null; new.tanpa_janji := false; new.tindak_lanjut := null;
    if (select count(*) from public.janji_temu where pemohon_id = new.pemohon_id and status = 'tidak_hadir') >= coalesce((c->>'maks_tidak_hadir')::int, 2) then raise exception 'WAJIB_LEWAT_ADMIN'; end if;
    if exists(select 1 from public.janji_temu where pemohon_id = new.pemohon_id and status in ('menunggu','disetujui','diubah') and selesai > now()) then raise exception 'JANJI_AKTIF'; end if;
    select exists(select 1 from public.slot_kosong((new.mulai at time zone 'Asia/Jakarta')::date) s where s.mulai = new.mulai) into ok;
    if not ok then raise exception 'SLOT_TERISI'; end if;
    new.status := 'menunggu';
    new.riwayat := jsonb_build_array(jsonb_build_object('status','menunggu','catatan','Permintaan janji temu dikirim','t',now()));
  else
    if coalesce(trim(new.tamu_nama),'') = '' and new.pemohon_id = auth.uid() then raise exception 'NAMA_TAMU_WAJIB'; end if;
    new.status := 'menunggu';
    new.riwayat := jsonb_build_array(jsonb_build_object('status','menunggu','catatan',case when new.tanpa_janji then 'Tamu datang tanpa janji' else 'Diinput tim Rumah Aspirasi' end,'t',now()));
  end if;
  new.alasan := null; new.agenda_id := null; new.dibuat_oleh := auth.uid(); new.created_at := now(); new.updated_at := now();
  select count(*) + 1 into n from public.janji_temu;
  new.kode := 'JT-' || lpad(n::text, 4, '0');
  return new;
end $f$;

-- Warga konfirmasi hadir (H-1)
create or replace function public.janji_konfirmasi(p_id bigint)
returns text language plpgsql security definer set search_path to 'public' as $f$
begin
  update public.janji_temu set konfirmasi = 'hadir',
    riwayat = riwayat || jsonb_build_array(jsonb_build_object('status',status,'catatan','Pemohon mengonfirmasi akan hadir','t',now())), updated_at = now()
  where id = p_id and pemohon_id = auth.uid() and status in ('disetujui','diubah');
  if not found then raise exception 'TIDAK_ADA'; end if;
  return 'ok';
end $f$;
revoke execute on function public.janji_konfirmasi(bigint) from public, anon;
grant execute on function public.janji_konfirmasi(bigint) to authenticated;

-- Admin mencatat tamu yang datang tanpa janji (harus sudah punya akun RASA)
create or replace function public.tamu_catat(p_warga uuid, p_keperluan text, p_uraian text, p_jumlah int)
returns bigint language plpgsql security definer set search_path to 'public' as $f$
declare jid bigint; j public.janji_temu;
begin
  if not public.is_tim() then raise exception 'KHUSUS_TIM'; end if;
  if not exists(select 1 from public.profiles where id = p_warga and status = 'aktif') then raise exception 'AKUN_TIDAK_AKTIF'; end if;
  insert into public.janji_temu(pemohon_id, keperluan, uraian, jumlah_orang, mulai, selesai, tanpa_janji)
  values (p_warga, p_keperluan, nullif(trim(p_uraian),''), greatest(1, least(20, coalesce(p_jumlah,1))), date_trunc('minute', now()), now(), true)
  returning id into jid;
  select * into j from public.janji_temu where id = jid;
  insert into public.agenda(jenis, judul, lokasi, mulai, selesai, status, catatan, janji_id)
  values ('janji', 'Tamu tanpa janji: ' || public.janji_nama(j) || ' — ' || j.keperluan, 'Rumah Aspirasi', j.mulai, j.selesai, 'selesai', j.uraian, jid);
  update public.janji_temu set status = 'selesai', agenda_id = (select id from public.agenda where janji_id = jid limit 1),
    riwayat = riwayat || jsonb_build_array(jsonb_build_object('status','selesai','catatan','Bertemu (tanpa janji)','t',now())) where id = jid;
  return jid;
end $f$;
revoke execute on function public.tamu_catat(uuid,text,text,int) from public, anon;
grant execute on function public.tamu_catat(uuid,text,text,int) to authenticated;

-- Tindak lanjut pertemuan (catatan kode laporan/proposal yang dibuat)
create or replace function public.janji_tindak_lanjut(p_id bigint, p_isi text)
returns text language plpgsql security definer set search_path to 'public' as $f$
begin
  if not public.is_tim() then raise exception 'KHUSUS_TIM'; end if;
  update public.janji_temu set tindak_lanjut = concat_ws(E'\n', tindak_lanjut, p_isi), updated_at = now() where id = p_id;
  return 'ok';
end $f$;
revoke execute on function public.janji_tindak_lanjut(bigint,text) from public, anon;
grant execute on function public.janji_tindak_lanjut(bigint,text) to authenticated;

-- Pengingat harian: + perjalanan; H-1 minta konfirmasi; pagi: janji tanpa konfirmasi dibatalkan
create or replace function public.agenda_pengingat(p_besok boolean)
returns void language plpgsql security definer set search_path to 'public' as $f$
declare tz text := 'Asia/Jakarta'; d date := (now() at time zone tz)::date + case when p_besok then 1 else 0 end; n int; isi text; j record;
begin
  select count(*), string_agg(baris, ' · ' order by w) into n, isi from (
    select mulai w, to_char(mulai at time zone tz,'HH24:MI') || ' ' || judul baris from public.agenda
      where status = 'terjadwal' and (mulai at time zone tz)::date <= d and (selesai at time zone tz)::date >= d
    union all
    select berangkat, to_char(berangkat at time zone tz,'HH24:MI') || ' berangkat ' || coalesce(nomor||' ','') || dari || '→' || ke from public.perjalanan
      where (berangkat at time zone tz)::date = d) x;
  if n > 0 then
    perform push_kirim(case when p_besok then '📅 Agenda besok (' else '📅 Agenda hari ini (' end || n || ')', left(isi, 180), './#agenda', array['admin','master'], null, null);
  end if;
  if p_besok then
    for j in select * from public.janji_temu where status in ('disetujui','diubah') and tamu_nama is null and not tanpa_janji and konfirmasi is null and (mulai at time zone tz)::date = d loop
      perform push_kirim('Konfirmasi janji temu besok', 'Pukul ' || to_char(j.mulai at time zone tz,'HH24:MI') || ' WIB. Ketuk "Ya, saya datang" sebelum pukul 07.00 agar jadwal tidak dibatalkan.', './#jt-' || j.id, null, null, j.pemohon_id);
    end loop;
  else
    for j in select * from public.janji_temu where status in ('disetujui','diubah') and tamu_nama is null and not tanpa_janji and konfirmasi is null
               and (mulai at time zone tz)::date = d and created_at < (d::timestamp at time zone tz) - interval '4 hours' loop
      update public.agenda set status = 'batal', updated_at = now() where id = j.agenda_id;
      update public.janji_temu set status = 'batal', alasan = 'Tidak ada konfirmasi kehadiran',
        riwayat = riwayat || jsonb_build_array(jsonb_build_object('status','batal','catatan','Dibatalkan otomatis: tidak ada konfirmasi','t',now())), updated_at = now() where id = j.id;
      perform push_kirim('Janji temu dibatalkan', 'Tidak ada konfirmasi kehadiran. Silakan ajukan hari lain.', './#jt-' || j.id, null, null, j.pemohon_id);
    end loop;
  end if;
end $f$;

select cron.unschedule('rasa-agenda-pagi');
select cron.schedule('rasa-agenda-pagi', '0 0 * * *', $$select public.agenda_pengingat(false)$$);     -- 07.00 WIB
select cron.schedule('rasa-perjalanan', '*/15 * * * *', $$select public.perjalanan_pengingat()$$);

create or replace function public.push_janji() returns trigger
language plpgsql security definer set search_path to 'public' as $f$
begin
  if new.tanpa_janji then return null; end if;
  begin
    perform push_kirim('🤝 Permintaan janji temu', new.kode || ' · ' || to_char(new.mulai at time zone 'Asia/Jakarta','Dy DD/MM HH24:MI') || ' · ' || new.keperluan,
      './#jt-' || new.id, array['admin','master'], auth.uid(), null);
  exception when others then raise warning 'push_janji: %', sqlerrm; end;
  return null;
end $f$;


-- 13 Des 2026: warga tidak bisa tanggal mundur (TANGGAL_LEWAT); hari ini: sebelum hari_ini_batas (12:00) hanya slot >= hari_ini_mulai (19:00), setelahnya mulai besok. slot_kosong & janji_baru versi terbaru diterapkan langsung ke DB.

-- 13 Des 2026: pengingat 2 jam sebelum agenda (admin & master), cron tiap 10 menit
alter table public.agenda add column if not exists ingat_dekat boolean not null default false;
-- agenda_reset_ingat (trigger), agenda_pengingat_dekat(), cron 'rasa-agenda-dekat' */10, push_status_tim() untuk master — diterapkan langsung ke DB.
