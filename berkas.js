/* RASA · Berkas tambahan, dokumen fisik & status Dukcapil (17 Des 2026) */
const DUK_ST={diteruskan:'Diteruskan ke Disdukcapil',diproses:'Sedang diproses Disdukcapil',selesai:'Selesai, dokumen siap diambil'};
const stLabel=(l,s)=>l&&l.kategori==='dukcapil'&&DUK_ST[s]?DUK_ST[s]:s==='diteruskan'&&l&&l.dinas?'Diteruskan ke '+l.dinas:STL[s];
const FISIK_SARAN={dukcapil:['KK asli','KTP-el asli','Akta kelahiran asli','Buku nikah / akta nikah','Akta cerai','Leges akta cerai (Pengadilan Agama)','Surat pindah','Surat keterangan kelurahan','Pas foto','Fotokopi KK','Fotokopi KTP'],lain:['Surat pengantar RT/RW','Surat keterangan kelurahan','Fotokopi KTP','Fotokopi KK']};
let TDOK=[],TDID=null;
function kartuTambahDok(l){if(!AKTIF.includes(l.status))return'';const kurang=l.status==='kurang';
 return `<div class="card"${kurang?' style="border:1.5px solid var(--r)"':''}><b>${kurang?'Lengkapi berkas':'Berkas tambahan'}</b><p class="muted" style="margin-top:4px">${kurang?'Unggah foto berkas yang diminta. Tim akan memeriksanya kembali.':'Kirim foto berkas tambahan bila diminta tim atau dinas.'}</p>
 <button class="btn ${kurang?'':'o'} s" onclick="TDOK=[];push(()=>vTambahDok(${l.id},${kurang?1:0}))">${ic('cam',16)} Unggah berkas tambahan</button></div>`}
function vTambahDok(id,kurang){TDID=id;render(bar('Berkas tambahan','Foto berkas yang diminta')+`<div class="w">
 ${TDOK.map((d,i)=>`<div class="card"><img src="${d.img}" style="width:100%;max-height:220px;object-fit:contain;border-radius:8px"><label class="lbl">Nama berkas</label><input value="${esc(d.nama)}" oninput="TDOK[${i}].nama=this.value"><button class="btn r s" onclick="TDOK.splice(${i},1);vTambahDok(${id},${kurang})">Hapus</button></div>`).join('')}
 ${TDOK.length<5?`<button class="btn o" onclick="ambilTDok(${id},${kurang})">${ic('cam',16)} ${TDOK.length?'Tambah foto lagi':'Ambil / pilih foto berkas'}</button>`:''}
 <div class="card"><label class="lbl" style="margin-top:0">Keterangan (opsional)</label><textarea id="tdk" placeholder="Mis. leges akta cerai sudah diurus ke Pengadilan Agama"></textarea></div>
 <button class="btn g" onclick="kirimTDok(${id})">Kirim berkas</button><button class="btn o" onclick="pop()">Batal</button>
 <p class="muted" style="text-align:center">Maksimal 5 foto sekali kirim. Dokumen asli tetap dibawa ke Rumah Aspirasi bila diminta.</p></div>`)}
async function ambilTDok(id,k){const f=await pilihFoto();if(!f)return;TDOK.push({nama:'Berkas tambahan '+(TDOK.length+1),img:f});vTambahDok(id,k)}
async function kirimTDok(id){if(!TDOK.length)return toast('Tambahkan foto berkas dulu');if(TDOK.some(d=>!d.nama.trim()))return toast('Isi nama setiap berkas');const ket=$('#tdk').value.trim();
 try{toast('Mengunggah…');const dok=[];for(const [i,d] of TDOK.entries())dok.push({nama:d.nama.trim(),path:await API.up('foto',ME.id,d.img,'t'+i,'dok')});
  if(DEMO){const ls=LS.get('laporan',[]),l=ls.find(x=>x.id==id);l.dokumen=[...(l.dokumen||[]),...dok.map(d=>({...d,tambahan:true,t:nowISO()}))];if(l.status==='kurang')l.status='diverifikasi';LS.set('laporan',ls);API._log(id,l.status,'Berkas tambahan dikirim: '+dok.map(d=>d.nama).join(', '))}
  else{const {error}=await sb.rpc('laporan_tambah_dok',{p_id:id,p_dok:dok,p_ket:ket||null});if(error)throw Error(errMsg(error))}
  TDOK=[];toast('Berkas terkirim');STACK.pop();STACK.pop();push(()=>vStatus(id))}catch(e){toast(e.message)}}
