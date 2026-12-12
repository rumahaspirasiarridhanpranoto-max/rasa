-- Akses fitur per kecamatan (13 Des 2026). Kunci di pengaturan.akses_kelompok:
-- binjai_kota, binjai_utara, binjai_barat, binjai_timur, binjai_selatan, pendatang (binjai_lain = cadangan lama).
create or replace function public.akses_kelompok(p_profile uuid, p_fitur text)
returns boolean language sql stable security definer set search_path to 'public' as $f$
  with p as (select case when jenis_warga='pendatang' then 'pendatang' else coalesce(nullif(lower(regexp_replace(trim(kecamatan),'\s+','_','g')),''),'binjai_lain') end k from public.profiles where id=p_profile),
       a as (select nilai from public.pengaturan where kunci='akses_kelompok')
  select coalesce(
    ((select nilai from a)->(select k from p)->>p_fitur)::boolean,
    case when (select k from p) not in ('pendatang','binjai_kota') then ((select nilai from a)->'binjai_lain'->>p_fitur)::boolean end,
    case when (select k from p)='pendatang' then p_fitur in ('lampu','pelayanan','dukcapil','janji') else true end)
$f$;
-- janji_baru juga memeriksa akses_kelompok(pemohon,'janji') (lihat agenda2.sql, versi terbaru di database)

-- Relawan membantu warga tanpa akun (langsung): laporan.kec_bantu & jenis_bantu wajib, dicek akses_wilayah di set_kode;
-- pelapor_langsung harus sama wilayahnya (trigger jaga_pelapor_langsung). Admin & master bebas semua wilayah.
-- Fungsi: grup_wilayah(kecamatan, jenis_warga), akses_wilayah(grup, fitur), akses_kelompok(profil, fitur).
