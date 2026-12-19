/* =====================================================================
   CATATAN PENGELUARAN MASTER — keuangan pribadi Bapak, hanya akun master.
   - Input manual dengan bukti transfer / nota (foto atau PDF), atau tanpa bukti.
   - Otomatis: penambahan dana CSR dengan sumber "Dana pribadi" tercatat sebagai pengeluaran
     (dibuat database saat dana CSR disimpan; terhapus bila catatan kas CSR-nya dihapus).
   ===================================================================== */
const PGL_KAT=['Dana CSR Rumah Aspirasi','Operasional Rumah Aspirasi','Ambulans & BBM','Insentif sopir / relawan','Kegiatan & acara','Sumbangan / santunan langsung','Konsumsi & tamu','Transportasi & perjalanan','Pribadi / keluarga','Lainnya'];
const PGL_WARNA=['#344cb8','#13897b','#c0302b','#f5b800','#7c3aed','#4b5563','#e67e22','#0ea5e9','#24a06b','#9ca3af'];
const PGL_METODE=['Transfer','Tunai','QRIS / e-wallet','Lainnya'];
let PGLF={mode:'bulan',bln:'',thn:'',kat:'semua'},PGLD={},PGLB=[],PGLCUR=null;
const pglHari=()=>hariIni();
const blnKini=()=>pglHari().slice(0,7);

const APIK={
 async semua(){if(DEMO)return LS.get('pengeluaran',[]);const {data,error}=await sb.from('pengeluaran').select('*').order('tanggal',{ascending:false}).order('id',{ascending:false});if(error)throw Error(errMsg(error));return data||[]},
 async simpan(r,id){if(DEMO){const ls=LS.get('pengeluaran',[]);if(id)Object.assign(ls.find(x=>x.id==id),r);else ls.unshift({...r,id:Date.now(),sumber:'manual',created_at:nowISO()});LS.set('pengeluaran',ls);return}
  const q=id?sb.from('pengeluaran').update({...r,updated_at:new Date().toISOString()}).eq('id',id):sb.from('pengeluaran').insert(r);const {error}=await q;if(error)throw Error(errMsg(error))},
 async hapus(id){if(DEMO)return LS.set('pengeluaran',LS.get('pengeluaran',[]).filter(x=>x.id!=id));const {error}=await sb.from('pengeluaran').delete().eq('id',id);if(error)throw Error(errMsg(error))},
 async unggah(b){if(DEMO)return b.img||b.nama;const ts=Date.now()+'_'+Math.random().toString(36).slice(2,6);
  if(b.pdf){if(b.pdf.size>10*1024*1024)throw Error('PDF maksimal 10 MB');const p=`${ME.id}/pengeluaran/${ts}.pdf`;const {error}=await sb.storage.from('foto').upload(p,b.pdf,{contentType:'application/pdf'});if(error)throw Error('Gagal mengunggah PDF: '+error.message);return p}
  const p=`${ME.id}/pengeluaran/${ts}.jpg`;const {error}=await sb.storage.from('foto').upload(p,dataURLtoBlob(b.img),{contentType:'image/jpeg'});if(error)throw Error('Gagal mengunggah foto: '+error.message);return p},
 async url(paths){if(!paths?.length)return{};if(DEMO){const m={};paths.forEach(p=>m[p]=p);return m}const {data}=await sb.storage.from('foto').createSignedUrls(paths,3600);const m={};(data||[]).forEach(x=>m[x.path]=x.signedUrl);return m}
};

function pglSaring(ls){const f=PGLF;let r=ls;
 if(f.mode==='bulan')r=r.filter(x=>String(x.tanggal).slice(0,7)===(f.bln||blnKini()));
 else if(f.mode==='tahun')r=r.filter(x=>String(x.tanggal).slice(0,4)===(f.thn||pglHari().slice(0,4)));
 if(f.kat!=='semua')r=r.filter(x=>x.kategori===f.kat);return r}
