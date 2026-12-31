// Notifications: this device's yes or no, the bell in a chat, and What's new. Who gets told what is decided in the database (supabase/migrations/20261231_notifications.sql).
(function(){
const PUB='BMXywnxlio9iXqJZUhm1H2BNEVCgNtDUpabEFVoFhlgU0n8mlyi1TWYdiUwU7nEA624rxcNLjDXQhNBQQWlr4GA'; // public half of the key pair; the private half never leaves the server
const SB=()=>window.ATLAS_SB, UID=()=>window.ATLAS_UID&&window.ATLAS_UID(), real=()=>!!(window.ATLAS_REAL&&UID()), K=()=>'atlasPush:'+UID(); // per account on this browser, not synced to other devices
const E=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])), toast=t=>window.MK&&MK.toast(t), ico=(n,s,w)=>window.ATLAS_ICO?ATLAS_ICO(n,s,w):'';
const SV=d=>`<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const BELL='<path d="M6 9a6 6 0 0112 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9zM10 20a2.2 2.2 0 004 0"/>', bell=off=>SV(BELL+(off?'<path d="M4 3l16 18"/>':''));
const app=()=>!!(window.Capacitor&&Capacitor.isNativePlatform&&Capacitor.isNativePlatform()), ios=()=>/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1), standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const can=()=>'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
let ready=false; // the server says whether sending is switched on
const state=()=>app()?'app':!can()?(ios()&&!standalone()?'ios':'no'):!ready?'soon':Notification.permission==='denied'?'blocked':Notification.permission==='granted'&&localStorage.getItem(K())==='1'?'on':'off';
const key=()=>Uint8Array.from(atob((PUB+'='.repeat((4-PUB.length%4)%4)).replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const reg=async()=>{ await navigator.serviceWorker.register('sw.js',{scope:'./'}); return navigator.serviceWorker.ready; };
async function save(){ const r=await reg(); let s=await r.pushManager.getSubscription(); if(s&&s.options&&s.options.applicationServerKey&&b64(s.options.applicationServerKey)!==PUB){ await s.unsubscribe(); s=null; }
  s=s||await r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key()});
  const {error}=await SB().rpc('push_save',{p_endpoint:s.endpoint,p_p256dh:b64(s.getKey('p256dh')),p_auth:b64(s.getKey('auth')),p_tz:Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'}); if(error) throw error; }
// Only ever called from a tap: browsers show the Allow question once, so it must come when someone asked for it
let busy=false; async function on(){ if(busy||!real()) return false; busy=true; try{ const p=await Notification.requestPermission(); if(p!=='granted'){ if(p==='denied') toast('Notifications are blocked for Atlas in this browser'); return false; }
    await save(); localStorage.setItem(K(),'1'); toast('Notifications are on for this device'); return true; }catch(e){ console.warn('push',e); toast('Could not turn on notifications. Try again.'); return false; }finally{ busy=false; draw(); } }
async function drop(){ if(!can()) return; const r=await navigator.serviceWorker.getRegistration('./'), s=r&&await r.pushManager.getSubscription(); if(!s) return; if(real()) await SB().rpc('push_drop',{p_endpoint:s.endpoint}).then(()=>{},()=>{}); await s.unsubscribe(); }
async function off(){ localStorage.removeItem(K()); try{ await drop(); toast('Notifications are off for this device'); }catch(e){ console.warn('push',e); } draw(); }
const TX={soon:['Phone and computer alerts are almost ready','Your choices below are saved and will apply once they start.'],on:['On for this device','Your choices below decide what you hear about.','Turn off'],off:['Off for this device','Your browser will ask you to allow them.','Turn on'],blocked:['Blocked on this device','Open this site’s settings in your browser, allow notifications, then come back.'],ios:['Not available in this tab','On iPhone, tap Share, then Add to Home Screen, and turn them on from there.'],app:['Not in the Android app yet','Open Atlas in Chrome to get notifications on this phone.'],no:['Not available in this browser','Try Chrome on Android or a computer.']};
const card=()=>{ const s=state(), t=TX[s]; return `<div class="pucard" data-s="${s}"><span class="pui">${bell(s!=='on'&&s!=='soon')}</span><span class="put"><b>${t[0]}</b><small>${t[1]}</small></span>${t[2]?`<button type="button" class="pub${s==='on'?' ghost':''}">${t[2]}</button>`:''}</div>`; };
const draw=()=>document.querySelectorAll('.pubox').forEach(b=>{ b.innerHTML=card(); const x=b.querySelector('.pub'); if(x) x.onclick=()=>{ x.disabled=true; state()==='on'?off():on(); }; });
// ---- mute one group: kept in the account's own save, so it holds on every device ----
const MK_=g=>'pp_mute_'+g, muted=g=>localStorage.getItem(MK_(g))==='1', on_=k=>localStorage.getItem('pp_notif_'+k)!=='0';
function bellFor(g){ const h=document.querySelector('#sheetBody .ch-head'); if(!h||!real()||h.querySelector('.chbell')) return; const b=document.createElement('button'); b.type='button'; b.className='chbell';
  const set=()=>{ const m=muted(g.id); b.innerHTML=bell(m); b.setAttribute('aria-pressed',m); b.setAttribute('aria-label',(m?'Unmute ':'Mute ')+g.name); b.title=m?'Muted. Tap to unmute':'Mute this chat'; }; set();
  b.onclick=()=>{ const m=!muted(g.id); localStorage.setItem(MK_(g.id),m?'1':'0'); set(); count(); toast(m?g.name+' is muted':g.name+' is unmuted'); }; h.append(b); }
// ---- what's new ----
let NEWS=[], CH={}; const fresh=()=>on_('friends')?NEWS.filter(x=>x.new).length:0, chats=()=>on_('group')?Object.entries(CH).filter(([g])=>!muted(g)):[];
const total=()=>chats().reduce((a,[,n])=>a+n,0)+fresh();
function count(){ if(!real()) return; const n=total(), m=document.getElementById('menuBtn'); if(!m) return; let i=m.querySelector('.nun'); if(!i){ i=document.createElement('i'); i.className='cun nun'; m.append(i); } i.hidden=!n; i.textContent=n>99?'99+':n; m.setAttribute('aria-label',n?'Menu, '+n+' new':'Menu');
  document.querySelectorAll('.nunm').forEach(e=>{ e.hidden=!n; e.textContent=n>99?'99+':n; }); }
async function news(){ if(!real()) return; try{ const {data,error}=await SB().rpc('my_news'); if(!error&&Array.isArray(data)) NEWS=data.filter(x=>/^[A-Z]{2,3}$/.test(x.c)&&/^[0-9a-f-]{36}$/.test(x.u)); }catch(e){} count(); }
const ago=v=>{ const d=(Date.now()-Date.parse(v))/864e5; return d<1&&new Date(v).getDate()===new Date().getDate()?'Today':d<2?'Yesterday':Math.floor(d)+' days ago'; };
const place=(c,p)=>'#/rate/'+c+'/'+encodeURIComponent(p);
async function show(){ if(!real()){ location.replace('#/'); return; } const paint=()=>{ if(!/^#\/whatsnew/.test(location.hash)) return; const G=window.ATLAS_GROUPS||[], left=window.ATLAS_TORATE?ATLAS_TORATE():[], C=chats().filter(([g,n])=>n&&G.some(x=>x.id===g));
    const row=(h,ic,b,s,n)=>`<a class="mitem nwrow" href="${h}"><span class="mic">${ic}</span><span class="mtx2"><b>${b}</b><small>${s}</small></span>${n?`<i class="cun">${n}</i>`:''}</a>`;
    const fr=NEWS.filter(x=>window.ATLAS_USER&&ATLAS_USER(x.u)).map(x=>{ const u=ATLAS_USER(x.u), cn=MK.cname(x.c); return row('#/profile/'+x.u,MK.circFlag(x.c),`${E(u.name)} added ${x.n===1?E(x.p)+' in ':x.n>1?x.n+' places in ':''}${E(cn)}`,ago(x.at),x.new?'New':''); }).join('');
    MK.body().innerHTML=`<h2>What’s new</h2><div class="pubox"></div>${C.length?'<h3 class="lbl">Chats</h3><div class="mlist">'+C.map(([g,n])=>row('#/chat/'+g,SV('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>'),E(G.find(x=>x.id===g).name),n+(n===1?' unread message':' unread messages'),n)).join('')+'</div>':''}
     <h3 class="lbl">Friends’ travels</h3>${fr?'<div class="mlist">'+fr+'</div>':'<div class="sub">Nothing new from friends in the last two weeks</div>'}${left.length?'<h3 class="lbl">Places to rate</h3>'+row('#/torate',window.ATLAS_RI?ATLAS_RI('star',18):'',left.length+(left.length===1?' place':' places')+' to rate','Whenever you have a moment'):''}`; draw(); };
  MK.openSheet('<h2>What’s new</h2><div class="sub">Loading…</div>','full'); const t=new Date().toISOString(); await news(); paint(); if(NEWS.some(x=>x.new)) SB().rpc('news_seen',{p_at:t}).then(r=>{ if(!r.error){ NEWS.forEach(x=>{ x.new=false; }); count(); } },()=>{}); }
// ---- the one place a rating reminder would open ----
let told=''; async function rateLeft(){ if(!real()||!window.ATLAS_TORATE||state()!=='on') return; const l=ATLAS_TORATE(), f=l[l.length-1], s=l.length+'|'+(f?f.c+'|'+f.n:''); if(s===told) return; told=s; try{ const {error}=await SB().rpc('push_rate',{p_n:l.length,p_country:f?f.c:null,p_place:f?f.n:null}); if(error) told=''; }catch(e){ told=''; } }
const openChat=()=>{ const t=document.querySelector('#sheetBody .thread[data-live]'), s=document.getElementById('sheet'); return t&&/^#\/chat/.test(location.hash)&&!s.classList.contains('hidden')?t.dataset.live:''; };
if('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message',e=>{ const d=e.data||{}, p=e.ports[0]; if(d.atlas==='chat?'&&p) p.postMessage(document.visibilityState==='visible'?openChat():''); if(d.atlas==='go'&&/^#\//.test(d.u||'')){ if(p) p.postMessage(1); location.hash=d.u; } });
window.ATLAS_PUSH={card:()=>'<div class="pubox"></div>',draw,state,on,off,bellFor,show,count,chats:u=>{ CH=u; count(); },
  asked:async()=>{ if(state()==='off'&&Notification.permission==='default') await on(); }, // a Settings switch was turned on
  out:async()=>{ try{ await Promise.race([drop(),new Promise(r=>setTimeout(r,4000))]); }catch(e){} }, // signing out: this browser stops hearing about that account
  start:async()=>{ if(!real()){ try{ await drop(); }catch(e){} return; } try{ ready=(await SB().rpc('push_ready')).data===true; }catch(e){} draw(); news(); setInterval(()=>{ if(document.visibilityState==='visible'){ news(); rateLeft(); } },60000); setTimeout(rateLeft,6000); if(state()==='on') try{ await save(); }catch(e){ console.warn('push',e); } }};
})();
