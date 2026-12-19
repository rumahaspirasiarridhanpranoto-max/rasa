/* =====================================================================
   WHATSAPP OTOMATIS — WhatsApp Cloud API resmi (Meta), dijawab ASRI di server Supabase.
   Gratis untuk uji coba: hanya membalas warga yang chat duluan (bukan WA blast).
   Master mengisi kredensial Meta di sini (tidak lewat chat). Tim melihat kotak masuk WA.
   ===================================================================== */
const WA_HOOK=()=>CONFIG.url+'/functions/v1/wa-webhook';
const APIW={
 async konfig(){if(DEMO)return LS.get('wa_konfig',{aktif:false,verify_token:'demo123'});const {data,error}=await sb.from('wa_konfig').select('*').eq('id',1).maybeSingle();if(error)throw Error(errMsg(error));return data||{}},
 async simpan(r){if(DEMO)return LS.set('wa_konfig',{...LS.get('wa_konfig',{}),...r});const {error}=await sb.from('wa_konfig').update({...r,diubah:new Date().toISOString()}).eq('id',1);if(error)throw Error(errMsg(error))},
 async jatah(){if(DEMO)return LS.get('wa_pesan',[]).filter(x=>x.arah==='keluar'&&(x.status||'terkirim')==='terkirim').length;const {data}=await sb.rpc('wa_jatah_bulan');return data||0},
 async putus(id,teks,abaikan){if(DEMO){const ls=LS.get('wa_pesan',[]),x=ls.find(y=>y.id==id);if(x){x.status=abaikan?'diabaikan':'terkirim';if(teks)x.teks=teks}LS.set('wa_pesan',ls);return}
  const {data,error}=await sb.functions.invoke('wa-kirim',{body:{id,teks:teks||undefined,abaikan:!!abaikan}});if(error||data?.error){let m=data?.error;try{m=m||(await error.context.json()).error}catch(e){}throw Error(waErr({error:m}))}},
 async pegang(){if(DEMO)return LS.get('wa_pegang',[]);const {data}=await sb.from('wa_percakapan').select('*');return data||[]},
 async aksi(body){if(DEMO){const ls=LS.get('wa_pegang',[]).filter(x=>x.hp!==(body.ambil||body.lepas));if(body.ambil)ls.push({hp:body.ambil,petugas:ME.id,petugas_nama:ME.nama,aktif_at:new Date().toISOString()});LS.set('wa_pegang',ls);return {}}
  const {data,error}=await sb.functions.invoke('wa-kirim',{body});if(error||data?.error){let d=data;try{d=d||await error.context.json()}catch(e){}throw Error(waErr(d))}return data},
 async pesan(){if(DEMO)return LS.get('wa_pesan',[]);const {data,error}=await sb.from('wa_pesan').select('*').order('created_at',{ascending:false}).limit(300);if(error)throw Error(errMsg(error));return data||[]}
};
const waErr=d=>{const m=d?.error;return m==='DITANGANI'?`Percakapan ini sedang ditangani ${d.oleh||'petugas lain'}`:m==='BELUM_DIAMBIL'?'Ambil alih percakapan ini dulu sebelum membalas':m==='LEWAT_24_JAM'?'Sudah lewat 24 jam sejak pesan warga, tidak bisa dibalas gratis':m||'Gagal'};
const waAktifP=p=>!!(p&&p.petugas&&Date.now()-new Date(p.aktif_at)<48*36e5);
// pesan belum dibaca: dicatat per HP petugas (kapan terakhir membuka chat tiap warga)
const waBaru=(ps,pg,hp)=>{const baca=LS.get('wa_baca',{}),P=pg.find(x=>x.hp===hp);if(waAktifP(P)&&P.petugas!==ME.id)return 0;
 return ps.filter(x=>x.hp===hp&&((x.arah==='masuk'&&+new Date(x.created_at)>(baca[hp]||0))||x.status==='menunggu')).length};
