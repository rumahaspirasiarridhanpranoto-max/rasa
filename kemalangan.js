/* =====================================================================
   SANTUNAN KEMALANGAN — kabar duka warga dicatat cepat tanpa proposal/undangan.
   Dicatat admin, master, atau relawan di lapangan. Tidak pernah ditahan.
   Bapak (master) menentukan bentuk & nilai santunan; uang duka/sembako/papan bunga memotong dana CSR.
   Data disimpan di tabel proposal dengan jenis 'kemalangan' (kode SK-xxxx).
   ===================================================================== */
const DUKA_SUMBER=['Kabar dari relawan','WhatsApp warga / keluarga','Pengumuman masjid / gereja','Kepling / kelurahan','Datang ke Rumah Aspirasi','Lainnya'];
const DUKA_BENTUK=['Uang duka','Sembako','Papan bunga duka','Takziah / kunjungan Bapak'];
const DUKA_HUB=['Warga biasa','Konstituen / pendukung','Tokoh masyarakat / agama','Relawan / tim Rumah Aspirasi','Keluarga / kerabat Bapak'];
let DK={},DKBERKAS=[];
const hariDuka=()=>new Date(Date.now()+7*36e5).toISOString().slice(0,10);
function simpanDK(){['nama','tgl','makam','alamat','waris','hp','ket','sumber_lain'].forEach(k=>{const e=$('#dk_'+k);if(e)DK[k]=e.value})}
function bolehDuka(){return isTim()||(ME&&ME.role==='relawan'&&ME.status==='aktif')}