const pglPeriode=()=>PGLF.mode==='bulan'?new Date((PGLF.bln||blnKini())+'-01T00:00').toLocaleDateString('id-ID',{month:'long',year:'numeric'}):PGLF.mode==='tahun'?'Tahun '+(PGLF.thn||pglHari().slice(0,4)):'Semua waktu';
const pglWarna=k=>PGL_WARNA[Math.max(0,PGL_KAT.indexOf(k))]||'#9ca3af';

async function vKeuangan(){if(!isMaster())return pop();let ls=[];try{ls=await APIK.semua()}catch(e){toast(e.message)}
 const r=pglSaring(ls),tot=r.reduce((a,x)=>a+(+x.nominal||0),0),tanpa=r.filter(x=>!(x.bukti||[]).length).length;
 const perK={};r.forEach(x=>perK[x.kategori]=(perK[x.kategori]||0)+(+x.nominal||0));const mx=Math.max(1,...Object.values(perK));
 const thnAda=[...new Set([pglHari().slice(0,4),...ls.map(x=>String(x.tanggal).slice(0,4))])].sort().reverse();
 let h='',hl='';for(const x of r){const t=x.tanggal;if(t!==hl){hl=t;h+=`<b class="sec" style="display:block;margin:12px 0 6px">${new Date(t+'T00:00').toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</b>`}
  h+=`<div class="card li" onclick="push(()=>vPglDetail(${x.id}))"><div><p class="k"><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${pglWarna(x.kategori)};margin-right:5px"></span>${esc(x.kategori)}${x.sumber==='csr'?' · ⚙️ otomatis':''}</p><h3 style="font-size:15px">${esc(x.keterangan||x.kategori)}</h3><p>${[x.penerima,x.metode].filter(Boolean).map(esc).join(' · ')}${(x.bukti||[]).length?` · 📎 ${x.bukti.length} bukti`:' · <span style="color:var(--r)">tanpa bukti</span>'}</p></div><b style="color:var(--r);white-space:nowrap">−${rp(x.nominal)}</b></div>`}
 render(bar('Catatan pengeluaran','Khusus akun master')+`<div class="w">
 <div class="card"><p class="k">Pengeluaran ${pglPeriode()}${PGLF.kat!=='semua'?' · '+esc(PGLF.kat):''}</p><h3 style="color:var(--r);font-size:24px">${rp(tot)}</h3><p class="muted">${r.length} catatan${tanpa?` · ${tanpa} belum ada bukti`:''}</p>
 ${Object.keys(perK).length>1?`<div class="bars" style="margin-top:8px">${Object.entries(perK).sort((a,b)=>b[1]-a[1]).map(([k,n])=>`<div class="r" onclick="PGLF.kat='${esc(k)}';STACK.pop();push(vKeuangan)"><span>${esc(k)}</span><div class="t"><i style="width:${n/mx*100}%;background:${pglWarna(k)}"></i></div><b style="font-size:12px">${rp(n)}</b></div>`).join('')}</div>`:''}</div>
 <div class="row" style="margin:0 0 10px"><button class="btn s" style="margin:0" onclick="PGLD={};PGLB=[];push(()=>vPglForm())">+ Catat pengeluaran</button><button class="btn o s" style="margin:0" onclick="PGLD={};PGLB=[];pglFotoDulu()">📷 Foto nota / bukti trf</button></div>
 <div class="chips" style="margin-bottom:8px">${[['bulan','Per bulan'],['tahun','Per tahun'],['semua','Semua']].map(([k,n])=>`<span class="chip ${PGLF.mode===k?'on':''}" onclick="PGLF.mode='${k}';STACK.pop();push(vKeuangan)">${n}</span>`).join('')}</div>
 ${PGLF.mode==='bulan'?`<input type="month" value="${PGLF.bln||blnKini()}" max="${blnKini()}" onchange="PGLF.bln=this.value;STACK.pop();push(vKeuangan)" style="margin-bottom:8px">`:PGLF.mode==='tahun'?`<select onchange="PGLF.thn=this.value;STACK.pop();push(vKeuangan)" style="margin-bottom:8px">${thnAda.map(y=>`<option ${(PGLF.thn||pglHari().slice(0,4))===y?'selected':''}>${y}</option>`).join('')}</select>`:''}
 <select onchange="PGLF.kat=this.value;STACK.pop();push(vKeuangan)" style="margin-bottom:8px"><option value="semua">Semua kategori</option>${PGL_KAT.map(k=>`<option ${PGLF.kat===k?'selected':''}>${k}</option>`).join('')}</select>
 ${h||'<div class="card empty">Belum ada pengeluaran di periode ini.</div>'}
 ${r.length?`<button class="btn o" onclick="pglExcel()">⬇️ Unduh Excel (${pglPeriode()})</button>`:''}
 <div class="info">${ic('info',18)}<span>Penambahan dana CSR dengan sumber <b>Dana pribadi</b> otomatis masuk ke sini (⚙️). Catatan ini hanya bisa dilihat akun master.</span></div></div>`)}

