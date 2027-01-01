// Atlas cloud: Supabase auth + persistence. Signed out = local demo. Signed in = your data loads from and saves to Supabase.
(function(){
const FROM_CONFIRM=/[?&]welcome=1/.test(location.search)||/type=signup/.test(location.hash); // arrived from the signup confirmation email: never adopt leftover local/demo data
// ---- password reset link: ?reset=1 plus the tokens or error Supabase adds. Read and removed from the URL before the main client exists, so the recovery session never signs anyone in on its own ----
const RKEY='atlasRecovery', RESET=(()=>{ const q=new URLSearchParams(location.search), h=new URLSearchParams(location.hash.replace(/^#/,'')), mine=q.get('reset')==='1';
  const err=h.get('error_code')||h.get('error')||q.get('error_code')||q.get('error'), at=h.get('access_token'), rt=h.get('refresh_token');
  let t=null; if(at&&rt&&h.get('type')==='recovery') t={access_token:at,refresh_token:rt};
  if(!t&&!mine){ try{ sessionStorage.removeItem(RKEY); }catch(e){} return null; }
  try{ if(t) sessionStorage.setItem(RKEY,JSON.stringify(t)); else if(err) sessionStorage.removeItem(RKEY); else t=JSON.parse(sessionStorage.getItem(RKEY)); }catch(e){}
  history.replaceState(null,'',location.pathname+'?reset=1'); return {t}; })();
const SB=window.supabase.createClient('https://zmisajxjslnntptvtlqz.supabase.co','sb_publishable_Wr83wupk9MrKXt2MuCIUPg_wg3GkTXy');
window.ATLAS_SB=SB;
const TABKEYS=['atlas.rl','atlas.detNudge','atlasRecovery']; // belong to one tab (sessionStorage), never saved to the account
const SYNC=k=>/^(passport\.v2|atlas\.|pp_)/.test(k) && !TABKEYS.includes(k) && k!=='atlas.rateAsked';
const APPS=['app.js?v=20270101015028','assets/social.js?v=20270101015028','assets/dropdown.js?v=20270101015028'];
const boot=()=>{ (function next(i){ if(i>=APPS.length) return; const s=document.createElement('script'); s.src=APPS[i]; s.onload=()=>next(i+1); document.body.appendChild(s); })(0); };
let uid=null, timer=null, ready=false;
const snapshot=()=>{ const o={}; for(let i=0;i<localStorage.length;i++){ const k=localStorage.key(i); if(SYNC(k)) o[k]=_get(k); } return o; };
// ---- several devices ----
// localStorage holds this browser's data. atlasBase holds what it last had in common with the server: {u: account, rev: the server row's updated_at, base: that state, tried: a save whose answer never came}.
// A save only goes through if the server row is still the one we know. If another device saved in between, the two are merged (merge.js) and the result is saved.
const AM=window.ATLAS_MERGE, DKEY='atlasDirty', at=v=>Date.parse(v)||0; let sent=[], behind=false; // behind: the open page has not picked up merged data yet
const getMeta=()=>{ try{ const m=JSON.parse(_get('atlasBase')); return m&&m.u===uid?m:null; }catch(e){ return null; } }, setMeta=m=>{ try{ _set('atlasBase',JSON.stringify({...m,u:uid})); }catch(e){ _rm('atlasBase'); } };
const mine=()=>{ const o=_get('atlasOwner'); return (!o||o===uid)&&!_get('atlasGuest')&&!!_get('passport.v2'); }; // another tab may have signed out or switched account
const tried=(t,L)=>{ sent=[...sent.slice(-3),{rev:t,base:L}]; const m=getMeta(); if(m) setMeta({...m,tried:sent[sent.length-1]}); };
const row=()=>SB.from('app_state').select('state,updated_at').eq('user_id',uid).maybeSingle();
function absorb(d){ const m=getMeta(), L=snapshot(), hit=[...sent,...(m&&m.tried?[m.tried]:[])].find(x=>at(x.rev)===at(d.updated_at)), base=hit?hit.base:m&&m.base, lw=(+_get(DKEY)||0)>=at(d.updated_at); const R=Object.fromEntries(Object.entries(d.state).filter(([k])=>SYNC(k)));
  const M=!base&&!_get(DKEY)?R:AM.state(base||{},L,R,lw); let ch=false; new Set([...Object.keys(L),...Object.keys(M)]).forEach(k=>{ if(M[k]===L[k]) return; ch=true; M[k]===undefined?_rm(k):_set(k,M[k]); });
  sent=[]; setMeta({rev:d.updated_at,base:R}); if(ch){ behind=true; adopt(); } if(AM.same(M,R)) _rm(DKEY); else if(!_get(DKEY)) _set(DKEY,String(Date.now())); }
// The open page takes over merged data when nobody is in the middle of editing on it; until then setItem below merges whatever it saves
const adopt=()=>{ if(behind&&uid&&mine()&&window.ATLAS_ADOPT){ const old=seen[PV]; delete seen[PV]; let ok=false; try{ ok=ATLAS_ADOPT(); }catch(e){ console.warn('adopt',e); } if(ok) behind=false; else if(old!==undefined) seen[PV]=old; } };
async function mirror(st){ let P={}; try{ P=JSON.parse(st['passport.v2']||'{}'); }catch(e){}
  const me=(P.users||[]).find(u=>u.id==='jeff')||{};
  const r2=await SB.from('profiles').upsert({id:uid,display_name:me.name||null,username:st.pp_user||null,avatar:st['atlas.avatar']||null,home_country:me.born||null,color:me.color||null,updated_at:new Date().toISOString()});
  const mine=(P.trips||[]).filter(t=>t.user==='jeff').map(t=>({id:String(t.id),user_id:uid,country:t.country,start_month:t.start?String(t.start):null,weeks:+t.weeks||null,year:t.year?+t.year:null,places:t.places||[],lived:t.lived||null,data:t,updated_at:new Date().toISOString()}));
  const ids=mine.map(t=>t.id);
  if(mine.length) await SB.from('trips').upsert(mine);
  const del=SB.from('trips').delete().eq('user_id',uid); await (ids.length?del.not('id','in','('+ids.map(i=>'"'+i+'"').join(',')+')'):del); return r2.error; }
const synced=e=>{ window.ATLAS_LAST_SYNC=e?('error: '+(e.message||e)):new Date().toISOString(); };
async function push1(){ const me=uid; if(!uid||!ready||!mine()) return; try{
  for(let i=0;i<6;i++){ const L=snapshot(), was=_get(DKEY), m=getMeta(), t=new Date().toISOString(), saved=()=>{ if(_get(DKEY)===was) _rm(DKEY); /* an edit made while this was saving is still unsaved */ };
    if(m&&m.rev&&!m.tried&&!sent.length&&AM.same(L,m.base)){ /* with a save still unanswered, the server may not match the base: ask it */ saved(); return synced(); }
    if(!m||!m.rev){ const g=await row(); if(uid!==me) return; if(g.error) return synced(g.error); if(g.data){ absorb(g.data); continue; }
      const a=await SB.from('app_state').insert({user_id:uid,state:L,updated_at:t}).select('updated_at'); if(uid!==me) return; if(a.error&&a.error.code==='23505') continue; if(a.error) return synced(a.error);
      sent=[]; setMeta({rev:a.data[0].updated_at,base:L}); saved(); return synced(await mirror(L)); }
    tried(t,L); const a=await SB.from('app_state').update({state:L,updated_at:t}).eq('user_id',uid).eq('updated_at',m.rev).select('updated_at'); if(uid!==me) return; if(a.error) return synced(a.error);
    if(a.data.length){ sent=[]; setMeta({rev:a.data[0].updated_at,base:L}); saved(); return synced(await mirror(L)); }
    const g=await row(); if(uid!==me) return; if(g.error) return synced(g.error); if(!g.data) return synced('no saved row'); absorb(g.data); } // someone else saved first: merge, then try again
  synced('busy'); }catch(x){ synced(x); } }
let chain=Promise.resolve(); const push=()=>chain=chain.then(push1), sync=()=>chain=chain.then(sync1);
// Back on this screen, or back online: take the newest, then save what is still unsaved here
async function sync1(){ const me=uid; if(!uid||!ready) return; if(!mine()){ location.reload(); return; } try{
  const h=await SB.from('app_state').select('updated_at').eq('user_id',uid).maybeSingle(); if(uid!==me||h.error||!h.data||!mine()) return; const m=getMeta();
  if(!m||at(h.data.updated_at)!==at(m.rev)){ const g=await row(); if(uid!==me||g.error||!g.data||!mine()) return; absorb(g.data); }
  if(_get(DKEY)&&!timer) await push1(); adopt(); }catch(e){ console.warn('sync',e); } }
let syncAt=0; const wake=()=>{ if(document.visibilityState!=='visible'||Date.now()-syncAt<1500) return; syncAt=Date.now(); sync(); };
addEventListener('focus',wake); addEventListener('pageshow',wake); addEventListener('visibilitychange',wake); addEventListener('online',()=>{ syncAt=0; wake(); }); setInterval(wake,60000); addEventListener('hashchange',()=>setTimeout(adopt,0)); setInterval(adopt,3000);
addEventListener('storage',e=>{ if(uid&&ready&&e.storageArea===localStorage&&e.key&&SYNC(e.key)&&mine()){ behind=true; setTimeout(adopt,150); } }); // another tab of this browser saved
const SBURL='https://zmisajxjslnntptvtlqz.supabase.co', SBKEY='sb_publishable_Wr83wupk9MrKXt2MuCIUPg_wg3GkTXy'; let tok=null;
SB.auth.onAuthStateChange((e,s)=>{ tok=s&&s.access_token||null; });
// synchronous flush for pagehide / version reload: keepalive fetch survives unload
function flush(){ if(!uid||!tok||!mine()) return; const m=getMeta(); if(!m||!m.rev) return; const L=snapshot(), t=new Date().toISOString(), body=JSON.stringify({state:L,updated_at:t}); tried(t,L); // same rule as push1: only if nobody saved in between. The unsaved mark stays, so the next look at the server settles it
  try{ fetch(SBURL+'/rest/v1/app_state?user_id=eq.'+uid+'&updated_at=eq.'+encodeURIComponent(m.rev),{method:'PATCH',keepalive:body.length<60000,headers:{'apikey':SBKEY,'Authorization':'Bearer '+tok,'Content-Type':'application/json','Prefer':'return=minimal'},body}).catch(()=>{}); }catch(e){} }
window.ATLAS_FLUSH=()=>{ if(timer){ clearTimeout(timer); timer=null; flush(); } };
const queue=()=>{ if(!uid||!ready) return; _set('atlasDirty',String(Date.now())); clearTimeout(timer); timer=setTimeout(push,1200); };
// _set/_rm always write to localStorage, without syncing. The overrides keep whichever store they were called on: sessionStorage stays in sessionStorage.
const RAWGET=Storage.prototype.getItem, RAWSET=Storage.prototype.setItem, RAWRM=Storage.prototype.removeItem, _set=(k,v)=>RAWSET.call(localStorage,k,v), _rm=k=>RAWRM.call(localStorage,k), _get=k=>RAWGET.call(localStorage,k);
TABKEYS.forEach(k=>{ try{ _rm(k); }catch(e){} }); // left in localStorage by older builds
// seen: what this page last read or wrote per key. If the stored value moved on since (another device or tab), a save from this page is merged into it instead of replacing it.
const PV='passport.v2', seen={};
Storage.prototype.getItem=function(k){ const v=RAWGET.call(this,k); if(this===localStorage&&SYNC(k)&&!(k===PV&&k in seen)) seen[k]=v; return v; }; // the travels live in the page's memory: only adopt() moves them on
Storage.prototype.setItem=function(k,v){ if(this!==localStorage||!SYNC(k)) return RAWSET.call(this,k,v); v=String(v); const cur=_get(k); let w=v; if(uid&&ready&&k in seen&&cur!==null&&cur!==seen[k]){ try{ w=AM.value(k,seen[k]===null?undefined:seen[k],v,cur,true); }catch(e){ console.warn('merge',e); } }
  RAWSET.call(this,k,w); seen[k]=v; if(w!==v) behind=true; queue(); };
Storage.prototype.removeItem=function(k){ RAWRM.call(this,k); if(this===localStorage) delete seen[k]; if(this===localStorage&&SYNC(k)) queue(); };
addEventListener('pagehide',()=>window.ATLAS_FLUSH());
addEventListener('visibilitychange',()=>{ if(document.visibilityState==='hidden') window.ATLAS_FLUSH(); });
// ---- invite groups: the code waits here through sign-up, email confirmation or sign-in, then join_group() checks it on the server ----
const IKEY='atlasInvite', NOCODE=/^(fresh|demo)?$/;
const URLCODE=(()=>{ const c=(new URLSearchParams(location.search).get('invite')||'').trim().slice(0,64); return NOCODE.test(c)?'':c; })();
const keepInvite=c=>_set(IKEY,JSON.stringify({c,t:Date.now()}));
const invite=()=>{ try{ const v=JSON.parse(localStorage.getItem(IKEY)); if(v&&v.c&&Date.now()-v.t<7*864e5) return v.c; }catch(e){} return ''; };
let notice=null; // what to tell the person once the app is up
async function joinPending(user){ const meta=(user.user_metadata||{}).invite, code=invite()||(typeof meta==='string'?meta:''); if(!code) return;
  const {data,error}=await SB.rpc('join_group',{p_code:code}); if(error||!data) { console.warn('join',error); return; } // offline or server trouble: keep the code and try again next time
  _rm(IKEY); if(meta) SB.auth.updateUser({data:{invite:null}}).catch(()=>{});
  notice=data.ok?{ok:'You’re in '+data.name}:data.reason==='full'?{h:'This group is full',p:esc(data.name)+' already has as many people as a group can hold.'}:data.reason==='rate'?{h:'Too many tries',p:'Wait an hour, then open your invite link again.'}:{h:'This invite link doesn’t work',p:'It may have been switched off or copied incompletely. Ask your friend for a new link.'}; }
function showNotice(){ const n=notice; notice=null; if(!n) return; if(n.h){ const d=resetPage(n.h,n.p+' Your own map still works.','<div class="ivstack"><button type="button" class="btn ivsub">Continue to Atlas</button></div>'); d.querySelector('.ivsub').onclick=()=>d.remove(); return; }
  let i=0; const t=setInterval(()=>{ const l=document.getElementById('loading'); if(++i>60) clearInterval(t); if(window.MK&&(!l||!l.offsetParent||getComputedStyle(l).opacity==='0')){ clearInterval(t); MK.toast(n.ok); } },250); }
// Other members' data is written by other people: keep only the expected shapes, and no markup
const txt=(v,n=120)=>typeof v==='string'?v.replace(/[<>"`]/g,'').slice(0,n):'', num=v=>Number.isFinite(+v)?+v:0, obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{}, arr=v=>Array.isArray(v)?v:[], pick=(o,re,f)=>Object.fromEntries(Object.entries(obj(o)).filter(([k])=>re.test(k)&&!/[<>"`]/.test(k)).map(([k,v])=>[k,f(v)]));
const person=r=>{ const d=obj(r.data); return { id:r.user_id, name:txt(d.name,40).trim()||'Explorer', color:/^#[0-9a-f]{6}$/i.test(d.color)?d.color:'#1e88e5', avatar:/^[a-z0-9]{1,20}$/i.test(d.avatar)?d.avatar:'',
  ...(/^[A-Z]{3}$/.test(d.born)?{born:d.born}:{}), ...(d.bornTerr?{bornTerr:txt(d.bornTerr)}:{}), bio:txt(d.bio,35),
  extra:pick(d.extra,/^[A-Z]{3}\|[a-z]{2,4}$/,v=>arr(v).map(x=>txt(x)).filter(Boolean)), cgeo:Object.fromEntries(Object.entries(pick(d.cgeo,/^[A-Z]{3}\|/,v=>arr(v).slice(0,2).map(num))).filter(([,v])=>v.length===2)), ratings:pick(d.ratings,/^[A-Z]{2,3}\|/,v=>txt(v,20)),
  trips:arr(d.trips).filter(t=>t&&/^[A-Z]{2,3}$/.test(t.country)).map((t,i)=>{ const o={id:'m'+i+'-'+txt(String(t.id||''),40).replace(/[^\w-]/g,''), country:t.country, start:/^\d{4}(-\d\d){0,2}$/.test(t.start)?t.start:'', weeks:num(t.weeks), places:arr(t.places).map(x=>txt(x)).filter(Boolean)};
    if(/^\d{4}(-\d\d){0,2}$/.test(t.end)) o.end=t.end; ['year','ord','lived','n'].forEach(k=>{ if(num(t[k])) o[k]=num(t[k]); }); ['current','still','bornSpan','outL'].forEach(k=>{ if(t[k]) o[k]=1; }); ['city','terr'].forEach(k=>{ if(t[k]) o[k]=txt(t[k]); }); return o; }) }; };
let peopleAt=0, peopleSig='', stale=false;
async function loadPeople(){ const [g,m]=await Promise.all([SB.rpc('my_groups'),SB.from('member_state').select('user_id,data').neq('user_id',uid).order('user_id')]); if(g.error||m.error) throw g.error||m.error;
  peopleAt=Date.now(); const sig=JSON.stringify([g.data,m.data]); if(sig===peopleSig) return false; peopleSig=sig;
  window.ATLAS_GROUPS=(g.data||[]).map(x=>({id:x.id,name:txt(x.name,40),code:x.code||'',members:(x.members||[]).map(i=>i===uid?'jeff':i)})); window.ATLAS_PEOPLE=(m.data||[]).map(person); return true; }
// Friends' new travels show up without a reload, on the map and in Ranks only, so nothing changes under someone who is editing
const showPeople=()=>{ if(stale&&window.ATLAS_PEOPLE_CHANGED&&/^(#\/?|#\/leaderboard)?$/.test(location.hash)){ stale=false; ATLAS_PEOPLE_CHANGED(); } };
const freshen=async()=>{ if(!uid||!ready||document.visibilityState!=='visible'||Date.now()-peopleAt<60000) return; try{ if(await loadPeople()) stale=true; }catch(e){} showPeople(); };
addEventListener('visibilitychange',freshen); addEventListener('hashchange',()=>setTimeout(showPeople,0)); setInterval(freshen,60000);
window.ATLAS_UID=()=>uid;
// chat: someone wrote who joined after this page loaded
window.ATLAS_PEOPLE_RELOAD=async()=>{ try{ if(await loadPeople()&&window.ATLAS_PEOPLE_CHANGED) ATLAS_PEOPLE_CHANGED(); }catch(e){} };
// Start a group: the server makes it, adds me, and makes its invite link. Everyone else joins by opening that link.
window.ATLAS_NEW_GROUP=async name=>{ let r; try{ r=await SB.rpc('create_group',{p_name:name}); }catch(x){ r={error:{},status:0}; }
  if(r.error) return {err:!r.status?'Could not connect. Check your connection, then try again.':trouble({...r.error,status:r.status})};
  const d=r.data||{}; if(!d.ok) return {err:d.reason==='limit'?'You’ve created as many groups as one person can.':'Use a name with 1 to 40 characters.'};
  window.ATLAS_GROUPS=[...(window.ATLAS_GROUPS||[]),{id:d.id,name:txt(d.name,40),code:d.code,members:['jeff']}]; try{ await loadPeople(); }catch(e){ console.warn('members',e); } return {id:d.id,name:txt(d.name,40)}; };
function clearLocal(){ Object.keys(snapshot()).forEach(k=>_rm(k)); }

// ---- invite flow: ?invite=<anything> always starts clean: landing -> signup -> onboarding -> map with the demo group ----
const HOME=location.origin+location.pathname;
const FRESH=name=>{ const users=JSON.parse(JSON.stringify(window.SEED_USERS)); const me=users.find(u=>u.id==='jeff'); if(me){ me.name=name||'You'; delete me.born; delete me.avatar; }
  const trips=window.SEED_TRIPS.map((t,i)=>({id:'s'+i,user:t[0],country:t[1],start:t[2],weeks:t[3],places:t[4],...(t[5]&&t[5].lived?{lived:t[5].lived}:{})})).filter(t=>t.user!=='jeff');
  return JSON.stringify({users,trips,pal:4,lv:1}); };
const wipeAll=()=>{ Object.keys(localStorage).filter(k=>k!==IKEY&&/^(sb-|passport\.|atlas|pp_)/.test(k)).forEach(k=>_rm(k)); try{ sessionStorage.clear(); }catch(e){} };
// ---- signed out on a device that was signed in: an empty map, never the last account's travels or the demo friends ----
const ownTrips=()=>{ try{ return JSON.parse(_get('passport.v2')).trips.some(t=>t.user==='jeff'); }catch(e){ return false; } };
const PARK='atlasParked:'; // edits that never reached the server wait here for the same account to come back
function guest(){ if(!localStorage.getItem('atlasGuest')){ const o=localStorage.getItem('atlasOwner'), t=+localStorage.getItem('atlasDirty')||0; if(o&&t) _set(PARK+o,JSON.stringify({t,s:snapshot()})); else _rm('atlasBase');
    clearLocal(); _rm('atlasDirty'); _set('atlasGuest','1'); _set('atlas.onb','1'); _set('atlas.tourSeen','1'); history.replaceState(null,'',HOME+'#/'); _set('passport.v2',JSON.stringify({users:[{id:'jeff',name:'You',color:'#f08a7e'}],trips:[],pal:4,lv:1})); }
  if(!ownTrips()) openDlg('in'); }
function unpark(id){ try{ const p=JSON.parse(localStorage.getItem(PARK+id)); if(!p) return; clearLocal(); Object.entries(p.s).forEach(([k,v])=>_set(k,v)); _set('atlasDirty',String(p.t)); _rm(PARK+id); }catch(e){} }
function ivShell(){ let d=document.getElementById('invite'); if(d) return d;
  const st=document.createElement('style'); st.textContent='#invite{position:fixed;inset:0;z-index:10001;background:var(--bg);color:var(--ink);display:flex;padding:16px;box-sizing:border-box;font:700 15px/1.4 Nunito,sans-serif;overflow:auto}#invite .ivc{box-sizing:border-box;width:min(380px,100%);margin:auto;text-align:center;padding:8px 0}@media(min-width:700px){#invite{background:var(--cream2,#f4ecdf)}#invite .ivc{width:420px;background:var(--bg);border-radius:24px;padding:30px 28px 22px;box-shadow:0 14px 40px rgba(60,45,25,.14)}}#invite h1{font:600 24px/1.15 Fredoka,sans-serif;letter-spacing:0;margin:18px 0 8px;text-wrap:balance;overflow-wrap:break-word}#invite p{margin:0 0 18px;color:var(--soft);text-wrap:pretty}#invite p b{color:var(--ink);overflow-wrap:anywhere}#invite .ivavs{display:flex;justify-content:center;margin:16px 0 0;padding-left:10px}#invite .ivav{width:46px;height:46px;border-radius:50%;border:3px solid var(--bg);margin-left:-10px;display:inline-flex;align-items:center;justify-content:center;color:#fff;font-weight:800;overflow:hidden}#invite .ivav img{width:100%;height:100%;object-fit:cover}#invite form,#invite .ivstack{display:grid;gap:12px;text-align:left}#invite input{box-sizing:border-box;width:100%;padding:13px 14px;border:2px solid var(--line);border-radius:14px;background:#fff;color:var(--ink);font:700 16px Nunito,sans-serif}#invite input:focus{outline:none;border-color:var(--jeff)}#invite .ivpw{position:relative}#invite .ivpw input{padding-right:52px}#invite .ivEye{position:absolute;right:4px;top:50%;transform:translateY(-50%);width:44px;height:44px;padding:0;border:0;background:none;color:#6f6976;display:flex;align-items:center;justify-content:center;cursor:pointer}#invite .btn{margin:0;cursor:pointer}#invite .ivalt{border:0;background:none;color:var(--soft);font:800 15px Nunito,sans-serif;padding:8px;min-height:44px;cursor:pointer}#invite .ivlink{border:0;background:none;padding:0;justify-self:end;color:var(--soft);font:800 14px/1.4 Nunito,sans-serif;text-decoration:underline;cursor:pointer}#invite .ivmsg{font-size:14px;color:#a00}#invite .ivmsg:empty{display:none}#invite .ivpriv{display:inline-block;margin-top:10px;padding:8px 10px;color:var(--soft);font-size:14px;font-weight:800}';
  document.head.appendChild(st); d=document.createElement('div'); d.id='invite'; document.body.appendChild(d); return d; }
function inviteScreen(first){ const F=(window.SEED_USERS||[]).filter(u=>u.id!=='jeff').slice(0,5), inv=!!invite(); // a signed-out visitor with a working code is told the group's name (invite_group_name), never who or how many are in it
  const gname=inv?Promise.race([SB.rpc('invite_group_name',{p_code:invite()}).then(r=>!r.error&&typeof r.data==='string'&&r.data.trim()||'',()=>''),new Promise(r=>setTimeout(r,1500,''))]):null; // slow, failed or unknown: the general heading stays
  const av=u=>'<span class="ivav" style="background:'+u.color+'">'+(u.avatar?'<img src="assets/avatars/'+u.avatar+(/^p\d/.test(u.avatar)?'.webp':'.svg')+'" alt="">':esc(u.name[0]))+'</span>';
  const d=ivShell();
  const land=()=>{ d.innerHTML='<div class="ivc"><div class="logo" role="img" aria-label="Atlas"><span aria-hidden="true">Atl<svg class="la"><use href="#lgA"/></svg>s</span></div><div class="ivavs">'+F.map(av).join('')+'</div><h1>'+(inv?'You’re invited to explore together':'Explore the world with friends')+'</h1><p>'+(inv?'Join your friends’ group on Atlas and add your travels to the map!':'Create your account and map everywhere you’ve been.')+'</p><div class="ivstack"><button type="button" class="btn" id="ivJoin">'+(inv?'Join the group':'Get started')+'</button><button type="button" class="btn ghost" id="ivIn">I already have an account</button></div><a class="ivpriv" href="privacy.html">Privacy</a></div>';
    d.querySelector('#ivJoin').onclick=()=>form('up'); d.querySelector('#ivIn').onclick=()=>form('in');
    if(gname){ const h=d.querySelector('h1'); h.style.visibility='hidden'; gname.then(n=>{ if(n) h.textContent='You’re invited to '+n; h.style.visibility=''; }); } }; // held back until the name is known, so the text never changes in view
  const form=mode=>{ d.innerHTML='<div class="ivc"><div class="logo" role="img" aria-label="Atlas"><span aria-hidden="true">Atl<svg class="la"><use href="#lgA"/></svg>s</span></div><h1>'+(mode==='up'?'Create your account':'Welcome back')+'</h1><p>'+(inv?(mode==='up'?'Joining your friends’ group':'Sign in to join the group'):mode==='up'?'Your travels are saved to your account':'Sign in to your Atlas')+'</p><form>'+(mode==='up'?'<input id="ivName" placeholder="First name" required autocomplete="given-name">':'')+'<input id="ivEmail" type="email" placeholder="Email" required autocomplete="email"><div class="ivpw"><input id="ivPw" type="password" placeholder="Password (6+ characters)" minlength="6" required autocomplete="'+(mode==='up'?'new':'current')+'-password">'+EYE+'</div>'+(mode==='in'?'<button type="button" class="ivlink ivForgot">Forgot password?</button>':'')+'<div class="ivmsg"></div><button type="submit" class="btn ivsub">'+(mode==='up'?'Sign up':'Sign in')+'</button><button type="button" class="ivalt">‹ Back</button></form><a class="ivpriv" href="privacy.html" target="_blank" rel="noopener">Privacy</a></div>';
    const f=d.querySelector('form'), msg=d.querySelector('.ivmsg'); f.querySelector('.ivalt').onclick=land; eyes(f); const fg=f.querySelector('.ivForgot'); if(fg) fg.onclick=()=>resetAsk(f.ivEmail.value.trim(),()=>form('in'));
    f.onsubmit=async e=>{ e.preventDefault(); const name=mode==='up'?f.ivName.value.trim():'', email=f.ivEmail.value.trim(), password=f.ivPw.value; msg.style.color='#555'; msg.textContent='Working…';
      const r=mode==='up'?await SB.auth.signUp({email,password,options:{emailRedirectTo:HOME+'?welcome=1'+(invite()?'&invite='+encodeURIComponent(invite()):''),data:{name,...(invite()?{invite:invite()}:{})}}}):await SB.auth.signInWithPassword({email,password});
      if(r.error){ msg.style.color='#a00'; msg.textContent=r.error.message; return; }
      if(!r.data.session){ d.innerHTML='<div class="ivc"><div class="logo" role="img" aria-label="Atlas"><span aria-hidden="true">Atl<svg class="la"><use href="#lgA"/></svg>s</span></div><h1>Check your email</h1><p>We sent a confirmation link to <b>'+esc(email)+'</b>. You’ll be redirected to set up your map!</p></div>'; return; }
      uid=r.data.user.id; tok=r.data.session.access_token; const had=await SB.from('app_state').select('user_id').eq('user_id',uid).maybeSingle();
      if(!had.data){ _set('atlasOwner',uid); _rm('atlasGuest'); _set('passport.v2',FRESH(name)); ready=true; await push(); } location.replace(HOME+(had.data?'#/':'#/start/color')); location.reload(); }; };
  first==='in'?form('in'):land(); }
// ---- forgot password: ask for a link, then choose a new password from the email link ----
const EYE='<button type="button" class="ivEye" aria-label="Show password"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg></button>';
const eyes=f=>f.querySelectorAll('.ivEye').forEach(ey=>ey.onclick=()=>{ const i=ey.parentNode.querySelector('input'), sh=i.type==='password'; i.type=sh?'text':'password'; ey.setAttribute('aria-label',sh?'Hide password':'Show password'); });
const LOGO='<div class="logo" role="img" aria-label="Atlas"><span aria-hidden="true">Atl<svg class="la"><use href="#lgA"/></svg>s</span></div>';
const resetPage=(h,p,rest)=>{ const d=ivShell(); d.innerHTML='<div class="ivc ivrs">'+LOGO+'<h1>'+h+'</h1><p>'+p+'</p>'+rest+'</div>'; return d; };
const goHome=()=>{ try{ sessionStorage.removeItem(RKEY); }catch(e){} location.replace(HOME+'#/'); };
const offline=e=>!e.status&&(e.name==='AuthRetryableFetchError'||/fetch|network/i.test(e.message||'')); // a server error carries a status
const limited=e=>e.status===429||/rate_limit/.test(e.code||'');
function resetAsk(email,back){ const d=resetPage('Reset your password','Enter your email and we’ll send you a link to choose a new password.','<form novalidate><input id="ivEmail" type="email" placeholder="Email" aria-label="Email" required autocomplete="email"><div class="ivmsg" role="alert"></div><button type="submit" class="btn ivsub">Send reset link</button><button type="button" class="ivalt">‹ Back</button></form>');
  const f=d.querySelector('form'), msg=d.querySelector('.ivmsg'), b=f.querySelector('.ivsub'), say=(t,ok)=>{ msg.style.color=ok?'#555':'#a00'; msg.textContent=t; };
  f.ivEmail.value=email||''; f.querySelector('.ivalt').onclick=back;
  f.onsubmit=async e=>{ e.preventDefault(); const em=f.ivEmail.value.trim(); if(b.disabled) return; if(!em||!f.ivEmail.checkValidity()) return say('Enter a valid email.');
    b.disabled=true; say('Working…',1); let error; try{ ({error}=await SB.auth.resetPasswordForEmail(em,{redirectTo:HOME.replace(/index\.html$/,'')+'?reset=1'})); }catch(x){ error=x; } b.disabled=false;
    if(error) return say(limited(error)?'Too many requests right now. Wait a few minutes, then try again.':offline(error)?'Could not connect. Check your connection, then try again.':error.code==='validation_failed'||error.code==='email_address_invalid'?'Enter a valid email.':'Something went wrong. Try again in a few minutes.');
    resetPage('Check your email','If <b>'+esc(em)+'</b> has an Atlas account, a link to choose a new password is on its way. It can take a few minutes, so check your spam folder too.','<div class="ivstack"><button type="button" class="ivalt">‹ Back</button></div>').querySelector('.ivalt').onclick=back; }; }
function resetBad(){ try{ sessionStorage.removeItem(RKEY); }catch(e){}
  const d=resetPage('This link no longer works','Reset links expire, and each one works only once. Send yourself a new one to choose a password.','<div class="ivstack"><button type="button" class="btn ivsub">Send a new link</button><button type="button" class="ivalt">‹ Back to Atlas</button></div>');
  d.querySelector('.ivsub').onclick=()=>resetAsk('',resetBad); d.querySelector('.ivalt').onclick=goHome; }
async function resetNew(){ if(!RESET.t) return resetBad();
  // its own client, kept out of storage: nobody is signed in until the new password is saved
  const RC=window.supabase.createClient(SBURL,SBKEY,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,storageKey:'atlas-recovery'}});
  let r; try{ r=await RC.auth.setSession(RESET.t); }catch(x){ r={error:x}; }
  if(r.error&&(offline(r.error)||limited(r.error)||r.error.status>=500)){ resetPage('Could not open your link',limited(r.error)?'Too many requests right now. Wait a few minutes, then try again.':offline(r.error)?'Check your connection, then try again.':'Something went wrong. Try again in a few minutes.','<div class="ivstack"><button type="button" class="btn ivsub">Try again</button></div>').querySelector('.ivsub').onclick=()=>location.reload(); return; }
  if(r.error||!r.data.session) return resetBad();
  const user=r.data.session.user, keep=x=>{ try{ sessionStorage.setItem(RKEY,JSON.stringify({access_token:x.access_token,refresh_token:x.refresh_token})); }catch(e){} }; keep(r.data.session);
  const pw=(id,ph)=>'<div class="ivpw"><input id="'+id+'" type="password" placeholder="'+ph+'" aria-label="'+ph+'" minlength="6" required autocomplete="new-password">'+EYE+'</div>';
  const d=resetPage('Choose a new password','For <b>'+esc(user.email||'your account')+'</b>','<form novalidate>'+pw('ivPw','New password (6+ characters)')+pw('ivPw2','Confirm new password')+'<div class="ivmsg" role="alert"></div><button type="submit" class="btn ivsub">Save password</button></form>');
  const f=d.querySelector('form'), msg=d.querySelector('.ivmsg'), b=f.querySelector('.ivsub'), say=(t,ok)=>{ msg.style.color=ok?'#555':'#a00'; msg.textContent=t; }; eyes(f);
  f.onsubmit=async e=>{ e.preventDefault(); if(b.disabled) return; const password=f.ivPw.value; if(password.length<6) return say('Use at least 6 characters.'); if(password!==f.ivPw2.value) return say('Those passwords don’t match.');
    b.disabled=true; say('Working…',1); let error; try{ ({error}=await RC.auth.updateUser({password})); }catch(x){ error=x; }
    if(error){ b.disabled=false; if(error.code==='same_password') return say('Choose a password that’s different from your old one.'); if(error.code==='weak_password') return say(error.message); if(limited(error)) return say('Too many requests right now. Wait a few minutes, then try again.'); if(offline(error)) return say('Could not connect. Check your connection, then try again.');
      if([401,403,404].includes(error.status)||error.name==='AuthSessionMissingError') return resetBad(); return say('Something went wrong. Try again in a few minutes.'); }
    // saved: now sign in for real. Never carry another account's unsaved travels into this one
    let ok=false; try{ const was=(await SB.auth.getSession()).data.session, s=(await RC.auth.getSession()).data.session; if(!was||was.user.id!==user.id){ if(was) clearLocal(); _rm('atlasDirty'); }
      ok=!(await SB.auth.setSession({access_token:s.access_token,refresh_token:s.refresh_token})).error; }catch(x){}
    if(ok) return goHome();
    try{ sessionStorage.removeItem(RKEY); }catch(x){} history.replaceState(null,'',HOME);
    resetPage('Password saved','Sign in with your new password to continue.','<div class="ivstack"><button type="button" class="btn ivsub">Sign in</button></div>').querySelector('.ivsub').onclick=()=>inviteScreen('in'); }; }
let acct=null; window.ATLAS_RESET=typed=>resetAsk(acct||typed||'',()=>document.getElementById('invite').remove());
// account chip + sign-in sheet
const css=document.createElement('style'); css.textContent='#menu .acctpill{border-radius:999px;box-shadow:none;background:var(--cream2,#f4ecdf)}#menu .acctpill .mic{background:#fff;border-radius:50%}#menu .acctmail{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#menu .mitem.acct{cursor:pointer}#cloudDlg{position:fixed;inset:0;z-index:10000;background:rgba(45,42,50,.28);display:flex;align-items:center;justify-content:center;padding:16px}#cloudDlg form{box-sizing:border-box;background:var(--bg);color:var(--ink);border-radius:24px;padding:24px 22px 18px;width:min(380px,100%);max-height:100%;overflow-y:auto;font:700 15px/1.4 Nunito,sans-serif;display:grid;gap:12px;box-shadow:0 14px 40px rgba(60,45,25,.22)}#cloudDlg h2{font:600 24px/1.15 Fredoka,sans-serif;margin:0;letter-spacing:0}#cloudDlg p{margin:0 0 4px;color:var(--soft);text-wrap:pretty}#cloudDlg input{box-sizing:border-box;width:100%;padding:13px 14px;border:2px solid var(--line);border-radius:14px;background:#fff;color:var(--ink);font:700 16px Nunito,sans-serif}#cloudDlg input:focus{outline:none;border-color:var(--jeff)}#cloudDlg .ivpw{position:relative}#cloudDlg .ivpw input{padding-right:52px}#cloudDlg .ivEye{position:absolute;right:4px;top:50%;transform:translateY(-50%);width:44px;height:44px;padding:0;border:0;background:none;color:#6f6976;display:flex;align-items:center;justify-content:center;cursor:pointer}#cloudDlg .btn{margin:0}#cloudDlg .cdx{border:0;background:none;color:var(--soft);font:800 15px Nunito,sans-serif;padding:8px;cursor:pointer}#cloudDlg .cdf{justify-self:end;color:var(--soft);font-size:14px;font-weight:800;text-decoration:underline}#cloudMsg{font-size:14px;color:#a00}#cloudMsg:empty{display:none}';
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
async function signOutAsk(){ if(!confirm('Sign out? Your travels stay saved in your account.')) return;
  const stuck=()=>{ if(uid) queue(); alert('Could not sign out. Check your connection, then try again.'); };
  if(timer||_get('atlasDirty')){ clearTimeout(timer); timer=null; try{ await push(); }catch(x){ return stuck(); } if(/^error/.test(window.ATLAS_LAST_SYNC||'')) return stuck(); }
  if(window.ATLAS_PUSH) await ATLAS_PUSH.out(); let e; try{ e=(await SB.auth.signOut()).error; if(e&&!offline(e)) e=(await SB.auth.signOut({scope:'local'})).error; }catch(x){ e=x; } if(e) return stuck(); // still signed in: keep everything
  uid=null; tok=null; ready=false; clearLocal(); _rm(IKEY); _rm('atlasBase'); location.reload(); }
window.ATLAS_SIGNOUT=signOutAsk;
// ---- feedback and delete account: both return what to tell the person, or nothing when it worked ----
const trouble=e=>e.status===401||e.code==='PGRST301'||e.code==='PGRST303'?'Your sign in has expired. Sign in again, then try once more.':'Something went wrong. Try again in a few minutes.';
const ask=async q=>{ try{ const r=await q(); return r.error?{...r.error,message:r.error.message,status:r.status}:null; }catch(x){ return {status:0}; } };
// Change password and/or email. Nothing is called saved until the server accepts it; a new email only takes over once its link is opened.
window.ATLAS_ACCOUNT=async({password,email:em})=>{ const out={}, ok=[], bad=[];
  const why=(e,k)=>offline(e)?'Could not connect. Check your connection, then try again.':limited(e)?'Too many requests right now. Wait a few minutes, then try again.':e.code==='same_password'?'Choose a password that’s different from your old one.':e.code==='weak_password'?(e.message||'Choose a stronger password.'):e.code==='reauthentication_needed'?'For your security, sign out and back in, then change your password.':e.code==='email_exists'?'Another account already uses that email.':/^(email_address_invalid|validation_failed)$/.test(e.code||'')?(k==='email'?'Enter a valid email.':'Choose a different password.'):e.name==='AuthSessionMissingError'||e.status===401||e.status===403?'Your sign in has expired. Sign in again, then try once more.':'Something went wrong. Try again in a few minutes.';
  const run=async(a,o)=>{ try{ const r=await SB.auth.updateUser(a,o); return {e:r.error,u:r.data&&r.data.user}; }catch(x){ return {e:x}; } };
  if(password!==undefined){ if(password.length<6) bad.push('Password not changed. Use at least 6 characters.'); else { const {e}=await run({password}); if(e) bad.push('Password not changed. '+why(e,'password')); else { out.pwOk=true; ok.push('Password changed.'); } } }
  if(em!==undefined){ if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) bad.push('Email not changed. Enter a valid email.'); else { const {e,u}=await run({email:em},{emailRedirectTo:HOME.replace(/index\.html$/,'')}); if(e) bad.push('Email not changed. '+why(e,'email')); else { out.emOk=true; if(u&&u.email&&u.email.toLowerCase()===em.toLowerCase()){ acct=u.email; ok.push('Email changed.'); } else ok.push('Almost done: open the link we sent to '+em+' to finish changing your email. Until then, keep signing in with '+acct+'.'); } } }
  out.ok=ok.join(' '); out.err=bad.join(' '); return out; };
window.ATLAS_EMAIL=()=>acct;
window.ATLAS_FEEDBACK=async message=>{ const e=await ask(()=>SB.from('feedback').insert({message})); if(!e) return ''; return !e.status?'Could not connect. Check your connection, then try again.':e.status===429?'That’s a lot of feedback at once, thank you! Try again in an hour or so.':e.code==='23514'?'Keep it under 1,000 characters.':trouble(e); };
const GKEY='atlasGone', leave=()=>{ uid=null; tok=null; ready=false; clearTimeout(timer); timer=null; wipeAll(); _rm(IKEY); try{ sessionStorage[GKEY]='1'; }catch(e){} history.replaceState(null,'',HOME); location.reload(); };
// The server works out whose account it is from the sign in, never from anything sent here. Saving pauses first so nothing is written back.
window.ATLAS_DELETE=async()=>{ const had=!!timer; clearTimeout(timer); timer=null; ready=false;
  const e=await ask(()=>SB.rpc('delete_my_account',{p_confirm:'DELETE'})); if(e){ ready=true; if(had) queue(); return !e.status?'Could not connect. Check your connection, then try again.':trouble(e); }
  if(window.ATLAS_PUSH) await ATLAS_PUSH.out(); try{ await SB.auth.signOut({scope:'local'}); }catch(x){} leave(); return ''; };
function goneScreen(){ wipeAll(); _rm(IKEY); resetPage('Your account is deleted','Your travels and profile are gone from Atlas, and this browser is signed out.','<div class="ivstack"><button type="button" class="btn ivsub">Done</button></div>').querySelector('.ivsub').onclick=()=>inviteScreen(); }
function openDlg(mode){ const d=document.createElement('div'); d.id='cloudDlg'; d.innerHTML='<form role="dialog" aria-modal="true" aria-labelledby="cloudH"><h2 id="cloudH">'+(mode==='in'?'Sign in to Atlas':'Save your Atlas')+'</h2><p>Create an account so your travels are saved and follow you to any device.</p><input id="ce" type="email" placeholder="Email" required autocomplete="email"><div class="ivpw"><input id="cp" type="password" placeholder="Password (6+ characters)" minlength="6" required autocomplete="current-password">'+EYE+'</div><div id="cloudMsg" role="alert"></div><button type="submit" class="btn" data-m="up">Create account</button><button type="button" class="btn ghost" data-m="in">I have an account: sign in</button><button type="button" class="cdx" data-m="x">Not now</button></form>';
  document.body.appendChild(d); const f=d.querySelector('form'), msg=d.querySelector('#cloudMsg'); eyes(f);
  const go=async m=>{ if(m==='x') return d.remove(); const email=f.ce.value.trim(), password=f.cp.value; if(!email||password.length<6){ msg.textContent='Enter an email and a 6+ character password'; return; } msg.style.color='#555'; msg.textContent='Working…';
    const r=m==='up'?await SB.auth.signUp({email,password}):await SB.auth.signInWithPassword({email,password});
    if(r.error){ msg.style.color='#a00'; msg.textContent=r.error.message; return; }
    if(!r.data.session){ msg.style.color='#060'; msg.textContent='Check your email to confirm, then sign in.'; return; }
    const had=await SB.from('app_state').select('user_id').eq('user_id',r.data.user.id).maybeSingle();
    if(had.error){ msg.style.color='#a00'; msg.textContent='Could not load your travels. Check your connection, then try again.'; return; }
    if(!had.data&&ownTrips()){ uid=r.data.user.id; _set('atlasOwner',uid); _rm('atlasGuest'); ready=true; await push(); } else { clearLocal(); _rm('atlasDirty'); history.replaceState(null,'',HOME); } _rm('atlasGuest'); location.reload(); };
  if(mode==='in'){ const fg=document.createElement('a'); fg.href='#'; fg.textContent='Forgot password?'; fg.className='cdf'; fg.onclick=e=>{ e.preventDefault(); e.stopPropagation(); const v=f.ce.value.trim(); d.remove(); window.ATLAS_RESET(v); }; msg.before(fg); const bs=f.querySelectorAll('button[data-m]'); bs[0].textContent='Sign in'; bs[0].dataset.m='in'; bs[1].textContent='New here? Create account'; bs[1].dataset.m='up'; }
  f.onsubmit=e=>{ e.preventDefault(); go(f.querySelector('button[type=submit]').dataset.m); }; f.querySelectorAll('button[type=button][data-m]').forEach(b=>b.onclick=()=>go(b.dataset.m)); }
(async()=>{ let email=null;
  if(RESET){ const go=()=>resetNew(); document.readyState==='loading'?document.addEventListener('DOMContentLoaded',go):go(); return; }
  let gone=null; try{ gone=sessionStorage[GKEY]; delete sessionStorage[GKEY]; }catch(e){}
  if(gone&&!(await SB.auth.getSession()).data.session){ document.readyState==='loading'?document.addEventListener('DOMContentLoaded',goneScreen):goneScreen(); return; }
  const hasInvite=new URLSearchParams(location.search).has('invite'); if(URLCODE) keepInvite(URLCODE);
  let here=null; if(hasInvite&&URLCODE&&!FROM_CONFIRM){ try{ here=(await SB.auth.getSession()).data.session; }catch(e){} if(here) history.replaceState(null,'',HOME+'#/'); } // already signed in: join with this account, keep everything
  if(hasInvite&&!here&&!FROM_CONFIRM){ if(!URLCODE) _rm(IKEY); wipeAll(); history.replaceState(null,'',HOME); const go=()=>inviteScreen(); document.readyState==='loading'?document.addEventListener('DOMContentLoaded',go):go(); return; }
  try{ const {data:{session},error:serr}=await SB.auth.getSession(); const out=!session&&!serr;
    if(!session&&!localStorage.getItem('passport.v2')){ wipeAll(); const go=()=>inviteScreen(); document.readyState==='loading'?document.addEventListener('DOMContentLoaded',go):go(); return; } // brand-new visitor: start at the welcome/sign-up flow, not demo data
    if(out){ const g=()=>guest(); document.readyState==='loading'?document.addEventListener('DOMContentLoaded',g):g(); }
    if(session){ const own0=_get('atlasOwner'), guest0=_get('atlasGuest'); if(own0&&own0!==session.user.id&&!guest0&&_get('atlasDirty')&&_get('passport.v2')) _set(PARK+own0,JSON.stringify({t:+_get('atlasDirty'),s:snapshot()})); if(own0&&own0!==session.user.id) _rm('atlasDirty'); unpark(session.user.id); _set('atlasOwner',session.user.id); _rm('atlasGuest'); window.ATLAS_REAL=true; uid=session.user.id; email=acct=session.user.email; tok=session.access_token; try{ await joinPending(session.user); }catch(e){ console.warn('join',e); }
      const people=loadPeople().then(()=>{ if(window.MK) { stale=true; showPeople(); } },e=>console.warn('members',e)); await Promise.race([people,new Promise(r=>setTimeout(r,6000))]);
      const {data,error}=await SB.from('app_state').select('state,updated_at').eq('user_id',uid).maybeSingle();
      const unsaved=!!_get('atlasDirty')&&!!_get('passport.v2'); // edits from last time that never reached the server
      if(!error&&!data){ const g=(await SB.auth.getUser()).error; if(g&&(g.code==='user_not_found'||g.name==='AuthSessionMissingError')){ try{ await SB.auth.signOut({scope:'local'}); }catch(x){} leave(); return; } } // deleted from another device: clear this one too
      if(!error){ if(unsaved&&data&&data.state){ absorb(data); behind=false; if(_get('atlasDirty')){ ready=true; timer=setTimeout(push,1200); } } else if(data&&data.state){ clearLocal(); Object.entries(data.state).forEach(([k,v])=>{ if(!TABKEYS.includes(k)) _set(k,v); }); _rm('atlasDirty'); setMeta({rev:data.updated_at,base:snapshot()}); } if(!data){ const m=session.user.user_metadata||{}; let P=null; try{ P=JSON.parse(localStorage.getItem('passport.v2')); }catch(e){} if(FROM_CONFIRM||!P||!(P.trips||[]).some(t=>t.user==='jeff'&&/^p/.test(t.id))){ Object.keys(snapshot()).forEach(k=>_rm(k)); _set('passport.v2',FRESH(m.name)); if(!location.hash.replace(/^#\/?/,'')||/access_token/.test(location.hash)||FROM_CONFIRM) history.replaceState(null,'',HOME+'#/start/color'); } } ready=true; if(!data) queue(); } else if(getMeta()&&_get('passport.v2')) ready=true; /* could not reach the server: edits here still count, and are saved once it answers */ } }catch(e){ console.warn('cloud',e); }
  if(FROM_CONFIRM&&uid&&/[?&]welcome=1/.test(location.search)) history.replaceState(null,'',HOME+(/access_token/.test(location.hash)?'#/':location.hash));
  const start=()=>{ chip(email); boot(); if(uid&&window.CHAT_START) CHAT_START(); if(window.ATLAS_PUSH) ATLAS_PUSH.start(); showNotice(); }; document.readyState==='loading'?document.addEventListener('DOMContentLoaded',start):start(); })();
})();
