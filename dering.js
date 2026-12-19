/* =====================================================================
   DERING — layar "memanggil" di aplikasi RASA untuk tim (admin & master).
   Muncul selama ada hal yang belum disentuh tim: warga minta bicara dengan tim / kabar duka lewat WA,
   aduan baru yang belum diperiksa, dan permintaan ambulans yang menunggu.
   Server (cron tiap menit) juga mengirim ulang notifikasi push sampai ada yang menangani.
   ===================================================================== */
const DERING={ctx:null,iv:null,vib:null,tampil:false};
const APID={async aktif(){if(DEMO)return LS.get('panggilan',[]).filter(x=>x.aktif);const {data}=await sb.from('panggilan').select('*').eq('aktif',true).order('mulai');return data||[]}};
// browser hanya boleh membunyikan suara setelah pengguna pernah mengetuk layar
document.addEventListener('pointerdown',()=>{try{if(!DERING.ctx)DERING.ctx=new (window.AudioContext||window.webkitAudioContext)();if(DERING.ctx.state==='suspended')DERING.ctx.resume()}catch(e){}},{capture:true});
function deringBunyi(){const c=DERING.ctx;if(!c||c.state!=='running')return;const t=c.currentTime;
 [[0,880],[0.18,660],[0.36,880],[0.54,660],[1.2,880],[1.38,660],[1.56,880],[1.74,660]].forEach(([d,f])=>{const o=c.createOscillator(),g=c.createGain();o.type='sine';o.frequency.value=f;g.gain.setValueAtTime(0.0001,t+d);g.gain.exponentialRampToValueAtTime(0.35,t+d+0.02);g.gain.exponentialRampToValueAtTime(0.0001,t+d+0.16);o.connect(g).connect(c.destination);o.start(t+d);o.stop(t+d+0.18)})}
function deringMulai(){deringStop();deringBunyi();DERING.iv=setInterval(deringBunyi,3000);try{navigator.vibrate&&navigator.vibrate([700,300,700,300,700]);DERING.vib=setInterval(()=>navigator.vibrate&&navigator.vibrate([700,300,700,300,700]),3000)}catch(e){}}
function deringStop(){clearInterval(DERING.iv);clearInterval(DERING.vib);DERING.iv=DERING.vib=null;try{navigator.vibrate&&navigator.vibrate(0)}catch(e){}}
const deringMenit=t=>Math.max(1,Math.floor((Date.now()-new Date(t))/6e4));
async function deringCek(){
 if(typeof ME==='undefined'||!ME||!isMaster()||LOCKED||document.hidden)return; // uji coba: hanya akun master yang berdering
 let ls=[];try{ls=await APID.aktif()}catch(e){return}
 const tunda=LS.get('dering_tunda',{}),now=Date.now();ls=ls.filter(x=>!(tunda[x.id]>now));
 const el=$('#dering');
 if(!ls.length){if(el)el.remove();deringStop();DERING.tampil=false;return}
 const html=`<div style="text-align:center;margin-bottom:18px"><div class="dering-ikon">📞</div><h2 style="margin:10px 0 4px;color:#fff">${ls.length>1?ls.length+' hal menunggu ditangani':'Ada yang menunggu ditangani'}</h2><p style="color:#cbd5e1;margin:0">Ketuk salah satu untuk menangani sekarang</p></div>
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
