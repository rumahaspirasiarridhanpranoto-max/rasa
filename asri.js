/* ============================================================
   ASRI — Asisten Rumah Aspirasi (chatbot di dalam aplikasi RASA)
   Gratis: berbasis kata kunci & menu, tanpa server/AI berbayar.
   ============================================================ */
let ASRI_LOG=[];
const kartuAsri=()=>`<div class="amb" style="background:var(--b);margin-top:12px" onclick="push(vAsri)"><div class="ic" style="color:var(--b)">💬</div><div style="flex:1"><b>Tanya ASRI</b><span>Asisten Rumah Aspirasi: tanya syarat, cara lapor, status tiket</span></div>${ic('chev')}</div>`;

const asriBisa=k=>typeof F==='function'&&F(k)==='aktif'&&(typeof bolehK!=='function'||bolehK(ME,k));
const asriBtn=(lbl,fn)=>`<button class="asri-act" onclick="${fn}">${lbl}</button>`;
const asriNorm=t=>' '+String(t||'').toLowerCase().replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ')+' ';
const asriAda=(t,ks)=>ks.some(k=>t.includes(k));

function asriDok(jenis){const v=DUK[jenis];if(!v)return '';
 return v.alasan.map(a=>`<b>${esc(jenis)} – ${esc(a)}:</b> ${v.dok(a).map(esc).join(', ')}`).join('<br>')}

