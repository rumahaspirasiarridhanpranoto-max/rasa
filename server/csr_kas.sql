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