async function waBadge(){if(!isTim())return;try{const [ps,pg]=await Promise.all([APIW.pesan(),APIW.pegang()]);const hps=[...new Set(ps.map(x=>x.hp))],n=hps.map(h=>waBaru(ps,pg,h)),tot=n.reduce((a,b)=>a+b,0),org=n.filter(Boolean).length;
 const c=$('#wachip');if(c)c.innerHTML='📱 WA masuk'+(tot?` <b style="background:#dc2626;color:#fff;border-radius:10px;padding:1px 7px;font-size:12px">${tot}</b>`:'');
 const bn=$('#wabanner');if(bn)bn.innerHTML=tot?`<div class="card li" style="border:2px solid #16a34a;background:#f0fdf4;margin-bottom:10px" onclick="push(vWaMasuk)"><div><h3 style="font-size:15px;color:#14532d;margin:0">📱 ${tot} pesan WA belum dibaca</h3><p style="color:#166534;margin:2px 0 0">dari ${org} warga di WA ASRI · ketuk untuk membuka</p></div><b style="font-size:20px;color:#14532d">›</b></div>`:''}catch(e){}}
const waLokal=h=>'0'+String(h||'').replace(/^62/,'');
const salinT=(t,ok)=>{try{navigator.clipboard.writeText(t);toast(ok||'Disalin')}catch(e){toast('Tekan lama untuk menyalin')}};

