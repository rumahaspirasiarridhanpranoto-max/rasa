/* =====================================================================
   AGENDA BAPAK · JANJI TEMU · BUKTI SERAH TERIMA PROPOSAL
   Agenda: khusus admin & master (rapat DPRD, kunker, kegiatan, undangan, janji temu).
   Janji temu: warga memilih jam kosong (isi agenda tidak terlihat), admin menyetujui,
   waktu bisa diubah sewaktu-waktu bila ada jadwal mendadak.
   ===================================================================== */
P.cal='<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>';
const TZ='Asia/Jakarta';
const AJ={rapat_dprd:{n:'Rapat DPRD',c:'#344cb8'},kunker:{n:'Kunjungan kerja',c:'#13897b'},kegiatan:{n:'Kegiatan',c:'#24a06b'},undangan:{n:'Undangan',c:'#b7791f'},janji:{n:'Janji temu',c:'#7c3aed'},pribadi:{n:'Pribadi',c:'#64748b'},lain:{n:'Lainnya',c:'#475569'}};
const AGST={terjadwal:'Terjadwal',selesai:'Selesai',batal:'Batal'},ACLS={terjadwal:'',selesai:'selesai',batal:'ditolak'};
const JST={menunggu:'Menunggu persetujuan',disetujui:'Disetujui',diubah:'Waktu diubah',ditolak:'Belum dapat diterima',batal:'Dibatalkan',selesai:'Selesai',tidak_hadir:'Tidak hadir'};
const JCLS={menunggu:'ditinjau',disetujui:'selesai',diubah:'diproses',ditolak:'ditolak',batal:'ditolak',selesai:'selesai',tidak_hadir:'ditolak'};
const JKEP=['Menyampaikan aspirasi / keluhan','Konsultasi','Permohonan bantuan','Silaturahmi','Undangan / kerja sama','Lainnya'];
const J_AKTIF=['menunggu','disetujui','diubah'];
const jamW=t=>new Date(t).toLocaleTimeString('id-ID',{timeZone:TZ,hour:'2-digit',minute:'2-digit'}).replace('.',':');
const tglW=(t,o={weekday:'long',day:'numeric',month:'long',year:'numeric'})=>new Date(t).toLocaleDateString('id-ID',{timeZone:TZ,...o});
const kunciTgl=t=>new Date(t).toLocaleDateString('en-CA',{timeZone:TZ});            // YYYY-MM-DD (WIB)
const keISO=(d,j)=>new Date(`${d}T${j||'00:00'}:00+07:00`).toISOString();
const tambahHari=(d,n)=>{const x=new Date(d+'T12:00:00+07:00');x.setUTCDate(x.getUTCDate()+n);return kunciTgl(x)};
const hariIniW=()=>kunciTgl(new Date());
const jamS=x=>x.tanpa_selesai?'selesai':jamW(x.selesai);
const akhirPekan=d=>[0,6].includes(new Date(d+'T12:00:00+07:00').getUTCDay());
const MODA={pesawat:['✈️','Pesawat'],bus:['🚌','Bus'],kereta:['🚆','Kereta'],kapal:['⛴️','Kapal'],mobil:['🚗','Mobil'],lain:['🧭','Lainnya']};
const multiHari=x=>kunciTgl(x.mulai)!==kunciTgl(x.selesai);
const rentangTgl=x=>tglW(x.mulai,{day:'numeric',month:'short'})+' – '+tglW(x.selesai,{day:'numeric',month:'short'});
const diHari=(x,d)=>new Date(x.mulai)<new Date(keISO(tambahHari(d,1)))&&new Date(x.selesai)>new Date(keISO(d));
const PENUH='Jadwal sedang penuh, mohon ganti hari untuk diajukan.';
const bentrok=(a,b,ls,kecuali)=>ls.filter(x=>x.id!==kecuali&&x.status==='terjadwal'&&new Date(x.mulai)<new Date(b)&&new Date(x.selesai)>new Date(a));
const errA=e=>{const m=String(e&&e.message||e);return /TANGGAL_LEWAT/.test(m)?'Tanggal & jam sudah lewat. Pilih hari ini atau hari berikutnya.':/WAJIB_LEWAT_ADMIN/.test(m)?'Anda sudah 2 kali tidak hadir. Janji temu berikutnya diajukan lewat admin Rumah Aspirasi (WhatsApp atau datang langsung).':/AKUN_TIDAK_AKTIF/.test(m)?'Akun warga ini belum aktif':/JANJI_AKTIF/.test(m)?'Anda masih punya janji temu yang aktif. Batalkan dulu bila ingin mengajukan waktu lain.':/SLOT_TERISI/.test(m)?'Jam itu baru saja terisi. Pilih jam lain.':/NAMA_TAMU_WAJIB/.test(m)?'Isi nama tamu':/FOTO_WAJIB/.test(m)?'Lampirkan minimal 1 foto':/WAKTU_WAJIB/.test(m)?'Pilih waktu baru':/ALASAN_WAJIB/.test(m)?'Tulis alasannya':typeof errP==='function'?errP(e):errMsg(e)};
const waNo=h=>'62'+String(h||'').replace(/\D/g,'').replace(/^0/,'').replace(/^62/,'');

/* ---------- Data ---------- */
const APIA={
 async rentang(a,b){if(DEMO)return LS.get('agenda',[]).filter(x=>x.mulai>=a&&x.mulai<b).sort((x,y)=>x.mulai<y.mulai?-1:1);
  const {data,error}=await sb.from('agenda').select('*').gte('mulai',a).lt('mulai',b).order('mulai');if(error)throw Error(errMsg(error));return data||[]},
 async satu(id){if(DEMO)return LS.get('agenda',[]).find(x=>x.id==id);const {data,error}=await sb.from('agenda').select('*').eq('id',id).single();if(error)throw Error(errMsg(error));
  if(data.foto?.length){const {data:s}=await sb.storage.from('foto').createSignedUrls(data.foto,3600);data.fotoUrl=(s||[]).map(x=>x.signedUrl).filter(Boolean)}return data},
 async simpan(r,id){if(DEMO){const ls=LS.get('agenda',[]);if(id)Object.assign(ls.find(x=>x.id==id),r);else ls.push({...r,id:Date.now(),status:'terjadwal',foto:[]});LS.set('agenda',ls);return}
  const q=id?sb.from('agenda').update({...r,updated_at:new Date().toISOString()}).eq('id',id):sb.from('agenda').insert(r);const {error}=await q;if(error)throw Error(errMsg(error))},
 async foto(img){const p=`${ME.id}/agenda/${Date.now()}_${Math.random().toString(36).slice(2,6)}.jpg`;if(DEMO)return img;const {error}=await sb.storage.from('foto').upload(p,dataURLtoBlob(img),{contentType:'image/jpeg'});if(error)throw Error('Gagal mengunggah foto: '+error.message);return p}
};
const APIPJ={
 async rentang(a,b){if(DEMO)return LS.get('perjalanan',[]).filter(x=>x.berangkat>=a&&x.berangkat<b);const {data,error}=await sb.from('perjalanan').select('*').gte('berangkat',a).lt('berangkat',b).order('berangkat');if(error)throw Error(errMsg(error));return data||[]},
 async agenda(id){if(DEMO)return LS.get('perjalanan',[]).filter(x=>x.agenda_id==id);const {data,error}=await sb.from('perjalanan').select('*').eq('agenda_id',id).order('berangkat');if(error)throw Error(errMsg(error));return data||[]},
 async simpan(r,id){if(DEMO){const ls=LS.get('perjalanan',[]);if(id)Object.assign(ls.find(x=>x.id==id),r);else ls.push({...r,id:Date.now()});LS.set('perjalanan',ls);return}
  const q=id?sb.from('perjalanan').update({...r,ingat_berangkat:false,ingat_tiba:false}).eq('id',id):sb.from('perjalanan').insert(r);const {error}=await q;if(error)throw Error(errMsg(error))},
 async hapus(id){if(DEMO){LS.set('perjalanan',LS.get('perjalanan',[]).filter(x=>x.id!=id));return}const {error}=await sb.from('perjalanan').delete().eq('id',id);if(error)throw Error(errMsg(error))},
 async url(p){if(!p||DEMO)return null;const {data}=await sb.storage.from('foto').createSignedUrl(p,3600);return data?.signedUrl}
};
const APIJ={
 async saya(){if(DEMO)return LS.get('janji',[]).filter(j=>j.pemohon_id===ME.id).reverse();const {data,error}=await sb.from('janji_temu').select('*').eq('pemohon_id',ME.id).order('created_at',{ascending:false});if(error)throw Error(errMsg(error));return data||[]},
 async semua(){if(DEMO){const us=LS.get('users',[]);return LS.get('janji',[]).map(j=>({...j,pemohon:us.find(u=>u.id===j.pemohon_id)})).reverse()}
  const {data,error}=await sb.from('janji_temu').select('*,pemohon:profiles!janji_temu_pemohon_id_fkey(id,nama,hp,kecamatan,kelurahan,jenis_warga,role)').order('mulai',{ascending:true});if(error)throw Error(errMsg(error));return data||[]},
 async slot(tgl,kecuali){if(DEMO){const hari=new Date(tgl+'T12:00:00+07:00').getUTCDay();if(!isTim()&&(hari===0||hari===6))return [];const out=[];[['09:00','12:00'],['13:00','16:00'],['19:30','21:30']].forEach(([a,b])=>{let t=new Date(keISO(tgl,a));const e=new Date(keISO(tgl,b));while(t.getTime()+36e5<=e.getTime()){if(t-Date.now()>3*36e5&&(isTim()||tgl!==hariIniW()||(jamW(new Date().toISOString())<'12:00'&&jamW(t.toISOString())>='19:00'))&&!LS.get('janji',[]).some(j=>J_AKTIF.includes(j.status)&&j.id!==kecuali&&j.mulai===t.toISOString())&&!bentrok(t,new Date(+t+36e5),LS.get('agenda',[])).length)out.push(t.toISOString());t=new Date(+t+36e5)}});return out}
  const {data,error}=await sb.rpc('slot_kosong',{p_tgl:tgl,p_kecuali_janji:kecuali||null});if(error)throw Error(errMsg(error));return (data||[]).map(x=>x.mulai||x)},
 async kirim(r){if(DEMO){const ls=LS.get('janji',[]);if(!isTim()&&ls.some(j=>j.pemohon_id===ME.id&&J_AKTIF.includes(j.status)))throw Error('JANJI_AKTIF');const t=nowISO(),j={...r,id:ls.length+1,kode:'JT-'+String(ls.length+1).padStart(4,'0'),pemohon_id:ME.id,selesai:new Date(+new Date(r.mulai)+36e5).toISOString(),status:'menunggu',riwayat:[{status:'menunggu',catatan:isTim()?'Diinput tim Rumah Aspirasi':'Permintaan janji temu dikirim',t}],created_at:t};ls.push(j);LS.set('janji',ls);return j}
  const {data,error}=await sb.from('janji_temu').insert({...r,pemohon_id:ME.id,selesai:r.mulai}).select().single();if(error)throw Error(errA(error));return data},
 async ubah(id,status,mulai,alasan){if(DEMO){const ls=LS.get('janji',[]),j=ls.find(x=>x.id==id);if(status==='diubah'){j.mulai=mulai;j.selesai=new Date(+new Date(mulai)+36e5).toISOString()}j.status=status;if(alasan)j.alasan=alasan;j.riwayat.push({status,catatan:alasan,mulai:j.mulai,t:nowISO()});
   const ag=LS.get('agenda',[]);let g=ag.find(x=>x.janji_id==id);if(['disetujui','diubah'].includes(status)){if(!g){g={id:Date.now(),jenis:'janji',judul:'Janji temu: '+(j.tamu_nama||ME.nama)+' — '+j.keperluan,lokasi:'Rumah Aspirasi',janji_id:id,foto:[]};ag.push(g)}Object.assign(g,{mulai:j.mulai,selesai:j.selesai,status:'terjadwal'})}else if(g)g.status=status==='selesai'?'selesai':'batal';LS.set('agenda',ag);LS.set('janji',ls);return 'ok'}
  const {data,error}=await sb.rpc('janji_ubah',{p_id:id,p_status:status,p_mulai:mulai||null,p_alasan:alasan||null});if(error)throw Error(errA(error));return data},
 async konfirmasi(id){if(DEMO){const ls=LS.get('janji',[]);ls.find(x=>x.id==id).konfirmasi='hadir';LS.set('janji',ls);return}const {error}=await sb.rpc('janji_konfirmasi',{p_id:id});if(error)throw Error(errA(error))},
 async tamu(w,kep,ur,n){if(DEMO){const j=await APIJ.kirim({keperluan:kep,uraian:ur,jumlah_orang:n,mulai:new Date().toISOString(),tamu_nama:null});const ls=LS.get('janji',[]);Object.assign(ls.find(x=>x.id==j.id),{pemohon_id:w,status:'selesai',tanpa_janji:true});LS.set('janji',ls);return j.id}const {data,error}=await sb.rpc('tamu_catat',{p_warga:w,p_keperluan:kep,p_uraian:ur||null,p_jumlah:n});if(error)throw Error(errA(error));return data},
 async tindak(id,isi){if(DEMO){const ls=LS.get('janji',[]),j=ls.find(x=>x.id==id);j.tindak_lanjut=[j.tindak_lanjut,isi].filter(Boolean).join('\n');LS.set('janji',ls);return}await sb.rpc('janji_tindak_lanjut',{p_id:id,p_isi:isi})},
 async batalSaya(id){if(DEMO){const ls=LS.get('janji',[]);ls.find(x=>x.id==id).status='batal';LS.set('janji',ls);return}const {error}=await sb.rpc('janji_batal_saya',{p_id:id,p_alasan:null});if(error)throw Error(errA(error))}
};

