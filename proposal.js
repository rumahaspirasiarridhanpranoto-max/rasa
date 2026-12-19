/* =====================================================================
   PROPOSAL & UNDANGAN — semua proposal masuk satu pintu, dikelompokkan per kategori.
   Kepentingan banyak orang di Kec. Binjai Kota = prioritas; di luar Kec. Binjai Kota = ditahan.
   Admin menyaring & meninjau, master memutuskan. Dana dari CSR pribadi, ada batas per bulan.
   ===================================================================== */
const PJ={
 dana:{n:'Dana kegiatan / sponsor',s:'17-an, turnamen, pengajian, wisuda, lomba',i:'doc',c:'#344cb8',h:14,berkas:'Proposal (PDF) atau foto halaman proposal'},
 undangan:{n:'Undangan hadir / sambutan',s:'Acara warga, rapat, peresmian',i:'users',c:'#13897b',h:3,berkas:'Foto surat undangan'},
 papan_bunga:{n:'Papan bunga',s:'Pernikahan, duka cita, peresmian',i:'heart',c:'#c0302b',h:0,berkas:'Foto undangan / kabar duka (opsional)'},
 pembangunan:{n:'Bantuan pembangunan / barang',s:'Rumah ibadah, sarana umum, peralatan',i:'home',c:'#24a06b',h:14,berkas:'Proposal (PDF) atau foto tiap halaman, foto lokasi'},
 kemalangan:{n:'Santunan kemalangan',s:'Kabar duka warga, tanpa proposal/undangan',i:'heart',c:'#4b5563',h:0,berkas:'Foto surat kematian / pengumuman masjid (opsional)'}
};
const PM={umum:['Masyarakat umum','Dirasakan warga banyak: satu lingkungan, jamaah, umum'],kelompok:['Kelompok / organisasi','Karang taruna, majelis taklim, klub olahraga, sekolah'],pribadi:['Pribadi / keluarga','Hajatan, duka cita, kebutuhan satu keluarga']};
const PST={diterima:'Baru',ditinjau:'Ditinjau admin',kurang:'Berkas kurang',ditahan:'Ditahan',disetujui:'Disetujui',sebagian:'Disetujui sebagian',ditolak:'Ditolak',selesai:'Selesai'};
const PSTW={...PST,ditinjau:'Sedang ditinjau',ditahan:'Dalam antrean',ditolak:'Belum dapat dibantu'};
const PCLS={diterima:'',ditinjau:'ditinjau',kurang:'kurang',ditahan:'menunggu',disetujui:'selesai',sebagian:'diproses',ditolak:'ditolak',selesai:'selesai'};
const PPRI={utama:['⭐ Prioritas','selesai'],biasa:['Biasa',''],ditahan:['Ditahan','menunggu'],luar:['Luar wilayah','']};
const priK=p=>p.prioritas==='ditahan'&&p.status!=='ditahan'?'luar':p.prioritas;
const PKEP=j=>j==='undangan'?{disetujui:'Hadir',sebagian:'Diwakilkan',ditolak:'Tidak bisa hadir',selesai:'Sudah dihadiri'}
 :j==='papan_bunga'?{disetujui:'Kirim papan bunga',ditolak:'Tidak dikirim',selesai:'Papan bunga sudah dikirim'}
 :j==='kemalangan'?{disetujui:'Beri santunan',sebagian:'Santunan sebagian',ditolak:'Tidak diberi santunan',selesai:'Santunan sudah diserahkan'}
 :{disetujui:'Setujui',sebagian:'Setujui sebagian',ditolak:'Tolak',selesai:'Dana / barang sudah diserahkan'};
const ALASAN_TOLAK=['Kurang bermanfaat bagi masyarakat luas','Dana CSR bulan ini telah habis','Waktu pengajuan terlalu mepet','Di luar wilayah prioritas (Kec. Binjai Kota)','Lembaga ini sudah dibantu tahun ini','Berkas tidak lengkap / tidak jelas'];
const PUTUS=['disetujui','sebagian','ditolak','selesai'],P_BUKA=['diterima','ditinjau','kurang'];
const rp=n=>n==null||n===''?'-':'Rp'+Number(n).toLocaleString('id-ID');
const angkaRp=v=>{const n=String(v||'').replace(/\D/g,'');return n?+n:null};
const fmtRp=el=>{const n=angkaRp(el.value);el.value=n==null?'':n.toLocaleString('id-ID')};
const tglA=d=>d?new Date(d+'T00:00:00').toLocaleDateString('id-ID',{weekday:'short',day:'numeric',month:'short',year:'numeric'}):'-';
const sisaHari=d=>d?Math.round((new Date(d+'T00:00:00')-new Date(new Date().toDateString()))/864e5):null;
const hTag=d=>{const h=sisaHari(d);return h==null?'':h<0?`<b style="color:var(--m)">sudah lewat</b>`:h===0?'<b style="color:var(--r)">hari ini</b>':`<b style="color:${h<=7?'var(--r)':'var(--t)'}">H-${h}</b>`};
const blnIniP=t=>{if(!t)return false;const a=new Date(t),b=new Date();return a.getFullYear()===b.getFullYear()&&a.getMonth()===b.getMonth()};
const errP=e=>{const m=String(e&&e.message||e);return /BATAS_HARIAN/.test(m)?'Batas 3 proposal per hari sudah tercapai. Coba lagi besok.':/NOMINAL_WAJIB/.test(m)?'Isi nominal yang disetujui':/ALASAN_WAJIB/.test(m)?'Tulis alasan penolakan':errMsg(e)};

