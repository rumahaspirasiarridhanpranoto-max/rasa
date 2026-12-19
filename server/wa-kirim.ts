// Edge Function "wa-kirim": tim (admin/master) membalas warga dari Kotak masuk WA di RASA.
// Hanya teks bebas dalam jendela 24 jam sejak pesan terakhir warga (gratis, sesuai aturan Meta).
import { createClient } from "npm:@supabase/supabase-js@2";
const URL_ = Deno.env.get("SUPABASE_URL")!, SR = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const db = createClient(URL_, SR, { auth: { persistSession: false } });
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Content-Type": "application/json" };
const res = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: cors });
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const user = createClient(URL_, ANON, { global: { headers: { Authorization: req.headers.get("Authorization") || "" } }, auth: { persistSession: false } });
    const { data: tim } = await user.rpc("is_tim");
    if (!tim) return res({ error: "KHUSUS_TIM" }, 403);
    const { data: u } = await user.auth.getUser();
    const { hp, teks } = await req.json();
    const ke = String(hp || "").replace(/\D/g, ""), isi = String(teks || "").trim();
    if (!ke || !isi) return res({ error: "KOSONG" }, 400);
    if (isi.length > 3000) return res({ error: "TERLALU_PANJANG" }, 400);
    const { data: akhir } = await db.from("wa_pesan").select("created_at").eq("hp", ke).eq("arah", "masuk").order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (!akhir || Date.now() - new Date(akhir.created_at).getTime() > 24 * 36e5) return res({ error: "LEWAT_24_JAM" }, 400);
    const { data: k } = await db.from("wa_konfig").select("*").eq("id", 1).single();
    if (!k?.token || !k?.phone_id) return res({ error: "BELUM_DISETEL" }, 400);
    const r = await fetch(`https://graph.facebook.com/v21.0/${k.phone_id}/messages`, {
      method: "POST", headers: { Authorization: `Bearer ${k.token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", to: ke, type: "text", text: { body: isi, preview_url: false } }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return res({ error: j?.error?.message || "GAGAL" }, 400);
    const { data: p } = await db.from("profiles").select("nama").eq("id", u?.user?.id).maybeSingle();
    await db.from("wa_pesan").insert({ arah: "keluar", hp: ke, teks: isi, wamid: j?.messages?.[0]?.id || null, topik: "manual", nama: p?.nama ? `Tim: ${p.nama}` : "Tim" });
    return res({ ok: true });
  } catch (e) { return res({ error: String((e as Error).message) }, 500); }
});