function vDukaBaru(segar){if(!bolehDuka())return toast('Khusus tim & relawan Rumah Aspirasi');
 if(!segar){DK={tgl:hariDuka(),kecamatan:ME.kecamatan||'',kelurahan:'',bentuk:['Uang duka'],sumber:isTim()?'':'Kabar dari relawan',hub:'Warga biasa'};DKBERKAS=[]}
 const kecs=[...Object.keys(KEC),'Luar Kota Binjai'],kels=KEC[DK.kecamatan]||[];
 render(bar('Kabar duka','Usulan santunan kemalangan')+`<div class="w">
 <div class="info">${ic('info',18)}<span>Untuk warga yang tertimpa kemalangan, <b>tanpa perlu proposal atau undangan</b>. Cukup catat kabarnya, Bapak yang menentukan bentuk & nilai santunan. Jangan menjanjikan nominal kepada keluarga.</span></div>
 <div class="card"><b>Almarhum / almarhumah</b>
 <label class="lbl">Nama lengkap</label><input id="dk_nama" value="${esc(DK.nama||'')}" placeholder="Contoh: Ahmad Syahputra">
 <div class="row"><div style="flex:1"><label class="lbl">Tanggal wafat</label><input id="dk_tgl" type="date" max="${hariDuka()}" value="${esc(DK.tgl||'')}"></div><div style="flex:1"><label class="lbl">Pemakaman (opsional)</label><input id="dk_makam" value="${esc(DK.makam||'')}" placeholder="Mis. ba'da Zuhur"></div></div>
 <label class="lbl">Siapa almarhum bagi Rumah Aspirasi?</label><div class="chips">${DUKA_HUB.map(h=>`<span class="chip ${DK.hub===h?'on':''}" onclick="simpanDK();DK.hub='${h}';vDukaBaru(1)">${h}</span>`).join('')}</div></div>
 <div class="card"><b>Rumah duka</b>
 <label class="lbl">Kecamatan</label><select onchange="simpanDK();DK.kecamatan=this.value;DK.kelurahan='';vDukaBaru(1)"><option value="">— Pilih —</option>${kecs.map(k=>`<option ${DK.kecamatan===k?'selected':''}>${k}</option>`).join('')}</select>
 ${kels.length?`<label class="lbl">Kelurahan</label><select onchange="DK.kelurahan=this.value"><option value="">— Pilih —</option>${kels.map(k=>`<option ${DK.kelurahan===k?'selected':''}>${k}</option>`).join('')}</select>`:''}
 <label class="lbl">Alamat rumah duka</label><input id="dk_alamat" value="${esc(DK.alamat||'')}" placeholder="Jalan, gang, nomor, patokan"></div>
 <div class="card"><b>Keluarga yang bisa dihubungi</b>
 <label class="lbl">Nama ahli waris / keluarga</label><input id="dk_waris" value="${esc(DK.waris||'')}" placeholder="Contoh: Siti (istri)">
 <label class="lbl">No. WhatsApp keluarga <span class="muted">(bila ada)</span></label><input id="dk_hp" inputmode="tel" value="${esc(DK.hp||'')}"></div>
 <div class="card"><b>Dari mana kabarnya?</b><div class="chips" style="margin-top:8px">${DUKA_SUMBER.map(h=>`<span class="chip ${DK.sumber===h?'on':''}" onclick="simpanDK();DK.sumber='${h}';vDukaBaru(1)">${h}</span>`).join('')}</div>
 ${DK.sumber==='Lainnya'?`<input id="dk_sumber_lain" style="margin-top:8px" value="${esc(DK.sumber_lain||'')}" placeholder="Tulis sumber kabar">`:''}
 <label class="lbl">Usulan bentuk santunan <span class="muted">(boleh lebih dari satu)</span></label><div class="chips">${DUKA_BENTUK.map(h=>`<span class="chip ${DK.bentuk.includes(h)?'on':''}" onclick="simpanDK();DK.bentuk=DK.bentuk.includes('${h}')?DK.bentuk.filter(x=>x!=='${h}'):[...DK.bentuk,'${h}'];vDukaBaru(1)">${h}</span>`).join('')}</div>
 <label class="lbl">Keterangan (opsional)</label><textarea id="dk_ket" placeholder="Kondisi keluarga, penyebab bila diketahui, anak yatim yang ditinggal, dll.">${esc(DK.ket||'')}</textarea></div>
 <div class="card"><b>Bukti</b> <span class="muted">(opsional)</span><p class="muted">Foto surat kematian, pengumuman masjid, tangkapan layar kabar duka, atau foto rumah duka. Tidak wajib, kabar lisan pun boleh dicatat.</p>
 ${DKBERKAS.map((b,i)=>`<div class="up"><div class="nm">${esc(b.nama)}<small class="ok">✓ siap dikirim</small></div><button class="btn r s" style="width:auto;margin:0;padding:8px 12px" onclick="simpanDK();DKBERKAS.splice(${i},1);vDukaBaru(1)">Hapus</button></div>`).join('')}
 <div class="row"><button class="btn o s" onclick="simpanDK();fotoDuka('berkas')">${ic('doc',16)} Pilih foto / PDF</button><button class="btn o s" onclick="simpanDK();fotoDuka('kamera')">${ic('cam',16)} Foto langsung</button></div></div>
 <label class="chk"><input type="checkbox" id="dk_ok"><span>Kabar ini sudah saya pastikan benar. Santunan berasal dari dana CSR Rumah Aspirasi (bukan dana pemerintah); bentuk dan nilainya diputuskan Bapak.</span></label>
 <button class="btn" onclick="kirimDuka()">Kirim kabar duka</button></div>`)}

function fotoDuka(t){if(DKBERKAS.length>=5)return toast('Maksimal 5 berkas');
 const i=document.createElement('input');i.type='file';i.accept=t==='kamera'?'image/*':'application/pdf,image/*';if(t==='kamera')i.capture='environment';else i.multiple=true;
 i.onchange=async()=>{for(const f of [...i.files]){if(DKBERKAS.length>=5)break;
   if(f.type==='application/pdf'||/\.pdf$/i.test(f.name)){if(f.size>10*1024*1024){toast(f.name+' lebih dari 10 MB');continue}DKBERKAS.push({nama:f.name,pdf:f})}
   else{try{DKBERKAS.push({nama:'Foto '+(DKBERKAS.filter(b=>b.img).length+1),img:await kecilkan(f,1600,.8)})}catch(e){toast(f.name+': bukan foto/PDF')}}}
  vDukaBaru(1)};i.click()}

