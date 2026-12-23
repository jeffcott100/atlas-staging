// Atlas cloud: Supabase auth + persistence. Signed out = local demo. Signed in = your data loads from and saves to Supabase.
(function(){
const SB=window.supabase.createClient('https://zmisajxjslnntptvtlqz.supabase.co','sb_publishable_Wr83wupk9MrKXt2MuCIUPg_wg3GkTXy');
window.ATLAS_SB=SB;
const SYNC=k=>/^(passport\.v2|atlas\.|pp_)/.test(k) && !/^atlas\.(rl|rateAsked)$/.test(k);
const APPS=['app.js?v=20261223224553','assets/social.js?v=20261223224553','assets/dropdown.js?v=20261223224553'];
const boot=()=>{ (function next(i){ if(i>=APPS.length) return; const s=document.createElement('script'); s.src=APPS[i]; s.onload=()=>next(i+1); document.body.appendChild(s); })(0); };
let uid=null, timer=null, ready=false;
const snapshot=()=>{ const o={}; for(let i=0;i<localStorage.length;i++){ const k=localStorage.key(i); if(SYNC(k)) o[k]=localStorage.getItem(k); } return o; };
async function push(){ if(!uid) return; const st=snapshot(); if(!st['passport.v2']) return; let P={}; try{ P=JSON.parse(st['passport.v2']||'{}'); }catch(e){}
  const me=(P.users||[]).find(u=>u.id==='jeff')||{};
  const r1=await SB.from('app_state').upsert({user_id:uid,state:st,updated_at:new Date().toISOString()});
  const r2=await SB.from('profiles').upsert({id:uid,display_name:me.name||null,username:st.pp_user||null,avatar:st['atlas.avatar']||null,home_country:me.born||null,color:me.color||null,updated_at:new Date().toISOString()});
  const mine=(P.trips||[]).filter(t=>t.user==='jeff').map(t=>({id:String(t.id),user_id:uid,country:t.country,start_month:t.start?String(t.start):null,weeks:+t.weeks||null,year:t.year?+t.year:null,places:t.places||[],lived:t.lived||null,data:t,updated_at:new Date().toISOString()}));
  const ids=mine.map(t=>t.id);
  if(mine.length) await SB.from('trips').upsert(mine);
  const del=SB.from('trips').delete().eq('user_id',uid); await (ids.length?del.not('id','in','('+ids.map(i=>'"'+i+'"').join(',')+')'):del);
  const err=r1.error||r2.error; if(!r1.error) _rm.call(localStorage,'atlasDirty'); window.ATLAS_LAST_SYNC=err?('error: '+err.message):new Date().toISOString(); }
const SBURL='https://zmisajxjslnntptvtlqz.supabase.co', SBKEY='sb_publishable_Wr83wupk9MrKXt2MuCIUPg_wg3GkTXy'; let tok=null;
SB.auth.onAuthStateChange((e,s)=>{ tok=s&&s.access_token||null; });
// synchronous flush for pagehide / version reload: keepalive fetch survives unload
function flush(){ if(!uid||!tok) return; const st=snapshot(); if(!st['passport.v2']) return;
  try{ fetch(SBURL+'/rest/v1/app_state?on_conflict=user_id',{method:'POST',keepalive:true,headers:{'apikey':SBKEY,'Authorization':'Bearer '+tok,'Content-Type':'application/json','Prefer':'resolution=merge-duplicates,return=minimal'},body:JSON.stringify({user_id:uid,state:st,updated_at:new Date().toISOString()})}).catch(()=>{}); }catch(e){} }
window.ATLAS_FLUSH=()=>{ if(timer){ clearTimeout(timer); timer=null; flush(); } };
const queue=()=>{ if(!uid||!ready) return; _set.call(localStorage,'atlasDirty',String(Date.now())); clearTimeout(timer); timer=setTimeout(push,1200); };
const _set=localStorage.setItem.bind(localStorage), _rm=localStorage.removeItem.bind(localStorage);
Storage.prototype.setItem=function(k,v){ _set.call(this,k,v); if(this===localStorage&&SYNC(k)) queue(); };
Storage.prototype.removeItem=function(k){ _rm.call(this,k); if(this===localStorage&&SYNC(k)) queue(); };
addEventListener('pagehide',()=>window.ATLAS_FLUSH());
addEventListener('visibilitychange',()=>{ if(document.visibilityState==='hidden') window.ATLAS_FLUSH(); });
function clearLocal(){ Object.keys(snapshot()).forEach(k=>_rm(k)); }
// account chip + sign-in sheet
const css=document.createElement('style'); css.textContent='#menu .acctpill{border-radius:999px;box-shadow:none;background:var(--cream2,#f4ecdf)}#menu .acctpill .mic{background:#fff;border-radius:50%}#menu .acctmail{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#menu .mitem.acct{cursor:pointer}#cloudDlg{position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center}#cloudDlg form{background:#fff;color:#111;border-radius:16px;padding:20px;width:min(340px,90vw);font:14px system-ui;display:grid;gap:10px}#cloudDlg input{padding:10px;border:1px solid #ccc;border-radius:10px;font-size:16px}#cloudDlg button{padding:10px;border-radius:10px;border:0;background:#111;color:#fff;font-weight:600}#cloudDlg .alt{background:#eee;color:#111}#cloudMsg{min-height:1em;font-size:12px;color:#a00}';
document.head.appendChild(css);
// account controls live in the left menu (#menuBody), no floating button
const SV=(d)=>'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>';
const IC={user:SV('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>'),out:SV('<path d="M15 4h3a2 2 0 012 2v12a2 2 0 01-2 2h-3M10 17l-5-5 5-5M5 12h11"/>'),in:SV('<path d="M9 4H6a2 2 0 00-2 2v12a2 2 0 002 2h3M14 17l5-5-5-5M19 12H8"/>'),plus:SV('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6 1.5 0 3 .3 4.2.9M19 15v6M16 18h6"/>')};
const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function chip(email){ const row=(a,ic,b,sm)=>'<a class="mitem acct" href="#" data-acct="'+a+'"><span class="mic">'+ic+'</span><span class="mtx2"><b>'+b+'</b>'+(sm?'<small>'+sm+'</small>':'')+'</span></a>';
  const html='<h3 class="mlbl">Account</h3><div class="mlist" id="acctList">'+(email
    ? '<div class="mitem acctpill"><span class="mic">'+IC.user+'</span><span class="mtx2"><small>Signed in as</small><b class="acctmail">'+esc(email)+'</b></span></div>'+row('out',IC.out,'Sign out')
    : row('in',IC.in,'Sign in','Load your saved Atlas')+row('up',IC.plus,'Sign up','Save your travels to any device'))+'</div>';
  const add=()=>{ const mb=document.getElementById('menuBody'); if(!mb||!mb.firstChild||mb.querySelector('#acctList')) return; mb.insertAdjacentHTML('beforeend',html); };
  const mb=document.getElementById('menuBody'); if(mb){ new MutationObserver(add).observe(mb,{childList:true}); add(); }
  document.addEventListener('click',e=>{ const a=e.target.closest&&e.target.closest('[data-acct]'); if(!a) return; e.preventDefault(); const m=a.dataset.acct; m==='out'?signOutAsk():openDlg(m); },true); }
async function signOutAsk(){ if(!confirm('Sign out? Your travels stay saved in your account.')) return; if(timer){ clearTimeout(timer); await push(); } await SB.auth.signOut(); clearLocal(); location.reload(); }
function openDlg(mode){ const d=document.createElement('div'); d.id='cloudDlg'; d.innerHTML='<form><b style="font-size:17px">'+(mode==='in'?'Sign in to Atlas':'Save your Atlas')+'</b><span>Create an account so your travels are saved and follow you to any device.</span><input id="ce" type="email" placeholder="Email" required autocomplete="email"><input id="cp" type="password" placeholder="Password (6+ characters)" minlength="6" required autocomplete="current-password"><div id="cloudMsg"></div><button type="submit" data-m="up">Create account</button><button type="button" class="alt" data-m="in">I have an account: sign in</button><button type="button" class="alt" data-m="x">Not now</button></form>';
  document.body.appendChild(d); const f=d.querySelector('form'), msg=d.querySelector('#cloudMsg');
  const go=async m=>{ if(m==='x') return d.remove(); const email=f.ce.value.trim(), password=f.cp.value; if(!email||password.length<6){ msg.textContent='Enter an email and a 6+ character password'; return; } msg.style.color='#555'; msg.textContent='Working…';
    const r=m==='up'?await SB.auth.signUp({email,password}):await SB.auth.signInWithPassword({email,password});
    if(r.error){ msg.style.color='#a00'; msg.textContent=r.error.message; return; }
    if(!r.data.session){ msg.style.color='#060'; msg.textContent='Check your email to confirm, then sign in.'; return; }
    const had=await SB.from('app_state').select('user_id').eq('user_id',r.data.user.id).maybeSingle();
    uid=r.data.user.id; ready=true; if(!had.data) await push(); else { clearLocal(); } location.reload(); };
  if(mode==='in'){ const bs=f.querySelectorAll('button'); bs[0].textContent='Sign in'; bs[0].dataset.m='in'; bs[1].textContent='New here? Create account'; bs[1].dataset.m='up'; }
  f.onsubmit=e=>{ e.preventDefault(); go(f.querySelector('button[type=submit]').dataset.m); }; f.querySelectorAll('button[type=button]').forEach(b=>b.onclick=()=>go(b.dataset.m)); }
(async()=>{ let email=null;
  try{ const {data:{session}}=await SB.auth.getSession();
    if(session){ uid=session.user.id; email=session.user.email; tok=session.access_token; const {data,error}=await SB.from('app_state').select('state,updated_at').eq('user_id',uid).maybeSingle();
      const dirty=+localStorage.getItem('atlasDirty')||0, localNewer=dirty&&data&&localStorage.getItem('passport.v2')&&dirty>Date.parse(data.updated_at||0);
      if(!error){ if(localNewer){ ready=true; queue(); } else if(data&&data.state){ clearLocal(); Object.entries(data.state).forEach(([k,v])=>_set(k,v)); } ready=true; if(!data) queue(); } } }catch(e){ console.warn('cloud',e); }
  const start=()=>{ chip(email); boot(); }; document.readyState==='loading'?document.addEventListener('DOMContentLoaded',start):start(); })();
})();