async function vWaSetel(){if(!isMaster())return pop();let k={};try{k=await APIW.konfig()}catch(e){toast(e.message)}
 const siap=!!(k.token&&k.phone_id);
 render(bar('WhatsApp otomatis','Balasan ASRI di WA resmi RASA')+`<div class="w">
 <div class="card"><div class="tog"><div><b>Balas otomatis</b><p class="muted">${siap?(k.aktif?'Menyala. ASRI menjawab warga yang chat ke WA RASA.':'Mati. Pesan masuk tetap tercatat, tidak dibalas.'):'Isi kredensial Meta dulu (langkah 3).'}</p></div><label class="sw"><input type="checkbox" ${k.aktif?'checked':''} ${siap?'':'disabled'} onchange="waAktif(this.checked)"><i></i></label></div>
 ${k.terakhir_masuk?`<p class="muted" style="margin-top:6px">Pesan terakhir masuk: ${tglp(k.terakhir_masuk)}</p>`:'<p class="muted" style="margin-top:6px">Belum ada pesan masuk dari Meta.</p>'}
 ${k.terakhir_galat?`<div class="warn" style="margin:8px 0 0"><b>Galat terakhir saat membalas:</b><br><span style="font-size:12px;word-break:break-all">${esc(k.terakhir_galat)}</span></div>`:''}</div>
 <div class="card"><b>Hemat jatah</b><p class="muted" style="margin-top:4px">Balasan bulan ini: <b>${await APIW.jatah().catch(()=>0)}</b> / ${k.batas_bulan||1000} gratis (diulang setiap awal bulan).</p>
 <div class="chips" style="margin-top:8px">${[['hemat','Hemat (disarankan)'],['setuju','Semua perlu persetujuan'],['otomatis','Balas semua otomatis']].map(([v,n])=>`<span class="chip ${(k.mode||'hemat')===v?'on':''}" onclick="waMode('${v}')">${n}</span>`).join('')}</div>
 <p class="muted" style="font-size:13px;margin-top:6px">${(k.mode||'hemat')==='hemat'?'Pesan remeh (ok, makasih, stiker, salam berulang) tidak dibalas; jawaban yang sama tidak diulang dalam 24 jam; pertanyaan yang tidak dipahami ASRI diteruskan ke tim.':(k.mode==='setuju'?'Semua balasan ASRI disimpan dulu, lalu admin/master menekan Kirim atau Abaikan di Kotak masuk WA.':'ASRI membalas semua pesan. Paling boros jatah.')} Bila jatah tersisa 50, semua balasan otomatis berubah jadi menunggu persetujuan.</p></div>
 ${await (async()=>{const hp='62'+String(ME.hp||'').replace(/\D/g,'').replace(/^0/,''),ps=await APIW.pesan().catch(()=>[]),m=ps.find(x=>x.hp===hp&&x.arah==='masuk'),sisa=m?24*36e5-10*6e4-(Date.now()-new Date(m.created_at)):0,antri=ps.filter(x=>x.hp===hp&&x.status==='antri').length;
  return `<div class="card"><div class="tog"><div><b>🕊️ Teruskan kabar duka ke WA saya</b><p class="muted">Bila warga mengabarkan duka ke WA ASRI, ASRI langsung meneruskannya ke WA ${esc(ME.hp||'Bapak')}.</p></div><label class="sw"><input type="checkbox" ${k.teruskan_duka!==false?'checked':''} onchange="waTerusDuka(this.checked)"><span></span></label></div>
  ${k.teruskan_duka===false?'':sisa>0?`<p style="margin-top:8px;color:#166534">✅ Tersambung sampai ${new Date(Date.now()+sisa).toLocaleString('id-ID',{weekday:'long',hour:'2-digit',minute:'2-digit'})}</p>`:`<div class="warn" style="margin:8px 0 0">Belum tersambung${antri?` · <b>${antri} kabar duka menunggu</b>`:''}. Kirim kata <b>aktif</b> dari WA ${esc(ME.hp||'Bapak')} ke WA ASRI 0813-2600-811.</div>`}
  <p class="muted" style="font-size:12px;margin-top:6px">Aturan gratis WhatsApp: ASRI hanya boleh mengirim ke WA Bapak bila Bapak chat ke ASRI dalam 24 jam terakhir. Kirim <b>aktif</b> sekali sehari. Kabar yang masuk saat belum tersambung disimpan, lalu dikirim begitu Bapak chat ke ASRI.</p></div>`})()}
 <div class="note"><b>Gratis untuk uji coba.</b> ASRI hanya membalas warga yang chat duluan. Kabar status tetap lewat notifikasi aplikasi RASA. Pesan yang Bapak/tim ketik sendiri dari aplikasi WA Business tetap gratis.</div>
 <div class="card"><b>1. Buat aplikasi di Meta</b><p class="muted" style="margin-top:4px">Buka <b>developers.facebook.com</b> → My Apps → Create App → pilih <b>Business</b> → tambahkan produk <b>WhatsApp</b>. Gunakan akun Meta Business Rumah Aspirasi.</p></div>
 <div class="card"><b>2. Pasang webhook</b><p class="muted" style="margin-top:4px">Di WhatsApp → Configuration → Webhook → Edit, salin dua isian ini:</p>
 <label class="lbl">Callback URL</label><div class="row"><input readonly value="${esc(WA_HOOK())}" style="flex:1;font-size:12px"><button class="btn o s" style="width:auto;margin:0" onclick="salinT('${esc(WA_HOOK())}')">Salin</button></div>
 <label class="lbl">Verify token</label><div class="row"><input readonly value="${esc(k.verify_token||'')}" style="flex:1;font-size:12px"><button class="btn o s" style="width:auto;margin:0" onclick="salinT('${esc(k.verify_token||'')}')">Salin</button></div>
 <p class="muted" style="margin-top:6px">Lalu di <b>Webhook fields</b>, aktifkan (Subscribe) <b>messages</b>.</p></div>
 <div class="card"><b>3. Kredensial dari Meta</b><p class="muted" style="margin-top:4px">Ada di WhatsApp → API Setup. Disimpan aman di server, hanya akun master yang bisa melihat. ${k.token?'Token sudah tersimpan; kosongkan bila tidak ingin mengganti.':''}</p>
 <label class="lbl">Phone number ID</label><input id="wa_pid" inputmode="numeric" value="${esc(k.phone_id||'')}" placeholder="Contoh: 1234567890123456">
 <label class="lbl">Access token ${k.token?'<span class="pill selesai">tersimpan</span>':''}</label><input id="wa_tok" type="password" autocomplete="off" placeholder="${k.token?'•••••• (tidak diubah)':'Tempel access token'}">
 <label class="lbl">App secret <span class="muted">(opsional, disarankan)</span> ${k.app_secret?'<span class="pill selesai">tersimpan</span>':''}</label><input id="wa_sec" type="password" autocomplete="off" placeholder="${k.app_secret?'•••••• (tidak diubah)':'Dari App settings → Basic'}">
 <p class="muted" style="margin-top:6px">Token uji dari Meta berlaku 24 jam. Untuk pemakaian terus-menerus, buat token <b>System User</b> (permanen) di Business Settings.</p>
 <button class="btn g" onclick="waSimpan()">Simpan kredensial</button></div>
 <div class="card"><b>4. Uji</b><p class="muted" style="margin-top:4px">Selama uji coba, Meta memberi nomor uji gratis. Daftarkan nomor HP Bapak sebagai penerima uji di API Setup, lalu kirim "halo" ke nomor uji itu. Balasan ASRI harus muncul dan pesannya tercatat di <b>Kotak masuk WA</b>.</p>
 <button class="btn o" onclick="push(vWaMasuk)">📱 Buka kotak masuk WA</button></div>
 <div class="info">${ic('info',18)}<span>Untuk memakai nomor resmi 08132600811, sambungkan nomor itu di Meta (API Setup → Add phone number). Pilih cara yang tetap mengizinkan aplikasi WA Business di HP (Coexistence) bila ditawarkan.</span></div></div>`)}