/* Mulai dari foto: pilih/ambil foto nota dulu, lalu isi form */
function pglFotoDulu(){pglTambahBukti('kamera',()=>push(()=>vPglForm()))}
function pglTambahBukti(t,lalu){if(PGLB.length>=6)return toast('Maksimal 6 bukti');
 const i=document.createElement('input');i.type='file';i.accept=t==='kamera'?'image/*':'application/pdf,image/*';if(t==='kamera')i.capture='environment';else i.multiple=true;
 i.onchange=async()=>{for(const f of [...i.files]){if(PGLB.length>=6)break;
   if(f.type==='application/pdf'||/\.pdf$/i.test(f.name)){if(f.size>10*1024*1024){toast(f.name+' lebih dari 10 MB');continue}PGLB.push({nama:f.name,pdf:f})}
   else{try{const img=await kecilkan(f,1600,.82);PGLB.push({nama:'Bukti '+(PGLB.length+1),img})}catch(e){toast(f.name+': bukan foto/PDF')}}}
  lalu?lalu():vPglForm(PGLCUR?.id,1)};i.click()}
function simpanPGLD(){['nominal','tanggal','keterangan','penerima','metode_lain'].forEach(k=>{const e=$('#pg_'+k);if(e)PGLD[k]=e.value})}

