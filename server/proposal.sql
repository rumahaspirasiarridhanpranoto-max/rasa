-- Menu Proposal & Undangan RASA (Des 2026)
-- Semua proposal dikelompokkan per kategori. Kepentingan banyak orang di Kec. Binjai Kota = prioritas;
-- lokasi di luar Kec. Binjai Kota otomatis ditahan. Admin menyaring, master memutuskan.

create table if not exists public.proposal(
  id bigint generated always as identity primary key,
  kode text unique,
  pengaju_id uuid not null references public.profiles(id) on delete cascade,
  langsung boolean not null default false,          -- diinput tim dari berkas fisik / datang langsung
  jenis text not null check (jenis in ('dana','undangan','papan_bunga','pembangunan')),
  lembaga text not null,
  judul text not null,
  isi text,
  manfaat text not null check (manfaat in ('umum','kelompok','pribadi')),
  penerima int,
  kecamatan text not null,
  kelurahan text,
  alamat text,
  tgl_acara date,
  waktu_acara text,
  nominal bigint check (nominal is null or nominal >= 0),
  barang text,
  papan_ucapan text,
  kontak_nama text,
  kontak_hp text,
  dokumen jsonb not null default '[]',
  foto text[] not null default '{}',
  prioritas text not null default 'biasa' check (prioritas in ('utama','biasa','ditahan')),
  status text not null default 'diterima' check (status in ('diterima','ditinjau','kurang','ditahan','disetujui','sebagian','ditolak','selesai')),
  nominal_setuju bigint check (nominal_setuju is null or nominal_setuju >= 0),
  alasan text,
  riwayat jsonb not null default '[]',
  diputus_oleh uuid,
  diputus_at timestamptz,
  dibuat_oleh uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists proposal_pengaju on public.proposal(pengaju_id);
create index if not exists proposal_status on public.proposal(status, prioritas);

-- Anggaran CSR per bulan (hanya tim yang bisa melihat, hanya master yang mengubah)
create table if not exists public.csr_anggaran(id int primary key check (id=1), per_bulan bigint not null default 0, diubah timestamptz default now());
insert into public.csr_anggaran(id) values (1) on conflict do nothing;

alter table public.proposal enable row level security;
alter table public.csr_anggaran enable row level security;
drop policy if exists pr_select on public.proposal;
drop policy if exists pr_insert on public.proposal;
create policy pr_select on public.proposal for select using (pengaju_id = auth.uid() or public.is_tim());
-- Khusus admin & master: proposal hanya diterima lewat Rumah Aspirasi, tidak dibuka untuk warga
create policy pr_insert on public.proposal for insert with check (pengaju_id = auth.uid() and public.is_tim());
-- tidak ada kebijakan update/delete: perubahan status hanya lewat fungsi proposal_ubah
drop policy if exists csr_baca on public.csr_anggaran;
drop policy if exists csr_master on public.csr_anggaran;
create policy csr_baca on public.csr_anggaran for select using (public.is_tim());
create policy csr_master on public.csr_anggaran for all using (public.is_master()) with check (public.is_master());
grant select, insert on public.proposal to authenticated;
grant select, insert, update on public.csr_anggaran to authenticated;

create or replace function public.proposal_baru() returns trigger
language plpgsql security definer set search_path to 'public' as $f$
declare n int;
begin
  if public.sedang_perawatan() and not public.is_tim() then raise exception 'PERAWATAN'; end if;
  if public.fitur('proposal') <> 'aktif' and not public.is_tim() then raise exception 'FITUR_NONAKTIF'; end if;
  if not public.is_tim() then
    new.langsung := false; new.kontak_nama := null;
    if (select count(*) from public.proposal where pengaju_id = new.pengaju_id and created_at > now() - interval '1 day') >= 3 then raise exception 'BATAS_HARIAN'; end if;
  end if;
  if new.jenis <> 'papan_bunga' then new.papan_ucapan := null; end if;
  new.dibuat_oleh := auth.uid(); new.nominal_setuju := null; new.alasan := null; new.diputus_oleh := null; new.diputus_at := null;
  if new.kecamatan is distinct from 'Binjai Kota' then
    new.prioritas := 'ditahan'; new.status := 'ditahan';
    new.riwayat := jsonb_build_array(jsonb_build_object('status','diterima','catatan','Proposal diterima','t',now()),
                                     jsonb_build_object('status','ditahan','catatan','Lokasi di luar Kecamatan Binjai Kota, masuk antrean','t',now()));
  else
    new.prioritas := case when new.manfaat in ('umum','kelompok') then 'utama' else 'biasa' end; new.status := 'diterima';
    new.riwayat := jsonb_build_array(jsonb_build_object('status','diterima','catatan','Proposal diterima','t',now()));
  end if;
  select count(*)+1 into n from public.proposal;
  new.kode := case new.jenis when 'undangan' then 'UN' when 'papan_bunga' then 'PB' else 'PR' end || '-' || lpad(n::text,4,'0');
  new.created_at := now(); new.updated_at := now();
  return new;
end $f$;
drop trigger if exists trg_proposal_baru on public.proposal;
create trigger trg_proposal_baru before insert on public.proposal for each row execute function public.proposal_baru();

-- Ubah status. Admin: ditinjau / kurang / ditahan / kembali ke antrean prioritas.
-- Master: disetujui / sebagian / ditolak / selesai. Cek sisa dana CSR bulan berjalan.
create or replace function public.proposal_ubah(p_id bigint, p_status text, p_catatan text, p_nominal bigint default null, p_paksa boolean default false)
returns text language plpgsql security definer set search_path to 'public' as $f$
declare r public.proposal; ang bigint; pakai bigint;
begin
  if not public.is_tim() then raise exception 'KHUSUS_TIM'; end if;
  select * into r from public.proposal where id = p_id for update;
  if not found then raise exception 'TIDAK_ADA'; end if;
  if p_status not in ('diterima','ditinjau','kurang','ditahan','disetujui','sebagian','ditolak','selesai') then raise exception 'STATUS_SALAH'; end if;
  if p_status in ('disetujui','sebagian','ditolak','selesai') and not public.is_master() then raise exception 'KHUSUS_MASTER'; end if;
  if p_status = 'ditolak' and coalesce(trim(p_catatan),'') = '' then raise exception 'ALASAN_WAJIB'; end if;
  if p_status in ('disetujui','sebagian') and r.jenis in ('dana','pembangunan','papan_bunga') then
    if p_nominal is null then raise exception 'NOMINAL_WAJIB'; end if;
    select per_bulan into ang from public.csr_anggaran where id = 1;
    select coalesce(sum(nominal_setuju),0) into pakai from public.proposal
      where id <> p_id and status in ('disetujui','sebagian','selesai') and diputus_at >= date_trunc('month', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta';
    if coalesce(ang,0) > 0 and pakai + p_nominal > ang and not p_paksa then return 'CSR_HABIS:' || greatest(ang - pakai, 0); end if;
  end if;
  update public.proposal set
    status = p_status,
    prioritas = case when p_status = 'ditahan' then 'ditahan' when p_status = 'diterima' and r.prioritas = 'ditahan' then case when r.manfaat in ('umum','kelompok') then 'utama' else 'biasa' end else prioritas end,
    nominal_setuju = case when p_status in ('disetujui','sebagian') then p_nominal when p_status = 'ditolak' then null else nominal_setuju end,
    alasan = case when p_status in ('disetujui','sebagian','ditolak','kurang','ditahan') then nullif(trim(p_catatan),'') else alasan end,
    diputus_oleh = case when p_status in ('disetujui','sebagian','ditolak') then auth.uid() else diputus_oleh end,
    diputus_at = case when p_status in ('disetujui','sebagian','ditolak') then now() else diputus_at end,
    riwayat = riwayat || jsonb_build_array(jsonb_build_object('status',p_status,'catatan',nullif(trim(p_catatan),''),'t',now())),
    updated_at = now()
  where id = p_id;
  return 'ok';
end $f$;
revoke execute on function public.proposal_ubah(bigint,text,text,bigint,boolean) from public, anon;
grant execute on function public.proposal_ubah(bigint,text,text,bigint,boolean) to authenticated;

-- Notifikasi HP tim
create or replace function public.push_proposal() returns trigger
language plpgsql security definer set search_path to 'public' as $f$
declare j text; i text;
begin
  begin
    if tg_op = 'INSERT' then
      j := case new.jenis when 'undangan' then '✉️ Undangan baru' when 'papan_bunga' then '💐 Permintaan papan bunga' when 'pembangunan' then '📄 Proposal pembangunan' else '📄 Proposal baru' end;
      i := new.kode || ' · ' || new.lembaga || case when new.prioritas = 'utama' then ' · PRIORITAS' when new.prioritas = 'ditahan' then ' · ditahan (luar Binjai Kota)' else '' end;
      perform push_kirim(j, i, './#pro-' || new.id, array['admin','master'], auth.uid(), null);
    elsif new.status = 'ditinjau' then
      perform push_kirim('Proposal siap diputuskan', new.kode || ' · ' || new.lembaga || ' sudah ditinjau admin.', './#pro-' || new.id, array['master'], auth.uid(), null);
    end if;
  exception when others then raise warning 'push_proposal: %', sqlerrm; end;
  return null;
end $f$;
revoke execute on function public.push_proposal() from public, anon, authenticated;
drop trigger if exists push_proposal_baru on public.proposal;
create trigger push_proposal_baru after insert on public.proposal for each row execute function public.push_proposal();
drop trigger if exists push_proposal_ubah on public.proposal;
create trigger push_proposal_ubah after update on public.proposal for each row when (old.status is distinct from new.status) execute function public.push_proposal();

-- Fitur baru langsung aktif (bisa diubah master di Pengaturan)
update public.pengaturan set nilai = nilai || '{"proposal":"aktif"}'::jsonb where kunci = 'fitur' and not (nilai ? 'proposal');