async function waTerusDuka(v){try{await APIW.simpan({teruskan_duka:v});toast(v?'Penerusan kabar duka dinyalakan':'Penerusan kabar duka dimatikan');STACK.pop();push(vWaSetel)}catch(e){toast(e.message)}}
async function waMode(v){try{await APIW.simpan({mode:v});toast('Mode disimpan');STACK.pop();push(vWaSetel)}catch(e){toast(e.message)}}
async function waAktif(v){try{await APIW.simpan({aktif:v});toast(v?'Balas otomatis menyala':'Balas otomatis dimatikan');STACK.pop();push(vWaSetel)}catch(e){toast(e.message)}}
async function waSimpan(){const pid=$('#wa_pid').value.replace(/\D/g,''),tok=$('#wa_tok').value.trim(),sec=$('#wa_sec').value.trim();
 if(!pid)return toast('Isi Phone number ID');const r={phone_id:pid};if(tok)r.token=tok;if(sec)r.app_secret=sec;
 try{await APIW.simpan(r);toast('Kredensial tersimpan');STACK.pop();push(vWaSetel)}catch(e){toast(e.message)}}

/* Kotak masuk WA untuk admin & master: semua percakapan dikelompokkan per nomor */
// pembaruan langsung: cek tiap 5 detik selama layar WA terbuka, tampilkan pesan baru tanpa keluar-masuk
let WA_LIVE=null;
const waSig=(ps,pg,hp)=>{const p=hp?ps.filter(x=>x.hp===hp):ps,g=hp?pg.filter(x=>x.hp===hp):pg;return p.length+'|'+(p[0]?.id||'')+'|'+p.map(x=>x.status||'').join('')+'|'+g.map(x=>x.hp+x.petugas+x.aktif_at).join(',')};
function waLive(j,hp){clearInterval(WA_LIVE);WA_LIVE=setInterval(async()=>{const m=$('#wa_live');if(!m||m.dataset.j!==j||m.dataset.h!==(hp||'')){clearInterval(WA_LIVE);return}
 if(document.hidden||[...document.querySelectorAll('#app textarea')].some(t=>t.value.trim()&&(t.id==='wa_bls'||document.activeElement===t)))return;
 try{const [ps,pg]=await Promise.all([APIW.pesan(),APIW.pegang()]);if(waSig(ps,pg,hp)!==m.dataset.s){const y=scrollY;if(j==='chat')await vWaChat(hp,[ps,pg]);else{await vWaMasuk([ps,pg]);scrollTo(0,y)}}}catch(e){}},5000)}
