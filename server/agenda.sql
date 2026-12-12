-- Agenda Bapak, janji temu, bukti serah terima proposal (Des 2026)

-- ============ AGENDA (khusus admin & master) ============
create table if not exists public.agenda(
  id bigint generated always as identity primary key,
  jenis text not null check (jenis in ('rapat_dprd','kunker','kegiatan','undangan','janji','pribadi','lain')),
  judul text not null,
  lokasi text,
  mulai timestamptz not null,
  selesai timestamptz not null,
  catatan text,
  status text not null default 'terjadwal' check (status in ('terjadwal','selesai','batal')),
  hasil text,
  tanpa_selesai boolean not null default false,  -- selesai belum pasti: janji temu ditutup s/d akhir hari
  foto text[] not null default '{}',
  diwakilkan boolean not null default false,
  proposal_id bigint references public.proposal(id) on delete set null,
  janji_id bigint,
  dibuat_oleh uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (selesai > mulai)
);
create index if not exists agenda_mulai on public.agenda(mulai);
alter table public.agenda enable row level security;
drop policy if exists ag_tim on public.agenda;
create policy ag_tim on public.agenda for all using (public.is_tim()) with check (public.is_tim());
grant select, insert, update, delete on public.agenda to authenticated;

-- ============ JANJI TEMU ============
create table if not exists public.janji_temu(
  id bigint generated always as identity primary key,
  kode text unique,
  pemohon_id uuid not null references public.profiles(id) on delete cascade,
  tamu_nama text,            -- diisi bila admin menginput untuk tamu tanpa aplikasi
  tamu_hp text,
  keperluan text not null,
  uraian text,
  jumlah_orang int not null default 1 check (jumlah_orang between 1 and 20),
  mulai timestamptz not null,
  selesai timestamptz not null,
  status text not null default 'menunggu' check (status in ('menunggu','disetujui','diubah','ditolak','batal','selesai','tidak_hadir')),
  alasan text,
  riwayat jsonb not null default '[]',
  agenda_id bigint references public.agenda(id) on delete set null,
  dibuat_oleh uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists janji_mulai on public.janji_temu(mulai);
create index if not exists janji_pemohon on public.janji_temu(pemohon_id);
alter table public.janji_temu enable row level security;
drop policy if exists jt_select on public.janji_temu;
drop policy if exists jt_insert on public.janji_temu;
create policy jt_select on public.janji_temu for select using (pemohon_id = auth.uid() or public.is_tim());
create policy jt_insert on public.janji_temu for insert with check (
  pemohon_id = auth.uid() and exists(select 1 from public.profiles p where p.id = auth.uid() and p.status = 'aktif'));
grant select, insert on public.janji_temu to authenticated;

insert into public.pengaturan(kunci, nilai) values ('janji',
  '{"sesi":[["09:00","12:00"],["13:00","16:00"],["19:30","21:30"]],"durasi":60,"hari":[1,2,3,4,5],"min_jam":3,"maks_hari":30}')
on conflict (kunci) do nothing;
update public.pengaturan set nilai = nilai || '{"janji":"aktif"}'::jsonb where kunci = 'fitur' and not (nilai ? 'janji');

-- apakah rentang waktu bentrok dengan agenda atau janji lain
create or replace function public.jadwal_sibuk(a timestamptz, b timestamptz, p_kecuali_janji bigint default null)
returns boolean language sql stable security definer set search_path to 'public' as $f$
  select exists(select 1 from public.agenda g where g.status = 'terjadwal' and g.mulai < b and g.selesai > a
                  and (p_kecuali_janji is null or g.janji_id is distinct from p_kecuali_janji))
      or exists(select 1 from public.janji_temu j where j.status in ('menunggu','disetujui','diubah') and j.mulai < b and j.selesai > a
                  and (p_kecuali_janji is null or j.id <> p_kecuali_janji))
$f$;
revoke execute on function public.jadwal_sibuk(timestamptz,timestamptz,bigint) from public, anon, authenticated;

-- jam kosong pada satu tanggal (tidak membuka isi agenda)
create or replace function public.slot_kosong(p_tgl date, p_kecuali_janji bigint default null)
returns table(mulai timestamptz) language plpgsql stable security definer set search_path to 'public' as $f$
declare c jsonb; s jsonb; t timestamptz; dur int; tz text := 'Asia/Jakarta';
begin
  if auth.uid() is null then return; end if;
  select nilai into c from public.pengaturan where kunci = 'janji';
  dur := coalesce((c->>'durasi')::int, 30);
  if not public.is_tim() then
    if not (extract(isodow from p_tgl)::int in (select jsonb_array_elements_text(c->'hari')::int)) then return; end if;
    if p_tgl > (now() at time zone tz)::date + coalesce((c->>'maks_hari')::int,30) then return; end if;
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
revoke execute on function public.slot_kosong(date,bigint) from public, anon;
grant execute on function public.slot_kosong(date,bigint) to authenticated;

create or replace function public.janji_baru() returns trigger
language plpgsql security definer set search_path to 'public' as $f$
declare c jsonb; dur int; n int; ok boolean;
begin
  select nilai into c from public.pengaturan where kunci = 'janji';
  dur := coalesce((c->>'durasi')::int, 30);
  new.selesai := new.mulai + make_interval(mins => dur);
  if not public.is_tim() then
    if public.sedang_perawatan() then raise exception 'PERAWATAN'; end if;
    if public.fitur('janji') <> 'aktif' then raise exception 'FITUR_NONAKTIF'; end if;
    new.tamu_nama := null; new.tamu_hp := null;
    if exists(select 1 from public.janji_temu where pemohon_id = new.pemohon_id and status in ('menunggu','disetujui','diubah') and selesai > now()) then raise exception 'JANJI_AKTIF'; end if;
    select exists(select 1 from public.slot_kosong((new.mulai at time zone 'Asia/Jakarta')::date) s where s.mulai = new.mulai) into ok;
    if not ok then raise exception 'SLOT_TERISI'; end if;
    new.status := 'menunggu';
    new.riwayat := jsonb_build_array(jsonb_build_object('status','menunggu','catatan','Permintaan janji temu dikirim','t',now()));
  else
    if coalesce(trim(new.tamu_nama),'') = '' then raise exception 'NAMA_TAMU_WAJIB'; end if;
    new.status := 'menunggu';
    new.riwayat := jsonb_build_array(jsonb_build_object('status','menunggu','catatan','Diinput tim Rumah Aspirasi','t',now()));
  end if;
  new.alasan := null; new.agenda_id := null; new.dibuat_oleh := auth.uid(); new.created_at := now(); new.updated_at := now();
  select count(*) + 1 into n from public.janji_temu;
  new.kode := 'JT-' || lpad(n::text, 4, '0');
  return new;
end $f$;
drop trigger if exists trg_janji_baru on public.janji_temu;
create trigger trg_janji_baru before insert on public.janji_temu for each row execute function public.janji_baru();

create or replace function public.janji_nama(j public.janji_temu) returns text
language sql stable security definer set search_path to 'public' as $f$
  select coalesce(nullif(j.tamu_nama,''), (select nama from public.profiles where id = j.pemohon_id), 'Tamu') $f$;
revoke execute on function public.janji_nama(public.janji_temu) from public, anon, authenticated;

-- Tim: setujui / ubah waktu / tolak / batal / selesai / tidak hadir
create or replace function public.janji_ubah(p_id bigint, p_status text, p_mulai timestamptz default null, p_alasan text default null)
returns text language plpgsql security definer set search_path to 'public' as $f$
declare j public.janji_temu; dur int; ag bigint; tz text := 'Asia/Jakarta'; pesan text;
begin
  if not public.is_tim() then raise exception 'KHUSUS_TIM'; end if;
  select * into j from public.janji_temu where id = p_id for update;
  if not found then raise exception 'TIDAK_ADA'; end if;
  if p_status not in ('disetujui','diubah','ditolak','batal','selesai','tidak_hadir') then raise exception 'STATUS_SALAH'; end if;
  if p_status in ('ditolak','batal') and coalesce(trim(p_alasan),'') = '' then raise exception 'ALASAN_WAJIB'; end if;
  select coalesce((nilai->>'durasi')::int,30) into dur from public.pengaturan where kunci = 'janji';
  if p_status = 'diubah' then
    if p_mulai is null then raise exception 'WAKTU_WAJIB'; end if;
    j.mulai := p_mulai; j.selesai := p_mulai + make_interval(mins => dur);
  end if;
  if p_status in ('disetujui','diubah') then
    if j.agenda_id is null then
      insert into public.agenda(jenis, judul, lokasi, mulai, selesai, catatan, janji_id)
      values ('janji', 'Janji temu: ' || public.janji_nama(j) || ' — ' || j.keperluan, 'Rumah Aspirasi', j.mulai, j.selesai, j.uraian, j.id)
      returning id into ag;
      j.agenda_id := ag;
    else
      update public.agenda set mulai = j.mulai, selesai = j.selesai, status = 'terjadwal', updated_at = now() where id = j.agenda_id;
    end if;
  elsif p_status in ('ditolak','batal') then
    update public.agenda set status = 'batal', updated_at = now() where id = j.agenda_id;
  elsif p_status in ('selesai','tidak_hadir') then
    update public.agenda set status = case when p_status = 'selesai' then 'selesai' else 'batal' end, hasil = coalesce(nullif(trim(p_alasan),''), hasil), updated_at = now() where id = j.agenda_id;
  end if;
  update public.janji_temu set status = p_status, mulai = j.mulai, selesai = j.selesai, agenda_id = j.agenda_id,
    alasan = case when p_status in ('ditolak','batal','diubah') then nullif(trim(p_alasan),'') else alasan end,
    riwayat = riwayat || jsonb_build_array(jsonb_build_object('status',p_status,'catatan',nullif(trim(p_alasan),''),'mulai',j.mulai,'t',now())),
    updated_at = now() where id = p_id;
  if j.tamu_nama is null then
    pesan := to_char(j.mulai at time zone tz, 'DD/MM/YYYY HH24:MI') || ' WIB';
    begin
      perform push_kirim(case p_status when 'disetujui' then 'Janji temu disetujui' when 'diubah' then 'Waktu janji temu diubah' when 'ditolak' then 'Janji temu belum dapat diterima' when 'batal' then 'Janji temu dibatalkan' else 'Janji temu ' || j.kode end,
        case when p_status in ('disetujui','diubah') then 'Jadwal: ' || pesan || ' di Rumah Aspirasi.' else coalesce(nullif(trim(p_alasan),''), 'Ketuk untuk melihat.') end,
        './#jt-' || j.id, null, auth.uid(), j.pemohon_id);
    exception when others then raise warning 'push janji: %', sqlerrm; end;
  end if;
  return 'ok';
end $f$;
revoke execute on function public.janji_ubah(bigint,text,timestamptz,text) from public, anon;
grant execute on function public.janji_ubah(bigint,text,timestamptz,text) to authenticated;

-- Warga membatalkan janjinya sendiri
create or replace function public.janji_batal_saya(p_id bigint, p_alasan text default null)
returns text language plpgsql security definer set search_path to 'public' as $f$
declare j public.janji_temu;
begin
  select * into j from public.janji_temu where id = p_id and pemohon_id = auth.uid() for update;
  if not found then raise exception 'TIDAK_ADA'; end if;
  if j.status not in ('menunggu','disetujui','diubah') then raise exception 'STATUS_SALAH'; end if;
  update public.agenda set status = 'batal', updated_at = now() where id = j.agenda_id;
  update public.janji_temu set status = 'batal', alasan = coalesce(nullif(trim(p_alasan),''),'Dibatalkan pemohon'),
    riwayat = riwayat || jsonb_build_array(jsonb_build_object('status','batal','catatan','Dibatalkan pemohon','t',now())), updated_at = now() where id = p_id;
  begin perform push_kirim('Janji temu dibatalkan warga', j.kode || ' · ' || to_char(j.mulai at time zone 'Asia/Jakarta','DD/MM HH24:MI'), './#jt-' || j.id, array['admin','master'], auth.uid(), null);
  exception when others then null; end;
  return 'ok';
end $f$;
revoke execute on function public.janji_batal_saya(bigint,text) from public, anon;
grant execute on function public.janji_batal_saya(bigint,text) to authenticated;

create or replace function public.push_janji() returns trigger
language plpgsql security definer set search_path to 'public' as $f$
begin
  begin
    perform push_kirim('🤝 Permintaan janji temu', new.kode || ' · ' || to_char(new.mulai at time zone 'Asia/Jakarta','Dy DD/MM HH24:MI') || ' · ' || new.keperluan,
      './#jt-' || new.id, array['admin','master'], auth.uid(), null);
  exception when others then raise warning 'push_janji: %', sqlerrm; end;
  return null;
end $f$;
revoke execute on function public.push_janji() from public, anon, authenticated;
drop trigger if exists push_janji_baru on public.janji_temu;
create trigger push_janji_baru after insert on public.janji_temu for each row execute function public.push_janji();

-- ============ BUKTI SERAH TERIMA PROPOSAL ============
alter table public.proposal add column if not exists serah jsonb;

create or replace function public.proposal_serah(p_id bigint, p_serah jsonb)
returns text language plpgsql security definer set search_path to 'public' as $f$
declare r public.proposal;
begin
  if not public.is_tim() then raise exception 'KHUSUS_TIM'; end if;
  select * into r from public.proposal where id = p_id for update;
  if not found then raise exception 'TIDAK_ADA'; end if;
  if r.status not in ('disetujui','sebagian','selesai') then raise exception 'BELUM_DISETUJUI'; end if;
  if jsonb_array_length(coalesce(p_serah->'foto','[]')) = 0 then raise exception 'FOTO_WAJIB'; end if;
  update public.proposal set serah = p_serah || jsonb_build_object('oleh', auth.uid(), 't', now()), status = 'selesai',
    riwayat = riwayat || jsonb_build_array(jsonb_build_object('status','selesai','catatan',
      case r.jenis when 'undangan' then 'Acara sudah dihadiri' when 'papan_bunga' then 'Papan bunga sudah dikirim' else 'Diserahkan kepada ' || coalesce(p_serah->>'penerima','penerima') end,'t',now())),
    updated_at = now() where id = p_id;
  update public.agenda set status = 'selesai', hasil = coalesce(p_serah->>'catatan', hasil), foto = array(select jsonb_array_elements_text(p_serah->'foto')), updated_at = now()
    where proposal_id = p_id and status <> 'batal';
  return 'ok';
end $f$;
revoke execute on function public.proposal_serah(bigint,jsonb) from public, anon;
grant execute on function public.proposal_serah(bigint,jsonb) to authenticated;

-- Undangan yang dijawab Hadir / Diwakilkan otomatis masuk agenda
create or replace function public.proposal_ke_agenda() returns trigger
language plpgsql security definer set search_path to 'public' as $f$
declare m timestamptz;
begin
  if new.jenis <> 'undangan' or new.status is not distinct from old.status then return null; end if;
  if new.status in ('disetujui','sebagian') and new.tgl_acara is not null then
    m := (new.tgl_acara + coalesce(nullif(new.waktu_acara,'')::time, '09:00'::time)) at time zone 'Asia/Jakarta';
    if exists(select 1 from public.agenda where proposal_id = new.id) then
      update public.agenda set mulai = m, selesai = m + interval '2 hours', status = 'terjadwal', diwakilkan = (new.status = 'sebagian'), updated_at = now() where proposal_id = new.id;
    else
      insert into public.agenda(jenis, judul, lokasi, mulai, selesai, catatan, diwakilkan, proposal_id, dibuat_oleh)
      values ('undangan', new.judul || ' (' || new.lembaga || ')', concat_ws(', ', new.alamat, new.kelurahan, new.kecamatan), m, m + interval '2 hours',
              'Undangan ' || new.kode || coalesce(' · CP ' || new.kontak_nama, '') || coalesce(' ' || new.kontak_hp, ''), new.status = 'sebagian', new.id, auth.uid());
    end if;
  elsif new.status in ('ditolak','ditahan','diterima','kurang','ditinjau') then
    update public.agenda set status = 'batal', updated_at = now() where proposal_id = new.id and status = 'terjadwal';
  end if;
  return null;
end $f$;
revoke execute on function public.proposal_ke_agenda() from public, anon, authenticated;
drop trigger if exists trg_proposal_agenda on public.proposal;
create trigger trg_proposal_agenda after update on public.proposal for each row execute function public.proposal_ke_agenda();

-- ============ PENGINGAT HARIAN ============
create or replace function public.agenda_pengingat(p_besok boolean)
returns void language plpgsql security definer set search_path to 'public' as $f$
declare d date := (now() at time zone 'Asia/Jakarta')::date + case when p_besok then 1 else 0 end; n int; isi text; j record;
begin
  select count(*), string_agg(to_char(mulai at time zone 'Asia/Jakarta','HH24:MI') || ' ' || judul, ' · ' order by mulai)
    into n, isi from public.agenda where status = 'terjadwal' and (mulai at time zone 'Asia/Jakarta')::date = d;
  if n > 0 then
    perform push_kirim(case when p_besok then '📅 Agenda besok (' else '📅 Agenda hari ini (' end || n || ')', left(isi, 180), './#agenda', array['admin','master'], null, null);
  end if;
  if p_besok then
    for j in select * from public.janji_temu where status in ('disetujui','diubah') and tamu_nama is null and (mulai at time zone 'Asia/Jakarta')::date = d loop
      perform push_kirim('Pengingat janji temu besok', 'Pukul ' || to_char(j.mulai at time zone 'Asia/Jakarta','HH24:MI') || ' WIB di Rumah Aspirasi.', './#jt-' || j.id, null, null, j.pemohon_id);
    end loop;
  end if;
end $f$;
revoke execute on function public.agenda_pengingat(boolean) from public, anon, authenticated;

create extension if not exists pg_cron;
select cron.schedule('rasa-agenda-pagi', '30 23 * * *', $$select public.agenda_pengingat(false)$$);   -- 06.30 WIB
select cron.schedule('rasa-agenda-besok', '0 13 * * *', $$select public.agenda_pengingat(true)$$);   -- 20.00 WIB
