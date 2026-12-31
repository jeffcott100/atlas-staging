// Trip ratings swipe deck: after a trip is saved, rate each place once (loved / liked / okay / not for me). localStorage only, never scored.
(function(){
const RK='atlas.ratings';
// App-style line icons for ratings + the rate star (replace native emoji so they match the deck's icon set). Shared via window.ATLAS_RI.
const RIP={love:'<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0112 7.2a4.3 4.3 0 017.5 2.6C19.5 15.4 12 20 12 20z" fill="currentColor" fill-opacity=".22"/>',
  rec:'<path d="M7.5 11v9h-3.5v-9zM7.5 11l3.8-7c1.5 0 2.5 1.2 2.1 2.7L12.6 10h5.6a2 2 0 012 2.3l-1.2 5.9a2.2 2.2 0 01-2.2 1.8H7.5"/>',
  no:'<g transform="rotate(180 12 12)"><path d="M7.5 11v9h-3.5v-9zM7.5 11l3.8-7c1.5 0 2.5 1.2 2.1 2.7L12.6 10h5.6a2 2 0 012 2.3l-1.2 5.9a2.2 2.2 0 01-2.2 1.8H7.5"/></g>',
  neutral:'<circle cx="12" cy="12" r="8.6"/><path d="M8.6 14.6h6.8"/><circle cx="9.2" cy="9.8" r=".6" fill="currentColor"/><circle cx="14.8" cy="9.8" r=".6" fill="currentColor"/>',
  star:'<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" fill="currentColor" fill-opacity=".25"/>'};
const AI=(k,sz,sw)=>window.ATLAS_ICO?window.ATLAS_ICO(k,sz,sw||2.2):''; // the app's shared icon set
const RI=(k,sz=20)=>RIP[k]?`<svg class="rico rico-${k}" viewBox="0 0 24 24" width="${sz}" height="${sz}" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle;flex:none" aria-hidden="true">${RIP[k]}</svg>`:'';
window.ATLAS_RI=RI;
const load=()=>{ try{ return JSON.parse(localStorage.getItem(RK))||{}; }catch(e){ return {}; } };
const CN=()=>window.ATLAS_CANON, cof=(c,n)=>CN()?CN().of(c,n):n, grp=(c,n)=>CN()?CN().group(c,n):[n];
// A linked place (park + UNESCO site, curated + official name) keeps ONE rating under its canonical key.
const xb=(c,n)=>CN()&&CN().xb?CN().xb(c,n):null, xbm=k=>CN()&&CN().xbMembers?CN().xbMembers(k):[];
const store=(code,n,v)=>{ const x=xb(code,n); if(x){ const d=load(); xbm(x).forEach(([c,a])=>{ delete d[c+'|'+a]; grp(c,a).forEach(b=>delete d[c+'|'+b]); }); delete d[x]; if(v) d[x]=v; localStorage.setItem(RK,JSON.stringify(d)); return; } const d=load(), k=code+'|'+cof(code,n); grp(code,n).forEach(a=>{ if(code+'|'+a!==k) delete d[code+'|'+a]; }); if(v){ delete d[k]; d[k]=v; } else delete d[k]; localStorage.setItem(RK,JSON.stringify(d)); };
const getR=(code,n,from)=>{ const d=from||load(); const x=xb(code,n); if(x){ if(d[x]) return norm(d[x]); for(const [c,a] of xbm(x)){ const v=d[c+'|'+a]||grp(c,a).map(b=>d[c+'|'+b]).find(Boolean); if(v) return norm(v); } } const v=d[code+'|'+cof(code,n)]; if(v) return norm(v); const g=grp(code,n); for(let i=g.length-1;i>=0;i--){ const x=d[code+'|'+g[i]]; if(x) return norm(x); } return null; };
// One-time merge of duplicate keys already stored: the latest-written (last in insertion order) wins; the original object is backed up, nothing is lost.
function migrate(){ if(!CN()) return 0; const d=load(), out={}, ks=Object.keys(d); let moved=0;
  ks.forEach(k=>{ const i=k.indexOf('|'), c=k.slice(0,i), n=k.slice(i+1), ck=c+'|'+cof(c,n); if(ck!==k) moved++; if(ck in out){ moved++; delete out[ck]; } out[ck]=d[k]; });
  if(!moved) return 0; if(!localStorage.getItem('atlas.ratingsBak')) localStorage.setItem('atlas.ratingsBak',JSON.stringify(d)); localStorage.setItem(RK,JSON.stringify(out)); return moved; }
const E=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const GR={Territory:['#7fd0c8','#e2f4f1'],City:['#7fb7d6','#dcecf3'],UNESCO:['#e9c45a','#fbf2d5'],Nature:['#8fc9a0','#e3f3e6']};
const ICO={love:RI('love',18),rec:RI('rec',18),no:RI('no',18),neutral:RI('neutral',18)}, LBL={love:'Loved',rec:'Liked',neutral:'Okay',no:'Not for me'};
const norm=v=>v==='skipped'||v==='skip'?'neutral':v;
let WHCI=null, H={};
const typeOf=(c,n)=>H.typeOf(c,n), cname=c=>H.cname(c), iso2=c=>H.iso2(c), ptxt=n=>H.ptxt?H.ptxt(n):n, avSrc=k=>H.avSrc(k), bannerUrl=c=>H.bannerUrl?H.bannerUrl(c):'', npIcon=n=>H.npIcon?H.npIcon(n):'';
const whcIco=n=>{ if(!WHCI){ WHCI={}; (window.WHC||[]).forEach(r=>{ WHCI[r[0]]=[r[5],r[4]]; }); } return WHCI[n]; };
function artOf(code,n,grp){ if(grp==='City'){ const ci=(window.CITYIMG||{})[code+'|'+n]; if(ci) return 'assets/citybadges/'+ci; } if(H.art){ const a=H.art(code,n,grp); if(a) return a; } const b=(window.PLACE_BADGES||{})[n]; if(b) return badgeSrc(b);
  const w=whcIco(n); if(w&&w[0]) return badgeSrc(w[0]);
  if(grp==='Nature'&&typeof npIcon==='function'){ const i=npIcon(n); if(i) return badgeSrc(i); }
  return (H.sym&&H.sym(grp,code,n)) || flagSrc(code); }
const flagSrc=code=>{ const a=iso2(code); return a?'assets/flags-circle/'+a+'.svg':''; };
// Build cards: trip places (cities / UNESCO / nature) + parks & natural sites ticked with the trip.
function cropSt(src){ const m=String(src||'').match(/assets\/(.+)$/), c=m&&(window.BADGECROP||{})[m[1]]; return c?` style="transform:translate(${c[1]}%,${c[2]}%) scale(${c[0]})"`:''; }
function items(code,places,extras,out=[],seen=new Set()){
  const add=(n,grp,kind)=>{ if(!n||seen.has(code+'|'+cof(code,n))) return; seen.add(code+'|'+cof(code,n)); out.push({c:code,n,grp,kind,art:artOf(code,n,grp),sym:H.sym?H.sym(grp,code,n):''}); };
  (places||[]).forEach(n=>{ const t=typeOf(code,n), w=whcIco(n);
    if(H.isTerr&&H.isTerr(code,n)) add(n,'Territory','Territory');
    else if(t==='City') add(n,'City','City');
    else if(t==='UNESCO') add(n,w&&w[1]==='n'?'Nature':'UNESCO',w&&w[1]==='n'?'Nature · UNESCO':'UNESCO');
    else add(n,'Nature','Nature'); });
  (extras||[]).forEach(([n,k])=>add(n,'Nature',k==='np'?'National park':whcIco(n)?'Nature · UNESCO':'Nature'));
  return out; }
function open(o){ H=o.h||{}; const G=o.groups||[{code:o.code,places:o.places,extras:o.extras}], P=[], seen=new Set(); G.forEach(g=>items(g.code,g.places,g.extras,P,seen)); if(!P.length) return;
  { const az=(a,b)=>String(a).localeCompare(String(b),'en'); P.sort((a,b)=>az(cname(a.c),cname(b.c))||az(a.c,b.c)||az(ptxt(a.n),ptxt(b.n))); } // Dec 30 (Jeff): country by country, countries A to Z, places A to Z inside each
  const CS=[...new Set(P.map(p=>p.c))], code=CS[0];
  const PM=o.mode==='place', N=P.length, d=new Date(String(o.start||'').length>=7?String(o.start).slice(0,10)+'T12:00':Date.now()), dt=isNaN(d)?new Date():d;
  const mon=dt.toLocaleDateString('en-US',{month:'long',year:'numeric'}), short=dt.toLocaleDateString('en-US',{month:'short',year:'numeric'});
  const R0=load(), R=P.map(p=>getR(p.c,p.n)||'neutral'), DONE=P.map(()=>false); let i=0, C=code, flyT=0; // C: the country deck that is open
  const me=H.me, mc=H.countries||0, mp=H.nplaces||0;
  let ak=localStorage.getItem('atlas.avatar'); if(ak&&window.avFix) ak=window.avFix(ak);
  const pl=(n,one,many)=>n+' '+(n===1?one:many), rows=CS.map(c=>[c,cname(c),P.filter(p=>p.c===c).length]).sort((a,b)=>String(a[1]).localeCompare(String(b[1]))); // one row per country in this batch, A to Z
  const head=cls=>`<div class="trips ${cls}${rows.length>1?' many':''}" role="list"${rows.length>1?' tabindex="0" aria-label="Places to rate by country"':''}>${rows.map(([c,nm,n])=>{ const f=flagSrc(c); return `<div class="trip" role="listitem">${f?`<img class="tfl" src="${f}" alt="">`:''}<div><b>${E(nm)} · ${pl(n,'place','places')}</b></div></div>`; }).join('')}</div>`;
  // Each country is a small deck: tap one to rate its places next. Finished decks leave the list, unrated places stay in theirs.
  const left=c=>P.reduce((a,p,k)=>a+(!DONE[k]&&p.c===c?1:0),0), nextIn=(c,not)=>P.findIndex((p,k)=>!DONE[k]&&k!==not&&p.c===c), after=c=>{ const s=CS.indexOf(c); for(let j=1;j<=CS.length;j++){ const x=CS[(s+j)%CS.length]; if(left(x)) return x; } return ''; };
  function decks(){ const f=document.activeElement, fc=f&&root.contains(f)&&f.classList.contains('dk')?[f.parentNode,f.dataset.c]:null;
    const h=CS.filter(left).map(c=>{ const fl=flagSrc(c), n=left(c); return `<button type="button" class="trip dk${c===C?' on':''}" data-a="deck" data-c="${c}"${c===C?' aria-current="true"':''}>${fl?`<img class="tfl" src="${fl}" alt="">`:''}<span><b>${E(cname(c))}</b><small>${pl(n,'place','places')}</small></span></button>`; }).join('');
    root.querySelectorAll('.dks').forEach(b=>{ b.innerHTML=h; const o=b.querySelector('.dk.on'); if(o&&o.offsetWidth){ const r=o.getBoundingClientRect(), q=b.getBoundingClientRect(); if(r.top<q.top) b.scrollTop+=r.top-q.top-4; else if(r.bottom>q.bottom-14) b.scrollTop+=r.bottom-q.bottom+14; if(r.left<q.left+4||r.right>q.right-4) b.scrollLeft+=r.left-q.left-10; } });
    if(fc){ const t=fc[0].querySelector(`.dk[data-c="${fc[1]}"]`)||fc[0].querySelector('.dk.on'); if(t) t.focus({preventScroll:true}); } }
  function pick(c){ if(c===C||!left(c)) return; clearTimeout(flyT); C=c; render(); }
  const root=document.createElement('div'); root.id='rateDeck'; root.setAttribute('role','dialog'); root.setAttribute('aria-label','Rate your trip');
  root.innerHTML=`<div class="wrap"><div class="prof"><div class="me"><span class="av" style="background:${ak&&!(/^p\d+$/.test(ak)&&!(+ak.slice(1)>=24&&+ak.slice(1)<=29))?`color-mix(in srgb, ${E(me&&me.color||'#f08a7e')} 32%, #fff)`:E(me&&me.color||'#f08a7e')}">${ak?`<img src="${avSrc(ak)}" alt="">`:E((me&&me.name||'M')[0])}</span><div><h2>${E(me&&me.name||'Me')}</h2><small>${pl(mp,'place','places')} · ${pl(mc,'country','countries')}</small></div></div><div class="trips dks" role="group" aria-label="Places to rate by country"></div></div>
   <div class="screen"><div class="top"><button class="x" data-a="close" aria-label="Close">✕</button><h1>${PM?'Rate your place'+(N===1?'':'s'):'Rate your trip'}</h1><div class="prog"></div></div>
    <div class="bar"><i></i></div>${CS.length>1?'<div class="dks dkrow" role="group" aria-label="Places to rate by country"></div>':''}<div class="glg" aria-label="Gestures"><span class="gt">${AI('hand',14)}${AI('hand',14)} <b>Double tap</b> Love</span><span class="gl"><i class="hd l">${AI('hand',14)}</i> <b>Left</b> Not for me</span><span class="gr"><i class="hd r">${AI('hand',14)}</i> <b>Right</b> Liked</span><span class="gd"><i class="hd d">${AI('hand',14)}</i> <b>Down</b> Okay</span></div>
    <div class="deck"></div>
    <div class="acts"><button class="n" data-a="left" aria-label="Not for me">${RI('no',28)}</button><button class="s" data-a="neutral" aria-label="Okay">${RI('neutral',24)}</button><button class="y" data-a="right" aria-label="Liked">${RI('rec',28)}</button><button class="lv" data-a="love" aria-label="Loved">${RI('love',30)}</button></div>

    <div class="tut" role="dialog" aria-label="How to rate"><div class="tbox"><h2>How to rate</h2><p>Swipe the card, or use the buttons below it.</p>
     <div class="tg"><div class="tr"><div class="tm"><i class="tc sr"></i><em class="tf"><i class="hd r">${AI('hand',22)}</i></em></div><div><b>Swipe right</b><span>${RI('rec',16)} Liked it</span></div></div>
     <div class="tr"><div class="tm"><i class="tc sl"></i><em class="tf"><i class="hd l">${AI('hand',22)}</i></em></div><div><b>Swipe left</b><span>${RI('no',16)} Not for me</span></div></div>
     <div class="tr"><div class="tm"><i class="tc sd"></i><em class="tf"><i class="hd d">${AI('hand',22)}</i></em></div><div><b>Swipe down</b><span>${RI('neutral',16)} Okay</span></div></div>
     <div class="tr"><div class="tm"><i class="tc dt"></i><em class="tf tap">${AI('hand',22)}</em><em class="th">${RI('love',22)}</em></div><div><b>Double tap photo</b><span>${RI('love',16)} Loved it</span></div></div></div>
     <button class="cta" data-a="tutok">Got it</button><label class="tno"><input type="checkbox"> Don't show again</label></div></div>
    <div class="panel hide" data-p="entry">${head('ptrip')}<div class="big">${AI('check',54,1.8)}</div><h2>${PM?'Added to your map!':'Trip saved!'}</h2><p>Rate ${N} place${N===1?'':'s'}. Saved as you go.</p><div class="thumbs">${P.map(p=>`<img src="${E(p.art)}" alt="">`).join('')}</div><button class="cta" data-a="start">Start swiping</button><button class="later" data-a="close">Maybe later</button></div>
    <div class="panel tall hide" data-p="done"></div></div></div>`;
  document.body.appendChild(root);
  if(localStorage.getItem('atlas.rateTutOff')==='1') root.querySelector('.tut').remove();
  const $=s=>root.querySelector(s), deck=$('.deck');
  const close=()=>{ root.remove(); document.removeEventListener('keydown',key); if(o.onClose) setTimeout(o.onClose,50); };
  const key=e=>{ if(e.key==='Escape') close(); else if(!$('[data-p=entry]').classList.contains('hide')||!$('[data-p=done]').classList.contains('hide')) return; else if(e.key==='ArrowLeft') fly('left'); else if(e.key==='ArrowRight') fly('right'); };
  document.addEventListener('keydown',key);
  function mk(k){ const p=P[k], c=document.createElement('div'), g=GR[p.grp]||GR.City, fl=flagSrc(p.c), cn=cname(p.c);
    c.className='card'; c.innerHTML=`<div class="ph" style="background:linear-gradient(160deg,${g[0]},${g[1]})"><span class="kind">${H.pill?H.pill(p.grp,p.kind):E(p.kind)}</span><span class="artw"><img class="art" src="${E(p.art||p.sym)}" alt=""${cropSt(p.art)}></span></div><div class="bd">${fl?`<img class="flag" src="${fl}" alt="">`:''}<div class="nm"><h3 title="${E(ptxt(p.n))}">${E(ptxt(p.n))}</h3><div class="when">${E(cn)}</div></div></div>`;
    return c; }
  { const s=$('.dkrow'); if(s) s.addEventListener('wheel',e=>{ if(!e.deltaX&&e.deltaY){ s.scrollLeft+=e.deltaY; e.preventDefault(); } },{passive:false}); }
  function render(){ const dn=DONE.filter(Boolean).length; deck.innerHTML=''; $('.prog').textContent=Math.min(dn+1,N)+'/'+N; $('.bar i').style.width=(dn/N*100)+'%';
    if(dn<N&&!left(C)) C=after(C); decks(); if(dn>=N) return finish(); i=nextIn(C,-1); let nx=nextIn(C,i); if(nx<0){ const c2=after(C); if(c2&&c2!==C) nx=nextIn(c2,-1); }
    if(nx>=0){ const u=mk(nx); u.classList.add('under'); deck.append(u); } const c=mk(i); deck.append(c); drag(c); }
  const stamps=()=>{};
  function fly(dir){ const c=deck.querySelector('.card:not(.under)'); if(!c||c.dataset.gone) return; c.dataset.gone=1;
    R[i]=dir==='love'?'love':dir==='right'?'rec':dir==='left'?'no':'neutral'; store(P[i].c,P[i].n,R[i]); DONE[i]=true;
    const mv=dir==='left'?'left':'right'; if(dir==='left'||dir==='right') stamps(c,mv==='right'?120:-120); ;
    c.style.transition='transform .4s ease-in,opacity .4s'; c.style.transform=dir==='neutral'?'translateY(120%) scale(.9)':mv==='right'?'translate(160%,-10%) rotate(25deg)':'translate(-160%,-10%) rotate(-25deg)'; c.style.opacity=0;
    const u=deck.querySelector('.under'); if(u){ u.style.transition='transform .3s'; u.style.transform='none'; } clearTimeout(flyT); flyT=setTimeout(render,380); }
  function pop(){ const h=document.createElement('div'); h.className='hpop'; h.innerHTML=RI('love',64); deck.append(h); setTimeout(()=>h.remove(),900); }
  function drag(c){ let sx,sy,on=false,dx=0,dy=0;
    c.addEventListener('pointerdown',e=>{ on=true; sx=e.clientX; sy=e.clientY; c.setPointerCapture(e.pointerId); c.style.transition='none'; });
    c.addEventListener('pointermove',e=>{ if(!on) return; dx=e.clientX-sx; dy=e.clientY-sy; c.style.transform=`translate(${dx}px,${Math.max(0,dy)*.6}px) rotate(${dx/14}deg)`; stamps(c,dx); });
    let lt=0; const end=e=>{ if(!on) return; on=false; if(Math.abs(dx)<10&&Math.abs(dy)<10&&e&&e.type==='pointerup'&&(r=>sy>=r.top&&sy<=r.bottom)(c.querySelector('.ph').getBoundingClientRect())){ const t=Date.now(); if(t-lt<320){ lt=0; c.style.transform=''; pop(); const hb=c.querySelector('.heart'); if(hb) hb.classList.add('on'); setTimeout(()=>{ if(c.isConnected) fly('love'); },420); dx=0; dy=0; return; } lt=t; } if(dx>90) fly('right'); else if(dx<-90) fly('left'); else if(dy>90) fly('neutral'); else { c.style.transition='transform .25s'; c.style.transform=''; stamps(c,0); } dx=0; dy=0; };
    c.addEventListener('pointerup',end); c.addEventListener('pointercancel',end); }
  function finish(){ const dn=$('[data-p=done]');
    $('.bar i').style.width='100%'; deck.innerHTML='';
    dn.innerHTML=`<div class="big">${AI('party',54,1.8)}</div><h2>${PM?'Thanks for rating!':'Trip rated!'}</h2><p>Friends will see your picks.</p><div class="list">${P.map((p,k)=>`<div class="row"><img src="${E(p.art)}" alt="">${E(ptxt(p.n))}<button type="button" class="ico" data-k="${k}" title="Tap to change rating" aria-label="Change rating">${ICO[R[k]]} <small>${LBL[R[k]]}</small></button></div>`).join('')}</div><div class="dnbar"><button class="cta" data-a="close">Done</button></div>`; dn.scrollTop=0;
    dn.querySelectorAll('.list .ico').forEach(b=>b.onclick=()=>{ const k=+b.dataset.k, nx={love:'rec',rec:'neutral',neutral:'no',no:'love'}[R[k]]||'love'; R[k]=nx; store(P[k].c,P[k].n,nx); b.innerHTML=ICO[nx]+' <small>'+LBL[nx]+'</small>'; });
    dn.classList.remove('hide'); }
  root.addEventListener('click',e=>{ const a=e.target.closest('[data-a]'); if(!a) return; const v=a.dataset.a;
    if(v==='tutok'){ const t=$('.tut'); if(t.querySelector('input').checked) localStorage.setItem('atlas.rateTutOff','1'); t.remove(); return; } if(v==='close') close(); else if(v==='start'){ $('[data-p=entry]').classList.add('hide'); render(); } else if(v==='deck') pick(a.dataset.c); else fly(v); });
  render(); }
window.AtlasRate={open, LBL, ICO, get:getR, migrate, set:(c,n,v)=>{ if(LBL[v]) store(c,n,v); }, cat:(c,n,k,h)=>{ if(h) H=h; const it=items(c,k?[]:[n],k?[[n,k]]:[])[0]; return it?it.grp:''; }, all:()=>{ const d=load(), o={}, C=CN(); Object.keys(d).forEach(k=>{ const v=norm(d[k]); if(!v) return; const h=k.startsWith('XB|')&&C&&C.xbHome?C.xbHome(k):null; o[h?h[0]+'|'+cof(h[0],h[1]):k]=v; }); return o; }};
})();
