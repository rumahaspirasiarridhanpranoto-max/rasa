/* ---------- Data & cetak (PDF / Excel) ---------- */
const _CDN='https://cdn.jsdelivr.net/npm/';
const muatJs=u=>new Promise((ok,no)=>{if(document.querySelector(`script[src="${u}"]`)?.dataset.ok)return ok();const s=document.createElement('script');s.src=u;s.onload=()=>{s.dataset.ok=1;ok()};s.onerror=()=>{s.remove();no(Error('Gagal memuat alat cetak, periksa internet'))};document.head.appendChild(s)});
const muatPdf=async()=>{await muatJs(_CDN+'jspdf@2.5.2/dist/jspdf.umd.min.js');await muatJs(_CDN+'jspdf-autotable@3.8.4/dist/jspdf.plugin.autotable.min.js')};
const muatXls=()=>muatJs(_CDN+'xlsx@0.18.5/dist/xlsx.full.min.js');
const L1=t=>String(t??'').replace(/[–—]/g,'-').replace(/[‘’]/g,"'").replace(/[“”]/g,'"').replace(/…/g,'...').replace(/[•]/g,'*').replace(/[^\x09\x0a\x0d\x20-\x7e\xa0-\xff]/g,'').trim();
const _fT=new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Jakarta'}),_fH=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Jakarta'});
const tglF=t=>t?_fT.format(new Date(t)):'';
const jamF=t=>new Date(t).toLocaleString('id-ID',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Jakarta'});
const hariIni=t=>_fH.format(new Date(t||Date.now()));
const dinasLap=l=>l.dinas||dinasFor(l.kategori,l.jenis||'')||'Belum ditentukan';
let CETAK={sumber:'warga',tutupNik:false,semuaStatus:false},LAP={dari:'',sampai:'',kat:'semua',st:'semua',dinas:'semua'},SIAP=null,_SIBUK=false;

/* Supabase membatasi 1000 baris sekali ambil, jadi diambil bertahap */
async function semuaBaris(tabel,isi,urut){if(DEMO)return null;let out=[];for(let a=0;;a+=1000){let q=sb.from(tabel).select(isi||'*').order(urut||'created_at',{ascending:true});const {data,error}=await q.range(a,a+999);if(error)throw Error(errMsg(error));out=out.concat(data);if(data.length<1000)return out}}
async function ambilOrang(){const s=CETAK.sumber;
 if(s==='langsung'){const d=DEMO?LS.get('laporan',[]).filter(l=>l.langsung&&l._pl).map(l=>({...l._pl,created_at:l.created_at})):await semuaBaris('pelapor_langsung');
  const m=new Map();d.forEach(x=>{const k=x.nik||((x.nama||'').toLowerCase().trim()+'|'+(x.hp||x.alamat||''));if(!m.has(k))m.set(k,{...x,status:'datang langsung'})});return [...m.values()]}
 const d=DEMO?LS.get('users',[]).map(dView):await semuaBaris('pelapor_v');
 return d.filter(u=>(s==='tim')===(u.role!=='warga')&&(CETAK.semuaStatus||u.status==='aktif'))}
function kelompokkan(ps){const g={};Object.keys(KEC).forEach(k=>g[k]={n:0,kel:{}});ps.forEach(p=>{const k=p.kecamatan||'Tanpa kecamatan',l=p.kelurahan||'Tanpa kelurahan';g[k]=g[k]||{n:0,kel:{}};g[k].n++;(g[k].kel[l]=g[k].kel[l]||[]).push(p)});return g}
const NAMA_SUMBER={warga:'Warga terdaftar',langsung:'Warga datang langsung',tim:'Tim Rumah Aspirasi'};
const sensor=v=>{v=String(v||'');return !v?'':CETAK.tutupNik&&v.length>8?v.slice(0,6)+'******'+v.slice(-4):v};

async function vData(){if(!isMaster())return pop();
 render(bar('Data masyarakat','Khusus master')+'<div class="w"><div class="card empty">Menghitung…</div></div>');
 let ps;try{ps=await ambilOrang()}catch(e){toast(errMsg(e));return}
 const g=kelompokkan(ps),pd=ps.filter(p=>p.jenis_warga==='pendatang').length;
 render(bar('Data masyarakat','Khusus master')+`<div class="w"><div class="chips" style="margin-bottom:12px">${Object.entries(NAMA_SUMBER).map(([k,n])=>`<span class="chip ${CETAK.sumber===k?'on':''}" onclick="CETAK.sumber='${k}';vData()">${n}</span>`).join('')}</div>
 <div class="stats" style="grid-template-columns:repeat(3,1fr)"><div class="stat"><b style="color:var(--b)">${ps.length}</b><span>Total orang</span></div><div class="stat"><b style="color:var(--g)">${Object.values(g).filter(x=>x.n).length}</b><span>Kecamatan terisi</span></div><div class="stat"><b style="color:var(--o)">${pd}</b><span>Pendatang</span></div></div>
 ${Object.entries(g).map(([k,v])=>`<div class="card" style="${v.n?'':'opacity:.55'}"><div class="li" onclick="push(()=>vOrangDi('${esc(k)}'))"><h3>${esc(k)}</h3><span class="pill ${v.n?'aktif':''}">${v.n} orang</span></div>${Object.entries(v.kel).sort((a,b)=>a[0].localeCompare(b[0])).map(([n,a])=>`<div class="up li" onclick="push(()=>vOrangDi('${esc(k)}','${esc(n)}'))"><div class="nm">Kelurahan ${esc(n)}</div><b>${a.length} orang</b></div>`).join('')}</div>`).join('')}
 <button class="btn o" onclick="push(()=>vOrangDi())">🔍 Cari warga (nama, NIK, HP)</button><h3 class="sec">Cetak & unduh</h3>
 <div class="card">${CETAK.sumber!=='langsung'?`<label class="chk"><input type="checkbox" ${CETAK.semuaStatus?'checked':''} onchange="CETAK.semuaStatus=this.checked;vData()"><span>Sertakan akun yang belum aktif, ditolak, atau ditangguhkan</span></label>`:''}<label class="chk"><input type="checkbox" ${CETAK.tutupNik?'checked':''} onchange="CETAK.tutupNik=this.checked"><span>Samarkan sebagian NIK & No. KK di hasil cetak</span></label></div>
 <button class="btn" onclick="cetakRekap()">Cetak rekap jumlah (PDF)</button><button class="btn o" onclick="cetakOrang()">Cetak daftar lengkap (PDF)</button><button class="btn o" onclick="xlsOrang()">Unduh database (Excel)</button>
 <p class="muted" style="margin-top:10px">Daftar lengkap berisi data pribadi warga. Simpan sendiri dan jangan disebarkan.</p></div>`)}
function cariOrang(v){v=v.toLowerCase().trim();document.querySelectorAll('[data-cari]').forEach(e=>e.style.display=e.dataset.cari.includes(v)?'':'none')}
async function vOrangDi(kec,kel){if(!isMaster())return pop();const ps=(await ambilOrang()).filter(p=>(!kec||(p.kecamatan||'Tanpa kecamatan')===kec)&&(!kel||(p.kelurahan||'Tanpa kelurahan')===kel)).sort((a,b)=>(a.nama||'').localeCompare(b.nama||''));
 render(bar(kel?'Kelurahan '+esc(kel):kec?'Kec. '+esc(kec):'Semua warga',`${ps.length} orang · ${NAMA_SUMBER[CETAK.sumber]}`)+`<div class="w"><input placeholder="Cari nama, NIK, atau nomor HP" style="margin-bottom:12px" oninput="cariOrang(this.value)">${ps.map(p=>`<div class="card li" data-cari="${esc([p.nama,p.nik,p.no_kk,p.hp,p.alamat].join(' ').toLowerCase())}" ${p.id?`onclick="push(()=>aWargaDetail('${p.id}'))"`:''}><div><h3>${esc(p.nama)}</h3><p>HP: ${esc(p.hp||'-')}</p><p>NIK: ${esc(p.nik||'-')} · KK: ${esc(p.no_kk||'-')}</p><p>${esc(p.alamat||'')}, ${esc(p.kelurahan||'')}</p></div><span class="pill ${p.status||''}">${esc(p.status||'')}</span></div>`).join('')||'<div class="card empty">Belum ada warga di sini.</div>'}</div>`)}

/* ----- Alat PDF ----- */
let _logo=null;
const gambar=async u=>{try{const b=await(await fetch(u)).blob();return await new Promise((ok,no)=>{const i=new Image(),o=URL.createObjectURL(b);i.onload=()=>{const k=Math.min(1,1400/Math.max(i.width,i.height)),c=document.createElement('canvas');c.width=Math.round(i.width*k);c.height=Math.round(i.height*k);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(i,0,0,c.width,c.height);URL.revokeObjectURL(o);ok({d:c.toDataURL('image/jpeg',.82),w:c.width,h:c.height})};i.onerror=no;i.src=o})}catch(e){return null}};
async function pdfBaru(judul,sub,mendatar){await muatPdf();const d=new jspdf.jsPDF({unit:'mm',format:'a4',orientation:mendatar?'landscape':'portrait',compress:true});_logo=_logo||await gambar('logo.png');const W=d.internal.pageSize.getWidth();
 let x=15;if(_logo){const h=16,w=Math.min(40,h*_logo.w/_logo.h);d.addImage(_logo.d,'JPEG',15,10,w,h);x=15+w+5}
 d.setFont('helvetica','bold').setFontSize(14).setTextColor(15,42,133).text('RUMAH ASPIRASI',x,16);
 d.setFont('helvetica','normal').setFontSize(9.5).setTextColor(60).text('Oleh Arridhan Pranoto, Anggota DPRD Kota Binjai',x,21).text(d.splitTextToSize(L1(ALAMAT_RA),W-x-15)[0],x,25.5);
 d.setDrawColor(52,76,184).setLineWidth(.8).line(15,29.5,W-15,29.5);
 d.setFont('helvetica','bold').setFontSize(13).setTextColor(0).text(L1(judul),W/2,38,{align:'center'});
 if(sub)d.setFont('helvetica','normal').setFontSize(10).setTextColor(70).text(L1(sub),W/2,43.5,{align:'center'});
 d._y=50;return d}
const perlu=(d,h)=>{if(d._y+h>d.internal.pageSize.getHeight()-18){d.addPage();d._y=18}};
function tabel(d,o){d.autoTable({startY:d._y,margin:{left:15,right:15,bottom:18,top:18},styles:{font:'helvetica',fontSize:9,cellPadding:1.8,overflow:'linebreak',textColor:20,lineColor:200,lineWidth:.15},headStyles:{fillColor:[52,76,184],textColor:255},alternateRowStyles:{fillColor:[245,247,253]},theme:'grid',...o,head:(o.head||[]).map(r=>r.map(c=>c&&typeof c==='object'?{...c,content:L1(c.content)}:L1(c))),body:o.body.map(r=>r.map(c=>c&&typeof c==='object'?{...c,content:L1(c.content)}:L1(c)))});d._y=d.lastAutoTable.finalY+6}
function para(d,t,o={}){t=L1(t);if(!t)return;d.setFont('helvetica',o.b?'bold':'normal').setFontSize(o.s||10).setTextColor(20);d.splitTextToSize(t,d.internal.pageSize.getWidth()-30).forEach(b=>{perlu(d,5.2);d.text(b,15,d._y);d._y+=5.2});d._y+=o.g??2}
async function fotoPdf(d,list){for(const f of list){const g=await gambar(f.url);if(!g){para(d,`${f.nama}: gambar tidak dapat dimuat.`,{s:9});continue}const W=d.internal.pageSize.getWidth()-30;let w=Math.min(W,120),h=w*g.h/g.w;if(h>150){h=150;w=h*g.w/g.h}perlu(d,h+9);para(d,f.nama,{b:1,s:9.5,g:-1});d.addImage(g.d,'JPEG',15,d._y,w,h);d._y+=h+6}}
function kaki(d,t){const n=d.getNumberOfPages(),W=d.internal.pageSize.getWidth(),H=d.internal.pageSize.getHeight();for(let i=1;i<=n;i++){d.setPage(i);d.setFont('helvetica','normal').setFontSize(8).setTextColor(110);d.text(L1(t),15,H-9);d.text(`Halaman ${i} dari ${n}`,W-15,H-9,{align:'right'})}}
function ttdDinas(d){perlu(d,52);const W=d.internal.pageSize.getWidth();d._y+=4;d.setFont('helvetica','normal').setFontSize(10).setTextColor(20);const y=d._y;
 d.text('Diterima oleh:',15,y+5);d.text('Tanggal: ....................................',15,y+10);d.text('( ........................................... )',15,y+36);d.text('NIP.',15,y+41);
 d.text(`Binjai, ${L1(tglF(Date.now()))}`,W-80,y);d.text('Yang meneruskan,',W-80,y+5);d.setFont('helvetica','bold').text('Arridhan Pranoto',W-80,y+36);d.setFont('helvetica','normal').text('Anggota DPRD Kota Binjai',W-80,y+41);d._y=y+46}
const namaBerkas=s=>L1(s).replace(/[^\w.-]+/g,'_');
async function kerja(fn){if(_SIBUK)return;_SIBUK=true;toast('Menyiapkan berkas…');try{await fn()}catch(e){console.error(e);toast('Belum berhasil: '+errMsg(e))}finally{_SIBUK=false}}
function siap(blob,nama){if(SIAP)URL.revokeObjectURL(SIAP.url);SIAP={file:new File([blob],nama,{type:blob.type}),url:URL.createObjectURL(blob),nama};push(vSiap)}
function vSiap(){const bisa=navigator.canShare&&navigator.canShare({files:[SIAP.file]});
 render(bar('Berkas siap',esc(SIAP.nama))+`<div class="w"><div class="card" style="text-align:center;padding:26px 16px"><div style="width:56px;height:56px;border-radius:50%;background:var(--gl);color:var(--g);display:grid;place-items:center;margin:0 auto">${ic('check',30)}</div><h2 style="font-size:18px;margin:12px 0 4px">Berkas selesai dibuat</h2><p class="muted">${/\.pdf$/.test(SIAP.nama)?'Untuk mencetak: ketuk Bagikan lalu pilih <b>Cetak</b>. Bisa juga langsung ke WhatsApp dinas.':'Simpan ke File/Drive atau kirim lewat WhatsApp.'}</p></div>
 ${bisa?'<button class="btn" onclick="bagiBerkas()">Bagikan / cetak</button>':''}<a class="btn ${bisa?'o':''}" href="${SIAP.url}" download="${esc(SIAP.nama)}">Simpan ke perangkat</a>${/\.pdf$/.test(SIAP.nama)?`<a class="btn o" href="${SIAP.url}" target="_blank">Lihat dulu</a>`:''}<button class="btn o" onclick="pop()">Kembali</button></div>`)}
async function bagiBerkas(){try{await navigator.share({files:[SIAP.file],title:SIAP.nama})}catch(e){if(e.name!=='AbortError')toast('Tidak dapat membagikan. Pakai tombol Simpan.')}}
const simpanPdf=(d,n)=>siap(d.output('blob'),namaBerkas(n)+'.pdf');
function simpanXls(sheets,n){const wb=XLSX.utils.book_new();sheets.forEach(([nm,rows,lebar])=>{const ws=XLSX.utils.aoa_to_sheet(rows);ws['!cols']=lebar.map(w=>({wch:w}));if(rows.length>1)ws['!autofilter']={ref:XLSX.utils.encode_range({s:{r:0,c:0},e:{r:rows.length-1,c:rows[0].length-1}})};XLSX.utils.book_append_sheet(wb,ws,nm)});siap(new Blob([XLSX.write(wb,{type:'array',bookType:'xlsx',compression:true})],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),namaBerkas(n)+'.xlsx')}
const RAHASIA='RAHASIA - berisi data pribadi warga, tidak untuk disebarkan';

/* ----- Data masyarakat ----- */
const barisRekap=g=>{const r=[];Object.entries(g).forEach(([k,v])=>{r.push([{content:k,styles:{fontStyle:'bold',fillColor:[232,237,252]}},{content:v.n+' orang',styles:{fontStyle:'bold',halign:'right',fillColor:[232,237,252]}}]);Object.entries(v.kel).sort((a,b)=>a[0].localeCompare(b[0])).forEach(([n,a])=>r.push([{content:'Kelurahan '+n,styles:{cellPadding:{top:1.6,bottom:1.6,left:8,right:2}}},{content:a.length+' orang',styles:{halign:'right'}}]))});return r};
const cetakRekap=()=>kerja(async()=>{const ps=await ambilOrang(),d=await pdfBaru('Rekap Data Masyarakat',`${NAMA_SUMBER[CETAK.sumber]} per ${tglF(Date.now())}`);
 tabel(d,{head:[['Kecamatan / Kelurahan','Jumlah']],body:barisRekap(kelompokkan(ps)),foot:[['TOTAL',ps.length+' orang']],footStyles:{fillColor:[15,42,133],textColor:255,halign:'left'},showFoot:'lastPage',alternateRowStyles:{},columnStyles:{1:{cellWidth:40,halign:'right'}},didParseCell:h=>{if(h.column.index===1)h.cell.styles.halign='right'}});kaki(d,'Dicetak dari aplikasi RASA, '+jamF(Date.now()));simpanPdf(d,'Rekap_Masyarakat_'+hariIni())});
const urutOrang=ps=>ps.slice().sort((a,b)=>(a.kecamatan||'').localeCompare(b.kecamatan||'')||(a.kelurahan||'').localeCompare(b.kelurahan||'')||(a.nama||'').localeCompare(b.nama||''));
const cetakOrang=()=>kerja(async()=>{const ps=urutOrang(await ambilOrang()),g=kelompokkan(ps),d=await pdfBaru('Daftar Data Masyarakat',`${NAMA_SUMBER[CETAK.sumber]}, ${ps.length} orang, per ${tglF(Date.now())}`,1);
 Object.entries(g).filter(([,v])=>v.n).forEach(([k,v])=>Object.entries(v.kel).sort((a,b)=>a[0].localeCompare(b[0])).forEach(([n,a])=>{perlu(d,26);
  tabel(d,{head:[[{content:`Kec. ${k} - Kelurahan ${n}: ${a.length} orang`,colSpan:8,styles:{fillColor:[15,42,133],fontSize:10}}],['No','Nama','NIK','No. KK','No. HP','Alamat','Jenis','Terdaftar']],body:a.map((p,i)=>[i+1,p.nama,sensor(p.nik),sensor(p.no_kk),p.hp,p.alamat,p.jenis_warga==='pendatang'?'Pendatang':'Binjai',tglF(p.created_at)]),styles:{font:'helvetica',fontSize:8.5,cellPadding:1.2,overflow:'linebreak',textColor:20,lineColor:200,lineWidth:.15},columnStyles:{0:{cellWidth:10},1:{cellWidth:44},2:{cellWidth:36},3:{cellWidth:36},4:{cellWidth:29},6:{cellWidth:21},7:{cellWidth:30}}})}));
 if(!ps.length)para(d,'Belum ada data.');kaki(d,RAHASIA+' | RASA, '+jamF(Date.now()));simpanPdf(d,'Daftar_Masyarakat_'+hariIni())});
const xlsOrang=()=>kerja(async()=>{await muatXls();const ps=urutOrang(await ambilOrang()),g=kelompokkan(ps),rk=[['Kecamatan','Kelurahan','Jumlah']];Object.entries(g).forEach(([k,v])=>{const e=Object.entries(v.kel).sort((a,b)=>a[0].localeCompare(b[0]));if(!e.length)rk.push([k,'',0]);e.forEach(([n,a])=>rk.push([k,n,a.length]))});
 const kep=['No','Nama','NIK','No KK','No HP','Alamat','Kelurahan','Kecamatan','Jenis warga','Status','Terdaftar'],lb=[6,26,20,20,16,36,18,16,14,14,13],isi=a=>[kep,...a.map((p,i)=>[i+1,p.nama||'',sensor(p.nik),sensor(p.no_kk),p.hp||'',p.alamat||'',p.kelurahan||'',p.kecamatan||'',p.jenis_warga==='pendatang'?'Pendatang':'Warga Binjai',p.status||'',hariIni(p.created_at)])];rk.push(['TOTAL','',ps.length]);
 simpanXls([['Rekap',rk,[18,22,10]],['Semua warga',isi(ps),lb],...Object.entries(g).filter(([,v])=>v.n).map(([k])=>[k.slice(0,31),isi(ps.filter(p=>(p.kecamatan||'Tanpa kecamatan')===k)),lb])],'Database_Masyarakat_'+hariIni())});

/* ----- Laporan ----- */
async function ambilLaporan(){if(DEMO)return(await API.semua()).reverse();const ls=await semuaBaris('laporan'),m=new Map((await semuaBaris('pelapor_v')).map(p=>[p.id,p])),pl=new Map((await semuaBaris('pelapor_langsung')).map(p=>[p.laporan_id,p]));return ls.map(l=>({...l,pelapor:m.get(l.pelapor_id),pl:pl.get(l.id)}))}
const orangLap=l=>l.langsung?(l.pl||l._pl||{}):(l.pelapor||{});
const saring=ls=>ls.filter(l=>{const h=hariIni(l.created_at);return(!LAP.dari||h>=LAP.dari)&&(!LAP.sampai||h<=LAP.sampai)&&(LAP.kat==='semua'||katKey(l.kategori)===LAP.kat)&&(LAP.st==='semua'||(LAP.st==='aktif'?AKTIF.includes(l.status):l.status===LAP.st))&&(LAP.dinas==='semua'||dinasLap(l)===LAP.dinas)});
const masaLap=()=>LAP.dari||LAP.sampai?`${LAP.dari?tglF(LAP.dari):'awal'} s.d. ${tglF(LAP.sampai||Date.now())}`:'Semua waktu';
let _LAPS=[];
async function vCetakLaporan(segar=1){if(!isMaster())return pop();
 if(segar){render(bar('Cetak laporan','Khusus master')+'<div class="w"><div class="card empty">Memuat…</div></div>');try{_LAPS=await ambilLaporan()}catch(e){return toast(errMsg(e))}}
 const ls=saring(_LAPS),dn=[...new Set(_LAPS.map(dinasLap))].sort(),opt=(v,n,c)=>`<option value="${esc(v)}" ${c===v?'selected':''}>${esc(n)}</option>`,t=hariIni();
 render(bar('Cetak laporan','Khusus master')+`<div class="w"><div class="card"><label class="lbl" style="margin-top:0">Periode</label><div class="chips"><span class="chip" onclick="LAP.dari=LAP.sampai='${t}';vCetakLaporan(0)">Hari ini</span><span class="chip" onclick="LAP.dari='${t.slice(0,8)}01';LAP.sampai='${t}';vCetakLaporan(0)">Bulan ini</span><span class="chip" onclick="LAP.dari=LAP.sampai='';vCetakLaporan(0)">Semua</span></div>
 <div class="row" style="margin-top:8px"><input type="date" value="${LAP.dari}" onchange="LAP.dari=this.value;vCetakLaporan(0)"><input type="date" value="${LAP.sampai}" onchange="LAP.sampai=this.value;vCetakLaporan(0)"></div>
 <label class="lbl">Dinas tujuan</label><select onchange="LAP.dinas=this.value;vCetakLaporan(0)">${opt('semua','Semua dinas',LAP.dinas)}${dn.map(x=>opt(x,x,LAP.dinas)).join('')}</select>
 <label class="lbl">Layanan</label><select onchange="LAP.kat=this.value;vCetakLaporan(0)">${opt('semua','Semua layanan',LAP.kat)}${['dukcapil','lampu','lingkungan','bansos','pelayanan'].map(k=>opt(k,KAT[k].n,LAP.kat)).join('')}</select>
 <label class="lbl">Status</label><select onchange="LAP.st=this.value;vCetakLaporan(0)">${opt('semua','Semua status',LAP.st)}${opt('aktif','Belum selesai',LAP.st)}${Object.entries(ST).map(([k,n])=>opt(k,n,LAP.st)).join('')}</select></div>
 <div class="card" style="text-align:center"><b style="font-size:26px;color:var(--b)">${ls.length}</b><p class="muted">laporan terpilih</p></div>
 <h3 class="sec">Untuk dinas</h3><button class="btn" onclick="cetakDinas()">Cetak surat & daftar untuk dinas (PDF)</button><p class="muted" style="margin-top:6px">${LAP.dinas==='semua'?'Pilih satu dinas dulu di atas.':'Tanpa catatan internal. Pelapor yang minta dirahasiakan tidak disebut namanya.'}</p>
 <h3 class="sec">Untuk pribadi</h3><button class="btn o" onclick="cetakPribadi()">Cetak rekap laporan (PDF)</button><button class="btn o" onclick="xlsLaporan()">Unduh laporan (Excel)</button>
 <h3 class="sec">Pilih satu laporan</h3>${ls.slice().reverse().slice(0,30).map(l=>`<div class="card li" onclick="push(()=>vStatus(${l.id}))"><div><p class="k">${esc(l.kode)} · ${esc(dinasLap(l))}</p><h3>${esc(l.judul)}</h3></div><span class="pill ${l.status}">${ST[l.status]}</span></div>`).join('')||'<div class="card empty">Tidak ada laporan pada pilihan ini.</div>'}</div>`)}
const cetakDinas=()=>{const ls=saring(_LAPS);if(LAP.dinas==='semua'||LAP.dinas==='Belum ditentukan')return toast('Pilih satu dinas tujuan dulu');if(!ls.length)return toast('Tidak ada laporan pada pilihan ini');
 return kerja(async()=>{const d=await pdfBaru('PENERUSAN ASPIRASI WARGA',masaLap());para(d,'Kepada Yth.',{g:0});para(d,'Pimpinan '+LAP.dinas,{b:1,g:0});para(d,'di Binjai',{g:4});
  para(d,`Dengan hormat, bersama ini kami teruskan ${ls.length} aspirasi/laporan warga yang diterima melalui Rumah Aspirasi, untuk kiranya dapat ditindaklanjuti sesuai kewenangan. Rinciannya sebagai berikut:`,{g:3});
  tabel(d,{head:[['No','Tiket','Tanggal','Uraian','Lokasi / alamat','Pelapor']],body:ls.map((l,i)=>{const o=orangLap(l);return[i+1,l.kode,hariIni(l.created_at),[l.judul,l.isi].filter(Boolean).join(': '),l.rahasia?(l.kategori==='lampu'||katKey(l.kategori)==='lingkungan'||l.kategori==='pelayanan'?l.alamat||'-':'-'):l.alamat||o.alamat||'-',l.rahasia?'Dirahasiakan':[o.nama,o.hp].filter(Boolean).join('\n')]}),styles:{font:'helvetica',fontSize:8.5,cellPadding:1.6,overflow:'linebreak',textColor:20,lineColor:200,lineWidth:.15},columnStyles:{0:{cellWidth:9},1:{cellWidth:19},2:{cellWidth:21},4:{cellWidth:44},5:{cellWidth:33}}});
  para(d,'Demikian disampaikan. Atas perhatian dan kerja samanya diucapkan terima kasih.');ttdDinas(d);kaki(d,'Rumah Aspirasi - bukan layanan resmi pemerintah. Data pelapor hanya untuk tindak lanjut.');simpanPdf(d,`Untuk_${LAP.dinas}_${hariIni()}`)})};
const cetakPribadi=()=>kerja(async()=>{const ls=saring(_LAPS),d=await pdfBaru('Rekap Laporan Rumah Aspirasi',masaLap(),1),hit=f=>{const m={};ls.forEach(l=>m[f(l)]=(m[f(l)]||0)+1);return Object.entries(m).sort((a,b)=>b[1]-a[1]).map(([k,n])=>k+': '+n).join('   |   ')};
 para(d,`Total: ${ls.length} laporan. Selesai: ${ls.filter(l=>l.status==='selesai').length}. Lewat 1x24 jam belum diperiksa: ${ls.filter(lewat).length}.`,{b:1,g:0});para(d,'Layanan - '+hit(l=>KAT[l.kategori].n),{s:9,g:0});para(d,'Status - '+hit(l=>ST[l.status]),{s:9,g:0});para(d,'Dinas - '+hit(dinasLap),{s:9,g:3});
 tabel(d,{head:[['No','Tiket','Masuk','Layanan','Laporan','Pelapor','Kelurahan','Dinas','Status']],body:ls.map((l,i)=>{const o=orangLap(l);return[i+1,l.kode,hariIni(l.created_at),KAT[l.kategori].n,l.judul,[o.nama,o.hp].filter(Boolean).join('\n')+(l.rahasia?'\n(minta dirahasiakan)':''),o.kelurahan||'',dinasLap(l),ST[l.status]]}),styles:{font:'helvetica',fontSize:8.5,cellPadding:1.5,overflow:'linebreak',textColor:20,lineColor:200,lineWidth:.15},columnStyles:{0:{cellWidth:9},1:{cellWidth:20},2:{cellWidth:21},3:{cellWidth:28},5:{cellWidth:42},6:{cellWidth:27},7:{cellWidth:38},8:{cellWidth:26}}});
 kaki(d,RAHASIA+' | RASA, '+jamF(Date.now()));simpanPdf(d,'Rekap_Laporan_'+hariIni())});
const xlsLaporan=()=>kerja(async()=>{await muatXls();const ls=saring(_LAPS);simpanXls([['Laporan',[['No','Tiket','Tanggal masuk','Diperbarui','Layanan','Jenis','Judul','Uraian','Alamat','Dinas','Status','Pelapor','No HP','Kelurahan','Kecamatan','Dirahasiakan','Datang langsung'],...ls.map((l,i)=>{const o=orangLap(l);return[i+1,l.kode,hariIni(l.created_at),hariIni(l.updated_at),KAT[l.kategori].n,l.jenis||'',l.judul||'',l.isi||'',l.alamat||'',dinasLap(l),ST[l.status],o.nama||'',o.hp||'',o.kelurahan||'',o.kecamatan||'',l.rahasia?'Ya':'',l.langsung?'Ya':'']})],[5,11,14,14,18,18,30,40,30,24,16,24,16,16,16,13,15]]],'Laporan_RASA_'+hariIni())});

/* ----- Satu laporan ----- */
const cetakSatu=(id,untuk)=>kerja(async()=>{const {l,log,cat}=await API.detail(id),dns=untuk==='dinas';
 const o=l.langsung?(l.pl||{nama:'(disamarkan)'}):(l.pelapor||{}),buka=o.terbuka!==false&&!tutup(o.nama),sem=dns&&l.rahasia;
 const d=await pdfBaru(dns?'PENERUSAN ASPIRASI WARGA':'ARSIP LAPORAN WARGA','Nomor tiket: '+l.kode);
 if(dns){const t=dinasLap(l);para(d,'Kepada Yth.',{g:0});para(d,t==='Belum ditentukan'?'.............................................':'Pimpinan '+t,{b:1,g:0});para(d,'di Binjai',{g:4});para(d,'Dengan hormat, bersama ini kami teruskan aspirasi/laporan warga berikut untuk kiranya dapat ditindaklanjuti sesuai kewenangan:',{g:3})}
 const br=[['Nomor tiket',l.kode],['Tanggal masuk',jamF(l.created_at)],['Layanan',KAT[l.kategori].n+(l.jenis?' - '+l.jenis:'')+(l.alasan?' ('+l.alasan+')':'')],['Perihal',l.judul],['Uraian',l.isi||(l.suaraUrl?'Disampaikan lewat rekaman suara.':'-')]];
 if(l.alamat&&!(sem&&['dukcapil','bansos'].includes(l.kategori))&&!(l.kategori==='dukcapil'&&!buka))br.push(['Lokasi / alamat',l.alamat]);
 if(l.lat&&!sem)br.push(['Titik peta',`https://www.google.com/maps?q=${l.lat},${l.lng}`]);
 if(sem)br.push(['Pelapor','Identitas dirahasiakan atas permintaan pelapor']);
 else if(buka){br.push(['Pelapor',o.nama||'-'],['No. HP',o.hp||'-']);if(!dns||l.kategori==='dukcapil'||l.kategori==='bansos')br.push(['NIK',o.nik||'-'],['No. KK',o.no_kk||'-']);br.push(['Alamat pelapor',[o.alamat,o.kelurahan,o.kecamatan].filter(Boolean).join(', ')])}
 else br.push(['Pelapor','Data disamarkan, perlu izin master']);
 if(!dns)br.push(['Dinas tujuan',dinasLap(l)],['Status',ST[l.status]],['Alasan lewat Rumah Aspirasi',l.alasan_ra||'-'],['Identitas dirahasiakan',l.rahasia?'YA, jangan sebut nama ke instansi':'Tidak']);
 tabel(d,{body:br,columnStyles:{0:{cellWidth:45,fontStyle:'bold'}},alternateRowStyles:{}});
 if(!dns){if(log.length){para(d,'Riwayat status',{b:1,g:0});tabel(d,{head:[['Waktu','Status','Catatan']],body:log.map(g=>[jamF(g.created_at),STL[g.status]||g.status,g.catatan]),columnStyles:{0:{cellWidth:42},1:{cellWidth:42}}})}
  if(cat.length){para(d,'Catatan internal',{b:1,g:0});tabel(d,{head:[['Waktu','Oleh','Catatan']],body:cat.map(c=>[jamF(c.created_at),c.oleh?.nama||'Tim',c.isi]),columnStyles:{0:{cellWidth:42},1:{cellWidth:42}}})}}
 else{para(d,'Demikian disampaikan. Atas perhatian dan kerja samanya diucapkan terima kasih.');ttdDinas(d)}
 const ft=[...(l.foto||[]).map((u,i)=>({nama:'Foto '+(i+1),url:u})),...(sem||!buka?[]:(l.dokumen||[]).filter(x=>x.url).map(x=>({nama:x.nama||'Dokumen',url:x.url})))];
 if(ft.length){d.addPage();d._y=18;para(d,'Lampiran '+l.kode,{b:1,s:12,g:2});await fotoPdf(d,ft)}
 kaki(d,dns?'Rumah Aspirasi - bukan layanan resmi pemerintah. Data pelapor hanya untuk tindak lanjut.':RAHASIA+' | RASA, '+jamF(Date.now()));simpanPdf(d,(dns?'Untuk_dinas_':'Arsip_')+l.kode)});
const kartuCetak=l=>!isTim()?'':`<div class="card"><b>🖨️ Cetak laporan</b><div class="row" style="margin-top:8px"><button class="btn s" onclick="cetakSatu(${l.id},'dinas')">Untuk dinas</button>${isMaster()?`<button class="btn o s" onclick="cetakSatu(${l.id},'pribadi')">Arsip pribadi</button>`:''}</div><p class="muted" style="margin-top:6px">${l.rahasia?'Pelapor minta dirahasiakan: nama dan dokumennya tidak ikut di versi dinas. Periksa isi laporan sebelum dikirim.':'Versi dinas tidak memuat catatan internal.'}</p></div>`;