const ASRI_TOPIK=[
 {k:'salam',w:[' halo ',' hai ',' hallo ',' assalamu',' salam ',' pagi ',' siang ',' sore ',' malam ',' permisi '],
  r:()=>`Halo${ME&&ME.nama?' '+esc(ME.nama.split(' ')[0]):''}, saya <b>ASRI</b> (Asisten Rumah Aspirasi). Saya bisa bantu menjelaskan syarat dokumen, cara melapor, ambulans gratis, janji temu, dan cek status tiket. Silakan ketik pertanyaan atau pilih topik di bawah.`},
 {k:'ktp',w:[' ktp',' e ktp',' ktp el',' ktpel',' kartu tanda'],
  r:()=>`Syarat urus <b>KTP-el</b> lewat Rumah Aspirasi:<br>${asriDok('KTP-el')}<br><br>Untuk <b>ubah data</b> (nama, tanggal lahir, dll.) wajib datang langsung ke Disdukcapil.`,
  a:()=>asriBisa('dukcapil')?asriBtn('Ajukan KTP-el',"push(()=>vDukcapil('KTP-el'))"):''},
 {k:'kk',w:[' kk ',' kartu keluarga',' kk nya',' pisah kk',' tambah anggota'],
  r:()=>`Syarat urus <b>Kartu Keluarga</b>:<br>${asriDok('Kartu Keluarga')}`,
  a:()=>asriBisa('dukcapil')?asriBtn('Ajukan Kartu Keluarga',"push(()=>vDukcapil('Kartu Keluarga'))"):''},
 {k:'lahir',w:[' akta lahir',' akte lahir',' kelahiran',' akta anak',' akte anak',' lahiran',' bayi'],
  r:()=>`Syarat urus <b>Akta Kelahiran</b>:<br>${asriDok('Akta Kelahiran')}`,
  a:()=>asriBisa('dukcapil')?asriBtn('Ajukan Akta Kelahiran',"push(()=>vDukcapil('Akta Kelahiran'))"):''},
 {k:'mati',w:[' akta kematian',' akte kematian',' kematian',' meninggal',' wafat',' almarhum'],
  r:()=>`Syarat urus <b>Akta Kematian</b>:<br>${asriDok('Akta Kematian')}<br><br>Turut berduka cita. 🙏`,
  a:()=>asriBisa('dukcapil')?asriBtn('Ajukan Akta Kematian',"push(()=>vDukcapil('Akta Kematian'))"):''},
 {k:'pindah',w:[' pindah',' surat pindah',' mutasi'],
  r:()=>`Syarat urus <b>Pindah</b>:<br>${asriDok('Pindah')}`,
  a:()=>asriBisa('dukcapil')?asriBtn('Ajukan Pindah',"push(()=>vDukcapil('Pindah'))"):''},
 {k:'domisili',w:[' domisili',' sk domisili',' surat keterangan tinggal'],
  r:()=>`Syarat urus <b>Surat Domisili</b>:<br>${asriDok('Domisili')}`,
  a:()=>asriBisa('dukcapil')?asriBtn('Ajukan Domisili',"push(()=>vDukcapil('Domisili'))"):''},
 {k:'dukcapil',w:[' dukcapil',' capil',' dokumen',' akta',' akte',' kependudukan'],
  r:()=>`Rumah Aspirasi membantu mengurus dokumen <b>KTP-el, Kartu Keluarga, Akta Kelahiran, Akta Kematian, Pindah, dan Domisili</b> lewat jalur resmi Disdukcapil. Kami <b>tidak mengubah</b> nama, data, atau foto. Dokumen jadi diambil di ${esc(ALAMAT_RA)}.<br><br>Ketik nama dokumennya (misalnya "KTP" atau "akta lahir") untuk melihat syaratnya.`,
  a:()=>['KTP','Kartu Keluarga','Akta lahir'].map(x=>asriBtn(x,`asriTanya('${x}')`)).join('')},
 {k:'lampu',w:[' lampu',' penerangan',' pju',' gelap'],
  r:()=>`Untuk lapor <b>lampu jalan mati</b>, siapkan:<br>1) Satu foto lampu beserta tiangnya, diambil agak jauh supaya lokasinya dikenali.<br>2) Alamat lengkap.<br>3) Titik lokasi (share lokasi).<br><br>Laporan diteruskan ke <b>Dinas Perkim</b>.`,
  a:()=>asriBisa('lampu')?asriBtn('Lapor lampu jalan',"push(()=>vLapor('lampu'))"):''},
 {k:'lingkungan',w:[' jalan',' lubang',' aspal',' drainase',' parit',' selokan',' banjir',' sampah',' tps',' got ',' gang'],
  r:()=>`Laporan <b>jalan & lingkungan</b> diteruskan sesuai jenisnya:<br>• Jalan gang & drainase lingkungan → Dinas Perkim<br>• Jalan besar & saluran utama/banjir → Dinas PUPR<br>• Sampah & TPS liar → Dinas Lingkungan Hidup<br><br>Lampirkan foto dan titik lokasinya.`,
  a:()=>asriBisa('lingkungan')?asriBtn('Lapor jalan & lingkungan',"push(()=>vLapor('lingkungan'))"):''},
 {k:'bansos',w:[' bansos',' bantuan sosial',' pkh',' bpnt',' bpjs',' kis ',' blt',' sembako'],
  r:()=>`Untuk masalah <b>bansos atau BPJS</b> (bantuan berhenti, BPJS nonaktif, dll.), buat laporan di aplikasi. Laporan diteruskan ke <b>Dinas Sosial</b>.`,
  a:()=>asriBisa('bansos')?asriBtn('Lapor bansos & BPJS',"push(()=>vLapor('bansos'))"):''},
 {k:'pelayanan',w:[' pungli',' diminta uang',' minta uang',' bayar',' dipersulit',' tidak dilayani',' kelurahan',' kecamatan',' pelayanan'],
  r:()=>`Semua layanan Rumah Aspirasi <b>GRATIS</b>. Bila Anda dipersulit, tidak dilayani, atau diminta uang di kantor pelayanan publik di Binjai, laporkan lewat menu <b>Pelayanan publik</b>. Identitas pelapor tidak ditampilkan ke instansi tanpa izin.`,
  a:()=>asriBisa('pelayanan')?asriBtn('Lapor pelayanan publik',"push(()=>vLapor('pelayanan'))"):''},
 {k:'ambulans',w:[' ambulan',' ambulance',' rumah sakit',' rs ',' pasien',' darurat',' sakit'],
  r:()=>`<b>Ambulans gratis</b> untuk warga Kota Binjai, ${F('ambulans')==='segera'?'<b>segera hadir</b> di aplikasi':'pesan langsung lewat aplikasi'}.<br>• Jangkauan terjauh setara RSUD Djoelham Binjai ke RSUP Adam Malik Medan. Di luar itu, ajukan permohonan dengan alasan/surat rujukan.<br>• Bukan untuk membawa jenazah.<br>• Siaga 24 jam, tetapi di luar jam kerja bisa ditawarkan opsi lain.<br><br>⚠️ Untuk keadaan gawat darurat, segera hubungi <b>112</b>.`,
  a:()=>asriBisa('ambulans')?asriBtn('Pesan ambulans',"push(vAmbulans)"):''},
 {k:'jenazah',w:[' jenazah',' mobil jenazah',' keranda'],
  r:()=>`Mohon maaf, ambulans Rumah Aspirasi <b>tidak untuk membawa jenazah</b>. Silakan hubungi kelurahan atau kecamatan setempat untuk layanan mobil jenazah. Turut berduka cita. 🙏`},
 {k:'status',w:[' status',' tiket',' laporan saya',' pengajuan saya',' sudah sampai',' perkembangan',' kapan selesai',' sudah diproses'],
  r:async()=>{let ls=[];try{ls=await API.laporanSaya(ME.id)}catch(e){return 'Maaf, status belum bisa dimuat. Coba lagi sebentar, atau buka menu <b>Laporan saya</b>.'}
   const ak=ls.filter(l=>!['selesai','ditolak'].includes(l.status));
   if(!ls.length)return 'Anda belum punya laporan atau pengajuan. Mau mulai sekarang? Ketik misalnya "lampu" atau "KTP".';
   const tampil=(ak.length?ak:ls).slice(0,5);
   return `${ak.length?`Anda punya <b>${ak.length}</b> pengajuan aktif:`:'Semua pengajuan Anda sudah selesai. Yang terakhir:'}<br>${tampil.map(l=>`• <b>${esc(l.kode)}</b> ${esc(l.judul)} — <i>${esc(ST[l.status]||l.status)}</i>${l.status==='diteruskan'&&l.dinas?' ('+esc(l.dinas)+')':''}`).join('<br>')}`},
  a:()=>asriBtn('Buka Laporan saya',"go('laporan')")},
 {k:'janji',w:[' janji',' ketemu',' bertemu',' jumpa',' tamu',' audiensi',' menghadap',' pak arridhan',' bapak'],
  r:()=>`<b>Janji temu dengan Bapak Arridhan Pranoto</b> diajukan lewat aplikasi:<br>• Senin–Jumat, pukul 09.00–12.00, 13.00–16.00, dan 19.30–21.30.<br>• Setiap janji 1 jam, maksimal 3 janji per hari.<br>• Jadwal bisa digeser bila Bapak ada agenda mendadak; Anda akan dikabari.`,
  a:()=>asriBisa('janji')?asriBtn('Ajukan janji temu',"push(vJanjiSaya)"):''},
 {k:'jam',w:[' jam ',' buka',' tutup',' libur',' sabtu',' minggu',' operasional'],
  r:()=>`Jam layanan Tim Rumah Aspirasi: <b>Senin–Jumat</b>, 09.00–12.00 dan 13.00–16.00 (Jumat siang mulai 14.00). Sabtu & Minggu tutup.<br><br>Laporan di aplikasi tetap bisa dikirim <b>kapan saja</b>, nanti diproses pada jam kerja.`},
 {k:'alamat',w:[' alamat',' lokasi',' dimana',' di mana',' kantor',' rumah aspirasi'],
  r:()=>`Alamat: <b>${esc(ALAMAT_RA)}</b>, Kec. Binjai Kota, Kota Binjai.`,
  a:()=>asriBtn('Buka di Google Maps',`window.open('https://www.google.com/maps/search/?api=1&query='+encodeURIComponent('Jl. Masjid Baiturrahman No. 22, Berngam, Binjai'),'_blank')`)},
 {k:'biaya',w:[' biaya',' gratis',' berapa',' tarif',' ongkos',' harga'],
  r:()=>`Semua layanan Rumah Aspirasi <b>GRATIS</b>, termasuk ambulans. Bila ada yang meminta uang atas nama Rumah Aspirasi, mohon laporkan.`},
 {k:'wa',w:[' whatsapp',' wa ',' nomor',' kontak',' hubungi',' telepon',' telpon',' admin',' manusia'],
  r:()=>`WhatsApp resmi Tim Rumah Aspirasi: <b>${waRasaFmt()}</b>. Simpan nomornya; kabar resmi hanya dari nomor ini.`,
  a:()=>tombolWa(`Halo Tim Rumah Aspirasi, saya ${ME&&ME.nama||''} ingin bertanya.`,'Chat WhatsApp resmi RASA')},
 {k:'pin',w:[' pin',' lupa',' sandi',' password',' ganti nomor',' masuk'],
  r:()=>`• <b>Ganti PIN</b>: menu Akun → Ganti PIN (perlu PIN lama).<br>• <b>Ganti nomor WhatsApp</b>: menu Akun → Ganti nomor, lalu tunggu kode OTP dari tim.<br>• <b>Lupa PIN</b>: di halaman masuk ketuk "Lupa PIN"; tim akan memastikan lewat WhatsApp lalu memberi PIN sementara.`,
  a:()=>asriBtn('Buka menu Akun',"go('akun')")},
 {k:'aturan',w:[' aturan',' sanksi',' banned',' diblokir',' laporan palsu',' hoax'],
  r:()=>`Laporan palsu bisa membuat akun diblokir, dan penyalahgunaan untuk kepentingan pribadi bisa membuat akun ditangguhkan. Baca selengkapnya di menu <b>Aturan & sanksi</b>.`,
  a:()=>asriBtn('Baca aturan',"push(vAturan)")},
 {k:'tentang',w:[' rasa',' apa ini',' aplikasi apa',' siapa',' arridhan',' dprd',' asri'],
  r:()=>`<b>RASA</b> (Rumah ASpirasi Arridhan) adalah wadah aduan dan layanan warga Kota Binjai, inisiatif Bapak Arridhan Pranoto, Anggota DPRD Kota Binjai. Setiap laporan diteruskan ke dinas yang berwenang dan bisa Anda pantau prosesnya. RASA bukan layanan resmi pemerintah, dan tidak semua masalah bisa langsung selesai.<br><br>Saya ASRI, asisten otomatis (bukan manusia).`},
 {k:'makasih',w:[' terima kasih',' makasih',' trims',' thanks',' mantap',' oke ',' ok '],
  r:()=>`Sama-sama 🙏 Semoga urusannya lancar. Ada lagi yang bisa saya bantu?`},
];