/* ---------- Data ---------- */
const APIP={
 async saya(){if(DEMO)return LS.get('proposal',[]).filter(p=>p.pengaju_id===ME.id).reverse();const {data,error}=await sb.from('proposal').select('*').eq('pengaju_id',ME.id).order('created_at',{ascending:false});if(error)throw Error(errMsg(error));return data||[]},
 async semua(){if(DEMO){const us=LS.get('users',[]);return LS.get('proposal',[]).map(p=>({...p,pengaju:us.find(u=>u.id===p.pengaju_id)})).reverse()}const {data,error}=await sb.from('proposal').select('*,pengaju:profiles!proposal_pengaju_id_fkey(nama,hp,kecamatan,kelurahan)').order('created_at',{ascending:false});if(error)throw Error(errMsg(error));return data||[]},
 async detail(id){if(DEMO){const p=(await APIP.semua()).find(x=>x.id==id);return{...p,dokumen:(p.dokumen||[]).map(d=>({...d,url:d.path}))}}const {data:p,error}=await sb.from('proposal').select('*,pengaju:profiles!proposal_pengaju_id_fkey(nama,hp,kecamatan,kelurahan,alamat)').eq('id',id).single();if(error)throw Error(errMsg(error));
  const paths=[...(p.foto||[]),...(p.dokumen||[]).map(d=>d.path)];
  if(paths.length){const {data:s}=await sb.storage.from('foto').createSignedUrls(paths,3600);const m={};(s||[]).forEach(x=>m[x.path]=x.signedUrl);p.foto=(p.foto||[]).map(f=>m[f]).filter(Boolean);p.dokumen=(p.dokumen||[]).map(d=>({...d,url:m[d.path]}))}
  return p},
 async unggah(b){const ts=Date.now()+'_'+Math.random().toString(36).slice(2,6);
  if(b.pdf){if(b.pdf.size>10*1024*1024)throw Error('Berkas PDF maksimal 10 MB');const p=`${ME.id}/proposal/${ts}.pdf`;const {error}=await sb.storage.from('foto').upload(p,b.pdf,{contentType:'application/pdf'});if(error)throw Error('Gagal mengunggah PDF: '+error.message);return p}
  const p=`${ME.id}/proposal/${ts}.jpg`;const {error}=await sb.storage.from('foto').upload(p,dataURLtoBlob(b.img),{contentType:'image/jpeg'});if(error)throw Error('Gagal mengunggah foto: '+error.message);return p},
 async kirim(r,berkas){if(DEMO){const ls=LS.get('proposal',[]),t=nowISO(),luar=r.kecamatan!=='Binjai Kota'&&!r.libat_bk&&r.jenis!=='kemalangan',p={...r,id:ls.length+1,kode:(r.jenis==='undangan'?'UN':r.jenis==='papan_bunga'?'PB':r.jenis==='kemalangan'?'SK':'PR')+'-'+String(ls.length+1).padStart(4,'0'),pengaju_id:ME.id,dibuat_oleh:ME.id,dokumen:berkas.map(b=>({nama:b.nama,path:b.img||'',pdf:!!b.pdf})),prioritas:luar?'ditahan':r.manfaat==='pribadi'?'biasa':'utama',status:luar?'ditahan':'diterima',riwayat:[{status:'diterima',catatan:'Proposal diterima',t},...(luar?[{status:'ditahan',catatan:'Lokasi di luar Kecamatan Binjai Kota, masuk antrean',t}]:[])],created_at:t,updated_at:t};ls.push(p);LS.set('proposal',ls);return p}const dokumen=[];for(const b of berkas)dokumen.push({nama:b.nama,path:await APIP.unggah(b),pdf:!!b.pdf});
  const {data,error}=await sb.from('proposal').insert({...r,dokumen,pengaju_id:ME.id}).select().single();if(error)throw Error(errP(error));return data},
 async ubah(id,status,catatan,nominal,paksa){if(DEMO){const ls=LS.get('proposal',[]),p=ls.find(x=>x.id==id);if(['disetujui','sebagian','ditolak','selesai'].includes(status)&&!isMaster())throw Error('KHUSUS_MASTER');if(['disetujui','sebagian'].includes(status)&&PCSR.includes(p.jenis)){const a=LS.get('csr',0),u=terpakai(ls.filter(x=>x.id!=id));if(a&&u+nominal>a&&!paksa)return 'CSR_HABIS:'+Math.max(a-u,0)}Object.assign(p,{status,alasan:catatan||p.alasan,nominal_setuju:['disetujui','sebagian'].includes(status)?nominal:p.nominal_setuju,prioritas:status==='ditahan'?'ditahan':status==='diterima'&&p.prioritas==='ditahan'?(p.manfaat==='pribadi'?'biasa':'utama'):p.prioritas,diputus_at:['disetujui','sebagian','ditolak'].includes(status)?nowISO():p.diputus_at});p.riwayat.push({status,catatan,t:nowISO()});LS.set('proposal',ls);return 'ok'}const {data,error}=await sb.rpc('proposal_ubah',{p_id:id,p_status:status,p_catatan:catatan||null,p_nominal:nominal??null,p_paksa:!!paksa});if(error)throw Error(errP(error));return data},
 async biaya(id,nominal,catatan){if(DEMO){const ls=LS.get('proposal',[]),p=ls.find(x=>x.id==id),lama=p.nominal_setuju;p.nominal_setuju=nominal;p.riwayat.push({status:p.status,catatan:(lama==null?'Nilai dicatat '+rp(nominal):'Nilai diubah '+rp(lama)+' → '+rp(nominal))+(catatan?': '+catatan:''),t:nowISO(),tim:true});LS.set('proposal',ls);return 'ok'}const {data,error}=await sb.rpc('proposal_biaya',{p_id:id,p_nominal:nominal,p_catatan:catatan||null});if(error)throw Error(errP(error));return data},
 async kas(){if(DEMO)return LS.get('csr_kas',[]);const {data,error}=await sb.from('csr_masuk').select('*').order('tanggal',{ascending:false}).order('id',{ascending:false});if(error)throw Error(errMsg(error));return data||[]},
 async tambahKas(r){if(DEMO){const ls=LS.get('csr_kas',[]);ls.unshift({...r,id:Date.now(),created_at:nowISO()});LS.set('csr_kas',ls);return}const {error}=await sb.from('csr_masuk').insert(r);if(error)throw Error(errMsg(error))},
 async hapusKas(id){if(DEMO)return LS.set('csr_kas',LS.get('csr_kas',[]).filter(x=>x.id!=id));const {error}=await sb.from('csr_masuk').delete().eq('id',id);if(error)throw Error(errMsg(error))},
 async prioritas(id,alasan){if(DEMO){const ls=LS.get('proposal',[]),p=ls.find(x=>x.id==id);Object.assign(p,{prioritas:'utama',status:p.status==='ditahan'?'diterima':p.status});p.riwayat.push({status:p.status,catatan:'Dijadikan prioritas: '+alasan,t:nowISO(),tim:true});LS.set('proposal',ls);return 'ok'}const {data,error}=await sb.rpc('proposal_prioritas',{p_id:id,p_alasan:alasan});if(error)throw Error(errP(error));return data},
 async csr(){if(DEMO)return LS.get('csr',0);const {data}=await sb.from('csr_anggaran').select('per_bulan').eq('id',1).maybeSingle();return +(data?.per_bulan||0)},
 async setCsr(v){if(DEMO)return LS.set('csr',v);const {error}=await sb.from('csr_anggaran').update({per_bulan:v,diubah:new Date().toISOString()}).eq('id',1);if(error)throw Error(errMsg(error))}
};
const PCSR=['dana','pembangunan','papan_bunga','kemalangan'];
const P_PAKAI=p=>['disetujui','sebagian','selesai'].includes(p.status)&&p.nominal_setuju!=null;
const pakaiTotal=ps=>ps.filter(P_PAKAI).reduce((a,p)=>a+(+p.nominal_setuju||0),0);
const masukTotal=ks=>ks.reduce((a,k)=>a+(+k.nominal||0),0);
const terpakai=ps=>ps.filter(p=>['disetujui','sebagian','selesai'].includes(p.status)&&blnIniP(p.diputus_at)).reduce((a,p)=>a+(+p.nominal_setuju||0),0);

/* ---------- Warga: menu proposal ---------- */
async function vProposal(){if(!isTim()){TAB='home';STACK=[];return home()}let ps=[];try{ps=await APIP.saya()}catch(e){toast(e.message)}
 render(bar('Proposal & undangan','Ajukan ke Rumah Aspirasi')+`<div class="w">
 <div class="note"><b>Cara kami memilih:</b> kegiatan yang bermanfaat bagi <b>banyak orang</b> di <b>Kecamatan Binjai Kota</b> didahulukan. Di luar itu masuk antrean. Bantuan berasal dari dana CSR pribadi (bukan dana pemerintah) dan terbatas setiap bulan, jadi <b>tidak semua proposal dapat dibantu</b>.</div>
 <h3 class="sec">Ajukan baru</h3><div class="g2">${Object.entries(PJ).map(([k,v])=>`<div class="tile" onclick="push(()=>vProposalBaru('${k}'))"><div class="ic" style="background:${v.c}">${ic(v.i)}</div><b>${v.n}</b><span>${v.s}</span></div>`).join('')}</div>
 <h3 class="sec">Pengajuan saya</h3>${ps.map(p=>`<div class="card li" onclick="push(()=>vProposalStatus(${p.id}))"><div><p class="k">${p.kode} · ${PJ[p.jenis].n}</p><h3>${esc(p.judul)}</h3><p>${esc(p.lembaga)}${p.tgl_acara?' · '+tglp(p.tgl_acara):''}</p></div><span class="pill ${PCLS[p.status]}">${PSTW[p.status]}</span></div>`).join('')||'<div class="card empty">Belum ada pengajuan.</div>'}
 <p class="muted" style="text-align:center;margin-top:8px">Ajukan paling lambat <b>14 hari</b> sebelum acara untuk dana & pembangunan, dan <b>3 hari</b> untuk undangan.</p></div>`)}

