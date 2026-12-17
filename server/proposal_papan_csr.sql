-- RASA · Papan bunga ikut memotong dana CSR (17 Des 2026)
-- Jalankan sekali di Supabase > SQL Editor.

-- 1) Persetujuan papan bunga kini wajib isi biaya & dicek terhadap sisa CSR bulan berjalan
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

-- 2) Master mencatat/mengubah biaya papan bunga yang sudah disetujui tanpa mengubah status (mis. PB-0004)
create or replace function public.proposal_biaya(p_id bigint, p_nominal bigint)
returns text language plpgsql security definer set search_path to 'public' as $f$
declare r public.proposal;
begin
  if not public.is_master() then raise exception 'KHUSUS_MASTER'; end if;
  if p_nominal is null or p_nominal < 0 then raise exception 'NOMINAL_WAJIB'; end if;
  select * into r from public.proposal where id = p_id for update;
  if not found then raise exception 'TIDAK_ADA'; end if;
  if r.status not in ('disetujui','sebagian','selesai') then raise exception 'BELUM_DISETUJUI'; end if;
  update public.proposal set
    nominal_setuju = p_nominal,
    diputus_at = coalesce(diputus_at, now()),
    riwayat = riwayat || jsonb_build_array(jsonb_build_object('status',r.status,'catatan','Biaya dicatat Rp' || p_nominal,'t',now())),
    updated_at = now()
  where id = p_id;
  return 'ok';
end $f$;
revoke execute on function public.proposal_biaya(bigint,bigint) from public, anon;
grant execute on function public.proposal_biaya(bigint,bigint) to authenticated;