async function vWaMasuk(pre){if(!isTim())return pop();let ps=[],pg=[];try{[ps,pg]=pre||await Promise.all([APIW.pesan(),APIW.pegang()])}catch(e){toast(e.message)}const SIG=waSig(ps,pg);
 const PG=Object.fromEntries(pg.filter(waAktifP).map(x=>[x.hp,x]));
 const g={};ps.forEach(p=>{(g[p.hp]=g[p.hp]||[]).push(p)});
 const urut=(a,b)=>(b.tunggu-a.tunggu)||(b.butuh-a.butuh)||(new Date(b.akhir.created_at)-new Date(a.akhir.created_at));
 const daftar=Object.entries(g).map(([hp,ls])=>({hp,ls,akhir:ls[0],nama:(ls.find(x=>x.arah==='masuk'&&x.nama)||{}).nama,tunggu:ls.filter(x=>x.status==='menunggu').length,butuh:ls[0].arah==='masuk'||ls.some(x=>x.arah==='keluar'&&['tim','duka','berkas'].includes(x.topik)&&+new Date(x.created_at)>Date.now()-864e5)})).sort(urut);
 render(bar('WA ASRI','0813-2600-811 · WhatsApp resmi RASA')+`<div class="w"><p class="muted" style="margin:0 0 10px;font-size:13px">Daftar warga yang mengirim pesan ke WA ASRI.</p>
 ${isMaster()?`<button class="btn o s" style="margin:0 0 10px" onclick="push(vWaSetel)">⚙️ Pengaturan WhatsApp otomatis</button>`:''}
 ${daftar.map(d=>`<div class="card li" onclick="push(()=>vWaChat('${d.hp}'))"><div><p class="k">${waBaru(ps,pg,d.hp)?`<b style="background:#dc2626;color:#fff;border-radius:10px;padding:1px 7px;font-size:12px">${waBaru(ps,pg,d.hp)} baru</b> `:''}${esc(waLokal(d.hp))}${d.tunggu?` · <b style="color:#b45309">✋ ${d.tunggu} menunggu persetujuan</b>`:d.butuh?' · <b style="color:var(--r)">perlu dibalas</b>':''}</p><h3 style="font-size:15px">${esc(d.nama||'Tanpa nama')}</h3>${PG[d.hp]?`<p style="color:#1d4ed8;font-size:12px">👤 Ditangani ${PG[d.hp].petugas===ME.id?'Anda':esc(PG[d.hp].petugas_nama||'tim')}</p>`:''}<p>${d.akhir.arah==='keluar'?'ASRI: ':''}${esc(String(d.akhir.teks||'').slice(0,70))}</p></div><span class="muted" style="font-size:12px;white-space:nowrap">${tglp(d.akhir.created_at)}</span></div>`).join('')||'<div class="card empty">Belum ada pesan WhatsApp masuk.</div>'}
 <div class="info">${ic('info',18)}<span>Pesan yang perlu manusia (kabar duka, minta bicara dengan tim, kirim foto/berkas) juga dikirim sebagai notifikasi ke HP tim. Buka percakapannya untuk membalas langsung dari RASA (gratis, dalam 24 jam sejak pesan terakhir warga).</span></div><i id="wa_live" data-j="masuk" data-h="" data-s="${esc(SIG)}" hidden></i></div>`);waLive('masuk','')}
async function vWaChat(hp,pre){const [semua,pgAll]=pre||await Promise.all([APIW.pesan().catch(()=>[]),APIW.pegang().catch(()=>[])]),SIG=waSig(semua,pgAll,hp);LS.set('wa_baca',{...LS.get('wa_baca',{}),[hp]:Date.now()});
 const ps=semua.filter(p=>p.hp===hp).reverse(),nama=(ps.find(x=>x.arah==='masuk'&&x.nama)||{}).nama;
 const pgx=pgAll.find(x=>x.hp===hp),pg=waAktifP(pgx)?pgx:null,milik=pg&&pg.petugas===ME.id,orang=pg&&!milik;
 render(bar('WA ASRI · 0813-2600-811','Chat dengan warga')+`<div class="w"><div class="card" style="margin-bottom:10px;background:#f0fdf4"><p style="margin:0;font-size:14px">📱 Nomor ASRI: <b>0813-2600-811</b><br>👤 Warga: <b>${esc(nama||'Tanpa nama')}</b> (${esc(waLokal(hp))})</p></div>
 <div class="card" style="margin-bottom:10px">${!pg?`<p class="muted" style="margin:0 0 8px">Belum ada petugas. Saat ini ASRI yang menjawab otomatis.</p><button class="btn s" style="margin:0" onclick="waAmbil('${esc(hp)}')">🙋 Ambil alih percakapan</button><p class="muted" style="font-size:12px;margin-top:6px">Anda akan memperkenalkan diri ke warga, ASRI berhenti menjawab, dan tim lain tidak bisa membalas.</p>`
  :milik?`<p style="margin:0 0 8px">👤 <b>Anda</b> menangani percakapan ini. ASRI diam.</p><button class="btn o s" style="margin:0" onclick="waLepas('${esc(hp)}')">Selesai, kembalikan ke ASRI</button>`
  :`<p style="margin:0 0 8px">👤 Sedang ditangani <b>${esc(pg.petugas_nama||'petugas lain')}</b> sejak ${tglp(pg.diambil_at||pg.aktif_at)}. Anda hanya bisa melihat.</p>${isMaster()?`<button class="btn o s" style="margin:0" onclick="waAmbil('${esc(hp)}',1)">Ambil alih (master)</button>`:''}`}</div>
 ${ps.filter(p=>p.status!=='menunggu').map(p=>`<div class="wa_b" style="display:flex;justify-content:${p.arah==='masuk'?'flex-start':'flex-end'};margin:6px 0;${p.status==='diabaikan'?'opacity:.45':''}"><div style="max-width:82%;padding:9px 12px;border-radius:14px;background:${p.arah==='masuk'?'#fff':'#dcf8c6'};box-shadow:0 1px 2px rgba(0,0,0,.08);white-space:pre-line;font-size:14px">${esc(p.teks||'')}<div class="muted" style="font-size:11px;text-align:right;margin-top:3px">${p.arah==='keluar'?(p.topik==='manual'||p.nama?esc(p.nama||'Tim')+' · ':'ASRI · ')+(p.status==='diabaikan'?'diabaikan · ':''):''}${tglp(p.created_at)}</div></div></div>`).join('')}
 ${orang?'':ps.filter(p=>p.status==='menunggu').map(p=>`<div class="card" style="border:2px solid #f5b800;margin-top:10px"><b>✋ Balasan ASRI menunggu persetujuan</b><textarea id="drf_${p.id}" style="margin-top:8px">${esc(p.teks||'')}</textarea><div class="row"><button class="btn g s" style="margin:0" onclick="waPutus(${p.id},'${esc(hp)}')">Kirim</button><button class="btn o s" style="margin:0" onclick="waPutus(${p.id},'${esc(hp)}',1)">Abaikan</button></div><p class="muted" style="font-size:12px">Teks boleh diubah dulu sebelum dikirim.</p></div>`).join('')}
 ${(()=>{const m=ps.filter(x=>x.arah==='masuk').pop(),sisa=m?24*36e5-(Date.now()-new Date(m.created_at)):0;
  if(!milik)return '';
  return sisa>0?`<div class="card" style="margin-top:10px"><label class="lbl" style="margin-top:0">Balas sebagai ${esc(ME.nama||'Tim Rumah Aspirasi')}</label><textarea id="wa_bls" placeholder="Tulis balasan…"></textarea><button class="btn g" onclick="waBalas('${esc(hp)}')">Kirim balasan</button><p class="muted" style="font-size:12px">Bisa dibalas gratis sampai ${new Date(Date.now()+sisa).toLocaleString('id-ID',{weekday:'short',hour:'2-digit',minute:'2-digit'})} (24 jam sejak pesan terakhir warga).</p></div>`
  :'<div class="note">Sudah lewat 24 jam sejak pesan terakhir warga, jadi tidak bisa dibalas gratis. Tunggu warga mengirim pesan lagi.</div>'})()}<i id="wa_live" data-j="chat" data-h="${esc(hp)}" data-s="${esc(SIG)}" hidden></i></div>`);
 const akhir=[...document.querySelectorAll('#app .wa_b')].pop();if(akhir)akhir.scrollIntoView({block:'center'});waLive('chat',hp)}