let PB={},PBERKAS=[];
function simpanPB(){['lembaga','judul','isi','penerima','alamat','tgl_acara','waktu_acara','nominal','barang','papan_ucapan','kontak_nama','kontak_hp','libat_ket'].forEach(k=>{const e=$('#p_'+k);if(e)PB[k]=e.value})}
function vProposalBaru(j,segar){if(j==='kemalangan'&&typeof vDukaBaru==='function')return vDukaBaru();if(!isTim())return toast('Menu proposal khusus admin Rumah Aspirasi');const v=PJ[j],tim=true;
 if(!segar||PB._j!==j){PB={_j:j,manfaat:j==='papan_bunga'?'pribadi':'umum',kecamatan:ME.kecamatan||'',kelurahan:ME.kelurahan||'',alamat:'',kontak_hp:tim?'':ME.hp};PBERKAS=[]}
 const kecs=[...Object.keys(KEC),'Luar Kota Binjai'],kels=KEC[PB.kecamatan]||[];
 const luar=PB.kecamatan&&PB.kecamatan!=='Binjai Kota',h=sisaHari(PB.tgl_acara),mepet=v.h&&h!=null&&h<v.h;
 render(bar(v.n,'Formulir pengajuan')+`<div class="w">
 ${tim?`<div class="info">${ic('info',18)}<span>Proposal hanya diterima lewat admin: berkas yang diserahkan ke Rumah Aspirasi atau langsung ke Bapak. Isi nama & nomor HP pengaju agar bisa dikabari lewat WhatsApp.</span></div>`:''}
 ${tim?`<div class="card"><b>Kategori</b><div class="chips" style="margin-top:10px">${Object.entries(PJ).map(([k,x])=>`<span class="chip ${k===j?'on':''}" onclick="simpanPB();PB._j='${k}';vProposalBaru('${k}',1)">${x.n.split(' /')[0]}</span>`).join('')}</div></div>`:''}
 <div class="card"><b>Pengaju</b>
 <label class="lbl">${j==='papan_bunga'?'Nama keluarga / lembaga':'Nama lembaga / panitia'}</label><input id="p_lembaga" value="${esc(PB.lembaga||'')}" placeholder="${j==='papan_bunga'?'Contoh: Keluarga Bpk. Ahmad':'Contoh: Panitia HUT RI Lingk. IV Berngam'}">
 ${tim?`<label class="lbl">Nama penanggung jawab</label><input id="p_kontak_nama" value="${esc(PB.kontak_nama||'')}">`:''}
 <label class="lbl">No. WhatsApp penanggung jawab</label><input id="p_kontak_hp" inputmode="tel" value="${esc(PB.kontak_hp||'')}"></div>
 <div class="card"><b>${j==='undangan'?'Acara':j==='papan_bunga'?'Acara':'Kegiatan'}</b>
 <label class="lbl">${j==='papan_bunga'?'Acara (pernikahan, duka cita, peresmian…)':'Nama acara / kegiatan'}</label><input id="p_judul" value="${esc(PB.judul||'')}" placeholder="${j==='papan_bunga'?'Contoh: Pernikahan Rina & Dodi':j==='pembangunan'?'Contoh: Renovasi atap Musala Al-Ikhlas':'Contoh: Lomba 17 Agustus anak-anak'}">
 <label class="lbl">${j==='papan_bunga'?'Keterangan':'Tujuan & manfaatnya'}</label><textarea id="p_isi" placeholder="${j==='papan_bunga'?'Hubungan dengan Bapak, siapa yang berduka/menikah':'Apa yang dilakukan dan siapa yang merasakan manfaatnya'}">${esc(PB.isi||'')}</textarea>
 <label class="lbl">Manfaat untuk siapa?</label><div class="chips">${Object.entries(PM).map(([k,[n]])=>`<span class="chip ${PB.manfaat===k?'on':''}" onclick="simpanPB();PB.manfaat='${k}';vProposalBaru('${j}',1)">${n}</span>`).join('')}</div><p class="muted" style="margin-top:6px">${PM[PB.manfaat][1]}</p>
 ${PB.manfaat!=='pribadi'?`<label class="lbl">Perkiraan jumlah orang yang merasakan manfaat</label><input id="p_penerima" type="number" inputmode="numeric" value="${esc(PB.penerima||'')}" placeholder="Contoh: 150">`:''}
 <div class="row"><div style="flex:1"><label class="lbl">Tanggal acara</label><input id="p_tgl_acara" type="date" value="${esc(PB.tgl_acara||'')}" onchange="simpanPB();vProposalBaru('${j}',1)"></div><div style="flex:1"><label class="lbl">Jam</label><input id="p_waktu_acara" type="time" value="${esc(PB.waktu_acara||'')}"></div></div>
 ${mepet?`<div class="warn" style="margin:10px 0 0">Acara tinggal <b>${h<0?'lewat':h+' hari'}</b>. Pengajuan yang mepet kemungkinan besar tidak sempat diproses.</div>`:''}</div>
 <div class="card"><b>Lokasi acara</b>
 <label class="lbl">Kecamatan</label><select onchange="simpanPB();PB.kecamatan=this.value;PB.kelurahan='';vProposalBaru('${j}',1)"><option value="">— Pilih —</option>${kecs.map(k=>`<option ${PB.kecamatan===k?'selected':''}>${k}</option>`).join('')}</select>
 ${kels.length?`<label class="lbl">Kelurahan</label><select onchange="PB.kelurahan=this.value"><option value="">— Pilih —</option>${kels.map(k=>`<option ${PB.kelurahan===k?'selected':''}>${k}</option>`).join('')}</select>`:''}
 <label class="lbl">Alamat lengkap</label><input id="p_alamat" value="${esc(PB.alamat||'')}" placeholder="Jalan, gang, nomor, patokan">
 ${luar?`<div class="card" style="margin:10px 0 0;box-shadow:none;border:1px solid var(--line,#ddd)"><b>Apakah kegiatan ini melibatkan warga Kecamatan Binjai Kota?</b>
 <div class="chips" style="margin-top:8px">${[['ya','Ya, melibatkan'],['tidak','Tidak']].map(([k,n])=>`<span class="chip ${PB.libat===k?'on':''}" onclick="simpanPB();PB.libat='${k}';vProposalBaru('${j}',1)">${n}</span>`).join('')}</div>
 ${PB.libat==='ya'?`<label class="lbl">Siapa & berapa warga Binjai Kota yang terlibat?</label><input id="p_libat_ket" value="${esc(PB.libat_ket||'')}" placeholder="Contoh: ±40 pemuda Kel. Berngam & Setia"><p class="muted" style="margin-top:6px">Pengajuan ini tidak ditahan dan akan ditandai agar diperiksa saat ditinjau.</p>`:PB.libat==='tidak'?`<p class="muted" style="margin-top:6px">Pengajuan akan <b>masuk antrean</b> dan diproses setelah pengajuan prioritas.</p>`:''}</div>`:''}</div>
 ${j==='pembangunan'?`<div class="card"><b>Kebutuhan</b> <span class="muted">(opsional)</span><label class="lbl">Barang / bahan yang dibutuhkan</label><textarea id="p_barang" placeholder="Contoh: semen, seng, cat">${esc(PB.barang||'')}</textarea></div>`:''}
 ${j==='papan_bunga'?`<div class="card"><b>Papan bunga</b><label class="lbl">Tulisan yang diminta di papan (opsional)</label><textarea id="p_papan_ucapan" placeholder="Contoh: Selamat menempuh hidup baru, Rina & Dodi">${esc(PB.papan_ucapan||'')}</textarea><p class="muted" style="margin-top:6px">Nama pengirim di papan ditentukan Rumah Aspirasi.</p></div>`:''}
 <div class="card"><b>Berkas</b> ${['dana','pembangunan','undangan'].includes(j)?'<span class="pill ditolak">Wajib</span>':''}<p class="muted">${v.berkas}. Bisa pilih beberapa sekaligus (PDF atau foto), maksimal 10 berkas.</p>
 ${PBERKAS.map((b,i)=>`<div class="up"><div class="nm">${esc(b.nama)}<small class="ok">✓ siap dikirim</small></div><button class="btn r s" style="width:auto;margin:0;padding:8px 12px" onclick="simpanPB();PBERKAS.splice(${i},1);vProposalBaru('${j}',1)">Hapus</button></div>`).join('')}
 <div class="row"><button class="btn o s" onclick="simpanPB();tambahBerkasP('${j}','berkas')">${ic('doc',16)} Unggah PDF / foto</button><button class="btn o s" onclick="simpanPB();tambahBerkasP('${j}','kamera')">${ic('cam',16)} Foto langsung</button></div></div>
 <label class="chk"><input type="checkbox" id="p_ok"><span>${tim?'Pengaju sudah diberi tahu':'Saya paham'} bahwa tidak semua proposal dapat dibantu. Keputusan berdasarkan manfaat, wilayah prioritas, dan ketersediaan dana CSR Rumah Aspirasi.</span></label>
 <button class="btn" onclick="kirimProposal('${j}')">Kirim pengajuan</button></div>`)}
function tambahBerkasP(j,t){if(PBERKAS.length>=10)return toast('Maksimal 10 berkas');
 const i=document.createElement('input');i.type='file';i.accept=t==='kamera'?'image/*':'application/pdf,image/*';if(t==='kamera')i.capture='environment';else i.multiple=true;
 i.onchange=async()=>{const fs=[...i.files];let lewat=0;
  for(const f of fs){if(PBERKAS.length>=10){lewat++;continue}
   if(f.type==='application/pdf'||/\.pdf$/i.test(f.name)){if(f.size>10*1024*1024){toast(f.name+' lebih dari 10 MB');continue}PBERKAS.push({nama:f.name,pdf:f})}
   else{try{PBERKAS.push({nama:'Foto '+(PBERKAS.filter(b=>b.img).length+1),img:await kecilkan(f,1600,.8)})}catch(e){toast(f.name+': bukan foto/PDF')}}}
  if(lewat)toast(lewat+' berkas tidak ditambahkan (maks. 10)');vProposalBaru(j,1)};i.click()}
