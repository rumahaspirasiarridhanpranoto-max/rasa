// Edge Function "wa-webhook": WhatsApp RASA otomatis lewat WhatsApp Cloud API resmi (Meta).
// GET  -> verifikasi webhook dari Meta (hub.verify_token).
// POST -> pesan masuk dari warga: dicatat, dibalas ASRI otomatis (gratis: hanya membalas warga yang chat duluan).
// Kredensial (token, phone_id, app_secret) disimpan di tabel wa_konfig, diisi master dari aplikasi RASA.
import { createClient } from "npm:@supabase/supabase-js@2";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const APP = "https://rumahaspirasiarridhanpranoto-max.github.io/rasa/";
const ALAMAT = "Jl. Masjid Baiturrahman No. 22, Berngam, Kec. Binjai Kota";

const norm = (t: string) => " " + t.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ") + " ";
const ada = (t: string, ks: string[]) => ks.some((k) => t.includes(k));
const lokal = (wa: string) => "0" + wa.replace(/^62/, "");

// menu mengikuti pengaturan fitur RASA (aktif / segera hadir / mati) dan akses per kecamatan
const FMENU: [string, string][] = [["dukcapil", "Urus dokumen Dukcapil (KTP, KK, akta)"], ["lampu", "Lapor lampu jalan mati"], ["lingkungan", "Jalan rusak, banjir, sampah"], ["bansos", "Bansos & BPJS"], ["pelayanan", "Lapor masalah pelayanan publik"], ["ambulans", "Ambulans gratis"], ["janji", "Janji temu dengan Bapak"]];
const FNAMA: Record<string, string> = Object.fromEntries(FMENU);
const KEL = ["dukcapil", "lampu", "lingkungan", "bansos", "pelayanan", "ambulans", "usulan", "reses", "janji"];
const DEF_PENDATANG = ["lampu", "pelayanan", "dukcapil", "janji"];
type Fitur = Record<string, "aktif" | "segera" | "mati" | "tutup">;
async function fiturUntuk(wa: string): Promise<Fitur> {
  const { data: ps } = await db.from("pengaturan").select("kunci,nilai").in("kunci", ["fitur", "akses_kelompok"]);
  const f = (ps?.find((x: any) => x.kunci === "fitur")?.nilai || {}) as Record<string, string>;
  const ak = (ps?.find((x: any) => x.kunci === "akses_kelompok")?.nilai || {}) as Record<string, Record<string, boolean>>;
  const { data: u } = await db.from("profiles").select("role,kecamatan,jenis_warga").eq("hp", lokal(wa)).maybeSingle();
  const g = u ? (u.jenis_warga === "pendatang" ? "pendatang" : (String(u.kecamatan || "").toLowerCase().replace(/\s+/g, "_") || "binjai_lain")) : "";
  const tim = u && ["admin", "master"].includes(u.role);
  const boleh = (k: string) => {
    if (!g || tim || !KEL.includes(k)) return true;
    if (ak[g] && k in ak[g]) return !!ak[g][k];
    if (g !== "pendatang" && g !== "binjai_kota" && ak.binjai_lain && k in ak.binjai_lain) return !!ak.binjai_lain[k];
    return g === "pendatang" ? DEF_PENDATANG.includes(k) : true;
  };
  const out: Fitur = {};
  for (const [k] of FMENU) { const st = (f[k] || "aktif") as any; out[k] = st !== "aktif" ? st : boleh(k) ? "aktif" : "tutup"; }
  return out;
}
function menuDari(ft: Fitur) {
  const aktif = FMENU.filter(([k]) => ft[k] === "aktif");
  const nomor = [...aktif.map(([k]) => k), "status", "tim"];
  const baris = [...aktif.map(([, n]) => n), "Cek status tiket (ketik kodenya, mis. DK-0012)", "Bicara dengan Tim Rumah Aspirasi"].map((n, i) => `${i + 1}. ${n}`);
  const segera = FMENU.filter(([k]) => ft[k] === "segera").map(([, n]) => n);
  const teks = `Halo, saya *ASRI* (Asisten Rumah Aspirasi) dari WhatsApp resmi RASA 🙏\nBalas dengan angka atau ketik pertanyaan:\n${baris.join("\n")}${segera.length ? `\n\n_Segera hadir: ${segera.join(", ")}_` : ""}\n\n📸 Warga yang KTP-nya sudah terverifikasi di RASA bisa ketik *lapor* untuk melapor lampu/jalan/banjir/sampah langsung dari WA. Belum punya akun? Ketik *daftar*.\n\nSemua layanan *GRATIS*. Buka aplikasi RASA lewat tombol di bawah: ${APP}`;
  return { teks, nomor };
}

const ST: Record<string, string> = { diterima: "Laporan diterima", diverifikasi: "Diperiksa tim", kurang: "Berkas perlu dilengkapi", diteruskan: "Diteruskan ke dinas", diproses: "Diproses dinas", selesai: "Selesai", ditolak: "Tidak dapat ditindaklanjuti",
  menunggu: "Menunggu", ditinjau: "Ditinjau tim", disetujui: "Disetujui", dijemput: "Sopir menuju lokasi", diantar: "Sedang diantar", batal: "Dibatalkan" };

// kata-kata yang tidak perlu dibalas (hemat jatah gratis)
const REMEH = ["ok", "oke", "okey", "okay", "okeh", "sip", "siap", "mantap", "mantab", "makasih", "makasi", "mksh", "trims", "terimakasih", "terima", "kasih", "thanks", "thank", "you", "tq", "ty", "thx", "baik", "iya", "ya", "y", "yaa", "p", "tes", "test", "hmm", "wkwk", "wkwkwk", "hehe", "haha", "noted", "pak", "bu", "bang", "kak", "bg"];
const SALAM = ["halo", "hallo", "hai", "hi", "hy", "assalamualaikum", "assalamu", "alaikum", "assalamualaikum", "asalamualaikum", "salam", "selamat", "pagi", "siang", "sore", "malam", "permisi", "pak", "bu", "bang", "kak", "min", "admin", "rasa", "asri", "wr", "wb"];

