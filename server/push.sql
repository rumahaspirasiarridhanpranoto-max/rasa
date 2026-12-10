create extension if not exists pg_net with schema extensions;
create table if not exists public.push_konfig(id int primary key check(id=1), vapid jsonb, rahasia text not null);
create table if not exists public.push_langganan(endpoint text primary key, profile_id uuid not null references public.profiles(id) on delete cascade, p256dh text not null, auth text not null, created_at timestamptz not null default now());
alter table public.push_konfig enable row level security;
alter table public.push_langganan enable row level security;
revoke all on public.push_konfig, public.push_langganan from public, anon, authenticated;
grant all on public.push_konfig, public.push_langganan to service_role;
insert into public.push_konfig(id,rahasia) values (1, encode(extensions.gen_random_bytes(32),'hex')) on conflict do nothing;

create or replace function public.push_kirim(p_judul text, p_isi text, p_url text, p_peran text[], p_kecuali uuid, p_hanya uuid) returns void
language plpgsql security definer set search_path to 'public' as $f$
begin
  perform net.http_post(url := 'https://fzkrlpyzlsurddluyucu.supabase.co/functions/v1/kirim-push',
    body := jsonb_build_object('judul',p_judul,'isi',p_isi,'url',p_url,'peran',p_peran,'kecuali',p_kecuali,'hanya',p_hanya),
    headers := jsonb_build_object('Content-Type','application/json','x-rasa-rahasia',(select rahasia from push_konfig where id=1)),
    timeout_milliseconds := 15000);
end $f$;
revoke execute on function public.push_kirim(text,text,text,text[],uuid,uuid) from public, anon, authenticated;

create or replace function public.push_simpan(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path to 'public' as $f$
begin
  if not is_tim() then raise exception 'KHUSUS_TIM'; end if;
  if p_endpoint !~ '^https://([a-z0-9-]+\.)*(googleapis\.com|push\.apple\.com|services\.mozilla\.com|notify\.windows\.com)/' or length(p_endpoint) > 1000 then raise exception 'ALAMAT_TIDAK_SAH'; end if;
  insert into push_langganan(endpoint,profile_id,p256dh,auth) values (p_endpoint,auth.uid(),p_p256dh,p_auth)
  on conflict (endpoint) do update set profile_id=excluded.profile_id, p256dh=excluded.p256dh, auth=excluded.auth;
end $f$;
create or replace function public.push_hapus(p_endpoint text) returns void
language sql security definer set search_path to 'public' as $f$ delete from public.push_langganan where endpoint=p_endpoint and profile_id=auth.uid() $f$;
create or replace function public.push_tes() returns void
language plpgsql security definer set search_path to 'public' as $f$
begin
  if not is_tim() then raise exception 'KHUSUS_TIM'; end if;
  perform push_kirim('Notifikasi RASA aktif','Bapak/Ibu akan diberi tahu setiap ada permohonan atau aktivitas baru.','./',null,null,auth.uid());
end $f$;
revoke execute on function public.push_simpan(text,text,text), public.push_hapus(text), public.push_tes() from public, anon;
grant execute on function public.push_simpan(text,text,text), public.push_hapus(text), public.push_tes() to authenticated;

create or replace function public.push_aktivitas() returns trigger
language plpgsql security definer set search_path to 'public' as $f$
declare j text; i text := ''; u text := './'; pr text[] := array['admin','master']; r jsonb := to_jsonb(new); o jsonb := case when tg_op='UPDATE' then to_jsonb(old) end; st text := r->>'status';
begin
  begin
    if tg_table_name='profiles' then
      if tg_op='INSERT' then
        if r->>'role'='warga' then j:='Pendaftar baru'; i:='Ada warga menunggu verifikasi akun.'; u:='./#menunggu'; end if;
      else j:='Calon relawan/sopir'; i:='Ada warga bersedia membantu sebagai '||replace(r->>'minat_peran',',',' & ')||'.'; u:='./#minat'; end if;
    elsif tg_table_name='laporan' then
      u:='./#lap-'||(r->>'id');
      if tg_op='INSERT' then
        j:=case r->>'kategori' when 'dukcapil' then 'Permohonan Dukcapil baru' when 'lampu' then 'Laporan lampu jalan baru' when 'infrastruktur' then 'Laporan jalan & drainase baru' when 'sampah' then 'Laporan sampah baru' when 'lingkungan' then 'Laporan lingkungan baru' when 'bansos' then 'Permohonan bansos/BPJS baru' when 'pelayanan' then 'Laporan pelayanan publik baru' else 'Laporan baru' end;
        i:='Tiket '||(r->>'kode')||'. Ketuk untuk membuka.';
      else j:='Laporan '||(r->>'kode')||' diperbarui';
        i:='Status: '||case st when 'diverifikasi' then 'Diperiksa tim' when 'kurang' then 'Berkas kurang' when 'diteruskan' then 'Diteruskan ke dinas' when 'diproses' then 'Diproses dinas' else initcap(st) end; end if;
    elsif tg_table_name='ambulans' then
      u:='./#amb-'||(r->>'id');
      if tg_op='INSERT' then j:='🚑 Permintaan ambulans'; i:=(r->>'kode')||case when st='ditinjau' then ' di luar radius, perlu keputusan.' else ' menunggu sopir.' end;
      else j:='🚑 Ambulans '||(r->>'kode'); i:='Status: '||initcap(st); end if;
    elsif tg_table_name='reset_pin' then j:='Permintaan reset PIN'; i:='Ada warga yang lupa PIN.'; u:='./#reset';
    elsif tg_table_name='perubahan_data' then j:='Permohonan perubahan data'; i:='Ada warga mengajukan perubahan data diri.'; u:='./#perubahan';
    elsif tg_table_name='akses_data' then j:='Permintaan akses data'; i:='Admin meminta izin melihat data warga.'; u:='./#akses'; pr:=array['master'];
    elsif tg_table_name='catatan' then j:='Catatan tim baru'; i:='Ada catatan baru pada tiket '||coalesce((select kode from laporan where id=(r->>'laporan_id')::bigint),'')||'.'; u:='./#lap-'||(r->>'laporan_id');
    end if;
    if j is not null then perform push_kirim(j,i,u,pr,auth.uid(),null); end if;
  exception when others then raise warning 'push_aktivitas: %', sqlerrm; end;
  return null;
end $f$;
revoke execute on function public.push_aktivitas() from public, anon, authenticated;
do $d$ declare t text; begin
  foreach t in array array['profiles','laporan','ambulans','reset_pin','perubahan_data','akses_data','catatan'] loop
    execute format('drop trigger if exists push_baru on public.%I; create trigger push_baru after insert on public.%I for each row execute function public.push_aktivitas()',t,t);
  end loop;
  foreach t in array array['laporan','ambulans'] loop
    execute format('drop trigger if exists push_ubah on public.%I; create trigger push_ubah after update on public.%I for each row when (old.status is distinct from new.status) execute function public.push_aktivitas()',t,t);
  end loop;
end $d$;
drop trigger if exists push_minat on public.profiles;
create trigger push_minat after update on public.profiles for each row when (new.minat_peran is not null and old.minat_peran is distinct from new.minat_peran) execute function public.push_aktivitas();