async function kirimProposal(j){simpanPB();const tim=isTim(),hp=String(PB.kontak_hp||'').replace(/\D/g,'');
 if(!String(PB.lembaga||'').trim())return toast('Isi nama lembaga / pengaju');if(tim&&!String(PB.kontak_nama||'').trim())return toast('Isi nama penanggung jawab');
 if(hp.length<10)return toast('Isi nomor WhatsApp yang benar');if(!String(PB.judul||'').trim())return toast('Isi nama acara / kegiatan');
 if(!PB.tgl_acara&&j!=='pembangunan')return toast('Isi tanggal acara');if(!PB.kecamatan)return toast('Pilih kecamatan lokasi');if(PB.kecamatan!=='Binjai Kota'&&!PB.libat)return toast('Jawab: apakah melibatkan warga Binjai Kota?');if(PB.kecamatan!=='Binjai Kota'&&PB.libat==='ya'&&!String(PB.libat_ket||'').trim())return toast('Tulis warga Binjai Kota yang terlibat');if(!String(PB.alamat||'').trim())return toast('Isi alamat lokasi');
  if(['dana','pembangunan','undangan'].includes(j)&&!PBERKAS.length)return toast('Lampirkan berkas dulu');if(!$('#p_ok').checked)return toast('Centang pernyataan dulu');
 const b=event.target;b.disabled=true;b.textContent='Mengirim…';
 try{const p=await APIP.kirim({jenis:j,lembaga:PB.lembaga.trim(),judul:PB.judul.trim(),isi:String(PB.isi||'').trim()||null,manfaat:PB.manfaat,penerima:PB.manfaat!=='pribadi'&&+PB.penerima||null,kecamatan:PB.kecamatan,kelurahan:PB.kelurahan||null,alamat:PB.alamat.trim(),tgl_acara:PB.tgl_acara||null,waktu_acara:PB.waktu_acara||null,nominal:null,barang:String(PB.barang||'').trim()||null,papan_ucapan:String(PB.papan_ucapan||'').trim()||null,libat_bk:PB.kecamatan!=='Binjai Kota'&&PB.libat==='ya',libat_ket:PB.kecamatan!=='Binjai Kota'&&PB.libat==='ya'?String(PB.libat_ket).trim():null,kontak_nama:tim?PB.kontak_nama.trim():ME.nama,kontak_hp:hp,langsung:tim},PBERKAS);
  PB={};PBERKAS=[];
  render(bar('Terkirim','',0)+`<div class="w"><div class="card" style="text-align:center;padding:28px 16px"><div style="width:56px;height:56px;border-radius:50%;background:var(--gl);color:var(--g);display:grid;place-items:center;margin:0 auto">${ic('check',30)}</div><h2 style="font-size:18px;margin:12px 0 4px">Pengajuan terkirim</h2><p class="muted">Nomor</p><p style="font-size:24px;font-weight:800;color:var(--b)">${p.kode}</p><p class="muted" style="margin-top:8px">${p.status==='ditahan'?'Lokasi di luar Kecamatan Binjai Kota, pengajuan masuk antrean.':'Tim akan meninjau pengajuan ini.'} ${tim?'':'Pantau statusnya di menu Proposal.'}</p></div>
  <button class="btn" onclick="pop()">${tim?'Ke daftar proposal':'Kembali ke menu Proposal'}</button></div>`)}
 catch(e){toast(errP(e));b.disabled=false;b.textContent='Kirim pengajuan'}}

async function vProposalStatus(id){let p;try{p=await APIP.detail(id)}catch(e){return toast(e.message)}
 render(bar(p.kode,PJ[p.jenis].n)+`<div class="w"><div class="card"><div class="li"><div><p class="k">${esc(p.lembaga)}</p><h3>${esc(p.judul)}</h3></div><span class="pill ${PCLS[p.status]}">${PSTW[p.status]}</span></div>
 <p class="muted" style="margin-top:6px">${p.tgl_acara?'📅 '+tglA(p.tgl_acara)+(p.waktu_acara?' · '+esc(p.waktu_acara):''):''}${p.alamat?'<br>📍 '+esc(p.alamat)+(p.kelurahan?', '+esc(p.kelurahan):''):''}</p>
 ${['disetujui','sebagian','selesai'].includes(p.status)&&p.nominal_setuju?`<p style="margin-top:4px;color:var(--g)">Disetujui: <b>${rp(p.nominal_setuju)}</b></p>`:''}
 ${p.alasan?`<div class="${p.status==='ditolak'||p.status==='kurang'?'warn':'note'}" style="margin:10px 0 0">${esc(p.alasan)}</div>`:''}</div>
 <div class="card"><b>Perjalanan pengajuan</b>${(p.riwayat||[]).filter(r=>!r.tim).map(r=>`<div class="step"><div class="n">✓</div><div><b>${PSTW[r.status]||r.status}</b><span>${r.catatan?esc(r.catatan)+' · ':''}${tgl(r.t)}</span></div></div>`).join('')}</div>
 ${p.status==='kurang'?`<div class="info">${ic('info',18)}<span>Lengkapi berkas dengan mengirim pengajuan baru, atau hubungi tim Rumah Aspirasi lewat WhatsApp.</span></div>`:''}
 <p class="muted" style="text-align:center">Keputusan diambil oleh Tim Rumah Aspirasi.</p></div>`)}

/* ---------- Admin & master ---------- */
let FPR='utama',FPJ='semua';
async function aProposal(){let ps=[],ang=0,ks=[];try{[ps,ang,ks]=await Promise.all([APIP.semua(),APIP.csr(),APIP.kas().catch(()=>[])])}catch(e){toast(e.message)}
 const buka=ps.filter(p=>P_BUKA.includes(p.status)),cnt=k=>k==='putus'?ps.filter(p=>PUTUS.includes(p.status)).length:k==='ditahan'?ps.filter(p=>p.status==='ditahan').length:buka.filter(p=>p.prioritas===k).length;
 let ls=FPR==='putus'?ps.filter(p=>PUTUS.includes(p.status)):FPR==='ditahan'?ps.filter(p=>p.status==='ditahan'):buka.filter(p=>p.prioritas===FPR);
 if(FPJ!=='semua')ls=ls.filter(p=>p.jenis===FPJ);
 if(FPR!=='putus')ls.sort((a,b)=>(a.tgl_acara||'9999')<(b.tgl_acara||'9999')?-1:(a.tgl_acara||'9999')>(b.tgl_acara||'9999')?1:new Date(a.created_at)-new Date(b.created_at));
 const bln=new Date().toLocaleDateString('id-ID',{month:'long',year:'numeric'});
 render(`<div class="adm"><h1>Proposal & undangan</h1><small>${buka.length} menunggu · ${ps.filter(p=>p.status==='ditahan').length} ditahan</small></div><div class="w">${typeof subKantor==='function'?subKantor('proposal',0,buka.filter(p=>p.prioritas!=='ditahan').length):''}
 ${kartuCsr(ps,ks,ang)}
 <div class="row" style="margin:0 0 12px"><button class="btn y s" style="margin:0" onclick="push(()=>vProposalBaru('dana'))">+ Input proposal</button><button class="btn o s" style="margin:0" onclick="push(vDukaBaru)">🕊️ Kabar duka</button>${isMaster()?`<button class="btn o s" style="margin:0" onclick="push(vCetakProposal)">🖨️ Cetak rekap</button>`:''}</div>
 <div class="chips" style="margin-bottom:8px">${[['utama','⭐ Prioritas'],['biasa','Biasa'],['ditahan','Ditahan'],['putus','Sudah diputus']].map(([k,n])=>`<span class="chip ${FPR===k?'on':''}" onclick="FPR='${k}';aProposal()">${n} (${cnt(k)})</span>`).join('')}</div>
 <div class="chips" style="margin-bottom:12px">${[['semua','Semua kategori'],...Object.entries(PJ).map(([k,v])=>[k,v.n.split(' /')[0]])].map(([k,n])=>`<span class="chip ${FPJ===k?'on':''}" onclick="FPJ='${k}';aProposal()">${n}</span>`).join('')}</div>
 ${FPR==='ditahan'?'<div class="note">Lokasi di luar Kecamatan Binjai Kota atau sengaja ditahan. Buka bila ada sisa waktu/dana.</div>':''}
 ${ls.map(pItem).join('')||'<div class="card empty">Tidak ada pengajuan di sini.</div>'}</div>`+navA())}
function pItem(p){return `<div class="card li" onclick="push(()=>vProposalAdmin(${p.id}))"><div><p class="k">${p.kode} · ${PJ[p.jenis].n.split(' /')[0]}${p.langsung?' · 🏠 berkas fisik':''}${p.libat_bk?' · 👥 libatkan warga Binjai Kota':''}</p><h3>${esc(p.judul)}</h3><p>${esc(p.lembaga)} · ${esc(p.kelurahan||p.kecamatan)}${p.tgl_acara?' · '+hTag(p.tgl_acara):''}</p></div><span class="pill ${p.status==='diterima'?PPRI[priK(p)][1]:PCLS[p.status]}">${p.status==='diterima'?PPRI[priK(p)][0]:PST[p.status]}</span></div>`}

