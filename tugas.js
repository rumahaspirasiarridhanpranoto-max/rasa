/* =====================================================================
   PERINTAH & TUGAS — arah komunikasi teratur:
   Master → memilih admin yang menjalankan.  Admin → mengerjakan sendiri, atau menugaskan tim
   di kelurahan yang sama (atau perbantuan tim dari kelurahan lain di kecamatan yang sama).
   Tim mengerjakan & melapor. Obrolan di dalam aplikasi atau lewat WA pribadi masing-masing (bukan ASRI).
   ===================================================================== */
const TST={baru:'Menunggu diterima',diterima:'Diterima',dikerjakan:'Sedang dikerjakan',selesai:'Selesai',batal:'Dibatalkan'};
const TPILL={baru:'menunggu',diterima:'ditinjau',dikerjakan:'diproses',selesai:'selesai',batal:'batal'};
const TPRI={biasa:'Biasa',penting:'⚠️ Penting',darurat:'🚨 Darurat'};
const APIT={
 async semua(){if(DEMO)return LS.get('tugas',[]).slice().reverse();const {data,error}=await sb.from('tugas').select('*').order('updated_at',{ascending:false}).limit(1000);if(error)throw Error(errMsg(error));return data||[]},
 // data ringkas semua tugas untuk hitungan dasbor (bertahap 1000 baris, jadi tidak terpotong)
 async hitung(){if(DEMO)return LS.get('tugas',[]);const all=[];for(let i=0;;i+=1000){const {data,error}=await sb.from('tugas').select('id,status,batas,dari,pj,pemegang,pemegang_nama,pemegang_peran').order('id').range(i,i+999);if(error)throw Error(errMsg(error));all.push(...(data||[]));if((data||[]).length<1000)return all}},
 async satu(id){if(DEMO)return LS.get('tugas',[]).find(x=>x.id==id);const {data,error}=await sb.from('tugas').select('*').eq('id',id).single();if(error)throw Error(errMsg(error));return data},
 async buat(p){if(DEMO){const ls=LS.get('tugas',[]),id=ls.length+1,tj=LS.get('users',[]).find(u=>u.id===p.untuk)||{},t=nowISO(),sendiri=tj.id===ME.id;
   ls.push({...p,id,kode:'TG-'+String(id).padStart(4,'0'),dari:ME.id,dari_nama:ME.nama,pj:tj.role==='relawan'?ME.id:tj.id,pj_nama:tj.role==='relawan'?ME.nama:tj.nama,pemegang:tj.id,pemegang_nama:tj.nama,pemegang_peran:tj.role,perbantuan:tj.role==='relawan'&&tj.kelurahan!==p.kelurahan,status:sendiri?'dikerjakan':'baru',bukti:[],terlibat:[ME.id,tj.id],riwayat:[{t,oleh:ME.id,nama:ME.nama,aksi:'dibuat',catatan:sendiri?'Dikerjakan sendiri':'Perintah untuk '+tj.nama}],created_at:t,updated_at:t});LS.set('tugas',ls);return id}
  const {data,error}=await sb.rpc('tugas_buat',{p});if(error)throw Error(errMsg(error));return data},
 async aksi(id,aksi,catatan,untuk,bukti,berkas,batas){if(DEMO){const ls=LS.get('tugas',[]),x=ls.find(y=>y.id==id),t=nowISO();
   x.berkas={...x.berkas,...berkas};if(aksi==='perbaiki')Object.assign(x,{status:'dikerjakan',perbaikan:catatan,batas:batas||(new Date(x.batas)>new Date()?x.batas:null)});else if(aksi==='tarik')Object.assign(x,{pemegang:x.pj||x.dari,pemegang_nama:x.pj_nama||x.dari_nama,pemegang_peran:'admin',status:'diterima',terlibat:x.terlibat.filter(u=>u!==x.pemegang)});
   else if(aksi==='teruskan'){const tj=LS.get('users',[]).find(u=>u.id===untuk);Object.assign(x,{pj:ME.id,pj_nama:ME.nama,pemegang:tj.id,pemegang_nama:tj.nama,pemegang_peran:'relawan',status:'baru',terlibat:[...new Set([...x.terlibat,tj.id])]})}
   else if(aksi==='terima')x.status='diterima';else if(aksi==='kerjakan')x.status='dikerjakan';else if(aksi==='selesai'){if(!bukti?.length)throw Error('Lampirkan minimal 1 bukti sebelum menyelesaikan tugas');x.status='selesai';x.perbaikan=null;x.bukti=[...x.bukti,...(bukti||[])]}else if(aksi==='lapor'||aksi==='susulan')x.bukti=[...x.bukti,...(bukti||[])];else if(aksi==='batal')x.status='batal';
   else if(aksi==='kembalikan')Object.assign(x,{pemegang:x.pj||x.dari,pemegang_nama:x.pj_nama||x.dari_nama,status:'diterima'});
   x.riwayat.push({t,oleh:ME.id,nama:ME.nama,aksi,catatan:catatan||null});x.updated_at=t;LS.set('tugas',ls);return}
  const {error}=await sb.rpc('tugas_aksi',{p_id:id,p_aksi:aksi,p_catatan:catatan||null,p_untuk:untuk||null,p_bukti:bukti||null,p_berkas:berkas||null,p_batas:batas||null});if(error)throw Error(errMsg(error))},
 async kontak(id){if(DEMO){const x=LS.get('tugas',[]).find(y=>y.id==id);return LS.get('users',[]).filter(u=>x.terlibat.includes(u.id)&&u.id!==ME.id).map(u=>({id:u.id,nama:u.nama,hp:u.hp,peran:u.role}))}
  const {data}=await sb.rpc('tugas_kontak',{p_id:id});return data||[]},
 async url(paths){const m={};if(!paths?.length)return m;if(DEMO){paths.forEach(p=>m[p]=p);return m}const {data}=await sb.storage.from('foto').createSignedUrls(paths,3600);(data||[]).forEach(x=>{if(x.signedUrl&&!x.error)m[x.path]=x.signedUrl});return m}
};
const tTeks=t=>t.perbaikan&&t.status==='dikerjakan'?'Perlu diperbaiki':TST[t.status];
const tLewat=t=>t.batas&&!['selesai','batal'].includes(t.status)&&new Date(t.batas)<new Date();
const tBatas=t=>t.batas?new Date(t.batas).toLocaleString('id-ID',{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'';
const tLokasi=t=>[t.kelurahan,t.kecamatan].filter(Boolean).join(', ');
function tItem(t){return `<div class="card li" onclick="push(()=>vTugasDetail(${t.id}))"><div><p class="k">${t.kode||''}${t.prioritas!=='biasa'?' · <b style="color:var(--r)">'+TPRI[t.prioritas]+'</b>':''}${tLewat(t)?' · <b style="color:var(--r)">lewat batas</b>':''}</p><h3>${esc(t.judul)}</h3><p>${esc(tLokasi(t)||'')}${t.pemegang_nama?' · 👤 '+esc(t.pemegang_nama)+(t.perbantuan?' (perbantuan)':''):''}</p></div><span class="pill ${t.perbaikan&&t.status==='dikerjakan'?'ditolak':TPILL[t.status]}">${tTeks(t)}</span></div>`}
async function tugasBadge(){try{const ls=await APIT.semua();return ls.filter(t=>t.pemegang===ME.id&&['baru','diterima','dikerjakan'].includes(t.status)).length}catch(e){return 0}}

// ---------- hitungan tugas: dasbor & rekap per orang ----------
const TKEL={lewat:['Lewat batas','var(--r)',t=>tLewat(t)],baru:['Belum diterima','var(--b)',t=>t.status==='baru'],jalan:['Dikerjakan','var(--o)',t=>['diterima','dikerjakan'].includes(t.status)],selesai:['Selesai','var(--g)',t=>t.status==='selesai']};
const TPER={admin:['Admin',t=>t.pemegang_peran!=='relawan'],tim:['Tim / relawan',t=>t.pemegang_peran==='relawan']};
let TFIL=null;
const tBuka=(st,peran,orang,nama)=>{TFIL={st,peran,orang,nama};TTAB=isTim()?'semua':'saya';push(vTugas)};
const tStat=(ls,extra='')=>`<div class="stats">${Object.entries(TKEL).map(([k,[n,w,f]])=>`<div class="stat" style="cursor:pointer" onclick="tBuka('${k}'${extra})"><b style="color:${w}">${ls.filter(f).length}</b><span>${n}</span></div>`).join('')}</div>`;
function tugasDash(ls){const j='<h3 class="sec">Tugas admin & tim</h3>';if(!ls)return j+'<div class="card empty">Hitungan tugas gagal dimuat. Coba buka lagi dasbor.</div>';
 return j+tStat(ls)+`<div class="card">${Object.entries(TPER).map(([k,[n,f]])=>{const x=ls.filter(f),h=q=>x.filter(TKEL[q][2]).length;return `<div class="li" style="padding:8px 0;border-bottom:1px solid var(--l)" onclick="tBuka(null,'${k}')"><div><b>${n}</b><p class="muted">${h('baru')} belum diterima · ${h('jalan')} dikerjakan · ${h('selesai')} selesai</p></div>${h('lewat')?`<span class="pill ditolak">${h('lewat')} lewat batas</span>`:'<span class="muted">›</span>'}</div>`}).join('')}
 <button class="btn o s" style="margin:12px 0 0" onclick="push(vTugasRekap)">👥 Rekap per orang</button></div>`}
async function vTugasRekap(){if(!isTim())return pop();let ls,tm,lp;try{[ls,tm,lp]=await Promise.all([APIT.hitung(),API.tim(),API.semua()])}catch(e){toast(e.message);return pop()}
 const orang=tm.filter(u=>['master','admin','relawan'].includes(u.role)&&(u.status==='aktif'||!u.status||ls.some(t=>t.pemegang===u.id))).map(u=>{const x=ls.filter(t=>t.pemegang===u.id),l=lp.filter(r=>r.ditugaskan_ke===u.id);return {u,x,pantau:ls.filter(t=>t.pj===u.id&&t.pemegang!==u.id&&!['selesai','batal'].includes(t.status)).length,lj:l.filter(r=>AKTIF.includes(r.status)).length,ls:l.filter(r=>r.status==='selesai').length,buka:x.filter(t=>!['selesai','batal'].includes(t.status)).length}}).sort((a,b)=>b.buka-a.buka||b.x.length-a.x.length);
 const kartu=o=>`<div class="card"><div class="li" style="cursor:default"><div><h3>${esc(o.u.nama)}</h3><p class="muted">${esc([o.u.role==='relawan'?'Tim':o.u.role==='master'?'Master':'Admin',o.u.kelurahan||o.u.kecamatan].filter(Boolean).join(' · '))}</p></div></div>
 <div style="margin-top:8px">${tStat(o.x,`,null,'${o.u.id}','${esc(String(o.u.nama||'').replace(/[\\'"]/g,''))}'`)}</div>${o.pantau?`<p class="muted">👀 Memantau ${o.pantau} tugas yang diteruskan ke tim</p>`:''}${o.lj||o.ls?`<p class="muted">📋 Laporan warga: ${o.lj} berjalan · ${o.ls} selesai</p>`:''}</div>`;
 const bag=(n,f)=>{const x=orang.filter(o=>f(o.u.role));return `<h3 class="sec">${n} (${x.length})</h3>${x.map(kartu).join('')||'<div class="card empty">Belum ada.</div>'}`};
 render(bar('Rekap tugas per orang','Dihitung dari siapa yang memegang tugas')+`<div class="w">${bag('Admin',r=>r!=='relawan')}${bag('Tim / relawan',r=>r==='relawan')}</div>`)}
async function tugasSayaIsi(){const e=$('#tgsaya');if(!e)return;try{const ls=(await APIT.hitung()).filter(t=>t.pemegang===ME.id);if(ls.length)e.innerHTML=`<b style="display:block;margin:12px 0 8px">Tugas saya</b>`+tStat(ls)}catch(x){}}

let TTAB='saya';
async function vTugas(){let ls=[];try{ls=await APIT.semua()}catch(e){toast(e.message)}
 const tabs=[['saya','Untuk saya'],['dari','Dari saya'],...(isTim()?[['semua','Semua']]:[])];
 const f=TTAB==='saya'?ls.filter(t=>t.pemegang===ME.id&&(!TFIL?.st||TKEL[TFIL.st][2](t))):TTAB==='dari'?ls.filter(t=>t.dari===ME.id||t.pj===ME.id):TFIL?ls.filter(t=>(!TFIL.st||TKEL[TFIL.st][2](t))&&(!TFIL.peran||TPER[TFIL.peran][1](t))&&(!TFIL.orang||t.pemegang===TFIL.orang)):ls;
 const buka=f.filter(t=>!['selesai','batal'].includes(t.status)),tutup=f.filter(t=>['selesai','batal'].includes(t.status));
 render(bar('Perintah & tugas',isMaster()?'Beri perintah ke admin, pantau sampai selesai':ME.role==='admin'?'Kerjakan sendiri atau tugaskan tim di wilayahnya':'Tugas untuk Anda dari admin')+`<div class="w">
 ${isTim()?`<button class="btn" style="margin:0 0 12px" onclick="TDRAFT=null;push(vTugasBaru)">＋ ${isMaster()?'Beri perintah ke admin':'Buat tugas'}</button>`:''}
 <div class="chips" style="margin-bottom:12px">${tabs.map(([k,n])=>`<span class="chip ${TTAB===k?'on':''}" onclick="TFIL=null;TTAB='${k}';STACK.pop();push(vTugas)">${n}</span>`).join('')}</div>
 ${TFIL&&TTAB!=='dari'?`<div class="note" style="display:flex;justify-content:space-between;gap:10px"><span>Menampilkan: <b>${esc([TFIL.nama||(TFIL.peran&&TPER[TFIL.peran][0]),TFIL.st&&TKEL[TFIL.st][0]].filter(Boolean).join(' · '))}</b> (${f.length})</span><span style="cursor:pointer;font-weight:700" onclick="TFIL=null;STACK.pop();push(vTugas)">Hapus filter</span></div>`:''}
 ${buka.map(tItem).join('')||`${tutup.length&&TFIL?'':'<div class="card empty">Tidak ada tugas yang berjalan.</div>'}`}
 ${tutup.length?`<h3 class="sec">Sudah ditutup</h3>${tutup.slice(0,30).map(tItem).join('')}`:''}</div>`)}

// ---------- buat perintah / tugas ----------
let TDRAFT=null;
async function vTugasBaru(pre){if(!isTim())return pop();if(!TDRAFT){TDRAFT={judul:'',isi:'',kecamatan:'',kelurahan:'',batas:'',prioritas:'biasa',untuk:'',lamp:[],...(pre||{})}}
 const d=TDRAFT,tm=(await API.tim().catch(()=>[])).filter(t=>t.status==='aktif'||!t.status);
 let pilih='';
 if(isMaster()){const ad=tm.filter(t=>t.role==='admin');
  pilih=`<label class="lbl">Admin yang menjalankan</label>${ad.map(a=>`<div class="card li" style="${d.untuk===a.id?'border:2px solid var(--b)':''}" onclick="tSet('untuk','${a.id}')"><div><h3>${esc(a.nama)}</h3><p>Admin${a.kecamatan?' · '+esc(a.kecamatan):''}</p></div><span class="pill ${d.untuk===a.id?'selesai':''}">${d.untuk===a.id?'✓ Dipilih':'Pilih'}</span></div>`).join('')||'<div class="card empty">Belum ada akun admin.</div>'}`}
 else{const rl=tm.filter(t=>t.role==='relawan'),sama=rl.filter(t=>d.kelurahan&&t.kelurahan===d.kelurahan&&t.kecamatan===d.kecamatan),bantu=rl.filter(t=>d.kecamatan&&t.kecamatan===d.kecamatan&&t.kelurahan!==d.kelurahan);
  const baris=(t,lbl)=>`<div class="card li" style="${d.untuk===t.id?'border:2px solid var(--b)':''}" onclick="tSet('untuk','${t.id}')"><div><h3>${esc(t.nama)}</h3><p>${esc(t.kelurahan||'')}${lbl?' · <b>'+lbl+'</b>':''}</p></div><span class="pill ${d.untuk===t.id?'selesai':''}">${d.untuk===t.id?'✓ Dipilih':'Pilih'}</span></div>`;
  pilih=`<label class="lbl">Siapa yang mengerjakan</label><div class="card li" style="${d.untuk===ME.id?'border:2px solid var(--b)':''}" onclick="tSet('untuk','${ME.id}')"><div><h3>🙋 Saya kerjakan sendiri</h3><p>Tanpa menugaskan tim</p></div><span class="pill ${d.untuk===ME.id?'selesai':''}">${d.untuk===ME.id?'✓ Dipilih':'Pilih'}</span></div>
  ${!d.kecamatan?'<p class="muted">Pilih kecamatan & kelurahan dulu untuk melihat tim di wilayah itu.</p>':`<p class="muted" style="margin:10px 0 6px">Tim di Kel. ${esc(d.kelurahan||'-')}</p>${sama.map(t=>baris(t,'')).join('')||'<div class="card empty" style="padding:12px">Belum ada tim di kelurahan ini.</div>'}
  <p class="muted" style="margin:10px 0 6px">Perbantuan dari kelurahan lain di Kec. ${esc(d.kecamatan)}</p>${bantu.map(t=>baris(t,'perbantuan')).join('')||'<div class="card empty" style="padding:12px">Tidak ada tim lain di kecamatan ini. Kerjakan sendiri.</div>'}`}`}
 render(bar(isMaster()?'Beri perintah':'Buat tugas',isMaster()?'Pilih admin yang menjalankan':'Hanya tim di wilayah yang sama')+`<div class="w"><div class="card">
 <label class="lbl" style="margin-top:0">Perintah singkat</label><input id="tj" value="${esc(d.judul)}" placeholder="Contoh: Bereskan lampu jalan mati di Gang Mawar" oninput="TDRAFT.judul=this.value">
 <label class="lbl">Rincian (opsional)</label><textarea id="ti" placeholder="Apa yang perlu dilakukan, siapa yang dihubungi…" oninput="TDRAFT.isi=this.value">${esc(d.isi)}</textarea>
 <label class="lbl">Kecamatan</label><select onchange="TDRAFT.kecamatan=this.value;TDRAFT.kelurahan='';TDRAFT.untuk=TDRAFT.untuk===ME.id||isMaster()?TDRAFT.untuk:'';STACK.pop();push(vTugasBaru)"><option value="">Pilih kecamatan</option>${Object.keys(KEC).map(k=>`<option ${d.kecamatan===k?'selected':''}>${k}</option>`).join('')}</select>
 ${d.kecamatan?`<label class="lbl">Kelurahan</label><select onchange="TDRAFT.kelurahan=this.value;TDRAFT.untuk=TDRAFT.untuk===ME.id||isMaster()?TDRAFT.untuk:'';STACK.pop();push(vTugasBaru)"><option value="">Pilih kelurahan</option>${(KEC[d.kecamatan]||[]).map(k=>`<option ${d.kelurahan===k?'selected':''}>${k}</option>`).join('')}</select>`:''}
 <label class="lbl">Batas waktu (opsional)</label><input type="datetime-local" min="${new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,16)}" value="${esc(d.batas)}" onchange="TDRAFT.batas=this.value;if(this.value&&new Date(this.value)<new Date())toast('Batas waktu sudah lewat, pilih waktu yang akan datang')">
 <label class="lbl">Tingkat</label><div class="chips">${Object.entries(TPRI).map(([k,n])=>`<span class="chip ${d.prioritas===k?'on':''}" onclick="tSet('prioritas','${k}')">${n}</span>`).join('')}</div>
 <label class="lbl">Lampiran (opsional): foto contoh, video, atau file</label>${lmpHtml(d.lamp,5)}
 </div>${pilih}
 <p class="muted" style="text-align:center">📷 Tugas baru bisa ditutup setelah yang mengerjakan mengirim bukti (foto, video, atau file) dan catatan hasil.</p>
 <button class="btn g" onclick="tKirim()">${isMaster()?'Kirim perintah':'Simpan tugas'}</button></div>`)}
function tSet(k,v){TDRAFT[k]=v;STACK.pop();push(vTugasBaru)}
async function tKirim(){const d=TDRAFT;if(!d.judul.trim())return toast('Tulis perintahnya dulu');if(d.batas&&new Date(d.batas)<new Date())return toast('Batas waktu sudah lewat, pilih waktu yang akan datang');if(!d.kecamatan)return toast('Pilih kecamatan');if(!d.untuk)return toast(isMaster()?'Pilih admin yang menjalankan':'Pilih siapa yang mengerjakan');
 const b=event.target;b.disabled=true;b.textContent='Mengirim…';
 try{const {lamp,...isi}=d,{paths,berkas}=await lmpUnggah(lamp,m=>b.textContent=m);const id=await APIT.buat({...isi,batas:d.batas?new Date(d.batas).toISOString():'',foto:paths,berkas});TDRAFT=null;toast(d.untuk===ME.id?'Tugas dicatat, selamat bekerja':'Terkirim, penerima mendapat notifikasi');STACK.pop();push(()=>vTugasDetail(id))}
 catch(e){toast(e.message);b.disabled=false;b.textContent='Kirim'}}

// ---------- detail ----------
async function vTugasDetail(id){let t;try{t=await APIT.satu(id)}catch(e){toast(e.message);return pop()}
 const [m,kt]=await Promise.all([APIT.url([...(t.foto||[]),...(t.bukti||[])]),APIT.kontak(id).catch(()=>[])]);
 const saya=t.pemegang===ME.id,buka=!['selesai','batal'].includes(t.status),adm=['admin','master'].includes(ME.role);
 const tb=(f,txt,cls='')=>`<button class="btn ${cls} s" style="margin:4px 0" onclick="${f}">${txt}</button>`;
 let aksi='';
 if(buka&&saya){
  if(t.status==='baru')aksi=tb(`tAksi(${id},'terima')`,'👍 Terima tugas','g');
  else if(t.status==='diterima'&&adm)aksi=tb(`tAksi(${id},'kerjakan')`,'🙋 Kerjakan sendiri','g')+tb(`push(()=>vTugasTeruskan(${id}))`,'👥 Tugaskan ke tim di wilayah','o');
  else if(t.status==='diterima')aksi=tb(`tAksi(${id},'kerjakan')`,'▶️ Mulai kerjakan','g')+tb(`tAksi(${id},'kembalikan',1)`,'↩️ Tidak sanggup, kembalikan ke admin','o');
  else if(t.status==='dikerjakan')aksi=tb(`TSLS=null;push(()=>vTugasSelesai(${id},'lapor'))`,'📷 Kirim kabar perkembangan','o')+tb(`TSLS=null;push(()=>vTugasSelesai(${id}))`,'✅ Selesaikan tugas (wajib bukti)','g');}
 if(t.status==='selesai'&&isMaster())aksi=tb(`TSLS=null;push(()=>vTugasSelesai(${id},'susulan'))`,'📷 Tambah bukti susulan','o');
 const atasan=isMaster()||(ME.role==='admin'&&(t.dari===ME.id||t.pj===ME.id));
 if(t.status==='selesai'&&atasan&&!saya)aksi=tb(`push(()=>vTugasPerbaiki(${id}))`,'🔁 Minta perbaiki','')+aksi;
 if(buka&&atasan&&!saya&&t.pemegang_peran==='relawan')aksi+=tb(`tTarik(${id},'${esc(String(t.pemegang_nama||'tim').replace(/[\\'"]/g,''))}')`,'↩️ Tarik tugas dari tim','o');
 if(buka&&(t.dari===ME.id||isMaster()))aksi+=tb(`tAksi(${id},'batal',1)`,'✖️ Batalkan perintah','o');
 const log=(t.riwayat||[]).slice().reverse();
 render(bar(t.kode||'Tugas',tTeks(t))+`<div class="w">
 ${t.perbaikan&&buka?`<div class="warn"><b>🔁 Perlu diperbaiki</b><p style="margin:4px 0 0;white-space:pre-line">${esc(t.perbaikan)}</p></div>`:''}
 <div class="card"><p class="k">${TPRI[t.prioritas]}${tLewat(t)?' · <b style="color:var(--r)">lewat batas</b>':''}</p><h3>${esc(t.judul)}</h3>${t.isi?`<p style="white-space:pre-line">${esc(t.isi)}</p>`:''}
 ${tLokasi(t)?`<p class="muted">📍 ${esc(tLokasi(t))}</p>`:''}${t.batas?`<p class="muted">⏰ Batas: ${tBatas(t)}</p>`:''}
 <p class="muted">Dari <b>${esc(t.dari_nama||'-')}</b>${t.pj_nama&&t.pj!==t.dari?' · penanggung jawab <b>'+esc(t.pj_nama)+'</b>':''}</p>
 <p>👤 Dipegang <b>${saya?'Anda':esc(t.pemegang_nama||'-')}</b>${t.perbantuan?' <span class="pill">perbantuan</span>':''} · <span class="pill ${TPILL[t.status]}">${TST[t.status]}</span></p>
 ${(t.foto||[]).length?`<p class="muted" style="margin-top:10px">Lampiran perintah</p>${lmpTampil(t.foto,t.berkas,m)}`:''}</div>
 ${(t.bukti||[]).length?`<div class="card"><b>Bukti dari lapangan (${t.bukti.length})</b>${lmpTampil(t.bukti,t.berkas,m)}</div>`:t.status==='selesai'?'<div class="card"><p class="muted" style="margin:0">⚠️ Ditutup tanpa bukti.</p></div>':''}
 ${aksi?`<div class="card">${aksi}</div>`:''}
 ${kt.length?`<div class="card"><b>Hubungi langsung lewat WA pribadi</b><p class="muted" style="font-size:12px">Koordinasi tim tidak lewat WA ASRI.</p>${kt.filter(k=>k.hp).map(k=>`<a class="btn o s" style="margin:4px 0" target="_blank" href="${waLink(k.hp,'['+(t.kode||'Tugas')+'] '+t.judul+'\n')}">${ic('wa',16)} ${esc(k.nama)} (${k.peran==='relawan'?'tim':k.peran})</a>`).join('')}</div>`:''}
 <div class="card"><b>Obrolan & riwayat</b>
 ${buka||isMaster()?`<textarea id="tg_psn" placeholder="Tulis pesan untuk semua yang terlibat…" style="margin-top:8px"></textarea><button class="btn s" onclick="tPesan(${id})">Kirim pesan</button>`:''}
 ${log.map(r=>`<div style="padding:8px 0;border-top:1px solid #eef0f5"><p style="margin:0;font-size:13px"><b>${esc(r.nama||'')}</b> <span class="muted">· ${new Date(r.t).toLocaleString('id-ID',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</span></p><p style="margin:2px 0 0;white-space:pre-line">${r.aksi==='pesan'?'💬 '+esc(r.catatan||''):'<i>'+esc(({dibuat:'Membuat perintah',terima:'Menerima tugas',kerjakan:'Mulai mengerjakan',diteruskan:'Menugaskan',teruskan:'Menugaskan',lapor:'Mengirim kabar perkembangan',selesai:'Menandai selesai',susulan:'Menambahkan bukti susulan',perbaiki:'Meminta perbaikan',tarik:'Menarik tugas dari tim',kembalikan:'Mengembalikan tugas',batal:'Membatalkan'})[r.aksi]||r.aksi)+'</i>'+(r.catatan&&r.aksi!=='pesan'?' — '+esc(r.catatan):'')}</p></div>`).join('')}</div></div>`)}
async function tAksi(id,aksi,tanya){let c=null;if(tanya){c=prompt(aksi==='batal'?'Alasan membatalkan (opsional):':'Alasan (opsional):');if(c===null)return}
 try{await APIT.aksi(id,aksi,c);toast('Tersimpan');STACK.pop();push(()=>vTugasDetail(id))}catch(e){toast(e.message)}}
async function tPesan(id){const t=$('#tg_psn').value.trim();if(!t)return toast('Tulis pesan dulu');const b=event.target;b.disabled=true;try{await APIT.aksi(id,'pesan',t);STACK.pop();push(()=>vTugasDetail(id))}catch(e){toast(e.message);b.disabled=false}}
async function tTarik(id,nm){const c=prompt('Tarik tugas ini dari '+nm+'?\nTugas kembali ke admin dan bisa diberikan ke tim lain. Alasan (opsional):');if(c===null)return;
 try{await APIT.aksi(id,'tarik',c);toast('Tugas ditarik dari '+nm);STACK.pop();push(()=>vTugasDetail(id))}catch(e){toast(e.message)}}

// ---------- minta perbaiki: tugas selesai dibuka lagi untuk yang mengerjakan ----------
async function vTugasPerbaiki(id){let t;try{t=await APIT.satu(id)}catch(e){toast(e.message);return pop()}
 render(bar('Minta perbaiki',esc(t.kode||''))+`<div class="w"><div class="card"><h3>${esc(t.judul)}</h3><p class="muted">Tugas dibuka lagi untuk <b>${esc(t.pemegang_nama||'yang mengerjakan')}</b>. Ia wajib mengirim bukti baru.</p></div>
 <div class="card"><label class="lbl" style="margin-top:0">Apa yang harus diperbaiki? (wajib)</label><textarea id="pbc" placeholder="Contoh: Foto kurang jelas, tolong foto lagi dari depan rumah dengan nomor tiang terlihat"></textarea>
 <label class="lbl">Batas waktu baru (opsional)</label><input id="pbb" type="datetime-local"><p class="muted">Batas lama yang sudah lewat otomatis dihapus.</p></div>
 <button class="btn" onclick="tPerbaiki(${id})">🔁 Kirim permintaan perbaikan</button><button class="btn o" onclick="pop()">Batal</button></div>`)}
async function tPerbaiki(id){const c=$('#pbc').value.trim(),w=$('#pbb').value;if(!c)return toast('Tulis dulu apa yang harus diperbaiki');if(w&&new Date(w)<new Date())return toast('Batas waktu sudah lewat, pilih waktu yang akan datang');
 const b=event.target;b.disabled=true;try{await APIT.aksi(id,'perbaiki',c,null,null,null,w?new Date(w).toISOString():null);toast('Permintaan perbaikan terkirim');STACK.pop();STACK.pop();push(()=>vTugasDetail(id))}catch(e){toast(e.message);b.disabled=false}}

// ---------- kirim kabar / selesaikan (bukti wajib) / bukti susulan ----------
let TSLS=null;
const TMODE={selesai:{j:'Selesaikan tugas',i:'Lampirkan bukti dulu. Pemberi perintah akan melihatnya.',l:'1. Bukti (wajib)',c:'2. Catatan hasil (wajib)',b:'✅ Kirim bukti & selesaikan',ok:'Tugas selesai, bukti terkirim',ph:'Contoh: Lampu sudah diganti petugas Perkim, menyala kembali pukul 19.00'},
 susulan:{j:'Bukti susulan',i:'Tugas ini sudah selesai. Lampiran ditambahkan sebagai bukti susulan, waktunya tercatat di riwayat.',l:'1. Bukti (wajib)',c:'2. Catatan (opsional)',b:'📷 Kirim bukti susulan',ok:'Bukti susulan tersimpan',ph:''},
 lapor:{j:'Kabar perkembangan',i:'Kabari pemberi perintah sejauh mana pekerjaannya.',l:'Lampiran (opsional)',c:'Kabar',b:'📋 Kirim kabar',ok:'Kabar terkirim',ph:'Contoh: Sudah bertemu petugas, pengerjaan besok pagi'}};
async function vTugasSelesai(id,mode='selesai'){if(!TSLS||TSLS.id!==id||TSLS.mode!==mode){let t;try{t=await APIT.satu(id)}catch(e){toast(e.message);return pop()}TSLS={id,mode,kode:t.kode,judul:t.judul,lamp:[],catatan:''}}
 const d=TSLS,k=TMODE[mode];
 render(bar(k.j,esc(d.kode||''))+`<div class="w"><div class="card"><h3>${esc(d.judul)}</h3><p class="muted">${k.i}</p></div>
 <div class="card"><b>${k.l}</b><p class="muted" style="margin-top:4px">Foto, video (maks ${LMP_DETIK} detik), atau file. Beri catatan pada setiap lampiran supaya jelas. Maksimal 5.</p>${lmpHtml(d.lamp,5,tsCek)}</div>
 <div class="card"><b>${k.c}</b><textarea style="margin-top:8px" placeholder="${k.ph}" oninput="TSLS.catatan=this.value;tsCek()">${esc(d.catatan)}</textarea></div>
 <button class="btn g" id="tsb" onclick="tsKirim(${id})">${k.b}</button><p class="muted" id="tsk" style="text-align:center"></p><button class="btn o" onclick="pop()">Kembali</button></div>`);tsCek()}
function tsKurang(){const n=TSLS.lamp.length,c=TSLS.catatan.trim(),m=TSLS.mode;return m==='lapor'?(n||c?'':'kabar atau lampiran'):[!n&&'bukti',m==='selesai'&&!c&&'catatan hasil'].filter(Boolean).join(' dan ')}
function tsCek(){const b=$('#tsb');if(!b||!TSLS)return;const k=tsKurang();b.disabled=!!k;b.style.opacity=k?.5:1;$('#tsk').textContent=k?'Belum ada: '+k:''}
async function tsKirim(id){const d=TSLS,k=TMODE[d.mode],q=tsKurang();if(q)return toast('Belum ada: '+q);const b=$('#tsb');b.disabled=true;b.textContent='Mengirim…';
 try{const {paths,berkas}=await lmpUnggah(d.lamp,m=>b.textContent=m);await APIT.aksi(id,d.mode,d.catatan.trim(),null,paths,berkas);TSLS=null;toast(k.ok);STACK.pop();STACK.pop();push(()=>vTugasDetail(id))}
 catch(e){toast(e.message);b.disabled=false;b.textContent=k.b}}
async function vTugasTeruskan(id){const t=await APIT.satu(id),tm=(await API.tim().catch(()=>[])).filter(x=>x.role==='relawan'&&(x.status==='aktif'||!x.status));
 const sama=tm.filter(x=>x.kecamatan===t.kecamatan&&x.kelurahan===t.kelurahan),bantu=tm.filter(x=>x.kecamatan===t.kecamatan&&x.kelurahan!==t.kelurahan);
 const baris=(x,p)=>`<div class="card li" onclick="tTeruskan(${id},'${x.id}','${esc(x.nama)}')"><div><h3>${esc(x.nama)}</h3><p>${esc(x.kelurahan||'')}${p?' · <b>perbantuan</b>':''}</p></div><span class="pill">Pilih</span></div>`;
 render(bar('Tugaskan ke tim',`${esc(t.kode)} · ${esc(tLokasi(t)||'lokasi belum diisi')}`)+`<div class="w">
 ${!t.kecamatan?'<div class="note">Tugas ini belum punya lokasi kecamatan, jadi belum bisa ditugaskan ke tim. Kerjakan sendiri.</div>':`
 <h3 class="sec">Tim di Kel. ${esc(t.kelurahan||'-')}</h3>${sama.map(x=>baris(x,0)).join('')||'<div class="card empty">Belum ada tim di kelurahan ini.</div>'}
 <h3 class="sec">Perbantuan · Kec. ${esc(t.kecamatan)}</h3>${bantu.map(x=>baris(x,1)).join('')||'<div class="card empty">Tidak ada tim lain di kecamatan ini.</div>'}`}</div>`)}
async function tTeruskan(id,uid,nm){if(!confirm('Tugaskan ke '+nm+'?'))return;try{await APIT.aksi(id,'teruskan',null,uid);toast('Ditugaskan ke '+nm);STACK.pop();STACK.pop();push(()=>vTugasDetail(id))}catch(e){toast(e.message)}}