/* Dokumen fisik */
function kartuFisik(l,tim){const f=l.berkas_fisik||[];if(!tim&&!f.length)return'';const pegang=f.filter(x=>!x.kembali);
 return `<div class="card"><b>${tim?'Dokumen fisik di Rumah Aspirasi':'Dokumen asli Anda di Rumah Aspirasi'}</b>
 ${f.length?f.map(x=>`<div class="up"><div class="nm">${esc(x.nama)}<small class="${x.kembali?'':'ok'}">${x.kembali?'↩ Dikembalikan '+tglp(x.kembali):'Diterima '+tglp(x.terima)}</small></div>${x.diteruskan&&!x.kembali?'<span class="pill">Di Dukcapil</span>':''}</div>`).join(''):'<p class="muted" style="margin-top:6px">Belum ada dokumen fisik yang dicatat.</p>'}
 ${tim?`<button class="btn o s" onclick="push(()=>vFisik(${l.id}))">${f.length?'Perbarui':'Catat'} dokumen fisik</button>${pegang.length?`<p class="muted" style="margin-top:6px">${pegang.length} dokumen masih dipegang/diproses. Kembalikan ke warga saat selesai.</p>`:''}`:pegang.length?'<p class="muted" style="margin-top:6px">Dokumen dikembalikan saat urusan selesai. Bawa nomor tiket saat mengambil.</p>':''}</div>`}
let FSK=[],FSKL=null;
async function vFisik(id,ulang){if(!ulang){const d=await API.detail(id);FSKL=d.l;FSK=JSON.parse(JSON.stringify(d.l.berkas_fisik||[]))}const l=FSKL,sar=(FISIK_SARAN[l.kategori]||FISIK_SARAN.lain).filter(s=>!FSK.some(x=>x.nama===s));
 render(bar('Dokumen fisik',l.kode+' · diserahkan warga ke Rumah Aspirasi')+`<div class="w">
 <div class="card"><b>Tercatat (${FSK.length})</b>${FSK.map((x,i)=>`<div style="border-top:1px solid #eee;padding:8px 0;margin-top:8px"><div class="li" style="cursor:default"><div><b>${esc(x.nama)}</b><p class="muted">Diterima ${tglp(x.terima)}${x.kembali?' · dikembalikan '+tglp(x.kembali):''}</p></div><span class="muted" style="cursor:pointer" onclick="FSK.splice(${i},1);vFisik(${id},1)">Hapus</span></div>
  <label class="chk"><input type="checkbox" ${x.diteruskan?'checked':''} onchange="FSK[${i}].diteruskan=this.checked?nowISO():null"><span>Sudah diserahkan ke Dukcapil/dinas</span></label>
  <label class="chk"><input type="checkbox" ${x.kembali?'checked':''} onchange="FSK[${i}].kembali=this.checked?nowISO():null;vFisik(${id},1)"><span>Sudah dikembalikan ke warga</span></label></div>`).join('')||'<p class="muted" style="margin-top:6px">Belum ada.</p>'}</div>
 <div class="card"><b>Tambah dokumen yang diterima</b><div class="chips" style="margin-top:10px">${sar.map(s=>`<span class="chip" onclick="FSK.push({nama:'${s}',terima:nowISO()});vFisik(${id},1)">+ ${s}</span>`).join('')}</div>
 <div class="row" style="margin-top:8px"><input id="fsn" placeholder="Dokumen lain"><button class="btn s" style="flex:0 0 80px;margin:0" onclick="const v=$('#fsn').value.trim();if(v){FSK.push({nama:v,terima:nowISO()});vFisik(${id},1)}">Tambah</button></div></div>
 <button class="btn g" onclick="simpanFisik(${id})">Simpan & kabari warga</button><button class="btn o" onclick="pop()">Batal</button></div>`)}
async function simpanFisik(id){const lama=FSKL.berkas_fisik||[],baru=FSK.filter(x=>!lama.some(y=>y.nama===x.nama)).map(x=>x.nama),kmb=FSK.filter(x=>x.kembali&&!lama.find(y=>y.nama===x.nama&&y.kembali)).map(x=>x.nama),trs=FSK.filter(x=>x.diteruskan&&!x.kembali&&!lama.find(y=>y.nama===x.nama&&y.diteruskan)).map(x=>x.nama);
 const ket=[baru.length?'Dokumen asli diterima Rumah Aspirasi: '+baru.join(', '):'',trs.length?'Diserahkan ke dinas: '+trs.join(', '):'',kmb.length?'Dikembalikan ke warga: '+kmb.join(', '):''].filter(Boolean).join('. ');
 try{if(DEMO){const ls=LS.get('laporan',[]);ls.find(x=>x.id==id).berkas_fisik=FSK;LS.set('laporan',ls);if(ket)API._log(id,FSKL.status,ket)}else{const {error}=await sb.rpc('laporan_fisik',{p_id:id,p_list:FSK,p_ket:ket||null});if(error)throw Error(errMsg(error))}
  toast('Tersimpan');STACK.pop();STACK.pop();push(()=>vStatus(id))}catch(e){toast(e.message)}}