const ASRI_SARAN=['Syarat KTP','Lapor lampu jalan','Ambulans gratis','Cek status tiket','Janji temu','Chat tim'];

function asriCari(teks){const t=asriNorm(teks);let best=null,skor=0;
 for(const x of ASRI_TOPIK){const s=x.w.filter(w=>t.includes(w)).length;if(s>skor){skor=s;best=x}}
 return best}

async function asriJawab(teks){const x=asriCari(teks);
 if(!x)return {h:`Maaf, saya belum mengerti pertanyaan itu. Coba gunakan kata lain, pilih topik di bawah, atau tanyakan langsung ke Tim Rumah Aspirasi lewat WhatsApp <b>${waRasaFmt()}</b>.`,a:tombolWa(`Halo Tim Rumah Aspirasi, saya ${ME&&ME.nama||''} ingin bertanya: ${teks}`,'Tanya Tim via WhatsApp')};
 const h=await x.r();return {h,a:x.a?x.a():''}}

function asriPesan(){return ASRI_LOG.map(m=>m.dari==='saya'?`<div class="asri-m saya">${esc(m.t)}</div>`:`<div class="asri-m bot"><div>${m.h}</div>${m.a?`<div class="asri-acts">${m.a}</div>`:''}</div>`).join('')}

function vAsri(){
 if(!ASRI_LOG.length)ASRI_LOG.push({dari:'bot',h:`Halo${ME&&ME.nama?' '+esc(ME.nama.split(' ')[0]):''} 👋 Saya <b>ASRI</b>, Asisten Rumah Aspirasi. Mau tanya apa hari ini?`,a:''});
 render(bar('Tanya ASRI','Asisten otomatis Rumah Aspirasi')+`<div class="w asri"><div id="asriLog">${asriPesan()}</div>
 <div class="chips asri-saran">${ASRI_SARAN.map(s=>`<span class="chip" onclick="asriTanya('${s}')">${s}</span>`).join('')}</div></div>
 <div class="asri-in"><input id="asriQ" placeholder="Ketik pertanyaan…" autocomplete="off" onkeydown="if(event.key==='Enter')asriKirim()"><button onclick="asriKirim()" aria-label="Kirim">➤</button></div>`);
 asriGulir()}