let PCUR=null,PSEMUA=[];
async function vProposalAdmin(id){let p,ps=[];try{[p,ps]=await Promise.all([APIP.detail(id),APIP.semua()])}catch(e){return toast(e.message)}PCUR=p;PSEMUA=ps;
 const mas=isMaster(),duka=p.jenis==='kemalangan',k=PKEP(p.jenis),nmL=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,''),thn=new Date().getFullYear();
 const lain=ps.filter(x=>x.id!==p.id&&nmL(x.lembaga)&&(nmL(x.lembaga)===nmL(p.lembaga)||(x.kontak_hp&&x.kontak_hp===p.kontak_hp)));
 const dibantu=lain.filter(x=>['disetujui','sebagian','selesai'].includes(x.status)&&new Date(x.created_at).getFullYear()===thn);
 const h=sisaHari(p.tgl_acara),flag=[];
 if(p.kecamatan!=='Binjai Kota')flag.push('Lokasi di luar Kecamatan Binjai Kota');if(PJ[p.jenis].h&&h!=null&&h<PJ[p.jenis].h)flag.push(h<0?'Tanggal acara sudah lewat':`Diajukan mepet (H-${h})`);
 if(dibantu.length)flag.push(`Sudah dibantu ${dibantu.length}× tahun ini`);if(p.manfaat==='pribadi'&&p.jenis!=='papan_bunga'&&p.jenis!=='undangan'&&p.jenis!=='kemalangan')flag.push('Untuk kepentingan pribadi');
 const [ang,ksD]=await Promise.all([APIP.csr().catch(()=>0),APIP.kas().catch(()=>null)]),sisa=ang?ang-terpakai(ps):null,dana=PCSR.includes(p.jenis),saldoK=ksD?masukTotal(ksD)-pakaiTotal(ps):null;
 const msr=p.serah&&typeof urlSerah==='function'?await urlSerah(p.serah).catch(()=>({})):{};
 if(p.jenis==='undangan'&&p.tgl_acara&&P_BUKA.concat('ditahan').includes(p.status)&&typeof APIA!=='undefined'){const m0=keISO(p.tgl_acara,p.waktu_acara||'09:00'),m1=new Date(+new Date(m0)+72e5).toISOString();const bt=bentrok(m0,m1,await APIA.rentang(keISO(p.tgl_acara),keISO(tambahHari(p.tgl_acara,1))).catch(()=>[]));if(bt.length)flag.push('Bentrok agenda: '+bt.map(x=>jamW(x.mulai)+' '+x.judul).join(', '))}
 const pg=p.pengaju||{},nmP=p.langsung?esc(p.kontak_nama||''):tutup(pg.nama)?'<span class="mask">••••••</span>':esc(pg.nama||p.kontak_nama||'');
 render(bar(p.kode+' · '+esc(p.lembaga),PJ[p.jenis].n)+`<div class="w">
 ${flag.length?`<div class="warn"><b>Perlu diperhatikan:</b> ${flag.join(' · ')}</div>`:''}
 <div class="card"><div class="li"><div><p class="k">${PJ[p.jenis].n} · <span class="pill ${PPRI[priK(p)][1]}">${PPRI[priK(p)][0]}</span></p><h3>${esc(p.judul)}</h3></div><span class="pill ${PCLS[p.status]}">${PST[p.status]}</span></div>
 <p style="margin-top:8px"><span class="muted">${duka?'Almarhum/ah:':'Lembaga:'}</span> <b>${esc(p.lembaga)}</b></p>
 ${duka?'':`<p><span class="muted">Manfaat:</span> ${PM[p.manfaat][0]}${p.penerima?` · ±${p.penerima} orang`:''}</p>`}
 ${p.tgl_acara?`<p><span class="muted">${duka?'Wafat:':'Acara:'}</span> ${tglA(p.tgl_acara)}${p.waktu_acara?' · '+esc(p.waktu_acara):''} (${hTag(p.tgl_acara)})</p>`:''}
 <p><span class="muted">${duka?'Rumah duka:':'Lokasi:'}</span> ${esc(p.alamat||'')}${p.kelurahan?', '+esc(p.kelurahan):''}, ${esc(p.kecamatan)}</p>
 ${p.nominal?`<p><span class="muted">Diminta:</span> <b>${rp(p.nominal)}</b></p>`:''}${p.barang?`<p><span class="muted">${duka?'Usulan santunan:':'Barang:'}</span> ${esc(p.barang)}</p>`:''}
 ${p.libat_bk?`<div class="warn" style="margin:8px 0"><b>Luar wilayah · melibatkan warga Binjai Kota</b><br>${esc(p.libat_ket||'')}<br><span class="muted">Periksa kebenarannya saat meninjau.</span></div>`:''}
 ${p.papan_ucapan?`<p><span class="muted">Tulisan papan:</span> “${esc(p.papan_ucapan)}”</p>`:''}
 ${p.isi?`<p style="margin-top:8px;white-space:pre-line">${esc(p.isi)}</p>`:''}
 ${p.nominal_setuju!=null&&['disetujui','sebagian','selesai'].includes(p.status)?`<p style="margin-top:8px;color:var(--g)">Disetujui: <b>${rp(p.nominal_setuju)}</b></p>`:''}${p.alasan?`<p class="muted" style="margin-top:6px">Catatan keputusan: ${esc(p.alasan)}</p>`:''}</div>
 ${p.dokumen?.length?`<div class="card"><b>Berkas (${p.dokumen.length})</b>${p.dokumen.map(d=>`<div class="up"><div class="nm">${d.pdf?'📄 ':'🖼️ '}${esc(d.nama)}</div>${d.url?`<a class="btn o s" style="width:auto;margin:0;padding:8px 14px" href="${d.url}" target="_blank">Buka</a>`:''}</div>`).join('')}</div>`:''}
 <div class="card"><b>Pengaju</b><p style="margin-top:6px">${nmP}${p.langsung?' <span class="pill">🏠 berkas fisik</span>':''}</p><p class="muted">${esc(p.kontak_nama&&!p.langsung&&p.kontak_nama!==pg.nama?p.kontak_nama+' · ':'')}${esc(p.kontak_hp||'')}</p>
 ${p.kontak_hp?`<a class="btn g s" target="_blank" href="https://wa.me/62${String(p.kontak_hp).replace(/^0/,'').replace(/^62/,'')}">${ic('wa',16)} Hubungi lewat WhatsApp</a>`:''}</div>
 <div class="card"><b>${duka?'Catatan duka dengan nama sama':'Riwayat lembaga ini'}</b>${lain.length?lain.slice(0,6).map(x=>`<div class="up li" onclick="push(()=>vProposalAdmin(${x.id}))"><div class="nm">${x.kode} · ${esc(x.judul)}<small>${tglp(x.created_at)} · ${PST[x.status]}${x.nominal_setuju?' · '+rp(x.nominal_setuju):''}</small></div></div>`).join(''):'<p class="muted" style="margin-top:6px">Belum pernah mengajukan sebelumnya.</p>'}</div>
 <div class="card"><b>Perjalanan</b>${(p.riwayat||[]).map(r=>`<div class="step"><div class="n">•</div><div><b>${PST[r.status]||r.status}</b><span>${r.catatan?esc(r.catatan)+' · ':''}${tgl(r.t)}</span></div></div>`).join('')}</div>
 ${dana&&sisa!=null?`<div class="${sisa<=0?'warn':'note'}">Sisa dana CSR bulan ini: <b>${rp(Math.max(sisa,0))}</b></div>`:''}
 ${dana&&saldoK!=null&&!['disetujui','sebagian','selesai'].includes(p.status)?`<div class="${saldoK<=0?'warn':'note'}">Saldo kas CSR: <b>${saldoK<0?'−':''}${rp(Math.abs(saldoK))}</b></div>`:''}
 ${P_BUKA.includes(p.status)||p.status==='ditahan'?`<b class="sec" style="display:block;margin:6px 0">Saring (admin)</b><div class="row">
  ${p.status!=='ditinjau'?`<button class="btn o s" onclick="push(()=>vPutusP('ditinjau'))">✓ Sudah ditinjau</button>`:''}
  <button class="btn o s" onclick="push(()=>vPutusP('kurang'))">Berkas kurang</button>${p.prioritas!=='utama'?`<button class="btn y s" onclick="push(vJadiPrioritas)">⭐ Jadikan prioritas</button>`:''}
  ${p.status==='ditahan'?`<button class="btn o s" onclick="push(()=>vPutusP('diterima'))">Buka dari antrean</button>`:`<button class="btn o s" onclick="push(()=>vPutusP('ditahan'))">Tahan</button>`}</div>
  ${mas&&duka?`<div class="card" style="border:2px solid #4b5563;margin-top:10px"><b>🕊️ Keputusan cepat</b><p class="muted" style="margin:4px 0 8px">Pilih bentuk bantuan untuk keluarga almarhum/ah.</p><button class="btn s" style="margin:4px 0" onclick="dukaCepat('Karangan bunga duka')">🌸 Karangan bunga</button><button class="btn s" style="margin:4px 0" onclick="dukaCepat('Santunan')">💰 Santunan</button><button class="btn g s" style="margin:4px 0" onclick="dukaCepat('Karangan bunga duka dan santunan')">🌸💰 Keduanya</button></div>`:''}${mas?`<b class="sec" style="display:block;margin:12px 0 6px">Keputusan (master)</b><button class="btn g" onclick="push(()=>vPutusP('disetujui'))">${k.disetujui}</button>${k.sebagian?`<button class="btn y" onclick="push(()=>vPutusP('sebagian'))">${k.sebagian}</button>`:''}<button class="btn r" onclick="push(()=>vPutusP('ditolak'))">${k.ditolak}</button>`:'<p class="muted" style="margin-top:8px">Keputusan akhir oleh master. Tandai "Sudah ditinjau" agar master diberi tahu.</p>'}`:''}
 ${['disetujui','sebagian'].includes(p.status)?`<button class="btn g" onclick="push(vSerah)">${p.jenis==='undangan'?'✓ Catat kehadiran & foto':p.jenis==='papan_bunga'?'✓ Papan sudah dikirim (foto)':'✓ Catat serah terima (foto & tanda tangan)'}</button>`:''}
 ${mas&&PCSR.includes(p.jenis)&&['disetujui','sebagian','selesai'].includes(p.status)?`<button class="btn o" onclick="push(vNilai)">${p.nominal_setuju==null?(p.jenis==='papan_bunga'?'Isi biaya papan bunga':'Isi nilai bantuan'):'✎ Ubah nilai ('+rp(p.nominal_setuju)+')'}</button>`:''}
 ${p.serah&&typeof kartuSerah==='function'?kartuSerah(p,msr):''}
 ${PUTUS.includes(p.status)&&p.kontak_hp?`<a class="btn o" target="_blank" href="${waKabar(p)}">${ic('wa',18)} Kabari pengaju lewat WhatsApp</a>`:''}</div>`)}