type Topik = { k: string; w: string[]; n?: string; r: string; tim?: boolean };
const TOPIK: Topik[] = [
  { k: "ktp_hilang", w: [], r: `Bisa, Bapak/Ibu. Untuk *KTP-el hilang*, siapkan:\n1. Foto *Kartu Keluarga*\n2. *Surat kehilangan dari kepolisian* (bisa diurus di Polsek terdekat)\n\nLalu ajukan lewat aplikasi RASA: menu *Dukcapil* → *KTP-el* → *Hilang*: ${APP}\nTim Rumah Aspirasi akan memeriksa berkas dan meneruskannya ke Disdukcapil. Belum punya akun atau kesulitan? Ketik *bicara dengan tim*.` },
  { k: "kk_hilang", w: [], r: `Bisa, Bapak/Ibu. Untuk *Kartu Keluarga hilang/rusak*, siapkan foto KK lama (bila ada) dan *surat kehilangan dari kepolisian* (bila hilang). Ajukan lewat aplikasi RASA menu *Dukcapil* → *Kartu Keluarga* → *Hilang/Rusak*: ${APP}` },
  { k: "duka", w: [" meninggal", " wafat", " berpulang", " innalillahi", " inna lillahi", " inalillahi", " innalilahi", " inalilahi", " innalillah", " kabar duka", " berita duka", " berduka", " duka cita", " dukacita", " almarhum", " almarhumah", " alm ", " almh ", " melayat", " tutup usia", " rahmatullah", " pemakaman", " dikebumikan", " dimakamkan", " jenazah", " takziah", " takziyah", " telah pergi"],
    r: `Innalillahi wa inna ilaihi raji'un. Turut berduka cita yang sedalam-dalamnya 🤲\nKabar ini sudah kami teruskan ke Tim Rumah Aspirasi. Mohon kirim *nama almarhum/ah* dan *alamat rumah duka*, tim akan segera menghubungi.\nBila keluarga perlu mengurus akta kematian, kami bisa bantu lewat aplikasi RASA menu Dukcapil.`, tim: true },
  { k: "dukcapil", w: [" ktp", " kk ", " kartu keluarga", " akta", " akte", " dukcapil", " domisili", " pindah", " kelahiran", " kematian"],
    r: `Bantuan urus dokumen Dukcapil (KTP-el, KK, akta kelahiran, akta kematian, pindah, domisili) diajukan lewat aplikasi RASA menu *Dukcapil*: ${APP}\nDi sana tertulis syarat lengkapnya dan Bapak/Ibu cukup unggah foto berkas.\nCatatan: untuk *ubah data* (nama, tanggal lahir, dll.) wajib datang langsung ke Disdukcapil.` },
  { k: "lampu", w: [" lampu", " pju", " penerangan", " gelap"],
    r: `Lapor lampu jalan mati lewat aplikasi RASA menu *Lampu jalan*: ${APP}\nSiapkan 1 foto lampu beserta tiangnya (ambil agak jauh agar posisinya terlihat), alamat lengkap, dan titik lokasi. Laporan diteruskan ke Dinas Perkim.` },
  { k: "lingkungan", w: [" jalan rusak", " berlubang", " banjir", " drainase", " parit", " selokan", " sampah", " gang "],
    r: `Lapor jalan rusak, banjir/drainase, atau sampah lewat aplikasi RASA menu *Jalan & lingkungan*: ${APP}\nLampirkan foto dan titik lokasi. Laporan diteruskan ke dinas yang berwenang (Perkim, PU, atau DLH).` },
  { k: "bansos", w: [" bansos", " bpjs", " pkh", " bantuan sosial", " kis ", " blt"],
    r: `Masalah bansos atau BPJS (bantuan berhenti, BPJS nonaktif) bisa dilaporkan lewat aplikasi RASA menu *Bansos & BPJS*: ${APP}\nLaporan diteruskan ke Dinas Sosial.` },
  { k: "pelayanan", w: [" pungli", " dipungut", " diminta biaya", " minta uang", " dipersulit", " tidak dilayani", " gak dilayani", " ga dilayani", " pelayanan", " kelurahan", " kantor camat"],
    r: `Masalah pelayanan publik (tidak dilayani, dipersulit, atau diminta biaya di kantor pelayanan di Binjai) bisa dilaporkan lewat aplikasi RASA menu *Pelayanan publik*: ${APP}\nCeritakan kejadiannya, kapan, dan di kantor mana. Identitas pelapor dijaga.` },
  { k: "ambulans", w: [" ambulans", " ambulan", " rumah sakit", " rujukan", " pasien"],
    r: `🚑 Ambulans gratis untuk warga Kota Binjai dipesan lewat aplikasi RASA menu *Ambulans*: ${APP}\nJangkauan terjauh sampai RSUP Adam Malik Medan. Ambulans ini *tidak untuk membawa jenazah*.\nBila belum punya akun, minta relawan atau Tim Rumah Aspirasi memesankan.` },
  { k: "janji", w: [" janji", " ketemu", " bertemu", " jumpa", " jadwal bapak", " audiensi"],
    r: `📅 Janji temu dengan Bapak Arridhan Pranoto diatur lewat aplikasi RASA menu *Janji temu*: ${APP}\nPilih jam kosong (Senin–Jumat), lalu tunggu persetujuan tim. Tempat: Rumah Aspirasi, ${ALAMAT}.` },
  { k: "proposal", w: [" proposal", " sponsor", " undangan", " papan bunga", " sumbangan", " donasi", " pembangunan masjid"],
    r: `Proposal, undangan, dan permintaan papan bunga diterima dalam bentuk berkas yang diserahkan langsung ke Rumah Aspirasi, ${ALAMAT}.\nTim akan mencatat dan meneruskannya. Tidak semua pengajuan dapat dibantu.` },
  { k: "daftar", w: [" daftar", " akun", " login", " pin ", " lupa pin", " aplikasi", " download", " unduh", " link", " tautan"],
    r: `Aplikasi RASA dibuka lewat tombol di bawah ini: ${APP}\nDaftar cukup dengan nomor HP dan foto KTP Kota Binjai. Lupa PIN? Pilih "Lupa PIN" di halaman masuk.\n\n⚠️ Waspada penipuan: jangan buka tautan RASA yang diteruskan orang lain, dan jangan pernah memberikan PIN kepada siapa pun, termasuk yang mengaku tim.` },
  { k: "tim", w: [" admin", " tim ", " petugas", " bicara", " telepon", " hubungi", " manusia", " cs "],
    r: `Baik, pesan Bapak/Ibu sudah kami teruskan ke Tim Rumah Aspirasi. Mohon tulis keperluannya dengan singkat, tim akan membalas di nomor ini pada jam kerja 🙏`, tim: true },
];