/* ---------- Sub-menu kantor (admin & master) ---------- */
function subKantor(a,nj,np){return `<div class="chips" style="margin:0 0 12px">${[['agenda','📅 Agenda',0],['janji','🤝 Janji temu',nj],['proposal','📄 Proposal',np]].map(([k,n,c])=>`<span class="chip ${a===k?'on':''}" onclick="go('${k}')">${n}${c?` <b style="background:var(--y);color:var(--t);border-radius:99px;padding:0 7px;margin-left:4px">${c}</b>`:''}</span>`).join('')}</div>`}
async function hitungKantor(){const [js,ps]=await Promise.all([APIJ.semua().catch(()=>[]),APIP.semua().catch(()=>[])]);return [js.filter(j=>j.status==='menunggu').length,ps.filter(p=>['diterima','ditinjau'].includes(p.status)&&p.prioritas!=='ditahan').length,js]}

/* ---------- AGENDA ---------- */
let AGT=null;   // tanggal awal tampilan (YYYY-MM-DD)
async function aAgenda(){AGT=AGT||hariIniW();const awal=AGT,akhir=tambahHari(awal,7);
 let ls=[],pj=[],nj=0,np=0;try{[ls,pj,[nj,np]]=await Promise.all([APIA.rentang(keISO(tambahHari(awal,-14)),keISO(akhir)),APIPJ.rentang(keISO(awal),keISO(akhir)),hitungKantor()])}catch(e){toast(e.message)}
 const hari=[...Array(7)].map((_,i)=>tambahHari(awal,i));
 render(`<div class="adm"><h1>Agenda Bapak</h1><small>${tglW(keISO(awal,'12:00'),{day:'numeric',month:'short'})} – ${tglW(keISO(tambahHari(awal,6),'12:00'),{day:'numeric',month:'short',year:'numeric'})}</small></div><div class="w">
 ${subKantor('agenda',nj,np)}
 <div class="row" style="margin:0 0 12px"><button class="btn s" style="margin:0" onclick="push(()=>vAgendaForm())">+ Input agenda</button><button class="btn o s" style="margin:0" onclick="push(vRekapAgenda)">🖨️ Rekap kegiatan</button></div>
 <div class="row" style="margin:0 0 10px;align-items:center"><button class="btn o s" style="margin:0;width:auto;padding:8px 14px" onclick="AGT=tambahHari(AGT,-7);aAgenda()">‹ Minggu lalu</button><button class="btn o s" style="margin:0;width:auto;padding:8px 14px" onclick="AGT=hariIniW();aAgenda()">Hari ini</button><button class="btn o s" style="margin:0;width:auto;padding:8px 14px" onclick="AGT=tambahHari(AGT,7);aAgenda()">Berikutnya ›</button></div>
 ${hari.map(d=>{const it=ls.filter(x=>diHari(x,d)&&x.status!=='batal'),bt=ls.filter(x=>kunciTgl(x.mulai)===d&&x.status==='batal').length,hi=d===hariIniW(),pd=pj.filter(x=>kunciTgl(x.berangkat)===d);
  const gab=[...it.map(x=>({t:kunciTgl(x.mulai)===d?x.mulai:keISO(d),h:aItemAgenda(x,d)})),...pd.map(x=>({t:x.berangkat,h:pjItem(x)}))].sort((p,q)=>p.t<q.t?-1:1);
  return `<h3 class="sec" style="${hi?'color:var(--b)':''}">${hi?'Hari ini · ':''}${tglW(keISO(d,'12:00'),{weekday:'long',day:'numeric',month:'long'})}</h3>${gab.map(g=>g.h).join('')||`<div class="card empty" style="padding:12px">Kosong${bt?` · ${bt} batal`:''}</div>`}`}).join('')}
 </div>`+navA())}
function aItemAgenda(x,d){const j=AJ[x.jenis]||AJ.lain,mh=multiHari(x),ke=mh&&d?Math.round((new Date(keISO(d,'12:00'))-new Date(keISO(kunciTgl(x.mulai),'12:00')))/864e5)+1:0,tot=mh?Math.round((new Date(keISO(kunciTgl(x.selesai),'12:00'))-new Date(keISO(kunciTgl(x.mulai),'12:00')))/864e5)+1:0;
 return `<div class="card li" style="border-left:4px solid ${j.c}" onclick="push(()=>vAgenda(${x.id}))"><div><p class="k">${mh?`Hari ${ke}/${tot} · ${rentangTgl(x)}`:`${jamW(x.mulai)}–${jamS(x)}`} · ${j.n}${x.diwakilkan?' · diwakilkan':''}</p><h3>${esc(x.judul)}</h3>${x.lokasi?`<p>📍 ${esc(x.lokasi)}</p>`:''}</div>${x.status!=='terjadwal'?`<span class="pill ${ACLS[x.status]}">${AGST[x.status]}</span>`:''}</div>`}

let AGF={};
async function vAgendaForm(id){let x={jenis:'rapat_dprd',tgl:AGT||hariIniW(),jm:'09:00',js:'11:00'};
 if(id){const a=await APIA.satu(id);x={...a,tgl:kunciTgl(a.mulai),tgl2:kunciTgl(a.selesai),jm:jamW(a.mulai),js:jamW(a.selesai)}}
 AGF={...x,_id:id};
 render(bar(id?'Ubah agenda':'Input agenda',id?esc(x.judul):'Rapat, kunker, kegiatan, dll.')+`<div class="w">
 <div class="card"><b>Jenis</b><div class="chips" style="margin-top:10px">${Object.entries(AJ).filter(([k])=>k!=='janji'&&(k!=='undangan'||x.jenis==='undangan')).map(([k,v])=>`<span class="chip ${x.jenis===k?'on':''}" onclick="pilih(this);AGF.jenis='${k}'">${v.n}</span>`).join('')}</div>
 <label class="lbl">Judul / nama kegiatan</label><input id="ag_judul" value="${esc(x.judul||'')}" placeholder="Contoh: Rapat Paripurna APBD 2027">
 <label class="lbl">Tempat</label><input id="ag_lokasi" value="${esc(x.lokasi||'')}" placeholder="Contoh: Gedung DPRD Kota Binjai">
 <div class="row"><div style="flex:1"><label class="lbl">Tanggal mulai</label><input id="ag_tgl" type="date" value="${x.tgl}" onchange="if(!$('#ag_tgl2').value||$('#ag_tgl2').value<this.value)$('#ag_tgl2').value=this.value"></div><div style="flex:1"><label class="lbl">Sampai tanggal</label><input id="ag_tgl2" type="date" value="${x.tgl2||x.tgl}"></div></div>
 <p class="muted" style="margin-top:6px">Untuk dinas luar kota beberapa hari, isi tanggal pulang. Janji temu tertutup selama tanggal itu.</p>
 <div class="row"><div style="flex:1"><label class="lbl">Mulai</label><input id="ag_jm" type="time" value="${x.jm}"></div><div style="flex:1" id="ag_jsw" ${x.tanpa_selesai?'hidden':''}><label class="lbl">Selesai</label><input id="ag_js" type="time" value="${x.tanpa_selesai?'':x.js}"></div></div>
 <label class="chk" style="margin-top:10px"><input type="checkbox" id="ag_ts" ${x.tanpa_selesai?'checked':''} onchange="$('#ag_jsw').hidden=this.checked"><span><b>Waktu selesai belum pasti</b><br><small class="muted">Janji temu ditutup sejak jam mulai sampai akhir hari di <b>Sampai tanggal</b> (24 jam penuh bila lebih dari 1 hari). Warga melihat: "${PENUH}"</small></span></label>
 <label class="lbl">Catatan (opsional)</label><textarea id="ag_catatan" placeholder="Pakaian, siapa yang mendampingi, berkas yang dibawa">${esc(x.catatan||'')}</textarea></div>
 <div id="ag_cek"></div><button class="btn" onclick="simpanAgenda()">Simpan agenda</button></div>`)}
async function simpanAgenda(paksa){const g=AGF,d=$('#ag_tgl').value,jm=$('#ag_jm').value,ts=$('#ag_ts').checked,js=ts?'23:59':$('#ag_js').value,judul=$('#ag_judul').value.trim();
 if(!judul)return toast('Isi judul kegiatan');if(!d||!jm||!js)return toast(ts?'Isi tanggal dan jam mulai':'Isi tanggal dan jam, atau centang "waktu selesai belum pasti"');const d2=$('#ag_tgl2').value||d;if(d2<d)return toast('Tanggal selesai tidak boleh sebelum tanggal mulai');const a=keISO(d,jm),b=keISO(d2,js);if(new Date(b)<=new Date(a))return toast('Waktu selesai harus setelah waktu mulai');
 if(!paksa){let ls=[],jt=[];try{[ls,jt]=await Promise.all([APIA.rentang(keISO(tambahHari(d,-14)),keISO(tambahHari(d2,1))),APIJ.semua()])}catch(e){}
  const bt=bentrok(a,b,ls,g._id).filter(x=>x.jenis!=='janji');
  const jb=jt.filter(j=>J_AKTIF.includes(j.status)&&new Date(j.mulai)<new Date(b)&&new Date(j.selesai)>new Date(a)&&!(g.janji_id&&j.id==g.janji_id));
  if(bt.length||jb.length){$('#ag_cek').innerHTML=`<div class="warn"><b>Jadwal bertabrakan:</b>${bt.map(x=>`<br>• ${jamW(x.mulai)}–${jamS(x)} ${esc(x.judul)}`).join('')}${jb.map(j=>`<br>• ${tglW(j.mulai,{day:'numeric',month:'short'})} ${jamW(j.mulai)} janji temu ${j.kode} (${esc(j.tamu_nama||j.pemohon?.nama||'warga')})`).join('')}
   ${jb.length?'<br><br>Setelah disimpan, ubah waktu janji temu tersebut agar warga diberi tahu.':''}</div><button class="btn y" onclick="simpanAgenda(true)">Tetap simpan</button>`;$('#ag_cek').scrollIntoView({behavior:'smooth'});return}}
 try{await APIA.simpan({jenis:g.jenis,judul,lokasi:$('#ag_lokasi').value.trim()||null,mulai:a,selesai:b,tanpa_selesai:ts,catatan:$('#ag_catatan').value.trim()||null},g._id);toast('Agenda tersimpan');AGT=AGT&&d>=AGT&&d<tambahHari(AGT,7)?AGT:d;
  const jb=paksa?(await APIJ.semua().catch(()=>[])).filter(j=>J_AKTIF.includes(j.status)&&new Date(j.mulai)<new Date(b)&&new Date(j.selesai)>new Date(a)):[];
  if(jb.length){STACK.pop();return push(()=>vJanjiAdmin(jb[0].id))}pop()}catch(e){toast(errA(e))}}