function waKabar(p){const k=PKEP(p.jenis),nm=p.kontak_nama||p.lembaga;let t=`Assalamualaikum ${nm}. Terima kasih atas ${p.jenis==='undangan'?'undangan':p.jenis==='papan_bunga'?'kabarnya':'proposal'} "${p.judul}" (${p.kode}) kepada Rumah Aspirasi Arridhan Pranoto. `;
 if(p.status==='ditolak')t+=`Mohon maaf, untuk kali ini ${p.jenis==='undangan'?'Bapak belum dapat hadir':'pengajuan belum dapat kami bantu'}${p.alasan?' karena '+p.alasan.charAt(0).toLowerCase()+p.alasan.slice(1):''}. Semoga acaranya berjalan lancar.`;
 else if(p.jenis==='undangan')t+=p.status==='sebagian'?'Insyaallah Bapak akan diwakilkan oleh tim Rumah Aspirasi.':'Insyaallah Bapak akan hadir.';
 else if(p.jenis==='papan_bunga')t+='Papan bunga dari Bapak Arridhan Pranoto akan kami kirimkan.';
 else t+=`Alhamdulillah, pengajuan disetujui${p.nominal_setuju?' sebesar '+rp(p.nominal_setuju):''}. Tim kami akan menghubungi untuk penyerahan.`;
 return `https://wa.me/62${String(p.kontak_hp).replace(/^0/,'').replace(/^62/,'')}?text=${encodeURIComponent(t+'\n\n— Tim Rumah Aspirasi'+(typeof sigWa==='function'?sigWa():''))}`}

let PALASAN='';
function dukaCepat(b){push(()=>{vPutusP('disetujui');const c=$('#pc');if(c)c.value='Bentuk bantuan: '+b+'.'})}
function vPutusP(st){const p=PCUR,k=PKEP(p.jenis),dana=PCSR.includes(p.jenis)&&['disetujui','sebagian'].includes(st);
 const judul={ditinjau:'Tandai sudah ditinjau',kurang:'Berkas kurang',ditahan:'Tahan pengajuan',diterima:'Buka dari antrean',...k}[st];
 const ph={ditinjau:'Catatan untuk master (opsional), mis. sudah dicek ke lokasi',kurang:'Berkas apa yang kurang? Pesan ini terlihat oleh pengaju',ditahan:'Alasan ditahan (opsional)',diterima:'Catatan (opsional)',disetujui:'Pesan untuk pengaju (opsional)',sebagian:'Pesan untuk pengaju (opsional)',ditolak:'Alasan (terlihat oleh pengaju)',selesai:'Catatan penyerahan (opsional)'}[st];
 PALASAN='';
 render(bar(judul,p.kode+' · '+esc(p.lembaga))+`<div class="w">
 ${dana?`<div class="card"><b>${p.jenis==='papan_bunga'?'Biaya papan bunga':'Nominal yang disetujui'}</b><input id="pn" inputmode="numeric" oninput="fmtRp(this)" value="" placeholder="Rp"><p class="muted" style="margin-top:6px">Ditentukan Rumah Aspirasi, tidak terlihat sebagai angka permintaan.</p></div>`:''}
 ${st==='ditolak'?`<div class="card"><b>Alasan</b><div class="chips" id="pa" style="margin-top:10px">${ALASAN_TOLAK.map(a=>`<span class="chip" onclick="pilih(this);$('#pc').value=this.textContent">${a}</span>`).join('')}</div></div>`:''}
 <div class="card"><label class="lbl" style="margin-top:0">Catatan</label><textarea id="pc" placeholder="${ph}"></textarea></div>
 <div id="pcsr"></div><button class="btn ${st==='ditolak'?'r':st==='disetujui'||st==='selesai'?'g':''}" onclick="doPutusP('${st}')">Simpan</button><button class="btn o" onclick="pop()">Batal</button></div>`)}
async function doPutusP(st,paksa){const p=PCUR,c=$('#pc').value.trim(),n=$('#pn')?angkaRp($('#pn').value):null;
 if(st==='ditolak'&&!c)return toast('Pilih atau tulis alasan');if(['kurang'].includes(st)&&!c)return toast('Tulis berkas yang kurang');if($('#pn')&&n==null)return toast('Isi nominal yang disetujui');
 try{const r=await APIP.ubah(p.id,st,c,n,paksa);
  if(/^(CSR_HABIS|SALDO_KURANG)/.test(String(r))){const s=+r.split(':')[1]||0,kas=String(r).startsWith('SALDO');$('#pcsr').innerHTML=`<div class="warn"><b>${kas?'Saldo kas CSR tidak cukup.':'Dana CSR bulan ini tidak cukup.'}</b> ${kas?'Saldo':'Sisa'} ${rp(s)}, sedangkan yang akan disetujui ${rp(n)}.</div>
   <button class="btn r" onclick="tolakCsr()">Tolak: dana CSR bulan ini habis</button>${s>0?`<button class="btn y" onclick="$('#pn').value='${s.toLocaleString('id-ID')}';doPutusP('sebagian')">Setujui sebagian ${rp(s)}</button>`:''}<button class="btn o" onclick="doPutusP('${st}',true)">Tetap setujui (melebihi batas)</button>`;return}
  toast('Tersimpan');STACK.pop();STACK.pop();push(()=>vProposalAdmin(p.id))}catch(e){toast(errP(e))}}
const ALASAN_NILAI=['Pengaju minta tambahan','Harga barang/papan naik','Kebutuhan bertambah','Dikurangi','Salah input'];
async function vNilai(){const p=PCUR;if(!isMaster())return pop();const [ps,ang,ks]=await Promise.all([APIP.semua().catch(()=>[]),APIP.csr().catch(()=>0),APIP.kas().catch(()=>[])]),lama=+p.nominal_setuju||0,lain=ps.filter(x=>x.id!=p.id),sisa=ang?ang-terpakai(lain):null,masuk=masukTotal(ks);NSALDO=masuk?masuk-pakaiTotal(lain):null;
 render(bar(p.nominal_setuju==null?'Isi nilai':'Ubah nilai',p.kode+' · '+esc(p.lembaga))+`<div class="w">
 <div class="card"><p class="k">Nilai sekarang</p><h3>${p.nominal_setuju==null?'Belum diisi':rp(p.nominal_setuju)}</h3>
 <label class="lbl">Nilai baru</label><input id="nv" inputmode="numeric" oninput="fmtRp(this);cekNilai()" value="${p.nominal_setuju?Number(p.nominal_setuju).toLocaleString('id-ID'):''}" placeholder="Rp">
 <div id="nbeda" class="muted" style="margin-top:6px"></div><div id="nsal" style="margin-top:6px"></div></div>
 <div class="card"><b>Alasan perubahan</b><div class="chips" style="margin-top:10px">${ALASAN_NILAI.map(a=>`<span class="chip" onclick="pilih(this);$('#nc').value=this.textContent">${a}</span>`).join('')}</div>
 <label class="lbl">Catatan (opsional)</label><textarea id="nc" placeholder="Mis. panitia minta tambahan untuk konsumsi"></textarea>
 <p class="muted" style="margin-top:6px">Perubahan tercatat di riwayat proposal (nilai lama → baru), hanya terlihat oleh tim.</p></div>
 ${sisa!=null?`<div class="note" id="nsisa" data-s="${sisa}">Sisa dana CSR bulan ini (tanpa proposal ini): <b>${rp(Math.max(sisa,0))}</b></div>`:''}
 <button class="btn g" onclick="simpanNilai()">Simpan</button><button class="btn o" onclick="pop()">Batal</button></div>`);NLAMA=lama;cekNilai()}