async function kirimDuka(){simpanDK();const hp=String(DK.hp||'').replace(/\D/g,''),nama=String(DK.nama||'').trim();
 if(!nama)return toast('Isi nama almarhum / almarhumah');if(!DK.tgl)return toast('Isi tanggal wafat');if(DK.tgl>hariDuka())return toast('Tanggal wafat tidak boleh setelah hari ini');
 if(!DK.kecamatan)return toast('Pilih kecamatan rumah duka');if(!String(DK.alamat||'').trim())return toast('Isi alamat rumah duka');
 if(!String(DK.waris||'').trim())return toast('Isi nama keluarga yang bisa dihubungi');if(hp&&hp.length<10)return toast('Nomor WhatsApp keluarga belum benar');
 if(!DK.sumber)return toast('Pilih dari mana kabarnya');if(!DK.bentuk.length)return toast('Pilih minimal satu usulan bentuk santunan');if(!$('#dk_ok').checked)return toast('Centang pernyataan dulu');
 const sumber=DK.sumber==='Lainnya'?(String(DK.sumber_lain||'').trim()||'Lainnya'):DK.sumber;
 const isi=[`Kabar dari: ${sumber}`,`Almarhum: ${DK.hub}`,String(DK.ket||'').trim()].filter(Boolean).join('\n');
 const b=event.target;b.disabled=true;b.textContent='Mengirim…';
 try{const p=await APIP.kirim({jenis:'kemalangan',lembaga:nama,judul:'Duka cita: '+nama,isi,manfaat:'pribadi',penerima:null,kecamatan:DK.kecamatan,kelurahan:DK.kelurahan||null,alamat:DK.alamat.trim(),tgl_acara:DK.tgl,waktu_acara:String(DK.makam||'').trim()||null,nominal:null,barang:DK.bentuk.join(', '),papan_ucapan:null,libat_bk:false,libat_ket:null,kontak_nama:DK.waris.trim(),kontak_hp:hp||null,langsung:isTim()},DKBERKAS);
  DK={};DKBERKAS=[];
  render(bar('Terkirim','',0)+`<div class="w"><div class="card" style="text-align:center;padding:28px 16px"><div style="font-size:42px">🕊️</div><h2 style="font-size:18px;margin:10px 0 4px">Kabar duka tercatat</h2><p class="muted">Nomor</p><p style="font-size:24px;font-weight:800;color:var(--b)">${p.kode}</p><p class="muted" style="margin-top:8px">Tim & Bapak sudah mendapat notifikasi. Bentuk dan nilai santunan akan diputuskan Bapak.</p></div>
  <div class="note">Bila keluarga perlu mengurus <b>akta kematian</b>, bantu lewat menu <b>Dukcapil</b>.</div>
  <button class="btn" onclick="pop()">Selesai</button></div>`)}
 catch(e){toast(errP(e));b.disabled=false;b.textContent='Kirim kabar duka'}}

/* Relawan: daftar kabar duka yang pernah dicatat */
async function vDukaSaya(){let ps=[];try{ps=(await APIP.saya()).filter(p=>p.jenis==='kemalangan')}catch(e){toast(e.message)}
 render(bar('Kabar duka','Santunan kemalangan')+`<div class="w">
 <button class="btn" onclick="push(()=>vDukaBaru())">🕊️ Catat kabar duka baru</button>
 <div class="info">${ic('info',18)}<span>Catat bila ada warga yang meninggal di lingkungan Anda. Tidak perlu proposal atau undangan. Jangan menjanjikan nominal kepada keluarga, keputusan ada di Bapak.</span></div>
 <h3 class="sec">Yang pernah saya catat</h3>${ps.map(p=>`<div class="card li" onclick="push(()=>vProposalStatus(${p.id}))"><div><p class="k">${p.kode} · ${tglA(p.tgl_acara)}</p><h3>Alm. ${esc(p.lembaga)}</h3><p>${esc(p.kelurahan||p.kecamatan)}</p></div><span class="pill ${PCLS[p.status]}">${p.status==='selesai'?'Sudah diserahkan':PSTW[p.status]}</span></div>`).join('')||'<div class="card empty">Belum ada.</div>'}</div>`)}