let AGC=null;
async function vAgenda(id){let x,pj=[];try{[x,pj]=await Promise.all([APIA.satu(id),APIPJ.agenda(id)])}catch(e){return toast(e.message)}AGC=x;const j=AJ[x.jenis]||AJ.lain,buka=x.status==='terjadwal';
 render(bar(j.n,tglW(x.mulai,{weekday:'long',day:'numeric',month:'long'}))+`<div class="w"><div class="card" style="border-left:4px solid ${j.c}">
 <div class="li" style="cursor:default"><div><p class="k">${multiHari(x)?tglW(x.mulai,{weekday:'short',day:'numeric',month:'short'})+' '+jamW(x.mulai)+' – '+tglW(x.selesai,{weekday:'short',day:'numeric',month:'short'})+(x.tanpa_selesai?' (selesai belum pasti)':' '+jamW(x.selesai)):jamW(x.mulai)+'–'+jamS(x)+(x.tanpa_selesai?'':' WIB')}${x.diwakilkan?' · diwakilkan':''}</p><h3>${esc(x.judul)}</h3></div><span class="pill ${ACLS[x.status]}">${AGST[x.status]}</span></div>
 ${x.lokasi?`<p style="margin-top:6px">📍 ${esc(x.lokasi)}</p>`:''}${x.catatan?`<p class="muted" style="margin-top:6px">${esc(x.catatan)}</p>`:''}
 ${x.hasil?`<div class="note" style="margin:10px 0 0"><b>Hasil / catatan:</b> ${esc(x.hasil)}</div>`:''}
 ${x.fotoUrl?.length?`<div class="g2" style="margin-top:10px">${x.fotoUrl.map(u=>`<a href="${u}" target="_blank"><img src="${u}" style="width:100%;border-radius:10px;aspect-ratio:4/3;object-fit:cover"></a>`).join('')}</div>`:''}</div>
 ${x.janji_id?'':`<div class="card"><b>Perjalanan</b> <span class="muted">(pesawat, bus, kereta)</span>${pj.map(p=>{const m=MODA[p.moda]||MODA.lain;return `<div class="up li" onclick="push(()=>vPerjalananForm(${x.id},${p.id}))"><div class="nm">${m[0]} ${esc(p.dari)} → ${esc(p.ke)}<small>${tglW(p.berangkat,{weekday:'short',day:'numeric',month:'short'})} ${jamW(p.berangkat)}${p.tiba?' → tiba '+jamW(p.tiba):''}${p.nomor?' · '+esc(p.nomor):''}${p.booking?' · '+esc(p.booking):''}</small></div>${ic('chev')}</div>`}).join('')||'<p class="muted" style="margin-top:6px">Belum ada jadwal berangkat/pulang.</p>'}
 <button class="btn o s" onclick="push(()=>vPerjalananForm(${x.id}))">+ Tambah jadwal berangkat / pulang</button><p class="muted" style="margin-top:6px">Admin & master mendapat notifikasi 3 jam sebelum berangkat dan saat tiba.</p></div>`}
 ${x.lokasi&&buka?`<a class="btn o" target="_blank" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(x.lokasi)}">${ic('pin',18)} Buka di Google Maps</a>`:''}
 ${buka?`<button class="btn o" onclick="keKalender()">${ic('cal',18)} Simpan ke kalender HP</button>`:''}
 ${x.proposal_id?`<button class="btn o" onclick="push(()=>vProposalAdmin(${x.proposal_id}))">📄 Buka proposal undangannya</button>`:''}
 ${x.janji_id?`<button class="btn o" onclick="push(()=>vJanjiAdmin(${x.janji_id}))">🤝 Buka janji temunya</button>`:''}
 ${buka&&x.tanpa_selesai?`<div class="note">Janji temu ditutup ${multiHari(x)?'sampai '+tglW(x.selesai,{weekday:'long',day:'numeric',month:'long'})+' (seharian penuh)':'hari ini'}, atau sampai kegiatan ini ditandai selesai.</div>`:''}${buka&&!x.janji_id?`<button class="btn g" onclick="push(vAgendaSelesai)">✓ Tandai selesai & catat hasil</button><button class="btn o" onclick="push(()=>vAgendaForm(${x.id}))">Ubah waktu / detail</button><button class="btn r" onclick="batalAgenda()">Batalkan agenda</button>`:''}
 ${x.status==='selesai'&&!x.janji_id&&!x.proposal_id?`<button class="btn o" onclick="push(vAgendaSelesai)">Perbarui catatan hasil</button>`:''}</div>`)}
async function batalAgenda(){if(!confirm('Batalkan agenda ini?'))return;try{await APIA.simpan({status:'batal'},AGC.id);toast('Agenda dibatalkan');pop()}catch(e){toast(e.message)}}
function keKalender(){const x=AGC,f=t=>new Date(t).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
 const ics=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//RASA//Rumah Aspirasi//ID','BEGIN:VEVENT',`UID:rasa-agenda-${x.id}@rumahaspirasi`,`DTSTAMP:${f(Date.now())}`,`DTSTART:${f(x.mulai)}`,`DTEND:${f(x.selesai)}`,`SUMMARY:${String(x.judul).replace(/[,;\n]/g,' ')}`,`LOCATION:${String(x.lokasi||'').replace(/[,;\n]/g,' ')}`,`DESCRIPTION:${String(x.catatan||'').replace(/[,;\n]/g,' ')}`,'BEGIN:VALARM','TRIGGER:-PT1H','ACTION:DISPLAY','DESCRIPTION:Pengingat','END:VALARM','END:VEVENT','END:VCALENDAR'].join('\r\n');
 const b=new Blob([ics],{type:'text/calendar'}),f2=new File([b],'agenda.ics',{type:'text/calendar'});
 if(navigator.canShare&&navigator.canShare({files:[f2]}))return navigator.share({files:[f2],title:x.judul}).catch(()=>{});
 const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='agenda.ics';a.click()}
let PJF={};
async function vPerjalananForm(agId,id){let x={moda:'pesawat',tgl:AGC&&agId?kunciTgl(AGC.mulai):hariIniW()};
 if(id){const ls=DEMO?LS.get('perjalanan',[]):(await sb.from('perjalanan').select('*').eq('id',id)).data||[];const p=ls.find(q=>q.id==id);if(p)x={...p,tgl:kunciTgl(p.berangkat),jb:jamW(p.berangkat),tt:p.tiba?kunciTgl(p.tiba):'',jt:p.tiba?jamW(p.tiba):''}}
 PJF={...x,_id:id,_ag:agId,_tiket:null};const tu=id&&x.tiket?await APIPJ.url(x.tiket):null;
 render(bar(id?'Ubah perjalanan':'Jadwal berangkat / pulang',AGC&&agId?esc(AGC.judul):'')+`<div class="w">
 <div class="card"><b>Kendaraan</b><div class="chips" style="margin-top:10px">${Object.entries(MODA).map(([k,[i,n]])=>`<span class="chip ${x.moda===k?'on':''}" onclick="pilih(this);PJF.moda='${k}'">${i} ${n}</span>`).join('')}</div>
 <label class="lbl">No. penerbangan / nama bus</label><input id="pj_nomor" value="${esc(x.nomor||'')}" placeholder="Contoh: GA 181 atau ALS">
 <div class="row"><div style="flex:1"><label class="lbl">Dari</label><input id="pj_dari" value="${esc(x.dari||'')}" placeholder="Kualanamu"></div><div style="flex:1"><label class="lbl">Ke</label><input id="pj_ke" value="${esc(x.ke||'')}" placeholder="Soekarno-Hatta"></div></div></div>
 <div class="card"><b>Berangkat</b><div class="row"><div style="flex:1"><label class="lbl">Tanggal</label><input id="pj_tgl" type="date" value="${x.tgl}"></div><div style="flex:1"><label class="lbl">Jam</label><input id="pj_jb" type="time" value="${x.jb||''}"></div></div>
 <b style="display:block;margin-top:12px">Tiba</b><div class="row"><div style="flex:1"><label class="lbl">Tanggal</label><input id="pj_tt" type="date" value="${x.tt||''}"></div><div style="flex:1"><label class="lbl">Jam</label><input id="pj_jt" type="time" value="${x.jt||''}"></div></div><p class="muted" style="margin-top:6px">Jam setempat dalam WIB.</p></div>
 <div class="card"><label class="lbl" style="margin-top:0">Kode booking</label><input id="pj_booking" value="${esc(x.booking||'')}">
 <label class="lbl">Catatan</label><textarea id="pj_catatan" placeholder="Terminal, kursi, siapa yang menjemput">${esc(x.catatan||'')}</textarea>
 <label class="lbl">Foto / PDF tiket</label>${tu?`<a class="btn o s" href="${tu}" target="_blank">Lihat tiket tersimpan</a>`:''}<div id="pj_tk" class="muted" style="margin:6px 0"></div><button class="btn o s" onclick="pilihTiket()">${ic('doc',16)} ${x.tiket?'Ganti tiket':'Unggah tiket'}</button></div>
 <button class="btn" onclick="simpanPerjalanan()">Simpan</button>${id?`<button class="btn r" onclick="hapusPerjalanan()">Hapus</button>`:''}</div>`)}
function pilihTiket(){const i=document.createElement('input');i.type='file';i.accept='image/*,application/pdf';i.onchange=async()=>{const f=i.files[0];if(!f)return;if(f.size>10*1024*1024)return toast('Maksimal 10 MB');
 PJF._tiket=f.type==='application/pdf'?{pdf:f}:{img:await kecilkan(f,1600,.8)};$('#pj_tk').textContent='✓ '+f.name+' siap disimpan'};i.click()}
async function simpanPerjalanan(){const v=k=>$('#pj_'+k).value.trim(),g=PJF;
 if(!v('dari')||!v('ke'))return toast('Isi kota asal dan tujuan');if(!v('tgl')||!v('jb'))return toast('Isi tanggal dan jam berangkat');
 const berangkat=keISO(v('tgl'),v('jb')),tiba=v('jt')?keISO(v('tt')||v('tgl'),v('jt')):null;if(tiba&&new Date(tiba)<=new Date(berangkat))return toast('Waktu tiba harus setelah berangkat');
 const b=event.target;b.disabled=true;
 try{let tiket=g.tiket||null;if(g._tiket&&!DEMO){const ext=g._tiket.pdf?'pdf':'jpg',p=`${ME.id}/tiket/${Date.now()}.${ext}`;const {error}=await sb.storage.from('foto').upload(p,g._tiket.pdf||dataURLtoBlob(g._tiket.img),{contentType:g._tiket.pdf?'application/pdf':'image/jpeg'});if(error)throw Error('Gagal mengunggah tiket: '+error.message);tiket=p}
  await APIPJ.simpan({agenda_id:g._ag||null,moda:g.moda,nomor:v('nomor')||null,dari:v('dari'),ke:v('ke'),berangkat,tiba,booking:v('booking')||null,catatan:v('catatan')||null,tiket},g._id);toast('Perjalanan tersimpan');pop()}
 catch(e){toast(e.message);b.disabled=false}}
async function hapusPerjalanan(){if(!confirm('Hapus jadwal perjalanan ini?'))return;try{await APIPJ.hapus(PJF._id);toast('Dihapus');pop()}catch(e){toast(e.message)}}

let AGFOTO=[];
function vAgendaSelesai(){const x=AGC;AGFOTO=[];
 render(bar('Catat hasil kegiatan',esc(x.judul))+`<div class="w"><div class="card"><label class="lbl" style="margin-top:0">Hasil / catatan</label><textarea id="ah" placeholder="Apa yang dibahas, keputusan, tindak lanjut">${esc(x.hasil||'')}</textarea></div>
 <div class="card"><b>Foto kegiatan</b> <span class="muted">(opsional)</span><div id="af"></div><button class="btn o s" onclick="tambahFotoAg()">${ic('cam',16)} Tambah foto</button></div>
 <button class="btn g" onclick="simpanSelesaiAg()">Simpan</button></div>`);gambarFotoAg()}
function gambarFotoAg(){const e=$('#af');if(e)e.innerHTML=AGFOTO.length?`<div class="g2" style="margin:10px 0">${AGFOTO.map((f,i)=>`<div style="position:relative"><img src="${f}" style="width:100%;border-radius:10px;aspect-ratio:4/3;object-fit:cover"><button onclick="AGFOTO.splice(${i},1);gambarFotoAg()" style="position:absolute;top:6px;right:6px;background:#000a;color:#fff;border:0;border-radius:99px;width:26px;height:26px">×</button></div>`).join('')}</div>`:''}
function tambahFotoAg(){const i=document.createElement('input');i.type='file';i.accept='image/*';i.multiple=true;i.onchange=async()=>{for(const f of [...i.files].slice(0,8-AGFOTO.length)){try{AGFOTO.push(await kecilkan(f,1600,.8))}catch(e){}}gambarFotoAg()};i.click()}
async function simpanSelesaiAg(){const b=event.target;b.disabled=true;b.textContent='Menyimpan…';
 try{const foto=[...(AGC.foto||[])];for(const f of AGFOTO)foto.push(await APIA.foto(f));await APIA.simpan({status:'selesai',hasil:$('#ah').value.trim()||null,foto,...(AGC.tanpa_selesai&&new Date()>new Date(AGC.mulai)?{selesai:new Date().toISOString(),tanpa_selesai:false}:{})},AGC.id);toast('Tersimpan');STACK.pop();STACK.pop();push(()=>vAgenda(AGC.id))}
 catch(e){toast(e.message);b.disabled=false;b.textContent='Simpan'}}

/* Rekap kegiatan (PDF) — semua aktivitas Bapak terdata */
let ARK={mode:'bulan',bln:String(new Date().getMonth()+1).padStart(2,'0'),thn:String(new Date().getFullYear())};
function vRekapAgenda(){render(bar('Rekap kegiatan','Semua agenda, janji temu, undangan')+`<div class="w">${periodeUI(ARK,'ARK','vRekapAgenda')}
 <button class="btn" onclick="cetakAgenda()">🖨️ Buat PDF</button></div>`)}
function cetakAgenda(){return kerja(async()=>{const B=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
 const {a,b,per}=periode(ARK);
 const pjr=await APIPJ.rentang(keISO(a),keISO(b)).catch(()=>[]);const ls=(await APIA.rentang(keISO(a),keISO(b))).filter(x=>x.status!=='batal');
 const d=await pdfBaru('Rekap Kegiatan Arridhan Pranoto',per+' · Anggota DPRD Kota Binjai',true);
 para(d,Object.entries(AJ).map(([k,v])=>`${v.n}: ${ls.filter(x=>x.jenis===k).length}`).join(' · ')+` · Total: ${ls.length}`,{b:1});
 tabel(d,{head:[['No','Tanggal','Jam','Jenis','Kegiatan','Tempat','Status','Hasil / catatan']],body:ls.map((x,i)=>[i+1,multiHari(x)?rentangTgl(x):tglW(x.mulai,{weekday:'short',day:'numeric',month:'short'}),jamW(x.mulai)+'–'+jamS(x),(AJ[x.jenis]||AJ.lain).n+(x.diwakilkan?' (diwakilkan)':''),x.judul,x.lokasi||'-',AGST[x.status],x.hasil||'-'])});
 if(pjr.length){d._y=(d.lastAutoTable?.finalY||d._y)+8;para(d,`Perjalanan dinas (${pjr.length})`,{b:1,s:11});tabel(d,{head:[['No','Berangkat','Tiba','Kendaraan','Nomor','Rute','Kode booking']],body:pjr.map((p,i)=>[i+1,tglW(p.berangkat,{day:'numeric',month:'short'})+' '+jamW(p.berangkat),p.tiba?tglW(p.tiba,{day:'numeric',month:'short'})+' '+jamW(p.tiba):'-',(MODA[p.moda]||MODA.lain)[1],p.nomor||'-',p.dari+' → '+p.ke,p.booking||'-'])})}
 if(!ls.length)para(d,'Tidak ada kegiatan pada periode ini.');kaki(d,'RASA · Rumah Aspirasi Arridhan Pranoto · dokumen internal');siap(d.output('blob'),`Rekap_Kegiatan_${per.replace(/[ .]+/g,'_')}.pdf`)})}

function pjItem(x){const m=MODA[x.moda]||MODA.lain;return `<div class="card li" style="border-left:4px solid #0ea5e9;background:#f0f9ff" onclick="push(()=>${x.agenda_id?`vAgenda(${x.agenda_id})`:`vPerjalananForm(null,${x.id})`})"><div><p class="k">${m[0]} ${jamW(x.berangkat)}${x.tiba?' → tiba '+(kunciTgl(x.tiba)!==kunciTgl(x.berangkat)?tglW(x.tiba,{day:'numeric',month:'short'})+' ':'')+jamW(x.tiba):''} · ${m[1]}</p><h3>${esc(x.dari)} → ${esc(x.ke)}</h3><p>${[x.nomor,x.booking?'Kode booking '+x.booking:''].filter(Boolean).map(esc).join(' · ')}</p></div></div>`}

/* Kartu dasbor */
function agendaDash(ls,nj){const it=ls.filter(x=>x.status==='terjadwal');
 return `<div class="card"><div class="li" style="cursor:default"><div><p class="k">📅 Agenda hari ini</p><h3>${it.length?it.length+' kegiatan':'Belum ada agenda'}</h3></div><button class="btn o s" style="width:auto;margin:0;padding:8px 12px" onclick="AGT=hariIniW();go('agenda')">Buka</button></div>
 ${it.slice(0,4).map(x=>`<p style="margin-top:6px"><b>${jamW(x.mulai)}</b> ${esc(x.judul)}</p>`).join('')}${nj?`<p style="margin-top:8px;color:var(--o)">🤝 ${nj} permintaan janji temu menunggu</p>`:''}</div>`}

/* ---------- JANJI TEMU: warga ---------- */
async function vJanjiSaya(){let js=[];try{js=await APIJ.saya()}catch(e){toast(e.message)}const aktif=js.find(j=>J_AKTIF.includes(j.status)&&new Date(j.selesai)>new Date());
 render(bar('Janji temu','Bertemu Bapak Arridhan Pranoto')+`<div class="w">
 <div class="note">Janji temu Senin–Jumat, 1 jam per pertemuan, paling banyak 3 janji per hari. Pilih jam yang masih kosong, Tim Rumah Aspirasi akan mengonfirmasi. Bila Bapak mendadak ada tugas, <b>waktu bisa diubah</b> dan Anda akan diberi tahu.</div>
 ${aktif?`<div class="card"><p class="k">Janji Anda · ${aktif.kode}</p><h3>${tglW(aktif.mulai)}</h3><p style="font-size:20px;font-weight:800;color:var(--b)">${jamW(aktif.mulai)} WIB</p><span class="pill ${JCLS[aktif.status]}">${JST[aktif.status]}</span>
  ${aktif.status==='diubah'&&aktif.alasan?`<div class="warn" style="margin:10px 0 0">${esc(aktif.alasan)}</div>`:''}<p class="muted" style="margin-top:8px">📍 Rumah Aspirasi, Jl. Masjid Baiturrahman No. 22, Berngam, Binjai Kota</p>
  ${['disetujui','diubah'].includes(aktif.status)?(aktif.konfirmasi==='hadir'?'<p style="margin-top:8px;color:var(--g)"><b>✓ Anda sudah konfirmasi akan hadir</b></p>':(new Date(aktif.mulai)-new Date()<36*36e5?`<div class="warn" style="margin:10px 0 0">Mohon konfirmasi kehadiran sebelum pukul 07.00 pada hari pertemuan, atau janji dibatalkan otomatis.</div><button class="btn g" onclick="konfirmasiJanji(${aktif.id})">✓ Ya, saya datang</button>`:'<p class="muted" style="margin-top:8px">Sehari sebelumnya Anda akan diminta konfirmasi kehadiran.</p>')):''}
  <button class="btn r s" onclick="batalJanjiSaya(${aktif.id})">Batalkan janji</button></div>`:`<button class="btn" onclick="push(()=>vJanjiBaru())">+ Ajukan janji temu</button>`}
 <h3 class="sec">Riwayat</h3>${js.filter(j=>j!==aktif).map(j=>`<div class="card li" style="cursor:default"><div><p class="k">${j.kode} · ${esc(j.keperluan)}</p><h3>${tglW(j.mulai,{weekday:'short',day:'numeric',month:'short',year:'numeric'})} · ${jamW(j.mulai)}</h3>${j.alasan?`<p>${esc(j.alasan)}</p>`:''}</div><span class="pill ${JCLS[j.status]}">${JST[j.status]}</span></div>`).join('')||'<div class="card empty">Belum ada riwayat.</div>'}</div>`)}
async function konfirmasiJanji(id){try{await APIJ.konfirmasi(id);toast('Terima kasih, kehadiran Anda tercatat');vJanjiSaya()}catch(e){toast(errA(e))}}
async function batalJanjiSaya(id){if(!confirm('Batalkan janji temu ini?'))return;try{await APIJ.batalSaya(id);toast('Janji dibatalkan');vJanjiSaya()}catch(e){toast(errA(e))}}

let JB={};
async function vJanjiBaru(segar){const tim=isTim();if(!segar)JB={tgl:null,slot:null,kep:JKEP[0],ur:'',org:1,nama:'',hp:''};
 const hari=[];let d=hariIniW();if(!tim&&jamW(new Date().toISOString())>='12:00')d=tambahHari(d,1);for(let i=0;hari.length<(tim?21:14)&&i<40;i++){const w=new Date(d+'T12:00:00+07:00').getUTCDay();if(tim||(w!==0&&w!==6))hari.push(d);d=tambahHari(d,1)}
 if(!JB.tgl)JB.tgl=hari[0];let sl=[];try{sl=await APIJ.slot(JB.tgl)}catch(e){toast(e.message)}
 render(bar(tim?'Input janji temu':'Ajukan janji temu','Pilih hari & jam yang kosong')+`<div class="w">
 ${tim?`<div class="card"><b>Tamu</b><label class="lbl">Nama</label><input id="jb_nama" value="${esc(JB.nama)}"><label class="lbl">No. WhatsApp</label><input id="jb_hp" inputmode="tel" value="${esc(JB.hp)}"></div>`:''}
 <div class="card"><b>Hari</b>${!tim?`<p class="muted" style="margin-top:4px">Untuk hari ini: bila diajukan sebelum pukul 12.00 hanya tersedia jam malam. Lewat pukul 12.00, pilih besok atau hari berikutnya.</p>`:''}${tim?`<label class="lbl">Pilih tanggal lain (termasuk yang sudah lewat)</label><input type="date" value="${JB.tgl}" onchange="if(this.value){simpanJB();JB.tgl=this.value;JB.slot=null;vJanjiBaru(1)}">${JB.tgl<hariIniW()?`<div class="note" style="margin-top:8px">📝 Tanggal sudah lewat: isi <b>jam</b> di bawah. Janji dicatat susulan sebagai <b>sudah terlaksana</b> dan masuk agenda.</div>`:''}`:''}<div style="display:flex;gap:8px;overflow-x:auto;margin-top:10px;padding-bottom:4px">${(tim&&!hari.includes(JB.tgl)?[JB.tgl,...hari]:hari).map(h=>`<button onclick="simpanJB();JB.tgl='${h}';JB.slot=null;vJanjiBaru(1)" style="flex:0 0 auto;min-width:62px;padding:8px 6px;border-radius:12px;border:1.5px solid ${JB.tgl===h?'var(--b)':'var(--line,#dfe3ee)'};background:${JB.tgl===h?'var(--b)':'#fff'};color:${JB.tgl===h?'#fff':'inherit'};font:inherit;text-align:center"><small style="display:block;opacity:.8">${tglW(keISO(h,'12:00'),{weekday:'short'})}</small><b style="font-size:17px">${tglW(keISO(h,'12:00'),{day:'numeric'})}</b><small style="display:block;opacity:.8">${akhirPekan(h)?'libur':tglW(keISO(h,'12:00'),{month:'short'})}</small></button>`).join('')}</div></div>
 <div class="card"><b>Jam kosong</b> <span class="muted">· 1 jam</span>${sl.length?`<div class="chips" style="margin-top:10px">${sl.map(s=>`<span class="chip ${JB.slot===s?'on':''}" onclick="simpanJB();JB.slot='${s}';vJanjiBaru(1)">${jamW(s)}</span>`).join('')}</div>`:tim&&JB.tgl<hariIniW()?'':`<div class="warn" style="margin:10px 0 0">${PENUH}</div>`}
 ${tim?`<label class="lbl">${JB.tgl<hariIniW()?'Jam pertemuan':'Atau jam lain (khusus tim)'}</label><input id="jb_jam" type="time" value="${JB.jamLain||''}">`:''}</div>
 <div class="card"><b>Keperluan</b><div class="chips" style="margin-top:10px">${JKEP.map(k=>`<span class="chip ${JB.kep===k?'on':''}" onclick="simpanJB();JB.kep='${k}';vJanjiBaru(1)">${k}</span>`).join('')}</div>
 <label class="lbl">Ceritakan singkat</label><textarea id="jb_ur" placeholder="Agar Bapak bisa menyiapkan diri">${esc(JB.ur)}</textarea>
 <label class="lbl">Jumlah orang yang datang</label><input id="jb_org" type="number" min="1" max="20" inputmode="numeric" value="${JB.org}"></div>
 <button class="btn" onclick="kirimJanji()">${tim?'Simpan janji temu':'Kirim permintaan'}</button></div>`)}
function simpanJB(){['ur','org','nama','hp'].forEach(k=>{const e=$('#jb_'+k);if(e)JB[k]=e.value});const e=$('#jb_jam');if(e)JB.jamLain=e.value}
async function kirimJanji(){simpanJB();const tim=isTim();let mulai=JB.slot;
 if(tim&&JB.jamLain)mulai=keISO(JB.tgl,JB.jamLain);if(!mulai)return toast('Pilih jam');
 if(!tim&&new Date(mulai)<new Date())return toast('Tanggal & jam sudah lewat. Pilih hari ini atau hari berikutnya.');const lewat=tim&&new Date(mulai)<new Date();
 if(tim&&!JB.nama.trim())return toast('Isi nama tamu');if(!JB.ur.trim()&&JB.kep==='Lainnya')return toast('Ceritakan keperluannya');
 const b=event.target;b.disabled=true;
 try{const j=await APIJ.kirim({keperluan:JB.kep,uraian:JB.ur.trim()||null,jumlah_orang:Math.min(20,Math.max(1,+JB.org||1)),mulai,tamu_nama:tim?JB.nama.trim():null,tamu_hp:tim?JB.hp.replace(/\D/g,'')||null:null});
  if(tim){await APIJ.ubah(j.id,'disetujui',null,null).catch(()=>{});if(lewat)await APIJ.ubah(j.id,'selesai',null,'Dicatat susulan').catch(()=>{});toast(lewat?'Janji temu susulan dicatat (sudah terlaksana)':'Janji temu disimpan & masuk agenda');STACK.pop();return push(()=>vJanjiAdmin(j.id))}
  STACK.pop();toast('Permintaan terkirim');vJanjiSaya()}catch(e){toast(errA(e));b.disabled=false}}

/* ---------- JANJI TEMU: tim ---------- */
let FJT='menunggu';
async function aJanji(){let js=[],np=0;try{[js,[,np]]=await Promise.all([APIJ.semua(),hitungKantor()])}catch(e){toast(e.message)}
 const kini=new Date(),grup={menunggu:js.filter(j=>j.status==='menunggu'),datang:js.filter(j=>['disetujui','diubah'].includes(j.status)&&new Date(j.selesai)>=kini),lewat:js.filter(j=>!J_AKTIF.includes(j.status)||new Date(j.selesai)<kini).reverse()};
 render(`<div class="adm"><h1>Janji temu</h1><small>${grup.menunggu.length} menunggu · ${grup.datang.length} akan datang</small></div><div class="w">
 ${subKantor('janji',grup.menunggu.length,np)}<div class="row" style="margin:0 0 12px"><button class="btn s" style="margin:0" onclick="push(()=>vJanjiBaru())">+ Buat janji temu</button><button class="btn y s" style="margin:0" onclick="push(vTamu)">🚪 Tamu tanpa janji</button></div>
 <div class="chips" style="margin-bottom:12px">${[['menunggu','Menunggu'],['datang','Akan datang'],['lewat','Riwayat']].map(([k,n])=>`<span class="chip ${FJT===k?'on':''}" onclick="FJT='${k}';aJanji()">${n} (${grup[k].length})</span>`).join('')}</div>
 ${grup[FJT].map(jItem).join('')||'<div class="card empty">Tidak ada.</div>'}</div>`+navA())}
function jNama(j){return j.tamu_nama?esc(j.tamu_nama)+' (tamu)':tutup(j.pemohon?.nama)?'<span class="mask">••••••</span>':esc(j.pemohon?.nama||'Warga')}
function jItem(j){return `<div class="card li" onclick="push(()=>vJanjiAdmin(${j.id}))"><div><p class="k">${j.kode}${j.tanpa_janji?' · 🚪 tanpa janji':''}${j.konfirmasi==='hadir'&&J_AKTIF.includes(j.status)?' · ✓ konfirmasi':''} · ${tglW(j.mulai,{weekday:'short',day:'numeric',month:'short'})} · <b>${jamW(j.mulai)}</b></p><h3>${jNama(j)}</h3><p>${esc(j.keperluan)}${j.jumlah_orang>1?' · '+j.jumlah_orang+' orang':''}</p></div><span class="pill ${JCLS[j.status]}">${JST[j.status]}</span></div>`}
let JC=null;
async function vJanjiAdmin(id){const js=await APIJ.semua().catch(()=>[]);const j=js.find(x=>x.id==id);if(!j)return toast('Janji temu tidak ditemukan');JC=j;
 const hp=j.tamu_hp||(j.pemohon&&!tutup(j.pemohon.hp)?j.pemohon.hp:''),aktif=J_AKTIF.includes(j.status);
 const ag=await APIA.rentang(new Date(+new Date(j.mulai)-6*36e5).toISOString(),new Date(+new Date(j.mulai)+6*36e5).toISOString()).catch(()=>[]);
 const bt=bentrok(j.mulai,j.selesai,ag).filter(x=>x.janji_id!=j.id);
 render(bar(j.kode,JST[j.status])+`<div class="w">
 ${bt.length&&aktif?`<div class="warn"><b>Bertabrakan dengan agenda:</b>${bt.map(x=>`<br>• ${jamW(x.mulai)}–${jamS(x)} ${esc(x.judul)}`).join('')}<br>Sebaiknya ubah waktu janji ini.</div>`:''}
 <div class="card"><p class="k">${tglW(j.mulai)}</p><p style="font-size:22px;font-weight:800;color:var(--b)">${jamW(j.mulai)}–${jamW(j.selesai)} WIB</p>
 <p style="margin-top:6px"><span class="muted">Pemohon:</span> <b>${jNama(j)}</b>${j.pemohon?.kelurahan?' · '+esc(j.pemohon.kelurahan):''}</p>
 <p><span class="muted">Keperluan:</span> ${esc(j.keperluan)}${j.jumlah_orang>1?' · '+j.jumlah_orang+' orang':''}</p>${j.uraian?`<p style="margin-top:6px">${esc(j.uraian)}</p>`:''}
 ${j.alasan?`<p class="muted" style="margin-top:6px">Catatan: ${esc(j.alasan)}</p>`:''}
 ${['disetujui','diubah'].includes(j.status)&&!j.tamu_nama?`<p style="margin-top:8px">${j.konfirmasi==='hadir'?'<b style="color:var(--g)">✓ Pemohon sudah konfirmasi hadir</b>':'<span class="muted">Belum konfirmasi kehadiran (diminta H-1 pukul 20.00)</span>'}</p>`:''}</div>
 ${j.status==='selesai'?`<div class="card"><b>Tindak lanjut pertemuan</b>${j.tindak_lanjut?`<p style="margin-top:6px;white-space:pre-line">${esc(j.tindak_lanjut)}</p>`:'<p class="muted" style="margin-top:6px">Belum ada tindak lanjut.</p>'}
  <textarea id="jtl" style="margin-top:8px" placeholder="Catatan hasil pertemuan / janji Bapak"></textarea><button class="btn o s" onclick="simpanTindak()">Simpan catatan</button>
  ${j.pemohon?.role==='warga'&&!j.tamu_nama?`<button class="btn s" onclick="tindakLaporan()">📝 Buat laporan atas nama warga ini</button>`:''}<button class="btn o s" onclick="tindakProposal()">📄 Input proposal dari pertemuan ini</button></div>`:''}
 ${hp?`<a class="btn g" target="_blank" href="https://wa.me/${waNo(hp)}?text=${encodeURIComponent(waJanji(j))}">${ic('wa',18)} Kabari lewat WhatsApp</a>`:''}
 ${j.status==='menunggu'?`<button class="btn g" onclick="ubahJanji('disetujui')">✓ Setujui jam ini</button>`:''}
 ${aktif?`<button class="btn y" onclick="push(vJanjiGeser)">Ubah waktu</button><button class="btn r" onclick="push(()=>vJanjiTolak('${j.status==='menunggu'?'ditolak':'batal'}'))">${j.status==='menunggu'?'Tolak':'Batalkan'}</button>`:''}
 ${['disetujui','diubah'].includes(j.status)&&new Date(j.mulai)<=new Date()?`<button class="btn g" onclick="ubahJanji('selesai')">✓ Sudah bertemu</button><button class="btn o" onclick="ubahJanji('tidak_hadir')">Tidak hadir</button>`:''}
 ${j.agenda_id?`<button class="btn o" onclick="push(()=>vAgenda(${j.agenda_id}))">📅 Lihat di agenda</button>`:''}
 <div class="card"><b>Perjalanan</b>${(j.riwayat||[]).map(r=>`<div class="step"><div class="n">•</div><div><b>${JST[r.status]||r.status}</b><span>${r.mulai?'Jadwal '+tglW(r.mulai,{day:'numeric',month:'short'})+' '+jamW(r.mulai)+' · ':''}${r.catatan?esc(r.catatan)+' · ':''}${tgl(r.t)}</span></div></div>`).join('')}</div></div>`)}
async function simpanTindak(){const t=$('#jtl').value.trim();if(!t)return toast('Tulis catatannya');try{await APIJ.tindak(JC.id,tglW(new Date(),{day:'numeric',month:'short'})+': '+t);toast('Tersimpan');STACK.pop();push(()=>vJanjiAdmin(JC.id))}catch(e){toast(e.message)}}
async function tindakLaporan(){const u=JC.pemohon;await APIJ.tindak(JC.id,tglW(new Date(),{day:'numeric',month:'short'})+': dibuatkan laporan/permohonan').catch(()=>{});
 BANTU={mode:'akun',id:u.id,nama:u.nama,kelurahan:u.kelurahan,kecamatan:u.kecamatan,jenis_warga:u.jenis_warga,alamat:''};push(vBantuLayanan)}
async function tindakProposal(){await APIJ.tindak(JC.id,tglW(new Date(),{day:'numeric',month:'short'})+': diinput proposal').catch(()=>{});
 PB={_j:'dana',manfaat:'umum',kecamatan:JC.pemohon?.kecamatan||'',kelurahan:JC.pemohon?.kelurahan||'',alamat:'',kontak_nama:JC.tamu_nama||JC.pemohon?.nama||'',kontak_hp:JC.tamu_hp||JC.pemohon?.hp||'',isi:JC.uraian||''};PBERKAS=[];push(()=>vProposalBaru('dana',1))}

/* Tamu datang tanpa janji (wajib punya akun RASA) */
let TM={};
function vTamu(){TM={u:null,kep:JKEP[0]};render(bar('Tamu tanpa janji','Tamu harus sudah punya akun RASA')+`<div class="w">
 <div class="card"><label class="lbl" style="margin-top:0">No. HP akun RASA tamu</label><input id="tm_hp" inputmode="tel" placeholder="08…"><button class="btn o s" onclick="cariTamu()">Cari akun</button><div id="tm_h"></div></div><div id="tm_f"></div></div>`)}
async function cariTamu(){try{const u=await API.cariHp($('#tm_hp').value),e=$('#tm_h');TM.u=null;$('#tm_f').innerHTML='';
 if(!u)return e.innerHTML='<div class="warn" style="margin:10px 0 0">Nomor belum terdaftar. Minta tamu membuat akun RASA dulu di HP-nya (bisa dibantu), lalu cari lagi.</div>';
 if(u.status!=='aktif')return e.innerHTML=`<div class="warn" style="margin:10px 0 0">Akun ini berstatus <b>${esc(u.status)}</b>. Setujui dulu di menu Warga & tim.</div>`;
 TM.u=u;e.innerHTML=`<div class="note" style="margin:10px 0 0"><b class="${tutup(u.nama)?'mask':''}">${esc(u.nama)}</b> · ${esc(u.kelurahan||'')}, ${esc(u.kecamatan||'')}</div>`;gambarTamu()}catch(x){toast(errMsg(x))}}
function gambarTamu(){$('#tm_f').innerHTML=`<div class="card"><b>Keperluan</b><div class="chips" style="margin-top:10px">${JKEP.map(k=>`<span class="chip ${TM.kep===k?'on':''}" onclick="pilih(this);TM.kep='${k}'">${k}</span>`).join('')}</div>
 <label class="lbl">Uraian / hasil pertemuan</label><textarea id="tm_ur"></textarea><label class="lbl">Jumlah orang</label><input id="tm_n" type="number" min="1" max="20" value="1"></div>
 <button class="btn" onclick="simpanTamu()">Catat kunjungan</button>`}
async function simpanTamu(){if(!TM.u)return toast('Cari akun tamu dulu');const b=event.target;b.disabled=true;
 try{const id=await APIJ.tamu(TM.u.id,TM.kep,$('#tm_ur').value.trim(),Math.max(1,+$('#tm_n').value||1));toast('Kunjungan tercatat');STACK.pop();push(()=>vJanjiAdmin(id))}catch(e){toast(errA(e));b.disabled=false}}

function waJanji(j){const w=`${tglW(j.mulai)} pukul ${jamW(j.mulai)} WIB`,nm=j.tamu_nama||j.pemohon?.nama||'';let t=`Assalamualaikum ${nm}. `;
 t+=j.status==='diubah'?`Mohon maaf, karena ada agenda mendadak, janji temu dengan Bapak Arridhan Pranoto (${j.kode}) kami pindahkan ke ${w}.`:j.status==='ditolak'||j.status==='batal'?`Mohon maaf, janji temu ${j.kode} belum dapat dilaksanakan${j.alasan?' karena '+j.alasan.charAt(0).toLowerCase()+j.alasan.slice(1):''}. Silakan ajukan waktu lain.`:`Janji temu dengan Bapak Arridhan Pranoto (${j.kode}) terjadwal ${w}.`;
 if(J_AKTIF.includes(j.status))t+=' Tempat: Rumah Aspirasi, Jl. Masjid Baiturrahman No. 22, Berngam, Binjai Kota.';return t+'\n\n— Tim Rumah Aspirasi'+(typeof sigWa==='function'?sigWa():'')}
async function ubahJanji(st,mulai,alasan){try{await APIJ.ubah(JC.id,st,mulai,alasan);toast('Tersimpan');const id=JC.id;STACK.pop();push(()=>vJanjiAdmin(id))}catch(e){toast(errA(e))}}
let JG={};
async function vJanjiGeser(segar){const j=JC;if(!segar)JG={tgl:kunciTgl(j.mulai),slot:null,ket:'Bapak ada agenda mendadak'};
 const hari=[];let d=hariIniW();for(let i=0;i<21;i++){hari.push(d);d=tambahHari(d,1)}
 let sl=[];try{sl=await APIJ.slot(JG.tgl,j.id)}catch(e){toast(e.message)}
 render(bar('Ubah waktu '+j.kode,'Sekarang: '+tglW(j.mulai,{weekday:'short',day:'numeric',month:'short'})+' '+jamW(j.mulai))+`<div class="w">
 <div class="card"><b>Hari baru</b><div style="display:flex;gap:8px;overflow-x:auto;margin-top:10px;padding-bottom:4px">${hari.map(h=>`<button onclick="JG.ket=$('#jg_ket').value;JG.tgl='${h}';JG.slot=null;vJanjiGeser(1)" style="flex:0 0 auto;min-width:62px;padding:8px 6px;border-radius:12px;border:1.5px solid ${JG.tgl===h?'var(--b)':'#dfe3ee'};background:${JG.tgl===h?'var(--b)':'#fff'};color:${JG.tgl===h?'#fff':'inherit'};font:inherit;text-align:center"><small style="display:block;opacity:.8">${tglW(keISO(h,'12:00'),{weekday:'short'})}</small><b style="font-size:17px">${tglW(keISO(h,'12:00'),{day:'numeric'})}</b>${akhirPekan(h)?'<small style="display:block;opacity:.8">libur</small>':''}</button>`).join('')}</div></div>
 ${akhirPekan(JG.tgl)?'<div class="warn">Sabtu & Minggu adalah waktu keluarga Bapak. Geser ke hari ini hanya bila sudah disepakati.</div>':''}<div class="card"><b>Jam kosong</b>${sl.length?`<div class="chips" style="margin-top:10px">${sl.map(s=>`<span class="chip ${JG.slot===s?'on':''}" onclick="JG.ket=$('#jg_ket').value;JG.slot='${s}';vJanjiGeser(1)">${jamW(s)}</span>`).join('')}</div>`:`<p class="muted" style="margin-top:8px">${PENUH}</p>`}
 <label class="lbl">Atau jam lain</label><input id="jg_jam" type="time"></div>
 <div class="card"><label class="lbl" style="margin-top:0">Keterangan untuk pemohon</label><input id="jg_ket" value="${esc(JG.ket)}"></div>
 <button class="btn" onclick="simpanGeser()">Simpan waktu baru & beri tahu</button></div>`)}
function simpanGeser(){const jl=$('#jg_jam').value,m=jl?keISO(JG.tgl,jl):JG.slot;if(!m)return toast('Pilih jam baru');STACK.pop();ubahJanji('diubah',m,$('#jg_ket').value.trim())}
function vJanjiTolak(st){render(bar(st==='ditolak'?'Tolak janji temu':'Batalkan janji temu',JC.kode)+`<div class="w"><div class="card"><b>Alasan</b> <span class="muted">(terlihat oleh pemohon)</span>
 <div class="chips" style="margin-top:10px">${['Bapak sedang ada tugas di luar kota','Jadwal Bapak penuh, silakan pilih hari lain','Keperluan dapat dibantu tim tanpa bertemu Bapak','Mohon datang ke Rumah Aspirasi pada jam pelayanan'].map(a=>`<span class="chip" onclick="pilih(this);$('#jt_al').value=this.textContent">${a}</span>`).join('')}</div>
 <textarea id="jt_al" style="margin-top:10px"></textarea></div><button class="btn r" onclick="const a=$('#jt_al').value.trim();if(!a)return toast('Tulis alasannya');STACK.pop();ubahJanji('${st}',null,a)">Simpan</button></div>`)}

/* ---------- BUKTI SERAH TERIMA PROPOSAL ---------- */
let SR={};
function vSerah(){const p=PCUR,dana=['dana','pembangunan'].includes(p.jenis),un=p.jenis==='undangan',pb=p.jenis==='papan_bunga';
 SR={foto:[],ttd:null,penerima:p.kontak_nama||'',jabatan:'',nominal:p.nominal_setuju||'',barang:'',tgl:hariIniW(),catatan:'',wakil:''};
 render(bar(un?'Catat kehadiran':p.jenis==='papan_bunga'?'Bukti papan bunga':'Bukti serah terima',p.kode+' · '+esc(p.lembaga))+`<div class="w">
 ${dana?`<div class="card"><b>Penerima</b><label class="lbl">Nama penerima</label><input id="sr_penerima" value="${esc(SR.penerima)}"><label class="lbl">Jabatan / hubungan</label><input id="sr_jabatan" placeholder="Contoh: Ketua panitia"><label class="lbl">Nominal yang diserahkan (Rp)</label><input id="sr_nominal" inputmode="numeric" oninput="fmtRp(this)" value="${SR.nominal?Number(SR.nominal).toLocaleString('id-ID'):''}">${p.jenis==='pembangunan'?`<label class="lbl">Atau barang yang diserahkan</label><textarea id="sr_barang"></textarea>`:''}</div>`:''}
 ${pb?`<div class="card"><b>Papan bunga</b><label class="lbl">Diterima oleh</label><input id="sr_penerima" value="${esc(p.kontak_nama||p.lembaga||'')}" placeholder="Nama keluarga / panitia yang menerima"><label class="lbl">Hubungan / jabatan</label><input id="sr_jabatan" placeholder="Contoh: Keluarga mempelai"><label class="lbl">Tulisan di papan</label><textarea id="sr_ucapan">${esc(p.papan_ucapan||'')}</textarea><label class="lbl">Nilai papan bunga (Rp, opsional)</label><input id="sr_nominal" inputmode="numeric" oninput="fmtRp(this)" placeholder="Untuk catatan dana CSR"></div>`:''}
 ${un?`<div class="card"><b>Yang hadir</b><div class="chips" style="margin-top:10px"><span class="chip on" onclick="pilih(this);SR.wakil=''">Bapak hadir langsung</span><span class="chip" onclick="pilih(this);SR.wakil='x'">Diwakilkan</span></div><label class="lbl">Bila diwakilkan, oleh siapa</label><input id="sr_wakilnama"></div>`:''}
 <div class="card"><label class="lbl" style="margin-top:0">Tanggal</label><input id="sr_tgl" type="date" value="${SR.tgl}"></div>
 <div class="card"><b>Foto ${dana?'penyerahan':un?'kegiatan':'papan bunga terpasang'}</b> <span class="pill ditolak">Wajib</span><div id="sr_f"></div><button class="btn o s" onclick="tambahFotoSr()">${ic('cam',16)} Tambah foto</button></div>
 ${dana||pb?`<div class="card"><b>Tanda tangan penerima</b> ${dana?'<span class="pill ditolak">Wajib</span>':'<span class="muted">(opsional)</span>'}<p class="muted">Minta penerima tanda tangan di kotak ini dengan jari.</p>
  <canvas id="sr_ttd" width="900" height="360" style="width:100%;height:170px;border:1.5px dashed #b9c2da;border-radius:12px;background:#fff;touch-action:none;margin-top:8px"></canvas><button class="btn o s" onclick="ttdHapus()">Ulangi tanda tangan</button></div>`:''}
 <div class="card"><label class="lbl" style="margin-top:0">Catatan</label><textarea id="sr_catatan" placeholder="${un?'Isi sambutan, kesan, tindak lanjut':'Catatan penyerahan (opsional)'}"></textarea></div>
 <button class="btn g" onclick="simpanSerah()">Simpan bukti</button></div>`);gambarSr();if(dana||pb)ttdSiap()}
function gambarSr(){const e=$('#sr_f');if(e)e.innerHTML=SR.foto.length?`<div class="g2" style="margin:10px 0">${SR.foto.map((f,i)=>`<div style="position:relative"><img src="${f}" style="width:100%;border-radius:10px;aspect-ratio:4/3;object-fit:cover"><button onclick="SR.foto.splice(${i},1);gambarSr()" style="position:absolute;top:6px;right:6px;background:#000a;color:#fff;border:0;border-radius:99px;width:26px;height:26px">×</button></div>`).join('')}</div>`:'<p class="muted" style="margin:6px 0">Belum ada foto.</p>'}
function tambahFotoSr(){const i=document.createElement('input');i.type='file';i.accept='image/*';i.multiple=true;i.onchange=async()=>{for(const f of [...i.files].slice(0,6-SR.foto.length)){try{SR.foto.push(await kecilkan(f,1600,.8))}catch(e){}}gambarSr()};i.click()}
let TTD_ADA=false;
function ttdSiap(){const c=$('#sr_ttd'),x=c.getContext('2d');TTD_ADA=false;x.lineWidth=5;x.lineCap='round';x.lineJoin='round';x.strokeStyle='#111';let on=false;
 const pt=e=>{const r=c.getBoundingClientRect();return [(e.clientX-r.left)*c.width/r.width,(e.clientY-r.top)*c.height/r.height]};
 c.onpointerdown=e=>{on=true;c.setPointerCapture(e.pointerId);const [a,b]=pt(e);x.beginPath();x.moveTo(a,b)};
 c.onpointermove=e=>{if(!on)return;const [a,b]=pt(e);x.lineTo(a,b);x.stroke();TTD_ADA=true};c.onpointerup=c.onpointercancel=()=>on=false}
function ttdHapus(){const c=$('#sr_ttd');c.getContext('2d').clearRect(0,0,c.width,c.height);TTD_ADA=false}
async function simpanSerah(){const p=PCUR,dana=['dana','pembangunan'].includes(p.jenis),un=p.jenis==='undangan',pb=p.jenis==='papan_bunga',v=k=>($('#sr_'+k)?.value||'').trim();
 if(!SR.foto.length)return toast('Tambahkan minimal 1 foto');if((dana||pb)&&!v('penerima'))return toast('Isi nama penerima');if(dana&&!TTD_ADA)return toast('Minta penerima tanda tangan dulu');
 const b=event.target;b.disabled=true;b.textContent='Mengunggah…';
 try{const up=async(blob,ext,type)=>{const pth=`${ME.id}/serah/${Date.now()}_${Math.random().toString(36).slice(2,6)}.${ext}`;if(DEMO)return pth;const {error}=await sb.storage.from('foto').upload(pth,blob,{contentType:type});if(error)throw Error('Gagal mengunggah: '+error.message);return pth};
  const foto=[];for(const f of SR.foto)foto.push(await up(dataURLtoBlob(f),'jpg','image/jpeg'));
  const ttd=dana||(pb&&TTD_ADA)?await up(dataURLtoBlob($('#sr_ttd').toDataURL('image/png')),'png','image/png'):null;
  const s={foto,ttd,tanggal:v('tgl'),catatan:v('catatan')||null,...(dana?{penerima:v('penerima'),jabatan:v('jabatan')||null,nominal:angkaRp(v('nominal')),barang:v('barang')||null}:{}),...(un?{wakil:SR.wakil?v('wakilnama')||'Tim Rumah Aspirasi':null}:{}),...(pb?{penerima:v('penerima'),jabatan:v('jabatan')||null,ucapan:v('ucapan')||null,nominal:angkaRp(v('nominal'))}:{})};
  if(DEMO){const ls=LS.get('proposal',[]),x=ls.find(q=>q.id==p.id);x.serah=s;x.status='selesai';x.riwayat.push({status:'selesai',catatan:'Bukti tersimpan',t:nowISO()});LS.set('proposal',ls)}
  else{const {error}=await sb.rpc('proposal_serah',{p_id:p.id,p_serah:s});if(error)throw Error(errA(error))}
  toast('Bukti tersimpan');STACK.pop();STACK.pop();push(()=>vProposalAdmin(p.id))}catch(e){toast(errA(e));b.disabled=false;b.textContent='Simpan bukti'}}
async function urlSerah(s){if(!s)return {};const ps=[...(s.foto||[]),...(s.ttd?[s.ttd]:[])];if(DEMO||!ps.length)return {};const {data}=await sb.storage.from('foto').createSignedUrls(ps,3600);const m={};(data||[]).forEach(x=>m[x.path]=x.signedUrl);return m}
function kartuSerah(p,m){const s=p.serah;if(!s)return '';const dana=['dana','pembangunan'].includes(p.jenis),pb=p.jenis==='papan_bunga';
 return `<div class="card"><b>${dana?'Bukti serah terima':p.jenis==='undangan'?'Catatan kehadiran':'Bukti papan bunga'}</b>
 ${dana?`<p style="margin-top:6px">Diterima oleh <b>${esc(s.penerima||'')}</b>${s.jabatan?' ('+esc(s.jabatan)+')':''}</p>${s.nominal?`<p>Nominal: <b>${rp(s.nominal)}</b></p>`:''}${s.barang?`<p>Barang: ${esc(s.barang)}</p>`:''}`:''}
 ${pb?`${s.penerima?`<p style="margin-top:6px">Diterima oleh <b>${esc(s.penerima)}</b>${s.jabatan?' ('+esc(s.jabatan)+')':''}</p>`:''}${s.ucapan||p.papan_ucapan?`<p>Tulisan: “${esc(s.ucapan||p.papan_ucapan)}”</p>`:''}${s.nominal?`<p>Nilai: <b>${rp(s.nominal)}</b></p>`:''}`:''}
 ${p.jenis==='undangan'?`<p style="margin-top:6px">${s.wakil?'Diwakilkan oleh <b>'+esc(s.wakil)+'</b>':'Bapak hadir langsung'}</p>`:''}
 <p class="muted">${s.tanggal?tglA(s.tanggal):''}</p>${s.catatan?`<p style="margin-top:6px">${esc(s.catatan)}</p>`:''}
 ${(s.foto||[]).length?`<div class="g2" style="margin-top:10px">${s.foto.map(f=>m[f]?`<a href="${m[f]}" target="_blank"><img src="${m[f]}" style="width:100%;border-radius:10px;aspect-ratio:4/3;object-fit:cover"></a>`:'').join('')}</div>`:''}
 ${s.ttd&&m[s.ttd]?`<p class="muted" style="margin-top:8px">Tanda tangan penerima:</p><img src="${m[s.ttd]}" style="width:60%;max-width:260px;background:#fff;border:1px solid #e3e7f0;border-radius:8px">`:''}
 ${dana||pb?`<button class="btn o s" style="margin-top:10px" onclick="cetakTandaTerima()">🖨️ Cetak tanda terima</button>`:''}</div>`}
function cetakTandaTerima(){return kerja(async()=>{const p=PCUR,s=p.serah,m=await urlSerah(s);const pb=p.jenis==='papan_bunga',d=await pdfBaru(pb?'Tanda Terima Papan Bunga':'Tanda Terima Bantuan',p.kode+' · Rumah Aspirasi Arridhan Pranoto',false);
 para(d,pb?'Telah diterima kiriman papan bunga dari Bapak Arridhan Pranoto melalui Rumah Aspirasi Arridhan Pranoto (dana CSR, bukan dana pemerintah) dengan rincian:':'Telah diterima bantuan dari Rumah Aspirasi Arridhan Pranoto (dana CSR, bukan dana pemerintah) dengan rincian:');
 const bentuk=pb?'Papan bunga'+(s.nominal?' senilai '+rp(s.nominal):''):(s.nominal?rp(s.nominal):(s.barang||PJ[p.jenis].n));
 tabel(d,{head:[['Keterangan','']],body:[[pb?'Penerima':'Lembaga',p.lembaga],[pb?'Acara':'Kegiatan',p.judul],['Lokasi',[p.alamat,p.kelurahan,p.kecamatan].filter(Boolean).join(', ')],['Bentuk bantuan',bentuk],...(pb&&(s.ucapan||p.papan_ucapan)?[['Tulisan di papan',s.ucapan||p.papan_ucapan]]:[]),['Tanggal diterima',s.tanggal?tglA(s.tanggal):'-'],['Diterima oleh',(s.penerima||'-')+(s.jabatan?' ('+s.jabatan+')':'')]]});d._y=(d.lastAutoTable?.finalY||d._y)+8;
 if(s.ttd&&m[s.ttd]){const g=await gambar(m[s.ttd]);if(g){perlu(d,40);para(d,'Tanda tangan penerima,');const w=60,h=Math.min(30,w*g.h/g.w);d.addImage(g.d,'JPEG',15,d._y,w,h);d._y+=h+2;para(d,s.penerima||'',{b:1})}}else{perlu(d,40);para(d,'Tanda tangan penerima,');d._y+=22;para(d,'( '+(s.penerima||'....................')+' )',{b:1})}
 const fs=(s.foto||[]).map(f=>m[f]).filter(Boolean).slice(0,2);if(fs.length){d._y+=4;perlu(d,80);para(d,pb?'Dokumentasi papan bunga:':'Dokumentasi penyerahan:');let x=15,hm=0;for(const u of fs){const g=await gambar(u);if(g){const w=85,h=Math.min(70,w*g.h/g.w);d.addImage(g.d,'JPEG',x,d._y,w,h);x+=90;hm=Math.max(hm,h)}}d._y+=hm+4}
 kaki(d,'RASA · Rumah Aspirasi Arridhan Pranoto');siap(d.output('blob'),`Tanda_Terima_${p.kode}.pdf`)})}

/* Lembar Excel untuk database lengkap master */
function lembarAgenda(ls,nm){return ['Agenda',[['No','Tanggal','Mulai','Selesai','Jenis','Kegiatan','Tempat','Status','Diwakilkan','Catatan','Hasil','Diinput oleh'],
 ...ls.sort((a,b)=>a.mulai<b.mulai?-1:1).map((x,i)=>[i+1,kunciTgl(x.mulai),jamW(x.mulai),jamS(x),(AJ[x.jenis]||AJ.lain).n,x.judul,x.lokasi||'',AGST[x.status],x.diwakilkan?'Ya':'',x.catatan||'',x.hasil||'',nm(x.dibuat_oleh)])],[6,12,8,8,16,40,28,12,10,30,40,22]]}
function lembarJanji(js,nm){return ['Janji temu',[['No','Kode','Tanggal','Jam','Pemohon','No HP tamu','Keperluan','Uraian','Jumlah orang','Status','Catatan','Diajukan'],
 ...js.map((j,i)=>[i+1,j.kode,kunciTgl(j.mulai),jamW(j.mulai),j.tamu_nama||nm(j.pemohon_id),j.tamu_hp||'',j.keperluan,j.uraian||'',j.jumlah_orang,JST[j.status],j.alasan||'',wktX(j.created_at)])],[6,10,12,8,26,16,28,40,10,18,30,20]]}

function lembarPerjalanan(ls){return ['Perjalanan',[['No','Berangkat','Tiba','Kendaraan','Nomor','Dari','Ke','Kode booking','Catatan'],...ls.map((p,i)=>[i+1,wktX(p.berangkat),wktX(p.tiba),(MODA[p.moda]||MODA.lain)[1],p.nomor||'',p.dari,p.ke,p.booking||'',p.catatan||''])],[6,18,18,12,14,22,22,14,30]]}

/* ---------- Lencana, level & misi (relawan & admin) ---------- */
async function misiSaya(){if(DEMO){const b=LS.get('laporan',[]).filter(l=>l.dibantu_oleh===ME.id).length;return ME.role==='relawan'?{role:'relawan',level:0,nama_level:'Masa pelatihan',berikut:'Terverifikasi',maks:5,misi:[{n:'Membantu warga (laporan/urusan)',v:b,t:10},{n:'Mendaftarkan warga (akun disetujui)',v:0,t:15}]}:{role:'admin',level:0,nama_level:'Masa pelatihan',berikut:'Terverifikasi',maks:5,misi:[{n:'Memeriksa data warga (verifikasi & perubahan data)',v:0,t:20},{n:'Menindaklanjuti proses dokumen Dukcapil',v:0,t:10}]}}
 const {data,error}=await sb.rpc('misi_saya');if(error)throw Error(errMsg(error));return data}
async function misiTim(){if(DEMO)return {};try{const {data}=await sb.rpc('misi_tim');const m={};(data||[]).forEach(x=>m[x.id]=x.misi);return m}catch(e){return {}}}
const BINTANG=n=>'⭐'.repeat(Math.max(0,Math.min(5,n-1)));
function lencanaPill(m,pendek){if(!m)return '';if(!m.level)return `<span class="pill menunggu">Masa pelatihan${pendek?' · '+(m.misi||[]).map(x=>Math.min(x.v,x.t)+'/'+x.t).join(' · '):''}</span>`;
 return `<span class="pill aktif">✓ Terverifikasi</span>${m.level>1?` <span class="pill" style="background:#fff4d6;color:#8a5a00">Lv ${m.level} · ${esc(m.nama_level)} ${BINTANG(m.level)}</span>`:pendek?'':' <span class="pill">Lv 1</span>'}`}
async function isiMisi(){const l=$('#lencana'),c=$('#misi');if(!l&&!c)return;let m;try{m=await misiSaya()}catch(e){if(l)l.textContent='Masa pelatihan';return}
 if(l)l.outerHTML=lencanaPill(m);if(!c)return;const max=!m.berikut;
 c.innerHTML=`<div class="card"><b>${max?'🏆 Level tertinggi tercapai':m.level?`Misi menuju Level ${m.level+1}: ${esc(m.berikut)}`:'Misi pelatihan'}</b>
 <p class="muted">${max?'Luar biasa. Terima kasih atas pengabdiannya untuk warga.':m.level?`Level Anda sekarang <b>Lv ${m.level} · ${esc(m.nama_level)}</b>. Selesaikan semua misi di bawah untuk naik level.`:'Selesaikan misi berikut untuk mendapat lencana <b>✓ Terverifikasi</b>. Hanya pekerjaan yang Anda kerjakan sendiri yang dihitung.'}</p>
 ${(m.misi||[]).map(x=>{const p=Math.min(100,Math.round(x.v/x.t*100));return `<div style="margin-top:12px"><div class="tog" style="padding:0"><span style="font-size:13px;font-weight:600">${esc(x.n)}</span><b style="font-size:13px">${Math.min(x.v,x.t)}/${x.t}</b></div><div style="height:8px;border-radius:9px;background:#eef0f6;margin-top:6px;overflow:hidden"><i style="display:block;height:100%;width:${p}%;background:${p>=100?'var(--g)':'var(--b)'}"></i></div></div>`}).join('')}
 <p class="muted" style="margin-top:10px">Level tidak pernah turun. ${m.maks?`Ada ${m.maks} level.`:''}</p>
 <div style="margin-top:12px;padding:12px;border-radius:12px;background:#fff8e6;border:1px dashed #f0c14b"><b>🎁 Hadiah setiap level</b> <span class="pill" style="background:#ffd23f;color:#3a2a00">Segera hadir</span><p class="muted" style="margin-top:4px">Setiap kenaikan level akan mendapat hadiah dari Rumah Aspirasi. Terus kumpulkan misi, level Anda tetap tersimpan.</p></div>
 ${ME.role==='relawan'&&!m.level?'<p class="muted" style="margin-top:6px">Saat membantu warga mendaftar, minta warga mengisi <b>No. HP relawan</b> Anda di formulir pendaftaran. Dihitung setelah akunnya disetujui.</p>':''}
 ${ME.role==='admin'?'<p class="muted" style="margin-top:6px">Pemeriksaan yang lebih dulu diputuskan master tidak dihitung untuk admin.</p>':''}</div>`}

/* ---------- Lencana misteri / spesial ---------- */
const LC_DEMO=[['penjaga_malam','🦉','Penjaga Malam','Ada yang bekerja saat kota tertidur…','sopir'],['penjelajah','🗺️','Penjelajah Binjai','Lima penjuru, satu tujuan.','relawan'],['tanpa_hp','📵','Sahabat Tanpa HP','Tidak semua orang punya layar di genggaman.','relawan admin'],['akhir_pekan','🏕️','Pejuang Akhir Pekan','Saat yang lain berlibur…','relawan'],['penerang','💡','Penerang Kota','Gelap tak lagi menakutkan.','relawan warga'],['tangan_cepat','⏱️','Tangan Cepat','Belum dingin kopinya…','admin'],['lembur','🌙','Lembur Malam','Lampu kantor masih menyala…','admin'],['warga_peduli','🌟','Warga Peduli','Suara yang membawa perubahan.','warga'],['setia','🎖️','Setia Setahun','Waktu membuktikan kesetiaan.','relawan admin sopir']];
async function lencanaSaya(){if(DEMO)return LC_DEMO.filter(x=>x[4].split(' ').includes(ME.role)).map(([k,i,n,h])=>({k,i:'❓',n:'Lencana misteri',h,t:null}));const {data,error}=await sb.rpc('lencana_saya');if(error)throw Error(errMsg(error));return data||[]}
async function isiLencana(){const c=$('#lencana_m');if(!c)return;let ls=[];try{ls=await lencanaSaya()}catch(e){return}if(!ls.length)return c.innerHTML='';
 const n=ls.filter(x=>x.t).length;
 c.innerHTML=`<div class="card"><div class="tog" style="padding:0"><b>🏅 Lencana spesial</b><span class="muted" style="font-size:12.5px">${n}/${ls.length} terbuka</span></div><p class="muted">Lencana misteri terbuka bila Anda menyelesaikan misi rahasia. Petunjuknya ada di bawah tiap lencana.</p>
 <div class="g2" style="margin-top:10px">${ls.map(x=>`<div style="border-radius:14px;padding:12px;text-align:center;background:${x.t?'linear-gradient(160deg,#fff6d8,#ffe7a3)':'#f2f4f9'};border:1px solid ${x.t?'#f0c14b':'#e3e7f0'}"><div style="font-size:30px;line-height:1.2;${x.t?'':'filter:grayscale(1);opacity:.55'}">${x.i}</div><b style="display:block;font-size:13px;margin-top:4px">${esc(x.n)}</b><small class="muted" style="display:block;margin-top:3px;font-size:11.5px">${esc(x.h)}</small>${x.t?`<small style="display:block;margin-top:4px;color:#8a5a00;font-size:11px">Didapat ${tglp(x.t)}</small>`:''}</div>`).join('')}</div></div>`}
async function vLencanaMaster(){if(!isMaster())return pop();let ls=[];try{const {data,error}=await sb.rpc('lencana_master');if(error)throw Error(errMsg(error));ls=data||[]}catch(e){if(!DEMO)toast(e.message)}
 render(bar('Lencana misteri','Aturan rahasia & pemiliknya · khusus master')+`<div class="w"><div class="note">Pengguna hanya melihat <b>petunjuk</b> sampai lencana didapat. Aturan lengkap hanya terlihat di sini. Diperiksa otomatis setiap hari pukul 21.00 dan saat pengguna membuka halaman Akun. Pemilik mendapat notifikasi saat lencana terbuka.</div>
 ${ls.map(x=>`<div class="card"><div class="li" style="cursor:default"><div><h3>${x.i} ${esc(x.n)}</h3><p style="margin-top:4px">${esc(x.a)}</p><p class="muted" style="margin-top:4px">Petunjuk: “${esc(x.h)}” · Untuk: ${(x.p||[]).join(', ')}</p></div><span class="pill ${x.pemilik.length?'aktif':''}">${x.pemilik.length} orang</span></div>
 ${x.pemilik.length?`<p style="margin-top:8px;font-size:13px">${x.pemilik.map(p=>esc(p.nama)+' <span class="muted">('+tglp(p.t)+')</span>').join(', ')}</p>`:''}</div>`).join('')||'<div class="card empty">Belum ada data.</div>'}</div>`)}
async function lencanaTim(){if(DEMO)return {};try{const {data}=await sb.from('lencana').select('profile_id,kode');const ic=Object.fromEntries(LC_DEMO.map(x=>[x[0],x[1]]));ic.pahlawan_jalan='🚑';ic.sigap_kilat='🏎️';const m={};(data||[]).forEach(r=>{(m[r.profile_id]=m[r.profile_id]||[]).push(ic[r.kode]||'🏅')});return m}catch(e){return {}}}

/* ---------- Master: penggagas RASA ---------- */
async function hitungMaster(){const c=async(t,f)=>{if(DEMO)return 0;let q=sb.from(t).select('*',{count:'exact',head:true});if(f)q=f(q);const {count}=await q;return count||0};
 if(DEMO){const us=LS.get('users',[]);return {warga:us.filter(u=>u.role==='warga'&&u.status==='aktif').length,tim:us.filter(u=>['relawan','admin','sopir'].includes(u.role)).length,laporan:LS.get('laporan',[]).length,serah:LS.get('proposal',[]).filter(p=>p.status==='selesai').length,agenda:LS.get('agenda',[]).filter(x=>x.status==='selesai').length,janji:LS.get('janji',[]).filter(j=>j.status==='selesai').length,lencana:0}}
 const [warga,tim,laporan,serah,agenda,janji,lencana]=await Promise.all([c('profiles',q=>q.eq('role','warga').eq('status','aktif')),c('profiles',q=>q.in('role',['relawan','admin','sopir']).eq('status','aktif')),c('laporan'),c('proposal',q=>q.eq('status','selesai')),c('agenda',q=>q.eq('status','selesai')),c('janji_temu',q=>q.eq('status','selesai')),c('lencana')]);
 return {warga,tim,laporan,serah,agenda,janji,lencana}}
const LC_MASTER=[['👑','Penggagas RASA','Ide awal yang melahirkan RASA',()=>1,1],['🏛️','Arsitek Aspirasi','100 warga terdaftar di RASA',h=>h.warga,100],['🛡️','Komandan Tim','10 relawan, admin & sopir aktif',h=>h.tim,10],['🌱','Penanam Kebaikan','10 bantuan CSR diserahkan',h=>h.serah,10],['🗓️','Agenda Padat','50 agenda selesai tercatat',h=>h.agenda,50],['🤝','Pintu Terbuka','25 janji temu dengan warga',h=>h.janji,25],['🔥','Seribu Suara','1.000 laporan warga masuk',h=>h.laporan,1000]];
async function isiMaster(){const c=$('#master_box');if(!c)return;let h;try{h=await hitungMaster()}catch(e){h={warga:0,tim:0,laporan:0,serah:0,agenda:0,janji:0,lencana:0}}
 const st=[['Warga terdaftar',h.warga],['Tim aktif',h.tim],['Laporan warga',h.laporan],['Bantuan diserahkan',h.serah],['Agenda selesai',h.agenda],['Janji temu',h.janji]];
 c.innerHTML=`<div class="card" style="background:linear-gradient(150deg,#1b2780,#3249b8 55%,#c9a227 140%);color:#fff;border:0;position:relative;overflow:hidden">
 <div style="position:absolute;right:-18px;top:-22px;font-size:120px;opacity:.12">👑</div>
 <span class="pill" style="background:#ffd23f;color:#3a2a00">👑 Penggagas RASA</span>
 <h2 style="font-size:20px;margin:10px 0 2px;color:#fff">${esc(ME.nama)}</h2><p style="opacity:.85;font-size:13px">Master RASA · Anggota DPRD Kota Binjai</p>
 <p style="margin-top:10px;font-size:13.5px;line-height:1.5;opacity:.95">Semua ini berawal dari ide Bapak. Setiap laporan, bantuan, dan pertemuan di RASA adalah jejak dari gagasan itu.</p>
 <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:12px">${st.map(([n,v])=>`<div style="background:rgba(255,255,255,.12);border-radius:12px;padding:8px 6px;text-align:center"><b style="font-size:18px;display:block">${Number(v).toLocaleString('id-ID')}</b><small style="font-size:10.5px;opacity:.85">${n}</small></div>`).join('')}</div></div>
 <div class="card"><div class="tog" style="padding:0"><b>🏆 Lencana eksklusif master</b><span class="muted" style="font-size:12.5px">${LC_MASTER.filter(x=>x[3](h)>=x[4]).length}/${LC_MASTER.length}</span></div><p class="muted">Hanya untuk penggagas. Terbuka seiring RASA tumbuh.</p>
 <div class="g2" style="margin-top:10px">${LC_MASTER.map(([i,n,d,f,t])=>{const v=Math.min(f(h),t),ok=v>=t;return `<div style="border-radius:14px;padding:12px;text-align:center;background:${ok?'linear-gradient(160deg,#fff3c4,#f7d774)':'#f2f4f9'};border:1px solid ${ok?'#d9a91a':'#e3e7f0'}"><div style="font-size:30px;line-height:1.2;${ok?'':'filter:grayscale(1);opacity:.5'}">${i}</div><b style="display:block;font-size:13px;margin-top:4px">${n}</b><small class="muted" style="display:block;margin-top:3px;font-size:11.5px">${d}</small>${ok?'':`<div style="height:6px;border-radius:9px;background:#e1e5ef;margin-top:6px;overflow:hidden"><i style="display:block;height:100%;width:${Math.round(v/t*100)}%;background:#c9a227"></i></div><small style="font-size:10.5px" class="muted">${v.toLocaleString('id-ID')}/${t.toLocaleString('id-ID')}</small>`}</div>`}).join('')}</div>
 ${h.lencana?`<p class="muted" style="margin-top:10px">🏅 ${h.lencana} lencana misteri sudah diraih tim & warga.</p>`:''}</div>`}