async function vPglForm(id,segar){if(!isMaster())return pop();
 if(!segar){if(id){const ls=await APIK.semua().catch(()=>[]);const x=ls.find(y=>y.id==id);if(!x)return toast('Catatan tidak ditemukan');PGLCUR=x;PGLD={...x,nominal:Number(x.nominal).toLocaleString('id-ID'),buktiLama:[...(x.bukti||[])]};PGLB=[]}
  else{PGLCUR=null;PGLD={tanggal:pglHari(),kategori:'',metode:'Transfer',...PGLD}}}
 const oto=PGLCUR?.sumber==='csr',lama=PGLD.buktiLama||[],urls=await APIK.url(lama).catch(()=>({}));
 render(bar(id?'Ubah pengeluaran':'Catat pengeluaran',oto?'Dari kas CSR (otomatis)':'Keuangan master')+`<div class="w">
 ${oto?'<div class="note">Dibuat otomatis dari penambahan dana CSR (dana pribadi). Nominal & tanggal mengikuti catatan kas CSR; di sini Bapak bisa menambah bukti transfer & keterangan.</div>':''}
 <div class="card">
 <label class="lbl" style="margin-top:0">Jumlah</label><input id="pg_nominal" inputmode="numeric" oninput="fmtRp(this)" value="${esc(PGLD.nominal||'')}" placeholder="Rp" ${oto?'disabled':''}>
 <label class="lbl">Tanggal</label><input id="pg_tanggal" type="date" max="${pglHari()}" value="${esc(PGLD.tanggal||'')}" ${oto?'disabled':''}>
 ${oto?'':`<label class="lbl">Kategori</label><div class="chips">${PGL_KAT.filter(k=>k!=='Dana CSR Rumah Aspirasi').map(k=>`<span class="chip ${PGLD.kategori===k?'on':''}" onclick="simpanPGLD();PGLD.kategori='${k}';vPglForm(${id||0},1)">${k}</span>`).join('')}</div>`}
 <label class="lbl">Untuk apa?</label><textarea id="pg_keterangan" placeholder="Contoh: Bensin ambulans antar pasien ke Adam Malik">${esc(PGLD.keterangan||'')}</textarea>
 <label class="lbl">Dibayar ke / penerima <span class="muted">(opsional)</span></label><input id="pg_penerima" value="${esc(PGLD.penerima||'')}" placeholder="Nama toko / orang">
 <label class="lbl">Cara bayar</label><div class="chips">${PGL_METODE.map(k=>`<span class="chip ${PGLD.metode===k?'on':''}" onclick="simpanPGLD();PGLD.metode='${k}';vPglForm(${id||0},1)">${k}</span>`).join('')}</div></div>
 <div class="card"><b>Bukti</b> <span class="muted">(opsional)</span><p class="muted">Bukti transfer, nota, kuitansi, atau tangkapan layar. Boleh lebih dari satu, maks. 6.</p>
 ${lama.map((p,i)=>`<div class="up"><div class="nm">${/\.pdf$/.test(p)?'📄 PDF':`<img src="${urls[p]||''}" style="width:44px;height:44px;object-fit:cover;border-radius:8px;vertical-align:middle;margin-right:8px">`}Bukti tersimpan ${i+1}</div><button class="btn r s" style="width:auto;margin:0;padding:8px 12px" onclick="simpanPGLD();PGLD.buktiLama.splice(${i},1);vPglForm(${id||0},1)">Hapus</button></div>`).join('')}
 ${PGLB.map((b,i)=>`<div class="up"><div class="nm">${b.img?`<img src="${b.img}" style="width:44px;height:44px;object-fit:cover;border-radius:8px;vertical-align:middle;margin-right:8px">`:'📄 '}${esc(b.nama)}<small class="ok">✓ siap disimpan</small></div><button class="btn r s" style="width:auto;margin:0;padding:8px 12px" onclick="simpanPGLD();PGLB.splice(${i},1);vPglForm(${id||0},1)">Hapus</button></div>`).join('')}
 <div class="row"><button class="btn o s" onclick="simpanPGLD();pglTambahBukti('kamera')">${ic('cam',16)} Foto</button><button class="btn o s" onclick="simpanPGLD();pglTambahBukti('berkas')">${ic('doc',16)} Galeri / PDF</button></div></div>
 <button class="btn g" onclick="pglSimpan(${id||0})">Simpan</button><button class="btn o" onclick="pop()">Batal</button></div>`)}

async function pglSimpan(id){simpanPGLD();const oto=PGLCUR?.sumber==='csr',n=angkaRp(PGLD.nominal);
 if(!oto){if(!n)return toast('Isi jumlah pengeluaran');if(!PGLD.tanggal)return toast('Pilih tanggal');if(PGLD.tanggal>pglHari())return toast('Tanggal tidak boleh setelah hari ini');if(!PGLD.kategori)return toast('Pilih kategori')}
 if(!oto&&!String(PGLD.keterangan||'').trim())return toast('Tulis untuk apa pengeluaran ini');
 const b=event.target;b.disabled=true;b.textContent='Menyimpan…';
 try{const baru=[];for(const x of PGLB)baru.push(await APIK.unggah(x));
  const bukti=[...(PGLD.buktiLama||[]),...baru],dasar={keterangan:String(PGLD.keterangan||'').trim()||null,penerima:String(PGLD.penerima||'').trim()||null,metode:PGLD.metode||null,bukti};
  await APIK.simpan(oto?dasar:{...dasar,nominal:n,tanggal:PGLD.tanggal,kategori:PGLD.kategori},id||null);
  PGLD={};PGLB=[];PGLCUR=null;toast('Pengeluaran tersimpan');STACK.pop();if(id)STACK.pop();STACK.pop();push(vKeuangan)}
 catch(e){toast(e.message);b.disabled=false;b.textContent='Simpan'}}

