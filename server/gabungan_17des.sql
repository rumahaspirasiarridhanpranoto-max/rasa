-- RASA · Ubah nilai bantuan yang sudah disetujui (17 Des 2026)
-- Jalankan sekali di Supabase > SQL Editor.
drop function if exists public.proposal_biaya(bigint,bigint);
create or replace function public.proposal_biaya(p_id bigint, p_nominal bigint, p_catatan text default null)
returns text language plpgsql security definer set search_path to 'public' as $f$
declare r public.proposal; ket text;
begin
  if not public.is_master() then raise exception 'KHUSUS_MASTER'; end if;
  if p_nominal is null or p_nominal < 0 then raise exception 'NOMINAL_WAJIB'; end if;
  select * into r from public.proposal where id = p_id for update;
  if not found then raise exception 'TIDAK_ADA'; end if;
  if r.status not in ('disetujui','sebagian','selesai') then raise exception 'BELUM_DISETUJUI'; end if;
  ket := case when r.nominal_setuju is null then 'Nilai dicatat Rp' || p_nominal
              else 'Nilai diubah Rp' || r.nominal_setuju || ' → Rp' || p_nominal end
         || coalesce(': ' || nullif(trim(p_catatan),''), '');
  update public.proposal set
    nominal_setuju = p_nominal,
    diputus_at = coalesce(diputus_at, now()),
    riwayat = riwayat || jsonb_build_array(jsonb_build_object('status',r.status,'catatan',ket,'t',now(),'tim',true)),
    updated_at = now()
  where id = p_id;
  return 'ok';
end $f$;
revoke execute on function public.proposal_biaya(bigint,bigint,text) from public, anon;
grant execute on function public.proposal_biaya(bigint,bigint,text) to authenticated;
-- RASA · Kas dana CSR: catatan dana masuk (17 Des 2026)
create table if not exists public.csr_masuk(
  id bigserial primary key,
  nominal bigint not null check (nominal > 0),
  tanggal date not null default (now() at time zone 'Asia/Jakarta')::date,
  sumber text not null,
  catatan text,
  dibuat_oleh uuid default auth.uid(),
  created_at timestamptz default now()
);
alter table public.csr_masuk enable row level security;
drop policy if exists csr_masuk_baca on public.csr_masuk;
drop policy if exists csr_masuk_tambah on public.csr_masuk;
drop policy if exists csr_masuk_hapus on public.csr_masuk;
create policy csr_masuk_baca on public.csr_masuk for select using (public.is_tim());
create policy csr_masuk_tambah on public.csr_masuk for insert with check (public.is_master());
create policy csr_masuk_hapus on public.csr_masuk for delete using (public.is_master());
revoke all on public.csr_masuk from anon;
grant select, insert, delete on public.csr_masuk to authenticated;
grant usage, select on sequence public.csr_masuk_id_seq to authenticated;
