/* =====================================================================
   DERING — layar "memanggil" di aplikasi RASA untuk tim (admin & master).
   Muncul selama ada hal yang belum disentuh tim: warga minta bicara dengan tim / kabar duka lewat WA,
   aduan baru yang belum diperiksa, dan permintaan ambulans yang menunggu.
   Server (cron tiap menit) juga mengirim ulang notifikasi push sampai ada yang menangani.
   ===================================================================== */
const DERING={au:null,buka:false,vib:null,tampil:false};
const APID={async aktif(){if(DEMO)return LS.get('panggilan',[]).filter(x=>x.aktif);const {data}=await sb.from('panggilan').select('*').eq('aktif',true).order('mulai');return data||[]}};
// nada dering dibuat sendiri (berkas WAV di memori), diputar dengan <audio> agar tetap berbunyi di iPhone
function deringNada(){const sr=22050,dur=3,n=sr*dur,b=new DataView(new ArrayBuffer(44+n*2)),w=(o,t)=>{for(let i=0;i<t.length;i++)b.setUint8(o+i,t.charCodeAt(i))};
 w(0,'RIFF');b.setUint32(4,36+n*2,true);w(8,'WAVE');w(12,'fmt ');b.setUint32(16,16,true);b.setUint16(20,1,true);b.setUint16(22,1,true);b.setUint32(24,sr,true);b.setUint32(28,sr*2,true);b.setUint16(32,2,true);b.setUint16(34,16,true);w(36,'data');b.setUint32(40,n*2,true);
 for(let i=0;i<n;i++){const t=i/sr,ring=(t<0.9||(t>1.1&&t<2.0)),f=(Math.floor(t/0.06)%2)?880:660,env=ring?Math.min(1,(t%0.06)*80):0;b.setInt16(44+i*2,ring?Math.sin(2*Math.PI*f*t)*env*26000:0,true)}
 return URL.createObjectURL(new Blob([b],{type:'audio/wav'}))}
try{DERING.au=new Audio(deringNada());DERING.au.loop=true;DERING.au.preload='auto'}catch(e){}
// browser hanya boleh membunyikan suara setelah pengguna mengetuk layar: ketukan pertama "membuka" suara
document.addEventListener('pointerdown',()=>{const a=DERING.au;if(!a)return;if(DERING.tampil){a.play().then(()=>{DERING.buka=true;const t=$('#dering_suara');if(t)t.remove()}).catch(()=>{});return}
 if(DERING.buka)return;a.muted=true;a.play().then(()=>{a.pause();a.currentTime=0;a.muted=false;DERING.buka=true}).catch(()=>{a.muted=false})},{capture:true});
function deringMulai(){const a=DERING.au;if(a){a.currentTime=0;a.muted=false;a.play().catch(()=>{const t=$('#dering_suara');if(t)t.style.display='block'})}
 try{navigator.vibrate&&navigator.vibrate([700,300,700,300,700]);clearInterval(DERING.vib);DERING.vib=setInterval(()=>navigator.vibrate&&navigator.vibrate([700,300,700,300,700]),3000)}catch(e){}}
function deringStop(){try{DERING.au&&DERING.au.pause()}catch(e){}clearInterval(DERING.vib);DERING.vib=null;try{navigator.vibrate&&navigator.vibrate(0)}catch(e){}}
const deringMenit=t=>Math.max(1,Math.floor((Date.now()-new Date(t))/6e4));
async function deringCek(){
 if(typeof ME==='undefined'||!ME||!isMaster()||LOCKED||document.hidden)return; // uji coba: hanya akun master yang berdering
 let ls=[];try{ls=await APID.aktif()}catch(e){return}
 const tunda=LS.get('dering_tunda',{}),now=Date.now();ls=ls.filter(x=>!(tunda[x.id]>now));
 const el=$('#dering');
 if(!ls.length){if(el)el.remove();deringStop();DERING.tampil=false;return}
 const html=`<div style="text-align:center;margin-bottom:18px"><div class="dering-ikon">📞</div><h2 style="margin:10px 0 4px;color:#fff">${ls.length>1?ls.length+' hal menunggu ditangani':'Ada yang menunggu ditangani'}</h2><p style="color:#cbd5e1;margin:0">Ketuk salah satu untuk menangani sekarang</p><button id="dering_suara" class="btn" style="display:none;margin-top:12px" onclick="event.stopPropagation()">🔊 Ketuk untuk menyalakan suara</button></div>
 ${ls.slice(0,4).map(x=>`<div class="card" style="margin-bottom:10px;cursor:pointer" onclick="deringBuka(${x.id},'${esc(x.url||'')}')"><b>${esc(x.judul||'Perlu ditangani')}</b><p style="margin:4px 0">${esc(x.isi||'')}</p><p class="muted" style="font-size:12px;margin:0">Menunggu ${deringMenit(x.mulai)} menit · ketuk untuk menangani ›</p></div>`).join('')}
 <button class="btn o" style="background:transparent;color:#fff;border-color:#fff" onclick="deringTunda()">🔕 Tunda 5 menit</button>`;
 if(el){el.querySelector('.dering-isi').innerHTML=html}
 else{const d=document.createElement('div');d.id='dering';d.innerHTML=`<div class="dering-isi" style="max-width:460px;margin:0 auto">${html}</div>`;
  d.style.cssText='position:fixed;inset:0;z-index:9999;background:#0f172a;padding:40px 18px;overflow:auto';document.body.appendChild(d)}
 if(!DERING.tampil){DERING.tampil=true;deringMulai()}}
function deringBuka(id,url){const t=LS.get('dering_tunda',{});t[id]=Date.now()+5*6e4;LS.set('dering_tunda',t);deringStop();DERING.tampil=false;$('#dering')?.remove();
 TUJUAN=(url||'').replace(/^\.\//,'');bukaTujuan()}
function deringTunda(){const t=LS.get('dering_tunda',{}),u=Date.now()+5*6e4;$('#dering')&&APID.aktif().then(ls=>{ls.forEach(x=>t[x.id]=u);LS.set('dering_tunda',t)}).catch(()=>{});deringStop();DERING.tampil=false;$('#dering')?.remove();toast('Ditunda 5 menit')}
(function(){const st=document.createElement('style');st.textContent='@keyframes dering{0%,100%{transform:rotate(0)}10%,30%,50%{transform:rotate(-18deg)}20%,40%,60%{transform:rotate(18deg)}}.dering-ikon{font-size:64px;display:inline-block;animation:dering 1.2s infinite}';document.head.appendChild(st)})();
setInterval(deringCek,15000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(deringCek,800);else{deringStop();DERING.tampil=false}});setTimeout(deringCek,4000);
