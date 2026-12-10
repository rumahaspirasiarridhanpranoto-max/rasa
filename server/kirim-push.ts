// Edge Function "kirim-push": mengirim notifikasi Web Push ke HP tim RASA.
// GET  -> kunci publik VAPID. POST (header x-rasa-rahasia, hanya dari trigger database) -> kirim.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Content-Type": "application/json" };
const res = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: cors });
async function konfig() {
  let { data, error } = await db.from("push_konfig").select("*").eq("id", 1).single();
  if (error) throw error;
  if (!data.vapid) {
    await db.from("push_konfig").update({ vapid: webpush.generateVAPIDKeys() }).eq("id", 1).is("vapid", null);
    ({ data } = await db.from("push_konfig").select("*").eq("id", 1).single());
  }
  return data;
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const k = await konfig();
    if (req.method === "GET") return res({ kunci: k.vapid.publicKey });
    if (req.headers.get("x-rasa-rahasia") !== k.rahasia) return res({ error: "tidak berhak" }, 401);
    const { judul, isi, url, peran, kecuali, hanya } = await req.json();
    let q = db.from("push_langganan").select("endpoint,p256dh,auth,profiles!inner(id,role,status)").eq("profiles.status", "aktif");
    q = hanya ? q.eq("profile_id", hanya) : q.in("profiles.role", peran);
    if (kecuali) q = q.neq("profile_id", kecuali);
    const { data, error } = await q;
    if (error) throw error;
    webpush.setVapidDetails("https://rumahaspirasiarridhanpranoto-max.github.io/rasa/", k.vapid.publicKey, k.vapid.privateKey);
    let ok = 0, gagal = 0;
    await Promise.all((data || []).map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ judul, isi, url }), { TTL: 86400, urgency: "high", timeout: 10000 });
        ok++;
      } catch (e) {
        gagal++;
        if (e.statusCode === 404 || e.statusCode === 410) await db.from("push_langganan").delete().eq("endpoint", s.endpoint);
        else console.error("push gagal", e.statusCode, e.body);
      }
    }));
    return res({ ok, gagal });
  } catch (e) { console.error(e); return res({ error: "gagal" }, 500); }
});