function asriGulir(){setTimeout(()=>{const e=$('#asriLog');if(e)e.lastElementChild?.scrollIntoView({block:'end',behavior:'smooth'})},30)}
function asriKirim(){const i=$('#asriQ');const t=(i&&i.value||'').trim();if(!t)return;i.value='';asriTanya(t)}
async function asriTanya(t){t=t==='Chat tim'?'kontak whatsapp':t;ASRI_LOG.push({dari:'saya',t});
 if(ASRI_LOG.length>60)ASRI_LOG=ASRI_LOG.slice(-60);
 const log=$('#asriLog');if(log){log.innerHTML=asriPesan()+'<div class="asri-m bot ketik">ASRI sedang mengetik…</div>';asriGulir()}
 let j;try{j=await asriJawab(t)}catch(e){j={h:'Maaf, terjadi gangguan. Coba lagi sebentar.',a:''}}
 ASRI_LOG.push({dari:'bot',h:j.h,a:j.a});
 if($('#asriLog')){$('#asriLog').innerHTML=asriPesan();asriGulir()}}

(function(){const s=document.createElement('style');s.textContent=`
.asri{padding-bottom:150px}
.asri-m{max-width:86%;padding:10px 12px;border-radius:14px;margin:8px 0;font-size:14px;line-height:1.45;word-wrap:break-word}
.asri-m.bot{background:#fff;border:1px solid var(--l);border-bottom-left-radius:4px}
.asri-m.saya{background:var(--b);color:#fff;margin-left:auto;border-bottom-right-radius:4px}
.asri-m.ketik{color:var(--m);font-style:italic}
.asri-acts{display:flex;flex-direction:column;gap:6px;margin-top:8px}
.asri-acts .btn{margin:0}
.asri-act{border:1px solid var(--b);background:var(--bl);color:var(--b);border-radius:10px;padding:9px 10px;font-weight:700;font-size:13px;text-align:left;cursor:pointer}
.asri-saran{margin-top:6px}
.asri-in{position:fixed;left:0;right:0;bottom:0;display:flex;gap:8px;padding:10px 12px calc(10px + env(safe-area-inset-bottom));background:#fff;border-top:1px solid var(--l);max-width:480px;margin:0 auto;z-index:20}
.asri-in input{flex:1;margin:0;border-radius:22px}
.asri-in button{width:44px;height:44px;border-radius:50%;border:0;background:var(--b);color:#fff;font-size:18px;cursor:pointer}`;document.head.appendChild(s)})();
