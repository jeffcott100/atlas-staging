// Atlas cloud: Supabase auth + persistence. Signed out = local demo. Signed in = your data loads from and saves to Supabase.
(function(){
const SB=window.supabase.createClient('https://zmisajxjslnntptvtlqz.supabase.co','sb_publishable_Wr83wupk9MrKXt2MuCIUPg_wg3GkTXy');
window.ATLAS_SB=SB;
const SYNC=k=>/^(passport\.v2|atlas\.|pp_)/.test(k) && !/^atlas\.(rl|rateAsked)$/.test(k);
const APPS=['app.js?v=20261223192102','assets/social.js?v=20261223195418','assets/dropdown.js?v=20261223195418'];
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
  const err=r1.error||r2.error; window.ATLAS_LAST_SYNC=err?('error: '+err.message):new Date().toISOString(); }
const queue=()=>{ if(!uid||!ready) return; clearTimeout(timer); timer=setTimeout(push,1200); };
const _set=localStorage.setItem.bind(localStorage), _rm=localStorage.removeItem.bind(localStorage);
Storage.prototype.setItem=function(k,v){ _set.call(this,k,v); if(this===localStorage&&SYNC(k)) queue(); };
Storage.prototype.removeItem=function(k){ _rm.call(this,k); if(this===localStorage&&SYNC(k)) queue(); };
addEventListener('pagehide',()=>{ if(timer){ clearTimeout(timer); push(); } });
function clearLocal(){ Object.keys(snapshot()).forEach(k=>_rm(k)); }
// account chip + sign-in sheet
const css=document.createElement('style'); css.textContent='#cloudChip{position:fixed;left:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:9999;font:600 12px system-ui;background:#111;color:#fff;border:0;border-radius:999px;padding:8px 12px;opacity:.85}#cloudDlg{position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center}#cloudDlg form{background:#fff;color:#111;border-radius:16px;padding:20px;width:min(340px,90vw);font:14px system-ui;display:grid;gap:10px}#cloudDlg input{padding:10px;border:1px solid #ccc;border-radius:10px;font-size:16px}#cloudDlg button{padding:10px;border-radius:10px;border:0;background:#111;color:#fff;font-weight:600}#cloudDlg .alt{background:#eee;color:#111}#cloudMsg{min-height:1em;font-size:12px;color:#a00}';
document.head.appendChild(css);
function chip(email){ let b=document.getElementById('cloudChip'); if(!b){ b=document.createElement('button'); b.id='cloudChip'; document.body.appendChild(b); }
  b.textContent=email?('☁ '+email.split('@')[0]):'Sign in to save'; b.onclick=email?signOutAsk:openDlg; }
async function signOutAsk(){ if(!confirm('Sign out? Your travels stay saved in your account.')) return; if(timer){ clearTimeout(timer); await push(); } await SB.auth.signOut(); clearLocal(); location.reload(); }
function openDlg(){ const d=document.createElement('div'); d.id='cloudDlg'; d.innerHTML='<form><b style="font-size:17px">Save your Atlas</b><span>Create an account so your travels are saved and follow you to any device.</span><input id="ce" type="email" placeholder="Email" required autocomplete="email"><input id="cp" type="password" placeholder="Password (6+ characters)" minlength="6" required autocomplete="current-password"><div id="cloudMsg"></div><button type="submit" data-m="up">Create account</button><button type="button" class="alt" data-m="in">I have an account: sign in</button><button type="button" class="alt" data-m="x">Not now</button></form>';
  document.body.appendChild(d); const f=d.querySelector('form'), msg=d.querySelector('#cloudMsg');
  const go=async m=>{ if(m==='x') return d.remove(); const email=f.ce.value.trim(), password=f.cp.value; if(!email||password.length<6){ msg.textContent='Enter an email and a 6+ character password'; return; } msg.style.color='#555'; msg.textContent='Working…';
    const r=m==='up'?await SB.auth.signUp({email,password}):await SB.auth.signInWithPassword({email,password});
    if(r.error){ msg.style.color='#a00'; msg.textContent=r.error.message; return; }
    if(!r.data.session){ msg.style.color='#060'; msg.textContent='Check your email to confirm, then sign in.'; return; }
    const had=await SB.from('app_state').select('user_id').eq('user_id',r.data.user.id).maybeSingle();
    uid=r.data.user.id; ready=true; if(!had.data) await push(); else { clearLocal(); } location.reload(); };
  f.onsubmit=e=>{ e.preventDefault(); go('up'); }; f.querySelectorAll('button[type=button]').forEach(b=>b.onclick=()=>go(b.dataset.m)); }
(async()=>{ let email=null;
  try{ const {data:{session}}=await SB.auth.getSession();
    if(session){ uid=session.user.id; email=session.user.email; const {data,error}=await SB.from('app_state').select('state').eq('user_id',uid).maybeSingle();
      if(!error){ if(data&&data.state){ clearLocal(); Object.entries(data.state).forEach(([k,v])=>_set(k,v)); } ready=true; if(!data) queue(); } } }catch(e){ console.warn('cloud',e); }
  const start=()=>{ chip(email); boot(); }; document.readyState==='loading'?document.addEventListener('DOMContentLoaded',start):start(); })();
})();