async function vPglDetail(id){if(!isMaster())return pop();const ls=await APIK.semua().catch(()=>[]),x=ls.find(y=>y.id==id);if(!x)return toast('Catatan tidak ditemukan');
 const urls=await APIK.url(x.bukti||[]).catch(()=>({}));
 render(bar(rp(x.nominal),esc(x.kategori))+`<div class="w"><div class="card">
 <p class="k">${new Date(x.tanggal+'T00:00').toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}${x.sumber==='csr'?' · ⚙️ otomatis dari kas CSR':''}</p>
 <h3 style="color:var(--r);font-size:22px">−${rp(x.nominal)}</h3><p style="margin-top:6px">${esc(x.keterangan||'-')}</p>
 <p class="muted" style="margin-top:6px">${x.penerima?'Penerima: '+esc(x.penerima)+'<br>':''}${x.metode?'Cara bayar: '+esc(x.metode):''}</p></div>
 <div class="card"><b>Bukti (${(x.bukti||[]).length})</b>${(x.bukti||[]).length?`<div class="ph">${x.bukti.map(p=>/\.pdf$/.test(p)?`<a class="btn o s" href="${urls[p]||'#'}" target="_blank">📄 Buka PDF</a>`:`<a href="${urls[p]||'#'}" target="_blank"><img src="${urls[p]||''}"></a>`).join('')}</div>`:'<p class="muted">Belum ada bukti. Ketuk Ubah untuk menambahkan foto nota / bukti transfer.</p>'}</div>
 <button class="btn" onclick="push(()=>vPglForm(${x.id}))">✎ Ubah / tambah bukti</button>
 ${x.sumber==='csr'?'<p class="muted" style="text-align:center">Untuk menghapus, hapus catatan dananya di Riwayat kas CSR.</p>':`<button class="btn r" onclick="pglHapus(${x.id})">Hapus</button>`}</div>`)}
async function pglHapus(id){if(!confirm('Hapus catatan pengeluaran ini? Tidak bisa dikembalikan.'))return;try{await APIK.hapus(id);toast('Dihapus');STACK.pop();STACK.pop();push(vKeuangan)}catch(e){toast(e.message)}}

function pglExcel(){kerja(async()=>{await muatXls();const ls=pglSaring(await APIK.semua()).slice().sort((a,b)=>a.tanggal<b.tanggal?-1:1),tot=ls.reduce((a,x)=>a+(+x.nominal||0),0);
 const rows=[['Tanggal','Kategori','Keterangan','Penerima','Cara bayar','Nominal (Rp)','Jumlah bukti','Asal catatan'],...ls.map(x=>[x.tanggal,x.kategori,x.keterangan||'',x.penerima||'',x.metode||'',+x.nominal,(x.bukti||[]).length,x.sumber==='csr'?'Otomatis (kas CSR)':'Manual']),['','','','','TOTAL',tot,'','']];
 const perK={};ls.forEach(x=>perK[x.kategori]=(perK[x.kategori]||0)+(+x.nominal||0));
 simpanXls([['Pengeluaran',rows,[12,26,40,22,14,16,12,18]],['Per kategori',[['Kategori','Total (Rp)'],...Object.entries(perK).sort((a,b)=>b[1]-a[1]),['TOTAL',tot]],[30,18]]],'Pengeluaran_Master_'+pglPeriode().replace(/\s+/g,'_'))})}