let NLAMA=0,NSALDO=null;
function cekNilai(){const n=angkaRp($('#nv').value),e=$('#nbeda'),s=$('#nsisa'),k=$('#nsal');if(!e)return;if(k)k.innerHTML=NSALDO==null?'':`<div class="${n!=null&&n>NSALDO?'warn':'note'}">Saldo kas CSR (tanpa proposal ini): <b>${NSALDO<0?'−':''}${rp(Math.abs(NSALDO))}</b>${n!=null&&n>NSALDO?`<br>Nilai baru membuat saldo minus ${rp(n-NSALDO)}.`:''}</div>`;e.innerHTML=n==null||!NLAMA?'':n>NLAMA?`<span style="color:var(--r)">Bertambah ${rp(n-NLAMA)}</span>`:n<NLAMA?`<span style="color:var(--g)">Berkurang ${rp(NLAMA-n)}</span>`:'Tidak berubah';
 if(s){const sisa=+s.dataset.s;s.className=n!=null&&n>sisa?'warn':'note';s.innerHTML=`Sisa dana CSR bulan ini (tanpa proposal ini): <b>${rp(Math.max(sisa,0))}</b>`+(n!=null&&n>sisa?`<br>Nilai baru melebihi sisa dana sebesar <b>${rp(n-sisa)}</b>. Tetap bisa disimpan.`:'')}}
async function simpanNilai(){const p=PCUR,n=angkaRp($('#nv').value),c=$('#nc').value.trim();if(n==null)return toast('Isi nilai baru');if(n===NLAMA&&p.nominal_setuju!=null)return toast('Nilai tidak berubah');
 try{await APIP.biaya(p.id,n,c);toast('Nilai tersimpan, dana CSR diperbarui');STACK.pop();STACK.pop();push(()=>vProposalAdmin(p.id))}catch(e){toast(errP(e))}}
async function tolakCsr(){try{await APIP.ubah(PCUR.id,'ditolak','Dana CSR bulan ini telah habis');toast('Ditolak: dana CSR habis');const id=PCUR.id;STACK.pop();STACK.pop();push(()=>vProposalAdmin(id))}catch(e){toast(errP(e))}}

function kartuCsr(ps,ks,ang){const pk=terpakai(ps),tot=pakaiTotal(ps),masuk=masukTotal(ks),saldo=masuk-tot,sisa=ang-pk,bln=new Date().toLocaleDateString('id-ID',{month:'long',year:'numeric'}),mas=isMaster();
 return `<div class="card"><p class="k">Kas dana CSR</p><h3 style="color:${saldo<0?'var(--r)':'var(--g)'}">Saldo ${saldo<0?'−':''}${rp(Math.abs(saldo))}</h3>
 <div class="li" style="cursor:default;padding:8px 0 0"><div><p class="k">Pemakaian ${bln}</p><b>${rp(pk)}</b>${ang?` <span class="muted">dari batas ${rp(ang)}</span>`:''}</div></div>
 ${ang?`<div class="bars" style="margin-top:6px"><div class="r" style="cursor:default"><div class="t" style="flex:1"><i style="width:${Math.min(100,pk/ang*100)}%;background:${sisa<=0?'var(--r)':'var(--g)'}"></i></div></div></div>${sisa<=0?'<p class="muted" style="margin-top:6px">Batas bulan ini sudah tercapai.</p>':''}`:''}
 <div class="li" style="cursor:default;padding:8px 0 0"><div><p class="k">Total pemakaian</p><b>${rp(tot)}</b></div><div style="text-align:right"><p class="k">Total dana masuk</p><b>${rp(masuk)}</b></div></div>
 ${saldo<0?'<p class="muted" style="margin-top:6px;color:var(--r)">Pemakaian melebihi dana yang dicatat masuk. Tambahkan dana CSR atau periksa catatannya.</p>':''}
 <div class="row" style="margin-top:10px">${mas?`<button class="btn g s" style="margin:0" onclick="push(vTambahKas)">+ Tambah dana</button>`:''}<button class="btn o s" style="margin:0" onclick="push(vKas)">Riwayat kas</button>${mas?`<button class="btn o s" style="margin:0" onclick="push(vCsr)">Batas</button>`:''}</div></div>`}
const SUMBER_KAS=['CSR PT Reka Cipta Inovasi','Dana pribadi','Lainnya'];
let KBUKTI=[];
function cekPribadi(){const e=$('#kpri');if(e)e.innerHTML=/pribadi/i.test($('#ks').value)?'<div class="note" style="margin:8px 0 0">Dana pribadi: otomatis tercatat juga di <b>Catatan pengeluaran</b> Bapak.</div>':''}
function kasBukti(t){if(KBUKTI.length>=4)return toast('Maksimal 4 bukti');const i=document.createElement('input');i.type='file';i.accept=t==='kamera'?'image/*':'application/pdf,image/*';if(t==='kamera')i.capture='environment';else i.multiple=true;
 i.onchange=async()=>{for(const f of [...i.files]){if(KBUKTI.length>=4)break;if(f.type==='application/pdf'||/\.pdf$/i.test(f.name))KBUKTI.push({nama:f.name,pdf:f});else{try{KBUKTI.push({nama:'Bukti '+(KBUKTI.length+1),img:await kecilkan(f,1600,.82)})}catch(e){}}}
  $('#kbk').innerHTML=KBUKTI.map((b,j)=>`<div class="up"><div class="nm">${esc(b.nama)}<small class="ok">✓ siap</small></div><button class="btn r s" style="width:auto;margin:0;padding:8px 12px" onclick="KBUKTI.splice(${j},1);this.closest('.up').remove()">Hapus</button></div>`).join('')};i.click()}
function vTambahKas(){if(!isMaster())return pop();KBUKTI=[];const hari=new Date(Date.now()+7*3600e3).toISOString().slice(0,10);
 render(bar('Tambah dana CSR','Dicatat sebagai dana masuk')+`<div class="w"><div class="card">
 <label class="lbl" style="margin-top:0">Jumlah</label><input id="kn" inputmode="numeric" oninput="fmtRp(this)" placeholder="Rp">
 <label class="lbl">Tanggal</label><input id="kt" type="date" value="${hari}" max="${hari}">
 <label class="lbl">Sumber dana</label><div class="chips" style="margin-top:6px">${SUMBER_KAS.map(a=>`<span class="chip" onclick="pilih(this);$('#ks').value=this.textContent==='Lainnya'?'':this.textContent;cekPribadi();$('#ks').focus()">${a}</span>`).join('')}</div>
 <input id="ks" placeholder="Contoh: CSR PT Reka Cipta Inovasi" style="margin-top:8px" oninput="cekPribadi()"><div id="kpri"></div>
 <label class="lbl">Catatan (opsional)</label><textarea id="kc" placeholder="Mis. alokasi CSR Desember"></textarea>
 <label class="lbl">Bukti transfer (opsional)</label><div id="kbk"></div><div class="row"><button class="btn o s" onclick="kasBukti('kamera')">${ic('cam',16)} Foto</button><button class="btn o s" onclick="kasBukti('berkas')">${ic('doc',16)} Galeri / PDF</button></div>
 <p class="muted" style="margin-top:6px">Hanya tim (admin & master) yang bisa melihat kas ini.</p></div>
 <button class="btn g" onclick="simpanKas()">Simpan</button><button class="btn o" onclick="pop()">Batal</button></div>`)}
async function simpanKas(){const n=angkaRp($('#kn').value),t=$('#kt').value,sb_=$('#ks').value.trim(),c=$('#kc').value.trim();if(!n)return toast('Isi jumlah dana');if(!t)return toast('Pilih tanggal');if(!sb_)return toast('Isi sumber dana');
 const b=event.target;b.disabled=true;try{const bukti=[];for(const x of KBUKTI)bukti.push(await APIK.unggah(x));await APIP.tambahKas({nominal:n,tanggal:t,sumber:sb_,catatan:c||null,bukti});KBUKTI=[];toast(/pribadi/i.test(sb_)?'Dana CSR ditambahkan & tercatat di pengeluaran':'Dana CSR ditambahkan');pop()}catch(e){toast(e.message);b.disabled=false}}
