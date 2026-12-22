/* RASA · Lampiran tugas: foto, video, dan file, masing-masing dengan catatan (22 Des 2026)
   Video direkam di dalam aplikasi dengan ukuran kecil (±8 MB per menit) supaya hemat kuota & penyimpanan. */
const LMP_MB={video:25,file:10},LMP_DETIK=60,LMP_FILE='.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx';
let LMP={arr:[],max:5,ubah:null};
const lmpHtml=(arr,max=5,ubah)=>{LMP={arr,max,ubah};return `<div id="lmp">${lmpIsi()}</div>`};
function lmpIsi(){const a=LMP.arr;return a.map((x,i)=>`<div style="border-top:1px solid var(--l);padding:10px 0">
 ${x.jenis==='foto'?`<img src="${x.img}" alt="Lampiran ${i+1}" style="width:100%;max-height:200px;object-fit:contain;border-radius:10px;background:#f1f3f8">`:x.jenis==='video'?`<video src="${x.url}" controls playsinline preload="metadata" style="width:100%;max-height:220px;border-radius:10px;background:#000"></video>`:`<p style="margin:0">📎 <b>${esc(x.nama)}</b></p>`}
 <div class="row" style="margin-top:6px"><input placeholder="Catatan: ini ${x.jenis==='file'?'file':x.jenis} apa?" maxlength="500" value="${esc(x.ket)}" oninput="LMP.arr[${i}].ket=this.value"><button class="btn r s" style="flex:0 0 76px;margin:0" onclick="lmpHapus(${i})">Hapus</button></div></div>`).join('')+
 (a.length<LMP.max?`<div class="row" style="margin-top:8px"><button class="btn o s" onclick="lmpPilih('kamera')">${ic('cam',16)} Foto</button><button class="btn o s" onclick="lmpRekam()">🎥 Video</button></div><div class="row"><button class="btn o s" onclick="lmpPilih('galeri')">🖼️ Galeri</button><button class="btn o s" onclick="lmpPilih('file')">📎 File</button></div>`:`<p class="muted">Sudah ${LMP.max} lampiran (maksimal).</p>`)}
function lmpGambar(){const e=$('#lmp');if(e)e.innerHTML=lmpIsi();LMP.ubah&&LMP.ubah()}
function lmpHapus(i){const x=LMP.arr.splice(i,1)[0];if(x&&x.url)URL.revokeObjectURL(x.url);lmpGambar()}
function lmpPilih(c){const L=LMP,i=document.createElement('input');i.type='file';i.accept=c==='file'?LMP_FILE:c==='galeri'?'image/*,video/*':c==='video'?'video/*':'image/*';if(c==='kamera'||c==='video')i.capture='environment';else i.multiple=true;
 i.onchange=async()=>{for(const f of [...i.files]){if(L.arr.length>=L.max){toast('Maksimal '+L.max+' lampiran');break}await lmpTambah(f,L)}lmpGambar()};i.click()}
