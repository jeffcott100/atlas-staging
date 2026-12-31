// Group chat. Signed in: real messages from Supabase (see LIVE below). Guest demo: seeded fictional messages, own messages + reactions in localStorage.
(function(){
const CK='atlas.chat.v3';
const P='<svg viewBox="0 0 24 30" width="22" height="28" style="left:%L;top:%Tpx"><path d="M12 29C6 21.5 2 16.6 2 11.2A10 10 0 0122 11.2C22 16.6 18 21.5 12 29z" fill="#f0705f"/><circle cx="12" cy="11" r="4" fill="#fff"/></svg>';
const pin=(l,t)=>P.replace('%L',l).replace('%T',t);
const fl=c=>`assets/flags-circle/${c}.svg`;
const SEED=[
 {t:'sys',x:'Sat, Dec 19'},
 {t:'sys',x:'Amara joined Explorers Club 👋'},
 {id:'s01',u:'amara',x:'Hi all! Theo said this is where the serious map-colourers hang out 🗺️',r:{'👋':3,'🎉':2}},
 {id:'s02',u:'theo',x:'Welcome! Fair warning, Mateo will ask about your country count within 5 minutes',r:{'😂':4}},
 {id:'s03',u:'mateo',x:'…so what is your country count 👀',r:{'😂':5,'💯':1}},
 {id:'s04',u:'amara',trip:{c:'na',n:'Namibia',d:'12 days',s:'Windhoek · Sossusvlei · Etosha',sc:{c:[0,31],t:[288,319]},pins:[['42%',30],['30%',44],['56%',16]]},r:{'🤩':3,'🔥':2}},
 {t:'sys',x:'Sun, Dec 20'},
 {id:'s05',u:'theo',x:'Just hit 40 UNESCO sites 🏛️ Wadden Sea finally counts',r:{'👏':3,'🎉':1}},
 {t:'sys',x:'🏅 Theo unlocked the UNESCO 40 badge'},
 {id:'s06',u:'bao',x:'Christmas plans anyone? I am stuck between Hội An and Luang Prabang',r:{'🤔':2}},
 {id:'s07',u:'ingrid',x:'Luang Prabang! The alms walk at dawn is unreal',r:{'❤️':2,'🙏':1}},
 {t:'sys',x:'Mon, Dec 21'},
 {id:'s08',u:'jeff',trip:{c:'is',n:'Iceland',d:'Ring Road',s:'Shortlist for a winter aurora trip',pins:[['36%',26],['60%',36]],row:['is','no','fi']},r:{'🏔️':2,'👍':2}},
 {id:'s09',u:'ingrid',x:'Tromsø over Reykjavík for auroras, trust the Swede 😎',r:{'😂':3}},
 {t:'sys',x:'Yesterday'},
 {id:'s10',u:'amara',x:'Mateo is still ahead of me in Argentina, but only just 😤',r:{'🔥':2}},
 {id:'s11',u:'mateo',x:'Home advantage, I was born there 🇦🇷',r:{'😂':3}},
 {t:'sys',x:'Today'},
 {id:'s1',u:'kiri',trip:{c:'pe',n:'Peru',d:'9 days',s:'Cusco · Sacred Valley · Machu Picchu',sc:{c:[0,28],t:[412,440]},pins:[['30%',24],['52%',40],['70%',18]]},r:{'🔥':3,'😍':2,'🦙':1}},
 {id:'s2',u:'ingrid',x:'Machu Picchu at sunrise?? Adding Peru to my wishlist 📍',r:{'❤️':2}},
 {id:'s3',u:'mateo',x:'Kiri just took the Peru crown 👑 I was top explorer there for 2 years'},
 {t:'sys',x:'👑 Kiri is now top explorer in Peru'},
 {id:'s4',u:'jeff',x:"Ok I'm in. Who wants Japan next spring?"},
 {id:'s5',u:'jeff',trip:{c:'jp',n:'Japan',d:'Kyoto',s:"Club trip idea for spring 2027",pins:[['44%',30]],row:['jp','vn','pe']},r:{'👍':3}},
 {id:'s6',u:'bao',x:'Count me in! Could add Vietnam after, Hội An is 5h away',r:{'🙌':2}}
];
const MINE0={s1:'🔥',s6:'🙌',s03:'😂',s07:'❤️'};
{ const T=['9:04 AM','9:06 AM','9:11 AM','9:40 AM','11:18 AM','11:25 AM','6:02 PM','6:15 PM','8:33 AM','8:47 AM','7:21 PM','7:30 PM','10:05 AM','10:09 AM','10:12 AM','10:31 AM','10:32 AM','10:40 AM']; let k=0; SEED.forEach(m=>{ if(m.id&&!m.tm) m.tm=T[k++%T.length]; }); }
// Fictional dummy threads so every group chat shows the full UI (bubbles, avatars, times, reactions, trip cards).
const GSEED={
 work:[
  {t:'sys',x:'Thu, Dec 17'},
  {id:'w01',u:'amara',tm:'9:12 AM',x:'Offsite is confirmed for Lisbon, March 9 to 13 🎉 Flights are on the company this time',r:{'🎉':3,'🙌':1}},
  {id:'w02',u:'bao',tm:'9:15 AM',x:'Finally! Can we stay in Alfama? Hills are brutal but the views are worth it',r:{'👍':2}},
  {id:'w03',u:'mateo',tm:'9:31 AM',x:'Alfama gets my vote. Also requesting one dinner in Bairro Alto, non-negotiable 🍷',r:{'🍷':3,'😂':1}},
  {t:'sys',x:'Fri, Dec 18'},
  {id:'w04',u:'bao',tm:'2:04 PM',trip:{c:'pt',n:'Portugal',d:'5 days',s:'Lisbon · Sintra · Cascais',pins:[['40%',30],['30%',22],['26%',36]],row:['pt','es']},r:{'🔥':2,'😍':1}},
  {id:'w05',u:'amara',tm:'2:10 PM',x:'Sintra day trip on the Wednesday? Pena Palace opens at 9:30',r:{'🏰':1,'👍':2}},
  {id:'w06',u:'jeff',tm:'2:22 PM',x:'In. Whoever is behind on Portugal gets to pick the pastéis spot 🥐',r:{'😂':3}},
  {t:'sys',x:'Yesterday'},
  {id:'w07',u:'mateo',tm:'6:47 PM',x:'Booked the team table at a fado place for Tuesday night 🎶',r:{'❤️':2,'🙏':1}},
  {id:'w08',u:'amara',tm:'6:52 PM',x:'Legend. I will bring the tram 28 timetable so nobody gets lost again',r:{'😂':2}},
  {t:'sys',x:'Today'},
  {id:'w09',u:'bao',tm:'8:05 AM',x:'Packing list question: is March in Lisbon jacket weather or t-shirt weather?',r:{'🤔':2}},
  {id:'w10',u:'mateo',tm:'8:11 AM',x:'Both, usually in the same afternoon ☀️🌧️',r:{'💯':2,'😂':1}}
 ],
 family:[
  {t:'sys',x:'Sun, Dec 20'},
  {id:'f01',u:'theo',tm:'10:02 AM',x:'Who is hosting New Year this time? I can do the drive if it is somewhere snowy ❄️',r:{'🙋':1,'❄️':2}},
  {id:'f02',u:'kiri',tm:'10:19 AM',x:'Just landed back from Peru, still on llama time 🦙 Photos tonight I promise',r:{'🦙':2,'❤️':1}},
  {id:'f03',u:'kiri',tm:'10:20 AM',trip:{c:'pe',n:'Peru',d:'9 days',s:'Cusco · Sacred Valley · Machu Picchu',pins:[['30%',24],['52%',40],['70%',18]]},r:{'😍':2,'🔥':1}},
  {t:'sys',x:'Yesterday'},
  {id:'f04',u:'jeff',tm:'7:40 PM',x:'Proposal: family trip next summer, everyone picks one country nobody has been to',r:{'👍':2,'🌍':1}},
  {id:'f05',u:'theo',tm:'7:58 PM',x:'Slovenia. Lake Bled, caves, no crowds. I will make a slideshow if I have to',r:{'😂':2,'🏔️':1}},
  {t:'sys',x:'Today'},
  {id:'f06',u:'kiri',tm:'9:14 AM',x:'Slovenia works for me if we can add a day in Trieste for the coffee ☕',r:{'☕':2}},
  {id:'f07',u:'theo',tm:'9:21 AM',x:'Deal. Adding it to the family wishlist on the map now 📍',r:{'🙌':2}}
 ]
};
// Any other group: a short believable thread from its own members (fictional lines).
function genSeed(g){ const m=(g.members||[]).filter(x=>x!==window.ATLAS_ME), a=m[0]||window.ATLAS_ME, b=m[1]||a, c=m[2]||a, n=id=>U(id).name;
  return [{t:'sys',x:'Yesterday'},
   {id:g.id+'-1',u:a,tm:'6:30 PM',x:`Welcome to ${g.name}! Drop your next trip ideas here 🗺️`,r:{'👋':2,'🎉':1}},
   {id:g.id+'-2',u:b,tm:'6:41 PM',x:'Shortlist so far: Croatia in June or a long weekend in Copenhagen',r:{'🤔':1,'👍':2}},
   {t:'sys',x:'Today'},
   {id:g.id+'-3',u:c,tm:'8:02 AM',trip:{c:'hr',n:'Croatia',d:'7 days',s:'Split · Hvar · Dubrovnik',pins:[['38%',24],['48%',34],['64%',40]]},r:{'😍':2}},
   {id:g.id+'-4',u:a,tm:'8:15 AM',x:`${n(c)} that looks perfect. I am in 🙌`,r:{'🙌':1}}]; }
function load(){ let d; try{ d=JSON.parse(localStorage.getItem(GRP().id==='friends'?CK:CK+'.'+GRP().id)); }catch(e){} return d&&typeof d==='object'?{sent:d.sent||[],mine:d.mine||{...MINE0}}:{sent:[],mine:{...MINE0}}; }
const store=d=>localStorage.setItem(GRP().id==='friends'?CK:CK+'.'+GRP().id,JSON.stringify(d));
const E=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const U=id=>window.ATLAS_REAL?((window.ATLAS_USER&&window.ATLAS_USER(id))||{id,name:'Former member',color:'#8a8494'}):(window.SEED_USERS||[]).find(s=>s.id===id)||{id,name:id,color:'#8a8494'};
function av(id){ const u=U(id); let k=id===window.ATLAS_ME?(localStorage.getItem('atlas.avatar')||u.avatar):u.avatar; if(window.avFix) k=window.avFix(k); return `<span class="av" style="background:${!k?u.color:/^p\d+$/.test(k)&&!(+k.slice(1)>=24&&+k.slice(1)<=29)?'transparent':`color-mix(in srgb, ${u.color} 32%, #fff)`}">${k?`<img class="avi" src="assets/avatars/${k}${/^p\d+$/.test(k)?'.webp?v=19':'.svg'}" alt="">`:E((u.name||'?')[0])}</span>`; }
const GRP=()=>(window.ATLAS_GROUP&&window.ATLAS_GROUP())||{id:'friends',name:'Explorers Club',members:['jeff','ingrid','mateo','kiri','bao']};
const EMO=['👍','❤️','😂','😮','😢','🔥','😍','🙌','🎉','👏','🤩','😎','🥳','🤯','👑','✈️','🌍','🏔️','🏖️','🗺️','📍','🦙','🍜','🍕','☕','🍷','🙏','💯','👀','🤔'];
let TAB='chat';
function reacts(m,d){ const r={...(m.r||{})}, mine=d.mine[m.id]; if(mine) r[mine]=(r[mine]||0)+1; const ks=Object.keys(r); return `<div class="reacts">${ks.map(k=>`<button type="button" data-m="${m.id}" data-e="${E(k)}" class="${mine===k?'mine':''}">${E(k)} ${r[k]}</button>`).join('')}<button type="button" class="radd" data-m="${m.id}" aria-label="Add reaction">☺︎+</button></div>`; }
function tripCard(m){ const t=m.trip, u=U(m.u), me=m.u===window.ATLAS_ME, sc=t.sc; const hd=sc?`<div class="who" style="color:${u.color};font:800 11.5px Nunito">${me?'You':E(u.name)} added a trip</div>`:''; return `<a class="trip" href="#/country/${t.c.toUpperCase()}" data-u="${E(m.u)}" data-c="${t.c.toUpperCase()}"><div class="tmap">${t.pins.map(p=>pin(p[0],p[1])).join('')}</div><div class="tb">${hd}<div class="tt"><img class="rf" src="https://flagcdn.com/w80/${t.c}.png" alt="">${E(t.n)} · ${E(t.d)}</div><div class="ts">${E(t.s)}</div>${sc?`<span class="tpts">${E(t.n)} ${sc.c[0]} → ${sc.c[1]}</span> <span class="tpts">Total ${sc.t[0]} → ${sc.t[1]}</span>`:''}${t.row?`<div class="pinrow">${t.row.map(c=>`<img src="${fl(c)}" alt="">`).join('')}</div>`:''}</div></a>`; }
function msgHtml(m,d){ if(m.t==='sys') return `<div class="sys">${E(m.x)}</div>`; const me=m.u===window.ATLAS_ME, u=U(m.u);
  const inner=m.trip?tripCard(m):`<div class="bub">${me?'':`<div class="who" style="color:${u.color}">${E(u.name)}</div>`}${E(m.x)}${m.tm?`<span class="tm">${E(m.tm)}</span>`:''}</div>${m.st==='fail'?`<button type="button" class="chretry" data-m="${E(m.id)}">${E(m.why)} Tap to try again.</button>`:''}`;
  return `<div class="msg${me?' me':''}">${av(m.u)}<div>${inner}${m.trip&&m.tm?`<span class="tm tmo">${E(m.tm)}</span>`:''}${m.st?'':reacts(m,d)}</div></div>`; }
function bind(root){
  root.querySelectorAll('.reacts button:not(.radd)').forEach(b=>b.onclick=()=>setMine(b.dataset.m,b.dataset.e));
  root.querySelectorAll('.radd').forEach(b=>b.onclick=e=>{ e.stopPropagation(); picker(b); });
  root.querySelectorAll('a.trip').forEach(a=>a.onclick=e=>{ e.preventDefault(); if(window.atlasViewTrip) window.atlasViewTrip(a.dataset.u,a.dataset.c); else location.hash=a.getAttribute('href'); });
}
function appendMsg(m,d){ const th=document.querySelector('#sheetBody .thread'); if(!th){ render(); return; } const t=document.createElement('template'); t.innerHTML=msgHtml(m,d).trim(); const el=t.content.firstChild, ty=th.querySelector('.typing'); th.insertBefore(el,ty); bind(el); }
function render(){
  const g=GRP(), MEMBERS=g.members, d=load(), seed=g.id==='friends'?SEED:(GSEED[g.id]||genSeed(g)), all=seed.concat(d.sent), body=document.getElementById('sheetBody');
  let h=`<div class="chx"><div class="ch-head"><div class="ch-stack">${MEMBERS.slice(0,6).map(av).join('')}</div><div><h2>${E(g.name)}</h2><div class="sub">${MEMBERS.length} members</div></div></div>`;
  h+=`<div class="thread">${all.map(m=>msgHtml(m,d)).join('')}<div class="typing"><i></i><i></i><i></i> ${E(U(g.id==='friends'?'ingrid':(MEMBERS.find(x=>x!==window.ATLAS_ME)||'ingrid')).name)} is typing…</div></div>
<form class="composer" id="chForm"><input id="chIn" maxlength="500" autocomplete="off" placeholder="Message ${E(g.name)}…"><button class="ib send" aria-label="Send">➤</button></form>`;
  body.innerHTML=h+'</div>';
  bind(body); hold();
  const f=body.querySelector('#chForm'); if(f){ const inp=f.querySelector('#chIn');
    const send=m=>{ const d=load(); m.id='u'+Date.now(); m.u=window.ATLAS_ME; m.r={}; d.sent.push(m); store(d); inp.value=''; appendMsg(m,d); toBottom(); };
    f.onsubmit=e=>{ e.preventDefault(); const x=inp.value.trim(); if(x) send({x}); };
  }
}
function setMine(id,e){ if(window.ATLAS_REAL) return liveReact(id,e); const d=load(); d.mine[id]=d.mine[id]===e?null:e; if(!d.mine[id]) delete d.mine[id]; store(d); const st=sc().scrollTop; render(); sc().scrollTop=st; }
function picker(btn){ document.querySelectorAll('.empick').forEach(x=>x.remove()); const p=document.createElement('div'); p.className='empick';
  p.innerHTML=`<div class="emgrid">${EMO.map(e=>`<button type="button">${e}</button>`).join('')}</div><form class="emown"><input maxlength="8" placeholder="Any emoji…" aria-label="Type or paste any emoji"><button>Add</button></form>`;
  document.body.appendChild(p); const id=btn.dataset.m;
  const place=()=>{ if(!btn.isConnected){ close(); return; } const r=btn.getBoundingClientRect(), W=innerWidth, H=innerHeight, w=p.offsetWidth, h=p.offsetHeight; let x=Math.min(Math.max(8,r.left), W-w-8); if(r.right-w>=8 && r.left+w>W-8) x=r.right-w; let y=r.bottom+4; if(y+h>H-8 && r.top-h-4>=8) y=r.top-h-4; y=Math.max(8,Math.min(y,H-h-8)); p.style.left=x+'px'; p.style.top=y+'px'; };
  const close=()=>{ p.remove(); document.removeEventListener('click',oc,true); document.removeEventListener('keydown',ok); removeEventListener('resize',place); document.removeEventListener('scroll',place,true); };
  const oc=ev=>{ if(!p.contains(ev.target)){ close(); if(ev.target.closest&&ev.target.closest('.radd')===btn) ev.stopPropagation(); } }, ok=ev=>{ if(ev.key==='Escape') close(); };
  place(); addEventListener('resize',place); document.addEventListener('scroll',place,true); document.addEventListener('keydown',ok);
  p.querySelectorAll('.emgrid button').forEach(b=>b.onclick=ev=>{ ev.stopPropagation(); close(); setMine(id,b.textContent); });
  p.querySelector('form').onsubmit=ev=>{ ev.preventDefault(); const v=p.querySelector('input').value.trim(); const m=v.match(/\p{Extended_Pictographic}(\uFE0F|\u200D\p{Extended_Pictographic}|[\u{1F3FB}-\u{1F3FF}])*|[\u{1F1E6}-\u{1F1FF}]{2}/u); if(m){ close(); setMine(id,m[0]); } else p.querySelector('input').placeholder='Emoji only'; };
  p.onclick=ev=>ev.stopPropagation(); setTimeout(()=>document.addEventListener('click',oc,true),0); }
const sheetEl=()=>document.getElementById('sheet');
const sc=()=>document.querySelector('#sheetBody .thread')||sheetEl(); // the message list scrolls on its own, between the group header and the composer
// Keyboard opens, phone turns, window resizes: if the newest message was in view it stays in view.
const RO=new ResizeObserver(L=>L.forEach(({target:t})=>{ if(t._low) t.scrollTop=t.scrollHeight; }));
const hold=()=>{ const t=sc(); t._low=true; t.addEventListener('scroll',()=>{ t._low=t.scrollHeight-t.scrollTop-t.clientHeight<90; },{passive:true}); RO.disconnect(); RO.observe(t); };
const toBottom=()=>{ const s=sc(); s.scrollTop=s.scrollHeight; requestAnimationFrame(()=>{ s.scrollTop=s.scrollHeight; const i=document.getElementById('chIn'); if(i && matchMedia('(hover:hover)').matches) i.focus(); }); };
// Auto-post from the app (trip/place saved): one message from me in the friends group chat.
window.chatPost=function(x){ if(window.ATLAS_REAL) return; /* nothing is posted to real friends on someone's behalf */ const d=load(); const tm=new Date().toLocaleTimeString([], {hour:'numeric',minute:'2-digit'}); const m={id:'a'+Date.now(),u:window.ATLAS_ME,x,tm,r:{},auto:1}; d.sent.push(m); store(d);
  if(document.querySelector('#sheetBody .thread')) appendMsg(m,d); };
window.showChat=function(open){ if(window.ATLAS_REAL) return liveShow(open); open(); TAB='chat'; render(); toBottom(); };

// ---------- LIVE: signed-in accounts. The database decides who can read and post (supabase/migrations/20261231_group_chat.sql) ----------
const PAGE=50, R={}, DRAFT={}, ASKED={}; // R: group id -> {m:messages oldest first, more, ok, err}
let rdN=0, UN={}, chan=null, unT=null, readAt={};
const SB=()=>window.ATLAS_SB, UIDME=()=>window.ATLAS_UID&&window.ATLAS_UID(), who=i=>i===UIDME()?window.ATLAS_ME:i;
const T=v=>Date.parse(v)||0, byTime=(a,b)=>(a.st?1:0)-(b.st?1:0)||T(a.at)-T(b.at)||(a.at<b.at?-1:a.at>b.at?1:a.id<b.id?-1:1);
const clock=v=>new Date(v).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
const dayName=v=>{ const d=new Date(v), n=new Date(), y=new Date(n.getFullYear(),n.getMonth(),n.getDate()-1), same=(a,b)=>a.toDateString()===b.toDateString(); return same(d,n)?'Today':same(d,y)?'Yesterday':d.toLocaleDateString([],{weekday:'short',month:'short',day:'numeric',...(d.getFullYear()!==n.getFullYear()?{year:'numeric'}:{})}); };
const fromRow=x=>({id:x.id,u:who(x.user_id),x:x.body,at:x.created_at,tm:clock(x.created_at),rx:Object.fromEntries((x.message_reactions||[]).filter(e=>e.emoji).map(e=>[who(e.user_id),e.emoji]))});
const thread=()=>document.querySelector('#sheetBody .thread[data-live]');
const openG=()=>{ const t=thread(); return t&&/^#\/chat/.test(location.hash)&&!sheetEl().classList.contains('hidden')?t.dataset.live:null; };
const isGroup=g=>!!g&&/^[0-9a-f-]{36}$/i.test(g.id);
window.CHAT_CAN=()=>!window.ATLAS_REAL||isGroup(GRP());
// where the map and menu chat buttons go: the inbox, '' when there is no group to chat in
const myG=()=>(window.ATLAS_GROUPS||[]).filter(isGroup);
window.CHAT_HREF=()=>{ if(!window.ATLAS_REAL) return '#/chat'; return myG().length?'#/chats':''; };
function put(g,list){ const o=R[g]; if(!o) return; list.forEach(n=>{ const i=o.m.findIndex(x=>x.id===n.id); if(i<0) o.m.push(n); else o.m[i]={...n,rx:n.live?o.m[i].rx||{}:n.rx}; }); o.m.sort(byTime); }
const pageOf=(g,before)=>{ let q=SB().from('group_messages').select('id,user_id,body,created_at,message_reactions(user_id,emoji)').eq('group_id',g).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(PAGE); if(before) q=q.lte('created_at',before); return q; };
async function pull(g){ const o=R[g]||(R[g]={m:[],more:false,ok:false}); let res; try{ res=await pageOf(g); }catch(e){ res={error:e}; }
  if(res.error){ o.err=!o.ok; paint(g); return; } const got=res.data.map(fromRow), had=o.m.filter(x=>!x.st), old=got[got.length-1], full=got.length===PAGE;
  if(!o.ok||!got.length||(full&&had.length&&!had.some(x=>x.id===old.id)&&T(had[had.length-1].at)<T(old.at))){ o.m=o.m.filter(x=>x.st); o.more=full; } // first look, or too much was missed to join up
  o.ok=true; o.err=false; put(g,got); paint(g); }
async function earlier(g){ const o=R[g], first=o&&o.m.find(x=>!x.st); if(!first||o.busy) return; o.busy=true; o.stuck=false; paint(g,true); let res; try{ res=await pageOf(g,first.at); }catch(e){ res={error:e}; } o.busy=false; if(res.error){ o.stuck=true; paint(g,true); return; }
  const s=sc(), h=s.scrollHeight, y=s.scrollTop; o.more=res.data.length===PAGE; put(g,res.data.map(fromRow)); paint(g,true); s.scrollTop=y+s.scrollHeight-h; }
function paint(g,still){ const t=thread(); if(!t||t.dataset.live!==g) return; const o=R[g]||{m:[]}, s=sc(), low=s.scrollHeight-s.scrollTop-s.clientHeight<90, d={mine:{}}, L=[]; let day='';
  if(o.err) L.push(['err','<button type="button" class="sys chbtn" data-do="again">Could not load messages. Tap to try again.</button>']);
  else if(!o.ok) L.push(['load','<div class="sys">Loading…</div>']);
  else if(!o.m.length) L.push(['none','<div class="sys">No messages yet. Say hi 👋</div>']);
  if(o.more) L.push(['more','<button type="button" class="sys chbtn" data-do="more">'+(o.busy?'Loading…':o.stuck?'Could not load earlier messages. Tap to try again.':'Earlier messages')+'</button>']);
  const G=GRP(), lost=[];
  o.m.forEach(m=>{ const n=dayName(m.at); if(n!==day){ day=n; L.push(['d'+n,msgHtml({t:'sys',x:n})]); } const r={}; Object.entries(m.rx||{}).forEach(([u,e])=>{ if(u===window.ATLAS_ME) d.mine[m.id]=e; else r[e]=(r[e]||0)+1; });
    if(m.u!==window.ATLAS_ME&&!(window.ATLAS_USER&&window.ATLAS_USER(m.u))&&!ASKED[m.u]) lost.push(m.u); L.push([m.id,msgHtml({...m,r},d)]); });
  const have=new Map([...t.children].map(e=>[e.dataset.k,e])); let at=t.firstChild;
  L.forEach(([k,h])=>{ let e=have.get(k); if(!e||e._h!==h){ const q=document.createElement('template'); q.innerHTML=h.trim(); const n=q.content.firstChild; n.dataset.k=k; n._h=h; if(e){ n.style.animation='none'; if(at===e) at=e.nextSibling; e.remove(); } e=n; bind(e); const b=e.querySelector('.chretry'); if(b) b.onclick=()=>post(g,b.dataset.m); if(e.dataset.do) e.onclick=()=>e.dataset.do==='more'?earlier(g):pull(g); }
    have.delete(k); if(e===at) at=at.nextSibling; else t.insertBefore(e,at); });
  have.forEach(e=>e.remove()); if(low&&!still) s.scrollTop=s.scrollHeight; seen();
  if(lost.length&&window.ATLAS_PEOPLE_RELOAD){ lost.forEach(u=>ASKED[u]=1); window.ATLAS_PEOPLE_RELOAD().then(()=>paint(g)); } } // someone who joined after this page loaded
function seen(){ const g=openG(); if(!g||document.visibilityState!=='visible') return; const o=R[g], l=o&&o.m.filter(x=>!x.st&&x.u!==window.ATLAS_ME).pop(); if(!l||readAt[g]===l.at) return; readAt[g]=l.at; UN[g]=0; rdN++; count();
  SB().rpc('chat_read',{p_group:g,p_at:l.at}).then(r=>{ rdN++; if(r.error) delete readAt[g]; },()=>{ delete readAt[g]; }); }
const count=window.CHAT_COUNT=()=>{ if(!window.ATLAS_REAL) return; const nav=document.querySelector('#nav [data-r="leaderboard"]'); if(nav&&!nav.querySelector('.cun')) nav.insertAdjacentHTML('beforeend','<i class="cun" data-cun="*" hidden></i>');
  if(window.ATLAS_PUSH) ATLAS_PUSH.chats(UN); drawInbox(); const all=Object.values(UN).reduce((a,b)=>a+b,0); document.querySelectorAll('[data-cun]').forEach(e=>{ const n=e.dataset.cun==='*'?all:UN[e.dataset.cun]||0; e.hidden=!n; e.textContent=n>99?'99+':n; e.setAttribute('aria-label',n+(n===1?' unread message':' unread messages')); }); swHint(); window.gmPillLay&&gmPillLay(); };
const unread=()=>{ clearTimeout(unT); unT=setTimeout(async()=>{ const n=rdN; try{ const {data,error}=await SB().rpc('chat_unread'); if(error||!data) return; if(n!==rdN) return unread(); /* a chat was read meanwhile: this answer is old */ UN=data; const g=openG(); if(g&&document.visibilityState==='visible') UN[g]=0; count(); }catch(e){} },250); };
async function post(g,id){ const o=R[g], m=o&&o.m.find(x=>x.id===id); if(!m||m.st==='send') return; m.st='send'; paint(g); let e, data;
  try{ ({error:e,data}=await SB().from('group_messages').insert({id,group_id:g,body:m.x}).select('id,user_id,body,created_at')); }catch(x){ e=x; }
  if(!e) put(g,[{...fromRow(data[0]),live:1}]); else if(e.code==='23505') return pull(g); // an earlier try did arrive
  else { const n=o.m.find(x=>x.id===id); if(n&&n.st){ n.st='fail'; n.why=e.code==='42501'?'Not sent. You’re no longer in this group.':/PT429/.test(e.code||'')?'Not sent. That’s a lot at once, wait a minute.':'Not sent.'; } }
  paint(g); }
function liveReact(id,e){ const g=openG(), m=g&&R[g].m.find(x=>x.id===id); if(!m) return; const me=window.ATLAS_ME, was=m.rx[me], now=was===e?'':e; const set=v=>{ const x=R[g].m.find(x=>x.id===id); if(x){ x.rx={...x.rx}; if(v) x.rx[me]=v; else delete x.rx[me]; paint(g); } }; set(now);
  SB().rpc('chat_react',{p_message:id,p_emoji:now}).then(r=>{ if(r.error) set(was); },()=>set(was)); }
function liveShow(open){ const g=GRP(); if(!isGroup(g)){ location.replace('#/leaderboard'); return; } const y0=sc().scrollTop, up=openG()===g.id&&sc().scrollHeight-y0-sc().clientHeight>=90; open(); const body=document.getElementById('sheetBody');
  if(VIA){ VIA=false; history.replaceState({...history.state,inbox:1},''); }
  body.innerHTML=`<div class="chx">${switcher(g.id)}<div class="ch-head"><div class="ch-stack">${g.members.slice(0,6).map(av).join('')}</div><div><h2>${E(g.name)}</h2><div class="sub">${g.members.length} member${g.members.length===1?'':'s'}</div></div></div><div class="thread" data-live="${E(g.id)}"></div>
<form class="composer" id="chForm"><input id="chIn" maxlength="500" autocomplete="off" placeholder="Message ${E(g.name)}…"><button class="ib send" aria-label="Send">➤</button></form></div>`;
  if(window.ATLAS_PUSH) ATLAS_PUSH.bellFor(g); const f=body.querySelector('#chForm'), inp=f.querySelector('#chIn'); inp.value=DRAFT[g.id]||''; inp.oninput=()=>{ DRAFT[g.id]=inp.value; };
  f.onsubmit=e=>{ e.preventDefault(); const x=inp.value.trim(), o=R[g.id]; if(!x||!o) return; inp.value=''; DRAFT[g.id]=''; const at=new Date().toISOString(), id=crypto.randomUUID(); o.m.push({id,u:window.ATLAS_ME,x,at,tm:clock(at),rx:{}}); post(g.id,id); toBottom(); };
  R[g.id]=R[g.id]||{m:[],more:false,ok:false}; bindSwitch(body); count(); paint(g.id,up); hold(); if(up) sc().scrollTop=y0; else toBottom(); pull(g.id).then(()=>{ if(!up&&openG()===g.id) toBottom(); }); }
// ---------- INBOX (#/chats): every group with its newest message, and the group pills inside a chat ----------
const LAST={}; let VIA=false, boxErr=false, boxOk=false, boxAsk=''; // LAST: group id -> its newest message row
const boxEl=()=>/^#\/chats$/.test(location.hash)&&!sheetEl().classList.contains('hidden')?document.querySelector('#sheetBody .chbox'):null;
const note=x=>{ const o=LAST[x.group_id]; if(!o||T(x.created_at)>=T(o.created_at)) LAST[x.group_id]=x; };
const newest=g=>{ const l=LAST[g], m=R[g]&&R[g].m.filter(x=>!x.st).pop(), a=l&&{u:who(l.user_id),x:l.body,at:l.created_at}; return m&&(!a||T(m.at)>T(a.at))?m:a; };
// one request for all groups together: the newest message of each
async function lasts(){ let r; try{ r=await SB().from('groups').select('id,group_messages(id,group_id,user_id,body,created_at)').order('created_at',{referencedTable:'group_messages',ascending:false}).limit(1,{referencedTable:'group_messages'}); }catch(e){ r={error:e}; }
  boxErr=!!r.error; if(!r.error){ boxOk=true; r.data.forEach(g=>(g.group_messages||[]).forEach(note)); } count(); }
const when=v=>{ const n=dayName(v), d=new Date(v); return n==='Today'?clock(v):n==='Yesterday'?n:d.toLocaleDateString([],{month:'short',day:'numeric',...(d.getFullYear()!==new Date().getFullYear()?{year:'numeric'}:{})}); };
function drawInbox(){ const b=boxEl(); if(!b) return; const G=myG(), at=g=>{ const m=newest(g.id); return m?T(m.at):0; };
  const h=G.map(g=>[g,at(g)]).sort((a,b)=>b[1]-a[1]).map(([g])=>{ const m=newest(g.id), oth=(g.members||[]).filter(i=>i!==window.ATLAS_ME&&window.ATLAS_USER&&window.ATLAS_USER(i)), f=(oth.length?oth:[window.ATLAS_ME]).slice(0,3);
    const tx=m?(m.u===window.ATLAS_ME?'You':U(m.u).name.split(' ')[0])+': '+m.x:boxOk?'No messages yet. Say hi 👋':boxErr?'Could not load the last message':'Loading…';
    return `<a class="mitem chg${UN[g.id]?' un':''}" href="#/chat/${E(g.id)}"><span class="ch-stack">${f.map(av).join('')}</span><span class="mtx2"><b>${E(g.name)}</b><small>${E(tx)}</small></span><span class="chr"><time>${m?E(when(m.at)):''}</time><i class="cun" data-cun="${E(g.id)}" hidden></i></span></a>`; }).join('');
  if(b._h!==h){ const on=b.contains(document.activeElement)&&document.activeElement.getAttribute('href'); b._h=h; b.innerHTML=h; if(on){ const a=[...b.children].find(e=>e.getAttribute('href')===on); if(a) a.focus({preventScroll:true}); } }
  const k=Object.keys(UN).filter(i=>UN[i]&&!G.some(g=>g.id===i)).join(); if(k&&k!==boxAsk&&window.ATLAS_PEOPLE_RELOAD){ boxAsk=k; window.ATLAS_PEOPLE_RELOAD().then(count); } } // a group joined on another device
window.showInbox=open=>{ if(!window.ATLAS_REAL){ location.replace('#/chat'); return; } if(!myG().length){ location.replace('#/leaderboard'); return; }
  open(); const b=document.getElementById('sheetBody'); b.innerHTML='<h2>Chats</h2><div class="mlist chbox"></div>'; b.querySelector('.chbox').onclick=e=>{ if(e.target.closest('a')&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey) VIA=true; }; VIA=false; count(); lasts(); };
// go to another chat screen in place of this one, so Back never walks through every group that was looked at
const swap=h=>{ history.replaceState(history.state,'',h); dispatchEvent(new HashChangeEvent('hashchange')); };
window.CHAT_BACK=()=>{ if(!window.ATLAS_REAL||!/^#\/chat$/.test(location.hash)||!myG().length) return false; const s=history.state; if(s&&s.inbox) history.back(); else swap('#/chats'); return true; };
const switcher=id=>{ const G=myG(); return G.length<2?'':`<div class="chsw"><div class="chswin" role="group" aria-label="Your group chats">${G.map(g=>`<button type="button" data-g="${E(g.id)}" class="${g.id===id?'on':''}"${g.id===id?' aria-current="true"':''}><span>${E(g.name)}</span><i class="cun" data-cun="${E(g.id)}" hidden></i></button>`).join('')}</div></div>`; };
function bindSwitch(body){ const s=body.querySelector('.chswin'); if(!s) return; s.querySelectorAll('button').forEach(b=>b.onclick=()=>{ if(!b.classList.contains('on')) swap('#/chat/'+b.dataset.g); }); const o=s.querySelector('.on'); if(o) s.scrollLeft=o.offsetLeft-(s.clientWidth-o.offsetWidth)/2; s.addEventListener('scroll',swHint,{passive:true}); }
// a red dot at the edge of the strip while a group with unread messages is scrolled out of sight there
function swHint(){ const s=document.querySelector('#sheetBody .chswin'); if(!s) return; const r=s.getBoundingClientRect(), B=[...s.querySelectorAll('.cun:not([hidden])')].map(e=>e.getBoundingClientRect()); s.parentNode.classList.toggle('hl',B.some(b=>b.left<r.left)); s.parentNode.classList.toggle('hr',B.some(b=>b.right>r.right+1)); }
const catchUp=()=>{ if(!UIDME()) return; unread(); if(boxEl()) lasts(); const g=openG(); if(g){ delete readAt[g]; pull(g); } };
window.CHAT_START=()=>{ if(chan||!window.ATLAS_REAL) return; const rx=p=>{ const n=p.new; if(!n||!n.message_id) return; Object.keys(R).forEach(g=>{ const m=R[g].m.find(x=>x.id===n.message_id); if(m){ m.rx={...m.rx}; const u=who(n.user_id); if(n.emoji) m.rx[u]=n.emoji; else delete m.rx[u]; paint(g); } }); };
  chan=SB().channel('atlas-chat').on('postgres_changes',{event:'INSERT',schema:'public',table:'group_messages'},p=>{ const n=p.new; if(!n||!n.id) return; note(n); if(boxEl()) count(); put(n.group_id,[{...fromRow(n),live:1}]); paint(n.group_id); if(n.user_id!==UIDME()&&!(openG()===n.group_id&&document.visibilityState==='visible')) unread(); })
    .on('postgres_changes',{event:'INSERT',schema:'public',table:'message_reactions'},rx).on('postgres_changes',{event:'UPDATE',schema:'public',table:'message_reactions'},rx)
    .on('system',{},p=>{ if(p&&p.status==='ok') catchUp(); }) // live delivery is running (first time, or again after a drop): fetch whatever was missed before it
    .subscribe(); unread();
  addEventListener('visibilitychange',()=>{ if(document.visibilityState==='visible') catchUp(); }); addEventListener('online',catchUp); setInterval(()=>{ if(document.visibilityState==='visible') catchUp(); },60000); };
})();