let KFIL='semua';
async function vKas(){let ps=[],ks=[];try{[ps,ks]=await Promise.all([APIP.semua(),APIP.kas()])}catch(e){return toast(e.message)}const mas=isMaster();
 const mut=[...ks.map(k=>({m:1,t:k.tanggal,n:+k.nominal,j:k.sumber,c:k.catatan,id:k.id})),...ps.filter(P_PAKAI).map(p=>({m:0,t:(p.diputus_at||p.updated_at||'').slice(0,10),n:+p.nominal_setuju,j:p.kode+' · '+PJ[p.jenis].n.split(' /')[0],c:p.lembaga+' — '+p.judul,pid:p.id}))].filter(x=>KFIL==='semua'||(KFIL==='masuk')===!!x.m).sort((a,b)=>a.t<b.t?1:a.t>b.t?-1:b.m-a.m);
 const masuk=masukTotal(ks),tot=pakaiTotal(ps);let blnL='',h='';
 for(const x of mut){const b=x.t?new Date(x.t+'T00:00').toLocaleDateString('id-ID',{month:'long',year:'numeric'}):'-';if(b!==blnL){blnL=b;h+=`<b class="sec" style="display:block;margin:12px 0 6px">${b}</b>`}
  h+=`<div class="card li" ${x.pid?`onclick="push(()=>vProposalAdmin(${x.pid}))"`:'style="cursor:default"'}><div><p class="k">${x.t?tglp(x.t+'T00:00'):''} · ${esc(x.j||'')}</p><p>${esc(x.c||'')}</p></div><div style="text-align:right"><b style="color:${x.m?'var(--g)':'var(--r)'}">${x.m?'+':'−'}${rp(x.n)}</b>${x.m&&mas?`<br><span class="muted" style="font-size:12px;cursor:pointer" onclick="event.stopPropagation();hapusKas(${x.id})">Hapus</span>`:''}</div></div>`}
 render(bar('Riwayat kas CSR','Dana masuk & pemakaian')+`<div class="w"><div class="card"><p class="k">Saldo</p><h3 style="color:${masuk-tot<0?'var(--r)':'var(--g)'}">${masuk-tot<0?'−':''}${rp(Math.abs(masuk-tot))}</h3><p>Masuk ${rp(masuk)} · Terpakai ${rp(tot)}</p></div>
 <div class="chips" style="margin-bottom:8px">${[['semua','Semua'],['masuk','Dana masuk'],['keluar','Pemakaian']].map(([k,n])=>`<span class="chip ${KFIL===k?'on':''}" onclick="KFIL='${k}';STACK.pop();push(vKas)">${n}</span>`).join('')}</div>
 ${h||'<p class="muted">Belum ada catatan.</p>'}${mas?`<button class="btn g" onclick="push(vTambahKas)">+ Tambah dana</button>`:''}</div>`)}
async function hapusKas(id){if(!confirm('Hapus catatan dana masuk ini? Saldo akan berkurang.'))return;try{await APIP.hapusKas(id);toast('Dihapus');STACK.pop();push(vKas)}catch(e){toast(e.message)}}
const ALASAN_PRI=['Melibatkan banyak warga Binjai Kota','Lembaga mitra Rumah Aspirasi','Kegiatan sosial/keagamaan penting','Mendesak'];
function vJadiPrioritas(){const p=PCUR;render(bar('Jadikan prioritas',p.kode+' · '+esc(p.lembaga))+`<div class="w"><div class="card"><b>Alasan</b><div class="chips" style="margin-top:10px">${ALASAN_PRI.map(a=>`<span class="chip" onclick="pilih(this);$('#pra').value=this.textContent">${a}</span>`).join('')}</div>
 <label class="lbl">Keterangan</label><textarea id="pra" placeholder="Mis. panitia dari Binjai Utara, peserta 60 pemuda Berngam"></textarea><p class="muted" style="margin-top:6px">Tercatat di riwayat, hanya terlihat oleh tim.</p></div>
 <button class="btn y" onclick="simpanPrioritas()">⭐ Jadikan prioritas</button><button class="btn o" onclick="pop()">Batal</button></div>`)}
async function simpanPrioritas(){const p=PCUR,a=$('#pra').value.trim();if(!a)return toast('Tulis alasannya');try{await APIP.prioritas(p.id,a);toast('Dijadikan prioritas');STACK.pop();STACK.pop();push(()=>vProposalAdmin(p.id))}catch(e){toast(errP(e))}}
async function vCsr(){if(!isMaster())return pop();const ang=await APIP.csr();
 render(bar('Batas pemakaian per bulan','Untuk dana, pembangunan & papan bunga')+`<div class="w"><div class="card"><b>Batas per bulan</b><p class="muted">Bila jumlah yang disetujui bulan ini melewati batas, aplikasi memberi peringatan dan menawarkan tolak dengan alasan "dana CSR habis". Isi 0 untuk tanpa batas.</p>
 <input id="ca" inputmode="numeric" oninput="fmtRp(this)" value="${ang?ang.toLocaleString('id-ID'):''}" placeholder="Contoh: 10.000.000"></div>
 <p class="muted">Hanya tim (admin & master) yang bisa melihat angka ini.</p><button class="btn" onclick="simpanCsr()">Simpan</button></div>`)}
async function simpanCsr(){try{await APIP.setCsr(angkaRp($('#ca').value)||0);toast('Tersimpan');pop()}catch(e){toast(e.message)}}

/* ---------- Cetak rekap (master) ---------- */
let PRK={mode:'bulan',bln:String(new Date().getMonth()+1).padStart(2,'0'),thn:String(new Date().getFullYear())};
function vCetakProposal(){if(!isMaster())return pop();render(bar('Cetak rekap proposal','PDF, dikelompokkan per kategori')+`<div class="w">${periodeUI(PRK,'PRK','vCetakProposal')}
 <button class="btn" onclick="cetakProposal()">🖨️ Buat PDF</button></div>`)}
function cetakProposal(){return kerja(async()=>{const {a,b,per}=periode(PRK),ps=(await APIP.semua()).filter(x=>{const t=new Date(new Date(x.created_at).getTime()+7*36e5).toISOString().slice(0,10);return t>=a&&t<b}).reverse();
 const d=await pdfBaru('Rekap Proposal & Undangan',per,true);const tot=ps.filter(p=>['disetujui','sebagian','selesai'].includes(p.status)).reduce((a,p)=>a+(+p.nominal_setuju||0),0);
 para(d,`Jumlah pengajuan: ${ps.length} · Disetujui/diselesaikan: ${ps.filter(p=>['disetujui','sebagian','selesai'].includes(p.status)).length} · Ditolak: ${ps.filter(p=>p.status==='ditolak').length} · Belum diputus: ${ps.filter(p=>!PUTUS.includes(p.status)).length} · Dana disetujui: ${rp(tot)}`,{b:1});
 for(const [k,v] of Object.entries(PJ)){const g=ps.filter(p=>p.jenis===k);if(!g.length)continue;para(d,`${v.n} (${g.length})`,{b:1,s:11});
  tabel(d,{head:[['No','Kode','Masuk','Lembaga','Acara / kegiatan','Tgl acara','Lokasi','Prioritas','Kebutuhan','Disetujui','Status']],body:g.map((p,i)=>[i+1,p.kode,tglp(p.created_at),p.lembaga,p.judul,p.tgl_acara?tglp(p.tgl_acara):'-',(p.kelurahan?p.kelurahan+', ':'')+p.kecamatan,PPRI[priK(p)][0].replace('⭐ ',''),p.barang||'-',['disetujui','sebagian','selesai'].includes(p.status)&&p.nominal_setuju!=null?rp(p.nominal_setuju):'-',PST[p.status]+(p.status==='ditolak'&&p.alasan?': '+p.alasan:'')])})}
 if(!ps.length)para(d,'Tidak ada pengajuan pada periode ini.');
 kaki(d,'RASA · Rumah Aspirasi Arridhan Pranoto · dokumen internal');siap(d.output('blob'),`Rekap_Proposal_${per.replace(/[ .]+/g,'_')}.pdf`)})}

/* Lembar Excel untuk database lengkap master */
function lembarProposal(ps,nm){return ['Proposal',[['No','Kode','Masuk','Kategori','Lembaga','Acara / kegiatan','Uraian','Manfaat','Penerima','Tgl acara','Kecamatan','Kelurahan','Alamat','Diminta (Rp)','Barang','Tulisan papan','Penanggung jawab','No HP','Prioritas','Status','Disetujui (Rp)','Alasan / catatan','Diputus','Berkas fisik','Diinput oleh'],
 ...ps.map((p,i)=>[i+1,p.kode,wktX(p.created_at),PJ[p.jenis].n,p.lembaga,p.judul,p.isi||'',PM[p.manfaat][0],p.penerima??'',p.tgl_acara||'',p.kecamatan,p.kelurahan||'',p.alamat||'',p.nominal==null?'':+p.nominal,p.barang||'',p.papan_ucapan||'',p.kontak_nama||'',p.kontak_hp||'',PPRI[priK(p)][0].replace('⭐ ',''),PST[p.status],p.nominal_setuju==null?'':+p.nominal_setuju,p.alasan||'',wktX(p.diputus_at),p.langsung?'Ya':'',nm(p.dibuat_oleh)])],
 [6,10,20,24,28,30,40,20,10,12,14,16,30,14,24,28,22,16,10,16,14,34,20,10,22]]}
