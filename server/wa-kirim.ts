// Edge Function "wa-kirim": tim (admin/master) menangani percakapan WhatsApp warga dari Kotak masuk WA di RASA.
// Satu percakapan hanya ditangani satu petugas ("ambil alih"); petugas lain tidak bisa membalas, master boleh mengambil alih.
// Balasan hanya teks bebas dalam 24 jam sejak pesan terakhir warga (gratis, sesuai aturan Meta).
import { createClient } from "npm:@supabase/supabase-js@2";
const URL_ = Deno.env.get("SUPABASE_URL")!, SR = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const db = createClient(URL_, SR, { auth: { persistSession: false } });
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Content-Type": "application/json" };
const res = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: cors });
const MASA = 48 * 36e5; // pegangan otomatis lepas bila 48 jam tidak ada balasan petugas
const aktifP = (p: any) => !!(p?.petugas && Date.now() - new Date(p.aktif_at).getTime() < MASA);

async function kirimWA(k: any, ke: string, isi: string) {
  const r = await fetch(`https://graph.facebook.com/v21.0/${k.phone_id}/messages`, {
    method: "POST", headers: { Authorization: `Bearer ${k.token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", to: ke, type: "text", text: { body: isi, preview_url: false } }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j?.error?.message || "GAGAL");
  return j?.messages?.[0]?.id || null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const user = createClient(URL_, ANON, { global: { headers: { Authorization: req.headers.get("Authorization") || "" } }, auth: { persistSession: false } });
    const { data: tim } = await user.rpc("is_tim");
    if (!tim) return res({ error: "KHUSUS_TIM" }, 403);
    const { data: master } = await user.rpc("is_master");
    const { data: u } = await user.auth.getUser();
    const me = u?.user?.id;
    const { data: prof } = await db.from("profiles").select("nama").eq("id", me).maybeSingle();
    const namaSaya = prof?.nama || "Tim Rumah Aspirasi";
    const body = await req.json();
    const { data: k } = await db.from("wa_konfig").select("*").eq("id", 1).single();
    const dalam24 = async (hp: string) => {
      const { data: akhir } = await db.from("wa_pesan").select("created_at").eq("hp", hp).eq("arah", "masuk").order("created_at", { ascending: false }).limit(1).maybeSingle();
      return !!akhir && Date.now() - new Date(akhir.created_at).getTime() <= 24 * 36e5;
    };
    const pegangan = async (hp: string) => (await db.from("wa_percakapan").select("*").eq("hp", hp).maybeSingle()).data;

    // --- ambil alih percakapan: petugas memperkenalkan diri ---
    if (body.ambil) {
      const hp = String(body.ambil).replace(/\D/g, "");
      const p = await pegangan(hp);
      if (aktifP(p) && p.petugas !== me && !master) return res({ error: "DITANGANI", oleh: p.petugas_nama }, 409);
      if (aktifP(p) && p.petugas === me) return res({ ok: true });
      const now = new Date().toISOString();
      await db.from("wa_percakapan").upsert({ hp, petugas: me, petugas_nama: namaSaya, diambil_at: now, aktif_at: now });
      let kenal = false;
      if (k?.token && k?.phone_id && (await dalam24(hp))) {
        const isi = `Halo Bapak/Ibu, saya *${namaSaya}* dari Tim Rumah Aspirasi 🙏\nMulai sekarang saya yang akan membantu Bapak/Ibu. Silakan sampaikan keperluannya.`;
        try { const id = await kirimWA(k, hp, isi); await db.from("wa_pesan").insert({ arah: "keluar", hp, teks: isi, wamid: id, topik: "manual", nama: `Tim: ${namaSaya}` }); kenal = true; } catch (_) { /* tetap diambil alih */ }
      }
      if (p?.petugas && p.petugas !== me) {
        try { await db.rpc("push_kirim", { p_judul: "Percakapan WA diambil alih", p_isi: `${namaSaya} mengambil alih percakapan ${hp}.`, p_url: "./#wa", p_peran: ["admin", "master"], p_kecuali: null, p_hanya: p.petugas }); } catch (_) {}
      }
      return res({ ok: true, kenal });
    }
    // --- lepaskan percakapan (ASRI kembali menjawab) ---
    if (body.lepas) {
      const hp = String(body.lepas).replace(/\D/g, "");
      const p = await pegangan(hp);
      if (aktifP(p) && p.petugas !== me && !master) return res({ error: "DITANGANI", oleh: p.petugas_nama }, 409);
      await db.from("wa_percakapan").update({ petugas: null, petugas_nama: null }).eq("hp", hp);
      return res({ ok: true });
    }

    // --- balasan manual atau persetujuan draf ASRI ---
    let draf: any = null;
    if (body.id) {
      const { data } = await db.from("wa_pesan").select("*").eq("id", body.id).eq("status", "menunggu").maybeSingle();
      if (!data) return res({ error: "DRAF_TIDAK_ADA" }, 404);
      draf = data;
    }
    const ke = String(draf ? draf.hp : body.hp || "").replace(/\D/g, "");
    if (!ke) return res({ error: "KOSONG" }, 400);
    const p = await pegangan(ke);
    if (aktifP(p) && p.petugas !== me) return res({ error: "DITANGANI", oleh: p.petugas_nama }, 409);
    if (!draf && !(aktifP(p) && p.petugas === me)) return res({ error: "BELUM_DIAMBIL" }, 409);
    if (draf && body.abaikan) { await db.from("wa_pesan").update({ status: "diabaikan", diputus_oleh: me }).eq("id", draf.id); return res({ ok: true }); }
    const isi = String(body.teks ?? draf?.teks ?? "").trim();
    if (!isi) return res({ error: "KOSONG" }, 400);
    if (isi.length > 3000) return res({ error: "TERLALU_PANJANG" }, 400);
    if (!(await dalam24(ke))) return res({ error: "LEWAT_24_JAM" }, 400);
    if (!k?.token || !k?.phone_id) return res({ error: "BELUM_DISETEL" }, 400);
    const id = await kirimWA(k, ke, isi);
    if (draf) await db.from("wa_pesan").update({ status: "terkirim", teks: isi, wamid: id, diputus_oleh: me, nama: `Disetujui: ${namaSaya}`, created_at: new Date().toISOString() }).eq("id", draf.id);
    else await db.from("wa_pesan").insert({ arah: "keluar", hp: ke, teks: isi, wamid: id, topik: "manual", nama: `Tim: ${namaSaya}` });
    if (aktifP(p) && p.petugas === me) await db.from("wa_percakapan").update({ aktif_at: new Date().toISOString() }).eq("hp", ke);
    return res({ ok: true });
  } catch (e) { return res({ error: String((e as Error).message) }, 500); }
});