async function lmpTambah(f,L=LMP){const n=f.name||'',ext=(n.split('.').pop()||'').toLowerCase();
 if(/^video\//.test(f.type)||['mp4','mov','webm','3gp','m4v'].includes(ext)){if(f.size>LMP_MB.video*1048576)return toast(`Video terlalu besar (maks ${LMP_MB.video} MB). Rekam lewat tombol 🎥 Video, ukurannya lebih kecil`);L.arr.push({jenis:'video',nama:n||'Video',ket:'',file:f,url:URL.createObjectURL(f)});return}
 if(/^image\//.test(f.type)){try{L.arr.push({jenis:'foto',nama:n||'Foto',ket:'',img:await kecilkan(f)})}catch(e){toast(e.message)}return}
 if(!LMP_FILE.split(',').includes('.'+ext))return toast('File harus PDF, Word, Excel, atau PowerPoint');
 if(f.size>LMP_MB.file*1048576)return toast(`File terlalu besar (maks ${LMP_MB.file} MB)`);
 L.arr.push({jenis:'file',nama:n,ket:'',file:f})}
/* unggah semua; yang sudah terunggah tidak diulang bila pengiriman dicoba lagi */
async function lmpUnggah(arr,kabar){const paths=[],berkas={};for(const [i,x] of arr.entries()){kabar&&kabar(`Mengunggah ${i+1} dari ${arr.length}…`);
  if(!x.path){if(DEMO)x.path=x.jenis==='foto'?x.img:(x.url||x.nama);else{const b=x.jenis==='foto'?dataURLtoBlob(x.img):x.file,tipe=x.jenis==='foto'?'image/jpeg':(b.type||'').split(';')[0]||(x.jenis==='video'?'video/mp4':'application/octet-stream');
    const ext=x.jenis==='foto'?'jpg':x.jenis==='video'?(tipe.includes('webm')?'webm':tipe.includes('quicktime')?'mov':'mp4'):x.nama.split('.').pop().toLowerCase();
    const p=`${ME.id}/tugas/${Date.now()}_${Math.random().toString(36).slice(2,8)}.${ext}`;const {error}=await sb.storage.from('foto').upload(p,b,{contentType:tipe});if(error)throw Error('Gagal mengunggah '+(x.nama||x.jenis)+': '+error.message);x.path=p}}
  paths.push(x.path);berkas[x.path]={jenis:x.jenis,nama:x.nama,ket:(x.ket||'').trim()}}return {paths,berkas}}
/* tampilan lampiran yang sudah terkirim */
function lmpTampil(paths,berkas,url){return (paths||[]).map(p=>{const b=(berkas||{})[p]||{},u=url[p],j=b.jenis||'foto';
 return `<div style="margin-top:10px">${!u?'<p class="muted" style="margin:0">Lampiran tidak bisa dibuka.</p>':j==='video'?`<video src="${u}" controls playsinline preload="metadata" style="width:100%;max-height:260px;border-radius:10px;background:#000"></video><a class="muted" href="${u}" target="_blank" style="font-size:12px">Video tidak berputar? Buka di sini</a>`:j==='file'?`<a class="btn o s" style="margin:0" href="${u}" target="_blank">📎 ${esc(b.nama||'Buka file')}</a>`:`<a href="${u}" target="_blank"><img src="${u}" alt="${esc(b.ket||'Foto')}" style="width:100%;max-height:260px;object-fit:contain;border-radius:10px;background:#f1f3f8"></a>`}${b.ket?`<p style="margin:4px 0 0;font-size:13px;white-space:pre-line">📝 ${esc(b.ket)}</p>`:''}</div>`}).join('')}
/* perekam video di dalam aplikasi */
const REK={};
async function lmpRekam(hadap='environment'){if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==='undefined')return lmpPilih('video');
 rekTutup();REK.L=LMP;try{const v={facingMode:hadap,width:{ideal:640},height:{ideal:480},frameRate:{ideal:24}};REK.s=await navigator.mediaDevices.getUserMedia({video:v,audio:true}).catch(e=>e.name==='NotAllowedError'?Promise.reject(e):navigator.mediaDevices.getUserMedia({video:v}))}
 catch(e){toast('Kamera tidak diizinkan, membuka kamera HP');return lmpPilih('video')}
 REK.h=hadap;const d=document.createElement('div');d.id='rek';d.style.cssText='position:fixed;inset:0;z-index:9000;background:#000;display:flex;flex-direction:column';
 d.innerHTML=`<video id="rekv" autoplay muted playsinline style="flex:1;min-height:0;width:100%;object-fit:contain"></video><div style="padding:14px 18px 28px;color:#fff;text-align:center"><p id="rekt" style="margin:0 0 10px">Maksimal ${LMP_DETIK} detik</p><button class="btn r" id="rekb" style="margin:0 0 8px" onclick="rekMulai()">⏺ Mulai rekam</button><div class="row" id="rekx"><button class="btn o s" onclick="lmpRekam('${hadap==='user'?'environment':'user'}')">🔄 Balik kamera</button><button class="btn o s" onclick="rekTutup()">Batal</button></div></div>`;
 document.body.appendChild(d);$('#rekv').srcObject=REK.s}
function rekMulai(){const mt=['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/mp4','video/webm;codecs=vp8,opus','video/webm'].find(m=>MediaRecorder.isTypeSupported(m)),p=[];
 const r=REK.r=new MediaRecorder(REK.s,{...(mt?{mimeType:mt}:{}),videoBitsPerSecond:1000000,audioBitsPerSecond:64000});r.ondataavailable=e=>e.data.size&&p.push(e.data);
 r.onstop=async()=>{const L=REK.L,batal=REK.batal,tipe=(r.mimeType||'video/mp4').split(';')[0];rekTutup();if(batal||!p.length)return;await lmpTambah(new File([new Blob(p,{type:tipe})],'Video '+new Date().toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'}),{type:tipe}),L);lmpGambar()};
 r.start(1000);LAST=Date.now();let n=0;const t=$('#rekt');t.textContent='🔴 0 / '+LMP_DETIK+' detik';REK.i=setInterval(()=>{n++;LAST=Date.now();t.textContent=`🔴 ${n} / ${LMP_DETIK} detik`;if(n>=LMP_DETIK)rekStop()},1000);
 const b=$('#rekb');b.textContent='⏹ Selesai merekam';b.onclick=rekStop;$('#rekx').style.visibility='hidden'}
function rekStop(){clearInterval(REK.i);if(REK.r&&REK.r.state!=='inactive')REK.r.stop()}
function rekTutup(){clearInterval(REK.i);if(REK.r&&REK.r.state!=='inactive'){REK.batal=true;REK.r.stop()}REK.s&&REK.s.getTracks().forEach(t=>t.stop());$('#rek')?.remove();for(const k in REK)delete REK[k]}