// Tautan aplikasi tidak ditulis sebagai teks biasa (mudah disalin lalu dipalsukan): dikirim sebagai TOMBOL resmi
// "Buka aplikasi RASA" yang alamatnya tidak bisa diubah orang lain.
function isiPesan(ke: string, teks: string) {
  const i = teks.indexOf(APP);
  if (i < 0) return { messaging_product: "whatsapp", to: ke, type: "text", text: { body: teks, preview_url: false } };
  let j = i; while (j < teks.length && !/\s/.test(teks[j])) j++;
  const url = teks.slice(i, j), badan = (teks.slice(0, i).replace(/[:\s]*$/, "") + teks.slice(j)).trim();
  return { messaging_product: "whatsapp", to: ke, type: "interactive", interactive: { type: "cta_url",
    body: { text: (badan || "Silakan buka aplikasi RASA.").slice(0, 1024) },
    footer: { text: "🔒 Tautan resmi RASA hanya lewat tombol ini" },
    action: { name: "cta_url", parameters: { display_text: "Buka aplikasi RASA", url } } } };
}
async function balas(k: any, ke: string, teks: string) {
  const r = await fetch(`https://graph.facebook.com/v21.0/${k.phone_id}/messages`, {
    method: "POST", headers: { Authorization: `Bearer ${k.token}`, "Content-Type": "application/json" },
    body: JSON.stringify(isiPesan(ke, teks)),
  });
  let j = await r.json().catch(() => ({}));
  if (!r.ok && teks.includes(APP)) { // tombol gagal: kirim sebagai teks biasa agar warga tetap terlayani
    const r2 = await fetch(`https://graph.facebook.com/v21.0/${k.phone_id}/messages`, { method: "POST", headers: { Authorization: `Bearer ${k.token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", to: ke, type: "text", text: { body: teks, preview_url: false } }) });
    j = await r2.json().catch(() => ({}));
    if (!r2.ok) throw new Error(JSON.stringify(j?.error || j).slice(0, 300));
    return j?.messages?.[0]?.id as string | undefined;
  }
  if (!r.ok) throw new Error(JSON.stringify(j?.error || j).slice(0, 300));
  return j?.messages?.[0]?.id as string | undefined;
}

// ---- penerusan kabar duka ke WA pribadi master ----
// Gratis hanya bila master chat ke WA ASRI dalam 24 jam terakhir (aturan Meta). Bila belum, kabar disimpan (antri)
// dan dikirim begitu master mengirim pesan apa saja ke WA ASRI.
const ke62 = (h: string) => String(h || "").replace(/\D/g, "").replace(/^0/, "62");
async function nomorMaster(): Promise<string[]> {
  const { data } = await db.from("profiles").select("hp").eq("role", "master");
  return [...new Set((data || []).map((x: any) => ke62(x.hp)).filter(Boolean))];
}
async function jendelaBuka(hp: string) {
  const { data } = await db.from("wa_pesan").select("created_at").eq("hp", hp).eq("arah", "masuk").order("created_at", { ascending: false }).limit(1).maybeSingle();
  return !!data && Date.now() - new Date(data.created_at).getTime() < 24 * 36e5 - 10 * 6e4;
}
async function teruskanKeMaster(k: any, teks: string) {
  for (const hp of await nomorMaster()) {
    if (await jendelaBuka(hp)) {
      try { const id = await balas(k, hp, teks); await db.from("wa_pesan").insert({ arah: "keluar", hp, teks, wamid: id || null, topik: "teruskan_duka" }); continue; } catch (_) { /* gagal: simpan antri */ }
    }
    await db.from("wa_pesan").insert({ arah: "keluar", hp, teks, topik: "teruskan_duka", status: "antri" });
  }
}
async function kirimAntri(k: any, hp: string) {
  const { data } = await db.from("wa_pesan").select("id,teks").eq("hp", hp).eq("status", "antri").order("created_at");
  for (const r of data || []) {
    try { const id = await balas(k, hp, r.teks); await db.from("wa_pesan").update({ status: "terkirim", wamid: id || null }).eq("id", r.id); } catch (_) { break; }
  }
  return (data || []).length;
}

// ---- kabar duka: ASRI bertanya sampai data lengkap, lalu membuat kabar duka di RASA & memanggil master ----
const KECM: Record<string, string[]> = { "Binjai Barat": ["Bandar Senembah", "Limau Mungkur", "Limau Sundai", "Paya Roba", "Suka Maju", "Suka Ramai"], "Binjai Kota": ["Berngam", "Binjai", "Kartini", "Pekan Binjai", "Satria", "Setia", "Tangsi"], "Binjai Selatan": ["Bhakti Karya", "Binjai Estate", "Pujidadi", "Rambung Barat", "Rambung Dalam", "Rambung Timur", "Tanah Merah", "Tanah Seribu"], "Binjai Timur": ["Dataran Tinggi", "Mencirim", "Sumber Karya", "Sumber Mulyorejo", "Tanah Tinggi", "Timbang Langkat", "Tunggurono"], "Binjai Utara": ["Cengkeh Turi", "Damai", "Jati Karya", "Jati Makmur", "Jati Negara", "Jati Utomo", "Kebun Lada", "Nangka", "Pahlawan"] };
function cariWilayah(teks: string): { kec?: string; kel?: string } {
  const n = norm(teks);
  let kec: string | undefined;
  for (const k of Object.keys(KECM)) if (n.includes(" " + k.toLowerCase() + " ") || n.includes(" kec " + k.toLowerCase().replace("binjai ", "") + " ") || n.includes(" kecamatan " + k.toLowerCase().replace("binjai ", "") + " ")) kec = k;
  const cocok: [string, string][] = [];
  for (const [k, kels] of Object.entries(KECM)) for (const l of kels) {
    const ll = l.toLowerCase();
    if (ll === "binjai" ? /( kel| kelurahan) binjai /.test(n) : n.includes(" " + ll + " ")) cocok.push([k, l]);
  }
  const pilih = cocok.sort((a, b) => b[1].length - a[1].length).find((c) => !kec || c[0] === kec);
  return pilih ? { kec: pilih[0], kel: pilih[1] } : { kec };
}
const TANYA_DUKA: Record<number, string> = {
  1: "Agar Bapak Arridhan Pranoto dan Tim Rumah Aspirasi bisa segera datang, mohon jawab 4 pertanyaan singkat 🙏\n\n*1/4* Siapa *nama almarhum/almarhumah*?",
  2: "*2/4* Di mana *alamat rumah duka*? Sebutkan jalan/gang dan *kelurahannya*.",
  21: "Mohon maaf, rumah duka berada di *kelurahan* apa? (contoh: Kel. Setia)",
  3: "*3/4* Kapan dan di mana *dimakamkan*? (contoh: hari ini ba'da Zuhur di TPU Jl. Gunung Bendahara)",
  4: "*4/4* Siapa *nama Bapak/Ibu* dan apa *hubungannya* dengan almarhum/ah? (contoh: Budi, anak)",
};
async function kirimTanya(k: any, wa: string, teks: string, topik: string) {
  try { const id = await balas(k, wa, teks); await db.from("wa_pesan").insert({ arah: "keluar", hp: wa, teks, wamid: id || null, topik }); } catch (e) {
    await db.from("wa_konfig").update({ terakhir_galat: `${new Date().toISOString()} ${String((e as Error).message)}` }).eq("id", 1);
  }
}
async function dukaSelesai(k: any, wa: string, nama: string | null, d: any) {
  const { data: pf } = await db.from("profiles").select("id").eq("hp", lokal(wa)).maybeSingle();
  const { data: mu } = await db.from("profiles").select("id").eq("master_utama", true).maybeSingle();
  const hari = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  const isi = [`Kabar dari: WA ASRI — ${nama || "-"} (${lokal(wa)})`, `Pelapor: ${d.pelapor || "-"}`, `Pemakaman: ${d.makam || "-"}`, d.awal ? `Pesan pertama: "${String(d.awal).slice(0, 300)}"` : ""].filter(Boolean).join("\n");
  const { data: p, error } = await db.from("proposal").insert({ pengaju_id: pf?.id || mu?.id, jenis: "kemalangan", lembaga: d.nama, judul: "Duka cita: " + d.nama, isi, manfaat: "pribadi",
    kecamatan: d.kec || "Belum jelas", kelurahan: d.kel || null, alamat: d.alamat || null, tgl_acara: hari, waktu_acara: d.makam || null,
    kontak_nama: d.pelapor || nama || null, kontak_hp: lokal(wa), langsung: false }).select("id,kode").single();
  if (error || !p) { await db.from("wa_konfig").update({ terakhir_galat: `${new Date().toISOString()} kabar duka gagal dicatat: ${error?.message}` }).eq("id", 1); return; }
  await db.from("wa_duka").update({ langkah: 9, proposal_id: p.id }).eq("hp", wa);
  try { await db.rpc("panggilan_buka", { p_jenis: "duka", p_ref: String(p.id), p_judul: "🕊️ Kabar duka · putuskan bantuan", p_isi: `${d.nama} · ${[d.kel, d.kec].filter(Boolean).join(", ")} · makam: ${d.makam || "-"}`, p_url: `./#pro-${p.id}` }); } catch (_) {}
  // bonus gratis: bila master sedang tersambung dengan ASRI (chat dalam 24 jam), ringkasan juga masuk ke WA pribadinya
  const ringkas = `🕊️ *KABAR DUKA LENGKAP* (${p.kode})\nAlmarhum/ah: *${d.nama}*\nRumah duka: ${d.alamat || "-"}${d.kel ? ", Kel. " + d.kel : ""}${d.kec ? ", Kec. " + d.kec : ""}\nPemakaman: ${d.makam || "-"}\nPelapor: ${d.pelapor || "-"} (${lokal(wa)})\n\nPutuskan karangan bunga / santunan di RASA: ${APP}#pro-${p.id}`;
  for (const hp of await nomorMaster()) if (await jendelaBuka(hp)) { try { await balas(k, hp, ringkas); } catch (_) {} }
  await kirimTanya(k, wa, `Terima kasih, data sudah lengkap 🙏\nKabar duka almarhum/ah *${d.nama}* sudah kami sampaikan langsung kepada Bapak Arridhan Pranoto. Tim Rumah Aspirasi akan menghubungi nomor ini.\n\nSemoga almarhum/ah husnul khatimah dan keluarga diberi ketabahan.`, "duka_selesai");
}
async function lanjutDuka(k: any, wa: string, nama: string | null, teks: string, m: any): Promise<boolean> {
  const { data: st } = await db.from("wa_duka").select("*").eq("hp", wa).maybeSingle();
  if (!st || st.langkah >= 9 || Date.now() - new Date(st.mulai).getTime() > 12 * 36e5) return false;
  if (m.type !== "text") return true; // foto/stiker di tengah tanya-jawab: diam, tunggu jawaban teks
  const t = teks.trim(), d = st.data || {};
  if (/^(batal|stop|tidak jadi)$/i.test(t)) { await db.from("wa_duka").update({ langkah: 9 }).eq("hp", wa); await kirimTanya(k, wa, "Baik, dibatalkan. Bila perlu, ketik pesan kapan saja 🙏", "duka_batal"); return true; }
  let next = st.langkah;
  if (st.langkah === 1) { d.nama = t.slice(0, 120); next = 2; }
  else if (st.langkah === 2 || st.langkah === 21) {
    d.alamat = st.langkah === 2 ? t.slice(0, 300) : (d.alamat || "");
    const w = cariWilayah(st.langkah === 21 ? t : t);
    if (w.kel) { d.kel = w.kel; d.kec = w.kec; } else if (w.kec) d.kec = w.kec;
    if (st.langkah === 21 && !w.kel) d.kel_ketik = t.slice(0, 60);
    next = (!d.kel && st.langkah === 2) ? 21 : 3;
  }
  else if (st.langkah === 3) { d.makam = t.slice(0, 200); next = 4; }
  else if (st.langkah === 4) { d.pelapor = t.slice(0, 120); next = 9; }
  await db.from("wa_duka").update({ langkah: next, data: d }).eq("hp", wa);
  if (next === 9) await dukaSelesai(k, wa, nama, d); else await kirimTanya(k, wa, TANYA_DUKA[next], "duka_tanya");
  return true;
}

// ---- lapor lewat WA: hanya akun RASA yang KTP-nya sudah terverifikasi; wajib foto + bagikan lokasi ----
const JLAPOR: { k: string; kat: string; jenis: string; n: string }[] = [
  { k: "lampu", kat: "lampu", jenis: "Lampu mati", n: "Lampu jalan mati" },
  { k: "jalan", kat: "lingkungan", jenis: "Jalan gang / lingkungan rusak", n: "Jalan rusak" },
  { k: "banjir", kat: "lingkungan", jenis: "Drainase / parit lingkungan", n: "Banjir / parit tersumbat" },
  { k: "sampah", kat: "lingkungan", jenis: "Sampah tidak diangkut", n: "Sampah tidak diangkut" },
];
const dinasUntuk = (kat: string, j: string) => kat === "lampu" ? "Dinas Perkim" : /besar|utama/i.test(j) ? "Dinas PUPR" : /sampah|tps|cemar/i.test(j) ? "Dinas Lingkungan Hidup" : "Dinas Perkim";
async function tombol(k: any, wa: string, teks: string, btn: [string, string][], topik: string) {
  const r = await fetch(`https://graph.facebook.com/v21.0/${k.phone_id}/messages`, { method: "POST", headers: { Authorization: `Bearer ${k.token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", to: wa, type: "interactive", interactive: { type: "button", body: { text: teks.slice(0, 1024) },
      action: { buttons: btn.map(([id, title]) => ({ type: "reply", reply: { id, title } })) } } }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { await kirimTanya(k, wa, teks + "\n\nBalas *kirim* atau *batal*.", topik); return; }
  await db.from("wa_pesan").insert({ arah: "keluar", hp: wa, teks, wamid: j?.messages?.[0]?.id || null, topik });
}
async function ambilMedia(k: any, id: string, uid: string, i: number) {
  const meta = await (await fetch(`https://graph.facebook.com/v21.0/${id}`, { headers: { Authorization: `Bearer ${k.token}` } })).json();
  if (!meta?.url) return null;
  const bin = new Uint8Array(await (await fetch(meta.url, { headers: { Authorization: `Bearer ${k.token}` } })).arrayBuffer());
  const path = `${uid}/wa/${Date.now()}_${i}.jpg`;
  const { error } = await db.storage.from("foto").upload(path, bin, { contentType: meta.mime_type || "image/jpeg" });
  return error ? null : path;
}
async function mulaiLapor(k: any, wa: string, ft: Fitur) {
  const { data: pf } = await db.from("profiles").select("id,nama,role,status,ktp_path").eq("hp", lokal(wa)).maybeSingle();
  if (!pf || pf.role !== "warga" || pf.status !== "aktif" || !pf.ktp_path) {
    await kirimTanya(k, wa, `Untuk melapor lewat WhatsApp, nomor ini harus sudah terdaftar di aplikasi RASA dan *KTP-nya sudah diverifikasi* oleh Tim Rumah Aspirasi. Ini agar setiap laporan jelas pelapor dan titik lokasinya.\n\nKetik *daftar* untuk mendapatkan tautan pendaftaran khusus nomor Anda, atau buka aplikasi lewat tombol di bawah: ${APP}`, "lapor_tolak");
    return;
  }
  const { count } = await db.from("laporan").select("id", { count: "exact", head: true }).eq("pelapor_id", pf.id).eq("via_wa", true).gte("created_at", new Date(Date.now() - 24 * 36e5).toISOString());
  if ((count || 0) >= 3) { await kirimTanya(k, wa, "Mohon maaf, batas laporan lewat WhatsApp adalah *3 laporan per hari*. Silakan lanjutkan besok, atau melapor lewat aplikasi RASA.", "lapor_batas"); return; }
  const pil = JLAPOR.filter((x) => ft[x.kat] === "aktif");
  if (!pil.length) { await kirimTanya(k, wa, "Mohon maaf, layanan laporan sedang belum dibuka.", "lapor_tutup"); return; }
  await db.from("wa_lapor").upsert({ hp: wa, pelapor: pf.id, langkah: 1, data: { pil: pil.map((x) => x.k), foto: [] }, aktif_at: new Date().toISOString() });
  await kirimTanya(k, wa, `Halo ${pf.nama?.split(" ")[0] || ""} 🙏 Laporan apa yang ingin disampaikan? Balas dengan angka:\n${pil.map((x, i) => `${i + 1}. ${x.n}`).join("\n")}\n\n_Ketik *batal* kapan saja untuk membatalkan._`, "lapor_tanya");
}
async function lanjutLapor(k: any, wa: string, teks: string, m: any): Promise<boolean> {
  const { data: st } = await db.from("wa_lapor").select("*").eq("hp", wa).maybeSingle();
  if (!st || st.langkah >= 9) return false;
  if (Date.now() - new Date(st.aktif_at).getTime() > 30 * 6e4) { await db.from("wa_lapor").update({ langkah: 9 }).eq("hp", wa); return false; }
  const d = st.data || {}, t = teks.trim(), bid = m.interactive?.button_reply?.id;
  const simpan = async (langkah: number) => { await db.from("wa_lapor").update({ langkah, data: d, aktif_at: new Date().toISOString() }).eq("hp", wa); };
  if (/^(batal|stop|tidak jadi)$/i.test(t) || bid === "lapor_batal") { await db.from("wa_lapor").update({ langkah: 9 }).eq("hp", wa); await kirimTanya(k, wa, "Baik, laporan dibatalkan 🙏", "lapor_batal"); return true; }
  if (st.langkah === 1) {
    const n = Number((t.match(/^\d/) || [])[0]), k2 = d.pil?.[n - 1];
    if (!k2) { await kirimTanya(k, wa, "Mohon balas dengan *angka* sesuai pilihan di atas 🙏", "lapor_tanya"); return true; }
    d.jenis = k2; await simpan(2);
    await kirimTanya(k, wa, "📷 Kirim *foto* kondisinya (boleh sampai 3 foto).", "lapor_tanya"); return true;
  }
  if (st.langkah === 2 || st.langkah === 3) {
    if (m.type === "image" && m.image?.id) {
      if ((d.foto || []).length < 3) d.foto = [...(d.foto || []), m.image.id];
      if (st.langkah === 2) { await simpan(3); await kirimTanya(k, wa, "Foto diterima ✅\n📍 Sekarang *bagikan lokasi*-nya: ketuk 📎 (lampiran) → *Lokasi* → *Kirim lokasi Anda saat ini*.\n_Lokasi harus dikirim dari WA, tidak bisa diketik, agar titiknya tepat._", "lapor_tanya"); }
      else await simpan(3);
      return true;
    }
    if (st.langkah === 3 && m.type === "location" && m.location) {
      d.lat = m.location.latitude; d.lng = m.location.longitude; d.alamat = [m.location.name, m.location.address].filter(Boolean).join(", ");
      await simpan(4); await kirimTanya(k, wa, "Lokasi diterima ✅\n✍️ Terakhir, tulis *keterangan singkat* (contoh: 3 tiang mati di depan masjid, gang Melati).", "lapor_tanya"); return true;
    }
    await kirimTanya(k, wa, st.langkah === 2 ? "Mohon kirim *foto* kondisinya dulu 📷" : "Mohon *bagikan lokasi* lewat 📎 → *Lokasi* 📍 (tidak bisa diketik).", "lapor_tanya"); return true;
  }
  if (st.langkah === 4) {
    if (m.type !== "text" || t.length < 5) { await kirimTanya(k, wa, "Mohon tulis keterangan singkat dengan kata-kata ✍️", "lapor_tanya"); return true; }
    d.ket = t.slice(0, 1000); await simpan(5);
    const j = JLAPOR.find((x) => x.k === d.jenis)!;
    await tombol(k, wa, `📋 *Ringkasan laporan*\nJenis: ${j.n}\nFoto: ${(d.foto || []).length}\nLokasi: ${d.alamat || `titik ${(+d.lat).toFixed(5)}, ${(+d.lng).toFixed(5)}`}\nKeterangan: ${d.ket}\n\nKirim laporan ini?`, [["lapor_kirim", "✅ Kirim"], ["lapor_batal", "❌ Batal"]], "lapor_tanya");
    return true;
  }
  if (st.langkah === 5) {
    if (!(bid === "lapor_kirim" || /^(kirim|ya|iya|ok)$/i.test(t))) { await kirimTanya(k, wa, "Ketuk *✅ Kirim* untuk mengirim, atau *❌ Batal*.", "lapor_tanya"); return true; }
    await db.from("wa_lapor").update({ langkah: 9 }).eq("hp", wa);
    const j = JLAPOR.find((x) => x.k === d.jenis)!, foto: string[] = [];
    for (const [i, id] of (d.foto || []).entries()) { try { const p = await ambilMedia(k, id, st.pelapor, i); if (p) foto.push(p); } catch (_) {} }
    const { data: l, error } = await db.from("laporan").insert({ pelapor_id: st.pelapor, kategori: j.kat, jenis: j.jenis, judul: j.jenis, isi: d.ket,
      alamat: d.alamat || `Titik lokasi dari WhatsApp (${(+d.lat).toFixed(5)}, ${(+d.lng).toFixed(5)})`, lat: d.lat, lng: d.lng, foto, dinas: dinasUntuk(j.kat, j.jenis), rahasia: false, via_wa: true }).select("id,kode").single();
    if (error || !l) {
      await db.from("wa_konfig").update({ terakhir_galat: `${new Date().toISOString()} laporan WA gagal dicatat: ${error?.message}` }).eq("id", 1);
      await kirimTanya(k, wa, "Mohon maaf, laporan gagal tersimpan. Silakan coba lagi nanti atau lewat aplikasi RASA 🙏", "lapor_gagal"); return true;
    }
    await kirimTanya(k, wa, `✅ Laporan terkirim. Kode tiket Anda: *${l.kode}*\nTim Rumah Aspirasi akan memeriksa lalu meneruskannya ke ${dinasUntuk(j.kat, j.jenis)}. Untuk cek perkembangan, cukup ketik kodenya di sini kapan saja.`, "lapor_selesai");
    return true;
  }
  return false;
}

// ---- daftar lewat WA: tautan pendaftaran khusus nomor ini (sekali pakai, 24 jam); KTP diunggah di halaman RASA ----
async function kirimLinkDaftar(k: any, wa: string) {
  const hp = lokal(wa);
  const { data: pf } = await db.from("profiles").select("id").eq("hp", hp).maybeSingle();
  const { data: fs } = await db.from("pengaturan").select("nilai").eq("kunci", "fitur").maybeSingle();
  if (!pf && ((fs?.nilai as any)?.daftar || "aktif") !== "aktif") { await kirimTanya(k, wa, "Mohon maaf, pendaftaran akun RASA sedang ditutup sementara 🙏", "daftar_tutup"); return; }
  if (pf) { await kirimTanya(k, wa, `Nomor ini *sudah terdaftar* di RASA 🙏 Silakan masuk dengan nomor ini dan PIN Anda. Lupa PIN? Pilih "Lupa PIN" di halaman masuk.\n\n${APP}`, "daftar_sudah"); return; }
  const { data: ada } = await db.from("wa_daftar").select("token").eq("hp", hp).is("dipakai_at", null).gt("kedaluwarsa", new Date(Date.now() + 2 * 36e5).toISOString()).order("dibuat", { ascending: false }).limit(1).maybeSingle();
  let token = ada?.token;
  if (!token) {
    token = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
    await db.from("wa_daftar").insert({ token, hp });
  }
  await kirimTanya(k, wa, `Silakan daftar di aplikasi RASA lewat tombol di bawah 🙏\n\n🔒 Tautan ini *khusus untuk nomor Anda*, berlaku 24 jam dan hanya sekali pakai. *Jangan diteruskan* ke orang lain.\n📷 Foto KTP cukup diunggah di halaman pendaftaran itu. *Jangan kirim foto KTP lewat chat WhatsApp.*\n\nSetelah KTP diverifikasi tim, Bapak/Ibu bisa melapor langsung dari WA dengan mengetik *lapor*.\n\n${APP}#daftar-${token}`, "daftar_link");
}

async function cekTiket(kode: string, wa: string) {
  const hp = lokal(wa);
  const { data: l } = await db.from("laporan").select("kode,status,judul,dinas,pelapor:profiles!laporan_pelapor_id_fkey(hp)").eq("kode", kode).maybeSingle();
  if (l) {
    const pemilik = (l as any).pelapor?.hp?.replace(/\D/g, "");
    if (pemilik !== hp) return `Tiket ${kode} ditemukan, tetapi tidak terdaftar atas nomor WhatsApp ini. Demi keamanan data, cek statusnya di aplikasi RASA menu "Laporan saya": ${APP}`;
    return `Status tiket *${kode}*: *${ST[l.status] || l.status}*${l.status === "diteruskan" && l.dinas ? ` (${l.dinas})` : ""}.\nRincian lengkap ada di aplikasi RASA menu "Laporan saya".`;
  }
  const { data: a } = await db.from("ambulans").select("kode,status,pasien_hp,pemesan:profiles!ambulans_pemesan_id_fkey(hp)").eq("kode", kode).maybeSingle();
  if (a) {
    const cocok = [(a as any).pemesan?.hp, a.pasien_hp].some((x) => String(x || "").replace(/\D/g, "") === hp);
    if (!cocok) return `Tiket ${kode} tidak terdaftar atas nomor WhatsApp ini. Cek di aplikasi RASA: ${APP}`;
    return `Status ambulans *${kode}*: *${ST[a.status] || a.status}*.`;
  }
  return `Kode ${kode} tidak ditemukan. Pastikan penulisannya sama seperti di aplikasi (mis. DK-0012).`;
}

async function hmacOk(secret: string, raw: string, sig: string | null) {
  if (!sig) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(raw)));
  return "sha256=" + [...mac].map((b) => b.toString(16).padStart(2, "0")).join("") === sig;
}

Deno.serve(async (req) => {
  const { data: k } = await db.from("wa_konfig").select("*").eq("id", 1).single();
  const url = new URL(req.url);
  if (req.method === "GET") {
    const ok = url.searchParams.get("hub.mode") === "subscribe" && url.searchParams.get("hub.verify_token") === k?.verify_token;
    return ok ? new Response(url.searchParams.get("hub.challenge") || "") : new Response("forbidden", { status: 403 });
  }
  if (req.method !== "POST") return new Response("ok");
  const raw = await req.text();
  if (k?.app_secret && !(await hmacOk(k.app_secret, raw, req.headers.get("x-hub-signature-256")))) return new Response("bad signature", { status: 401 });
  let body: any = {};
  try { body = JSON.parse(raw); } catch { return new Response("ok"); }
  const val = body?.entry?.[0]?.changes?.[0]?.value;
  // status pengiriman dari Meta: catat bila gagal, supaya terlihat di pengaturan WhatsApp otomatis
  for (const st of val?.statuses || []) {
    if (st.status === "failed") {
      const e = st.errors?.[0] || {};
      await db.from("wa_konfig").update({ terakhir_galat: `${new Date().toISOString()} GAGAL TERKIRIM ke ${st.recipient_id}: ${e.code || ""} ${e.title || ""} ${e.error_data?.details || e.message || ""}`.trim() }).eq("id", 1);
    }
  }
  const msgs = val?.messages || [];
  for (const m of msgs) {
    const wa = String(m.from || ""), nama = val?.contacts?.[0]?.profile?.name || null;
    const teks = m.type === "text" ? String(m.text?.body || "") : m.type === "interactive" ? String(m.interactive?.button_reply?.title || m.interactive?.list_reply?.title || "") : `[${m.type}]`;
    const { error: dup } = await db.from("wa_pesan").insert({ arah: "masuk", hp: wa, nama, teks, wamid: m.id });
    if (dup) continue; // pesan sama dikirim ulang oleh Meta
    await db.from("wa_konfig").update({ terakhir_masuk: new Date().toISOString() }).eq("id", 1);
    // sedang ditangani petugas tim: ASRI diam, notifikasi hanya ke petugas itu
    const { data: pg } = await db.from("wa_percakapan").select("petugas,aktif_at").eq("hp", wa).maybeSingle();
    if (pg?.petugas && Date.now() - new Date(pg.aktif_at).getTime() < 48 * 36e5) {
      try { await db.rpc("push_kirim", { p_judul: `💬 ${nama || lokal(wa)}`, p_isi: teks.slice(0, 140), p_url: "./#wa", p_peran: ["admin", "master"], p_kecuali: null, p_hanya: pg.petugas }); } catch (_) {}
      continue;
    }
    if (!k?.aktif || !k?.token || !k?.phone_id) continue;

    // pesan dari WA pribadi master: kirim kabar duka yang tertunda; kata "aktif" hanya membuka jalur penerusan
    if ((await nomorMaster()).includes(wa)) {
      const n = await kirimAntri(k, wa);
      if (m.interactive?.button_reply?.id === "master_aktif") continue; // tombol "Tetap sambungkan": cukup memperpanjang 24 jam, tidak dibalas
      if (norm(teks).trim() === "aktif") {
        const sampai = new Date(Date.now() + 24 * 36e5).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", weekday: "long", hour: "2-digit", minute: "2-digit" });
        if (!n) { try { const id = await balas(k, wa, `✅ Siap, Pak. Sampai ${sampai} WIB, ringkasan kabar duka yang sudah lengkap juga saya kirim ke WA ini.\nTanpa itu pun, kabar duka tetap masuk ke aplikasi RASA dengan layar dering.`); await db.from("wa_pesan").insert({ arah: "keluar", hp: wa, teks: "✅ penerusan kabar duka aktif", wamid: id || null, topik: "teruskan_duka" }); } catch (_) {} }
        continue;
      }
    }

    // admin & tim bukan warga: koordinasi lewat kanal di aplikasi RASA atau WA pribadi, bukan lewat ASRI
    {
      const { data: pf } = await db.from("profiles").select("nama,role").eq("hp", lokal(wa)).maybeSingle();
      if (pf && ["admin", "relawan", "sopir"].includes(pf.role)) {
        const { count } = await db.from("wa_pesan").select("id", { count: "exact", head: true }).eq("hp", wa).eq("arah", "keluar").eq("topik", "arah_tim").gte("created_at", new Date(Date.now() - 24 * 36e5).toISOString());
        if (!count) {
          const t2 = `Halo ${pf.nama?.split(" ")[0] || ""} 🙏 WA ASRI khusus untuk melayani warga.\nUntuk koordinasi tim, gunakan menu *📋 Perintah & tugas* di aplikasi RASA (ada obrolan di setiap tugas), atau hubungi langsung lewat *WA pribadi* masing-masing.\nUntuk keperluan pribadi, gunakan menu *Lapor / urus untuk diri saya sendiri* di RASA.`;
          try { const id = await balas(k, wa, t2); await db.from("wa_pesan").insert({ arah: "keluar", hp: wa, teks: t2, wamid: id || null, topik: "arah_tim" }); } catch (_) {}
        }
        continue;
      }
    }

    // kabar duka: tanya-jawab sampai lengkap (tanpa perlu master menekan apa pun)
    if (await lanjutDuka(k, wa, nama, teks, m)) continue;
    if (await lanjutLapor(k, wa, teks, m)) continue;
    if (k.teruskan_duka !== false && m.type === "text" && ada(norm(teks), TOPIK.find((x) => x.k === "duka")!.w)) {
      await db.from("wa_duka").upsert({ hp: wa, langkah: 1, data: { awal: teks.slice(0, 500) }, mulai: new Date().toISOString(), proposal_id: null });
      await kirimTanya(k, wa, "Innalillahi wa inna ilaihi raji'un. Turut berduka cita yang sedalam-dalamnya 🤲\n\n" + TANYA_DUKA[1], "duka");
      try { await db.rpc("push_kirim", { p_judul: "🕊️ Kabar duka masuk lewat WA", p_isi: `${nama || lokal(wa)}: ${teks.slice(0, 120)} · ASRI sedang melengkapi data`, p_url: "./#wa", p_peran: ["admin", "master"], p_kecuali: null, p_hanya: null }); } catch (_) {}
      continue;
    }

    const ft = await fiturUntuk(wa), mn = menuDari(ft), MENU = mn.teks;
    if (m.type === "text" && /^\s*((saya |aku )?(mau|ingin) )?lapor(an)?\s*$/i.test(teks)) { await mulaiLapor(k, wa, ft); continue; }
    if (m.type === "text" && /(^|\s)daftar(\s|$|[.!?])/i.test(teks) && teks.trim().split(/\s+/).length <= 8) { await kirimLinkDaftar(k, wa); continue; }
    const t = norm(teks), angkaN = teks.trim().match(/^(\d{1,2})\b/)?.[1], pilihan = angkaN ? mn.nomor[Number(angkaN) - 1] : undefined, angka = pilihan ? angkaN : undefined;
    const kode = teks.toUpperCase().match(/\b([A-Z]{2,3})\s?-\s?(\d{3,6})\b/);
    const mode = k.mode || "hemat", hemat = mode !== "otomatis";
    const sejak = (jam: number) => new Date(Date.now() - jam * 36e5).toISOString();
    const pernah = async (topik: string, jam: number) => {
      const { count } = await db.from("wa_pesan").select("id", { count: "exact", head: true }).eq("hp", wa).eq("arah", "keluar").in("status", ["terkirim", "menunggu"]).eq("topik", topik).gte("created_at", sejak(jam));
      return !!count;
    };
    const kata = t.trim();
    // pesan remeh: tidak dibalas sama sekali (hemat jatah)
    const remeh = m.type === "sticker" || m.type === "reaction" || kata === "" ||
      REMEH.includes(kata) || (kata.split(" ").length <= 3 && kata.split(" ").every((w) => REMEH.includes(w)));
    const salamSaja = kata !== "" && kata.split(" ").length <= 4 && kata.split(" ").every((w) => SALAM.includes(w));

    let jawab = "", topik = "menu", keTim = false;
    if (hemat && remeh) { jawab = ""; topik = "remeh"; }
    else if (kode) { jawab = await cekTiket(`${kode[1]}-${kode[2]}`, wa); topik = "status"; }
    else if (pilihan === "status") { jawab = "Silakan ketik kode tiketnya, misalnya *DK-0012*. Kode ada di aplikasi RASA menu \"Laporan saya\"."; topik = "status"; }
    else if (salamSaja) { topik = "menu"; jawab = hemat && (await pernah("menu", 24 * 7)) ? "" : MENU; }
    else {
      const hilang = ada(t, [" hilang", " kehilangan", " hilangnya"]);
      const khusus = !angka && hilang ? (ada(t, [" ktp", " e ktp", " kartu tanda"]) ? "ktp_hilang" : ada(t, [" kk ", " kartu keluarga"]) ? "kk_hilang" : "") : "";
      const tp = khusus ? TOPIK.find((x) => x.k === khusus) : TOPIK.find((x) => (pilihan && x.k === pilihan) || (!angka && ada(t, x.w)));
      const fk = tp ? (tp.k.startsWith("ktp_") || tp.k.startsWith("kk_") ? "dukcapil" : tp.k) : "";
      if (tp && FNAMA[fk] && ft[fk] !== "aktif") {
        // fitur belum dibuka di RASA: jangan menawarkan layanan yang belum ada
        topik = "fitur_" + fk;
        const nTim = mn.nomor.indexOf("tim") + 1;
        jawab = hemat && (await pernah(topik, 24)) ? "" : ft[fk] === "segera"
          ? `Layanan *${FNAMA[fk]}* segera hadir di aplikasi RASA 🙏\nSementara ini, balas *${nTim}* bila ingin dibantu langsung oleh Tim Rumah Aspirasi.`
          : `Mohon maaf, layanan *${FNAMA[fk]}* belum tersedia untuk Bapak/Ibu saat ini.\nBalas *${nTim}* bila ingin dibantu langsung oleh Tim Rumah Aspirasi.`;
      } else if (tp) {
        topik = tp.k; keTim = !!tp.tim;
        // jawaban yang sama tidak diulang dalam 24 jam
        jawab = hemat && (await pernah(tp.k, 24)) ? "" : tp.r;
      } else if (m.type !== "text") { keTim = true; topik = "berkas"; jawab = hemat && (await pernah("berkas", 24)) ? "" : "Terima kasih, berkasnya sudah kami terima dan diteruskan ke Tim Rumah Aspirasi 🙏"; }
      else if (!(await pernah("menu", 24 * 7))) { jawab = MENU; topik = "menu"; keTim = true; }
      else { keTim = true; topik = "tim"; jawab = ""; } // tidak dipahami ASRI: tim yang membalas dari Kotak masuk WA
    }
    if (keTim) {
      try {
        await db.rpc("push_kirim", { p_judul: topik === "duka" ? "🕊️ Kabar duka lewat WA" : "📱 WA RASA perlu dibalas", p_isi: `${nama || lokal(wa)}: ${teks.slice(0, 120)}`, p_url: "./#wa", p_peran: ["admin", "master"], p_kecuali: null, p_hanya: null });
      } catch (_) { /* notifikasi gagal tidak menghentikan balasan */ }
      // warga menunggu manusia: dering ulang di aplikasi tim sampai ada yang mengambil alih / membalas
      if (topik === "tim") {
        try { await db.rpc("panggilan_buka", { p_jenis: "wa", p_ref: wa, p_judul: topik === "duka" ? "🕊️ Kabar duka belum ditanggapi" : "💬 Warga ingin bicara dengan tim", p_isi: `${nama || lokal(wa)}: ${teks.slice(0, 100)}`, p_url: `./#wap-${wa}` }); } catch (_) {}
      }
    }
    if (!jawab) continue;
    // perlu persetujuan: mode "setuju", atau jatah bulan ini hampir habis
    const { data: pakai } = await db.rpc("wa_jatah_bulan");
    const batas = k.batas_bulan || 1000;
    if (mode === "setuju" || (pakai ?? 0) >= batas - 50) {
      await db.from("wa_pesan").insert({ arah: "keluar", hp: wa, teks: jawab, topik, status: "menunggu" });
      try { await db.rpc("push_kirim", { p_judul: "✋ Balasan ASRI menunggu persetujuan", p_isi: `${nama || lokal(wa)}: ${teks.slice(0, 100)}`, p_url: "./#wa", p_peran: ["admin", "master"], p_kecuali: null, p_hanya: null }); } catch (_) {}
      continue;
    }
    try {
      const id = await balas(k, wa, jawab);
      await db.from("wa_pesan").insert({ arah: "keluar", hp: wa, teks: jawab, wamid: id || null, topik });
    } catch (e) {
      await db.from("wa_konfig").update({ terakhir_galat: `${new Date().toISOString()} ${String((e as Error).message)}` }).eq("id", 1);
    }
  }
  return new Response("ok");
});
