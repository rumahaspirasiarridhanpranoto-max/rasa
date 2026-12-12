-- Lencana misteri / spesial (13 Des 2026). Aturan rahasia: pengguna hanya melihat petunjuk sampai lencana didapat.
create table if not exists public.lencana(
  profile_id uuid not null references public.profiles(id) on delete cascade,
  kode text not null,
  didapat timestamptz not null default now(),
  primary key (profile_id, kode)
);
alter table public.lencana enable row level security;
drop policy if exists lc_baca on public.lencana;
create policy lc_baca on public.lencana for select using (profile_id = auth.uid() or public.is_tim());
grant select on public.lencana to authenticated;

-- Daftar lencana (nama, ikon, petunjuk untuk pengguna, aturan untuk master)
create or replace function public.lencana_daftar() returns jsonb language sql immutable as $f$ select '[
 {"k":"penjaga_malam","n":"Penjaga Malam","i":"🦉","p":["sopir"],"h":"Ada yang bekerja saat kota tertidur…","a":"Sopir: 5 antaran ambulans selesai yang dipesan pukul 22.00–03.59 WIB"},
 {"k":"pahlawan_jalan","n":"Pahlawan Jalanan","i":"🚑","p":["sopir"],"h":"Roda yang tak pernah lelah.","a":"Sopir: 25 antaran ambulans selesai"},
 {"k":"sigap_kilat","n":"Sigap Kilat","i":"🏎️","p":["sopir"],"h":"Secepat panggilan datang…","a":"Sopir: 5 kali berangkat paling lambat 10 menit setelah ambulans dipesan"},
 {"k":"penjelajah","n":"Penjelajah Binjai","i":"🗺️","p":["relawan"],"h":"Lima penjuru, satu tujuan.","a":"Relawan: membantu warga dari kelima kecamatan Kota Binjai"},
 {"k":"tanpa_hp","n":"Sahabat Tanpa HP","i":"📵","p":["relawan","admin"],"h":"Tidak semua orang punya layar di genggaman.","a":"Relawan/admin: membantu 10 warga tanpa akun / tanpa HP"},
 {"k":"akhir_pekan","n":"Pejuang Akhir Pekan","i":"🏕️","p":["relawan"],"h":"Saat yang lain berlibur…","a":"Relawan: 10 bantuan warga pada hari Sabtu/Minggu"},
 {"k":"penerang","n":"Penerang Kota","i":"💡","p":["relawan","warga"],"h":"Gelap tak lagi menakutkan.","a":"Warga/relawan: 10 laporan lampu jalan (dibuat atau dibantu) yang selesai"},
 {"k":"tangan_cepat","n":"Tangan Cepat","i":"⏱️","p":["admin"],"h":"Belum dingin kopinya…","a":"Admin: 20 laporan diperiksa kurang dari 1 jam setelah masuk"},
 {"k":"lembur","n":"Lembur Malam","i":"🌙","p":["admin"],"h":"Lampu kantor masih menyala…","a":"Admin: 15 tindak lanjut laporan pukul 22.00–03.59 WIB"},
 {"k":"warga_peduli","n":"Warga Peduli","i":"🌟","p":["warga"],"h":"Suara yang membawa perubahan.","a":"Warga: 5 laporan sendiri sampai selesai"},
 {"k":"setia","n":"Setia Setahun","i":"🎖️","p":["relawan","admin","sopir"],"h":"Waktu membuktikan kesetiaan.","a":"Tim: bergabung minimal 1 tahun dan masih aktif bekerja dalam 30 hari terakhir"}
]'::jsonb $f$;

