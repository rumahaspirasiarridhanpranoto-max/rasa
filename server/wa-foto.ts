// Edge Function "wa-foto": memasang foto profil WA ASRI dari wa-profil.jpg di situs RASA.
// Dipanggil sekali dari database (header x-kunci = wa_konfig.verify_token). Memakai unggah berkas Meta (resumable upload).
import { createClient } from "npm:@supabase/supabase-js@2";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const APP_ID = "1486800822843641";
const FOTO = "https://rumahaspirasiarridhanpranoto-max.github.io/rasa/wa-profil.jpg";
Deno.serve(async (req) => {
  const { data: k } = await db.from("wa_konfig").select("token,phone_id,verify_token").eq("id", 1).single();
  if (!k || req.headers.get("x-kunci") !== k.verify_token) return new Response("forbidden", { status: 403 });
  const g = "https://graph.facebook.com/v21.0";
  const img = new Uint8Array(await (await fetch(FOTO + "?t=" + Date.now())).arrayBuffer());
  if (img.length < 1000) return Response.json({ galat: "foto tidak terambil", ukuran: img.length });
  const s = await (await fetch(`${g}/${APP_ID}/uploads?file_length=${img.length}&file_type=image/jpeg&access_token=${k.token}`, { method: "POST" })).json();
  if (!s.id) return Response.json({ langkah: "sesi", s });
  const u = await (await fetch(`${g}/${s.id}`, { method: "POST", headers: { Authorization: `OAuth ${k.token}`, file_offset: "0" }, body: img })).json();
  if (!u.h) return Response.json({ langkah: "unggah", u });
  const p = await (await fetch(`${g}/${k.phone_id}/whatsapp_business_profile`, { method: "POST", headers: { Authorization: `Bearer ${k.token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", profile_picture_handle: u.h }) })).json();
  return Response.json({ langkah: "profil", p });
});