async function waPutus(id,hp,abaikan){const b=event.target;b.disabled=true;try{await APIW.putus(id,abaikan?'':($('#drf_'+id)?.value||'').trim(),abaikan);toast(abaikan?'Diabaikan':'Balasan terkirim');STACK.pop();push(()=>vWaChat(hp))}catch(e){toast(e.message);b.disabled=false}}
async function waAmbil(hp,paksa){if(paksa&&!confirm('Ambil alih percakapan ini dari petugas lain?'))return;const b=event.target;b.disabled=true;try{const r=await APIW.aksi({ambil:hp});toast(r?.kenal===false?'Diambil alih (warga belum chat dalam 24 jam, perkenalan dikirim saat ia membalas)':'Diambil alih, perkenalan terkirim');STACK.pop();push(()=>vWaChat(hp))}catch(e){toast(e.message);b.disabled=false}}
async function waLepas(hp){const b=event.target;b.disabled=true;try{await APIW.aksi({lepas:hp});toast('Dikembalikan ke ASRI');STACK.pop();push(()=>vWaChat(hp))}catch(e){toast(e.message);b.disabled=false}}
async function waBalas(hp){const t=$('#wa_bls').value.trim();if(!t)return toast('Tulis balasan dulu');const b=event.target;b.disabled=true;b.textContent='Mengirim…';
 try{if(DEMO){const ls=LS.get('wa_pesan',[]);ls.unshift({arah:'keluar',hp,teks:t,topik:'manual',created_at:new Date().toISOString()});LS.set('wa_pesan',ls)}
  else await APIW.aksi({hp,teks:t})
  toast('Balasan terkirim');STACK.pop();push(()=>vWaChat(hp))}catch(e){toast(e.message);b.disabled=false;b.textContent='Kirim balasan'}}
setInterval(()=>{if(typeof ME!=='undefined'&&ME&&$('#wachip')&&!document.hidden)waBadge()},20000);