create or replace function public.lencana_cek(p_id uuid) returns jsonb
language plpgsql security definer set search_path to 'public' as $f$
declare r text; tz text := 'Asia/Jakarta'; dapat text[] := '{}'; baru text[]; d jsonb; k text; c timestamptz;
begin
  select role, created_at into r, c from public.profiles where id = p_id and status = 'aktif';
  if r is null then return '[]'::jsonb; end if;
  -- sopir (termasuk admin/master yang pernah mengantar)
  if (select count(*) from public.ambulans a where a.sopir_id = p_id and a.status = 'selesai' and extract(hour from a.created_at at time zone tz) not between 4 and 21) >= 5 then dapat := dapat || 'penjaga_malam'; end if;
  if (select count(*) from public.ambulans a where a.sopir_id = p_id and a.status = 'selesai') >= 25 then dapat := dapat || 'pahlawan_jalan'; end if;
  if (select count(*) from public.ambulans a where a.sopir_id = p_id and exists(select 1 from public.ambulans_log g where g.ambulans_id = a.id and g.oleh = p_id and g.status = 'berangkat' and g.created_at <= a.created_at + interval '10 minutes')) >= 5 then dapat := dapat || 'sigap_kilat'; end if;
  -- relawan / admin
  if r = 'relawan' and (select count(distinct coalesce(case when l.langsung then coalesce(pl.kecamatan, l.kec_bantu) else pw.kecamatan end,'-'))
        from public.laporan l left join public.profiles pw on pw.id = l.pelapor_id and not l.langsung left join public.pelapor_langsung pl on pl.laporan_id = l.id
        where l.dibantu_oleh = p_id and (l.langsung or l.pelapor_id <> p_id)
          and coalesce(case when l.langsung then coalesce(pl.kecamatan, l.kec_bantu) else pw.kecamatan end,'') in ('Binjai Kota','Binjai Utara','Binjai Barat','Binjai Timur','Binjai Selatan')) >= 5 then dapat := dapat || 'penjelajah'; end if;
  if r in ('relawan','admin','master') and (select count(*) from public.laporan where dibantu_oleh = p_id and langsung) >= 10 then dapat := dapat || 'tanpa_hp'; end if;
  if r = 'relawan' and (select count(*) from public.laporan where dibantu_oleh = p_id and (langsung or pelapor_id <> p_id) and extract(isodow from created_at at time zone tz) in (6,7)) >= 10 then dapat := dapat || 'akhir_pekan'; end if;
  if (select count(*) from public.laporan where kategori = 'lampu' and status = 'selesai' and ((pelapor_id = p_id and not langsung) or dibantu_oleh = p_id)) >= 10 then dapat := dapat || 'penerang'; end if;
  if r in ('admin','master') then
    if (select count(*) from public.laporan l where (select g.oleh from public.laporan_log g where g.laporan_id = l.id and g.status <> 'diterima' order by g.created_at limit 1) = p_id
          and (select min(g.created_at) from public.laporan_log g where g.laporan_id = l.id and g.status <> 'diterima') <= l.created_at + interval '1 hour') >= 20 then dapat := dapat || 'tangan_cepat'; end if;
    if (select count(*) from public.laporan_log g where g.oleh = p_id and g.status <> 'diterima' and extract(hour from g.created_at at time zone tz) not between 4 and 21) >= 15 then dapat := dapat || 'lembur'; end if;
  end if;
  if r = 'warga' and (select count(*) from public.laporan where pelapor_id = p_id and not langsung and status = 'selesai') >= 5 then dapat := dapat || 'warga_peduli'; end if;
  if r in ('relawan','admin','sopir') and c <= now() - interval '365 days' and (
       exists(select 1 from public.laporan_log where oleh = p_id and created_at > now() - interval '30 days')
    or exists(select 1 from public.laporan where dibantu_oleh = p_id and created_at > now() - interval '30 days')
    or exists(select 1 from public.ambulans where sopir_id = p_id and updated_at > now() - interval '30 days')) then dapat := dapat || 'setia'; end if;

  with ins as (insert into public.lencana(profile_id, kode) select p_id, unnest(dapat) on conflict do nothing returning kode)
  select array_agg(kode) into baru from ins;
  if baru is not null then
    foreach k in array baru loop
      select x into d from jsonb_array_elements(public.lencana_daftar()) x where x->>'k' = k;
      begin perform push_kirim('🏅 Lencana misteri terbuka!', (d->>'i') || ' ' || (d->>'n') || ' — ' || (d->>'a'), './#akun', null, null, p_id);
      exception when others then null; end;
    end loop;
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('k',kode,'t',didapat) order by didapat) from public.lencana where profile_id = p_id), '[]'::jsonb);
end $f$;
revoke execute on function public.lencana_cek(uuid) from public, anon, authenticated;

-- Untuk pengguna: lencana miliknya + petunjuk lencana yang belum (aturan disembunyikan)
create or replace function public.lencana_saya() returns jsonb
language plpgsql security definer set search_path to 'public' as $f$
declare punya jsonb; r text;
begin
  select role into r from public.profiles where id = auth.uid();
  punya := public.lencana_cek(auth.uid());
  return (select jsonb_agg(jsonb_build_object('k',x->>'k','i',case when p.t is not null then x->>'i' else '❓' end,
            'n',case when p.t is not null then x->>'n' else 'Lencana misteri' end,
            'h',case when p.t is not null then x->>'a' else x->>'h' end,'t',p.t))
          from jsonb_array_elements(public.lencana_daftar()) x
          left join lateral (select (e->>'t')::timestamptz t from jsonb_array_elements(punya) e where e->>'k' = x->>'k') p on true
          where x->'p' ? r or (r in ('admin','master') and x->'p' ? 'sopir' and exists(select 1 from public.ambulans where sopir_id = auth.uid())) or p.t is not null);
end $f$;
revoke execute on function public.lencana_saya() from public, anon;
grant execute on function public.lencana_saya() to authenticated;

-- Untuk master: semua aturan + siapa saja yang sudah mendapat
create or replace function public.lencana_master() returns jsonb
language plpgsql security definer set search_path to 'public' as $f$
begin
  if not public.is_master() then raise exception 'KHUSUS_MASTER'; end if;
  return (select jsonb_agg(x || jsonb_build_object('pemilik', coalesce((select jsonb_agg(jsonb_build_object('nama',p.nama,'role',p.role,'t',l.didapat) order by l.didapat)
            from public.lencana l join public.profiles p on p.id = l.profile_id where l.kode = x->>'k'),'[]'::jsonb)))
          from jsonb_array_elements(public.lencana_daftar()) x);
end $f$;
revoke execute on function public.lencana_master() from public, anon;
grant execute on function public.lencana_master() to authenticated;

-- Cek harian semua akun aktif (21.00 WIB)
create or replace function public.lencana_harian() returns void language plpgsql security definer set search_path to 'public' as $f$
declare p uuid;
begin for p in select id from public.profiles where status = 'aktif' and role in ('warga','relawan','admin','sopir','master') loop perform public.lencana_cek(p); end loop; end $f$;
revoke execute on function public.lencana_harian() from public, anon, authenticated;
select cron.schedule('rasa-lencana', '0 14 * * *', $$select public.lencana_harian()$$);
