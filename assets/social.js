/* Social: friend invites, For you recommendations, friends' rankings per place. Friend ratings are fictional demo data. Hooks into the app shell via window.MK. */
(function(){
const M=()=>window.MK, $=s=>document.querySelector(s);
const AI=(k,z)=>window.ATLAS_ICO?window.ATLAS_ICO(k,z||16,2.2):'';
const RI=(k,z)=>window.ATLAS_RI?window.ATLAS_RI(k,z||14):'';
const RT={love:[RI('love'),'Loved',4],rec:[RI('rec'),'Liked',3],neutral:[RI('neutral'),'Okay',2],no:[RI('no'),'Not for me',1]};
const hsh=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return (h>>>0)/4294967296;};
const WHC=()=>{ if(!WHC.s) WHC.s=new Set((window.WHC||[]).map(r=>r[0])); return WHC.s; };
function typeOf(c,n){ if(M().isTerr&&M().isTerr(c,n)) return 'territory'; const P=(window.PLACES||{})[c]||{}; if((P.city||[]).includes(n)||(P.iconic||[]).includes(n)) return 'city'; if(WHC().has(n)||(P.site||[]).includes(n)) return 'site'; if((P.nature||P.nat||[]).includes(n)) return 'nature';
  // anything unlisted (searched / scanned cities like Washington, D.C.) uses the app's own category instead of defaulting to nature
  const a=M().ptype?M().ptype(c,n):'City'; return a==='UNESCO'?'site':a==='Parks & nature'?'nature':'city'; }
const TL={territory:'Territory',country:'Country',city:'City',site:'UNESCO',nature:'Nature'};
// fictional swipe ratings derived from each friend's real demo trips
function ratingsOf(uid){ const m=M(), out=[], seen=new Set();
  m.S.trips.filter(t=>t.user===uid).forEach(t=>{ if(!seen.has(t.country)){ seen.add(t.country); out.push({c:t.country,n:null,t:'country'}); }
    (t.places||[]).forEach(n=>{ const k=t.country+'|'+n; if(seen.has(k)) return; seen.add(k); out.push({c:t.country,n,t:typeOf(t.country,n)}); }); });
  if(window.ATLAS_REAL&&uid!==M().ME){ const u=m.ALLU.find(x=>x.id===uid)||{}, d=u.ratings||{}, C=window.ATLAS_CANON, cf=(c,n)=>C?C.of(c,n):n; // real members: only ratings they gave themselves
    Object.keys(u.extra||{}).forEach(k=>{ const c=k.slice(0,3); if(/^[A-Z]{3}\|(np|nat|pl)$/.test(k)) u.extra[k].forEach(n=>{ if(!seen.has(c+'|'+n)){ seen.add(c+'|'+n); out.push({c,n,t:typeOf(c,n)}); } }); });
    const have=new Set(out.filter(x=>x.n).map(x=>x.c+'|'+cf(x.c,x.n))); Object.keys(d).forEach(k=>{ const i=k.indexOf('|'), c=k.slice(0,i), n=k.slice(i+1); if(!/^[A-Z]{3}$/.test(c)||have.has(c+'|'+cf(c,n))) return; have.add(c+'|'+cf(c,n)); out.push({c,n,t:typeOf(c,n)}); });
    const L=out.filter(x=>x.n&&(x.v=AtlasRate.get(x.c,x.n,d))&&RT[x.v]); L.forEach(x=>{ x.real=1; x.sc=RT[x.v][2]+hsh(x.c+x.n+uid); });
    ['territory','city','site','nature'].forEach(t=>{ const l=L.filter(x=>x.t===t).sort((a,b)=>b.sc-a.sc); l.forEach((x,i)=>{ x.rank=i+1; x.of=l.length; }); }); return L; }
  out.forEach(x=>{ let r=hsh(uid+(x.n||x.c)); if(uid===M().ME&&x.t==='nature') r=.55+r*.45; x.v=r<.38?'love':r<.72?'rec':r<.9?'neutral':'no'; x.sc=RT[x.v][2]+hsh(x.c+(x.n||'')+uid); });
  ['country','territory','city','site','nature'].forEach(t=>{ const l=out.filter(x=>x.t===t).sort((a,b)=>b.sc-a.sc); l.forEach((x,i)=>{ x.rank=i+1; x.of=l.length; }); });
  if(uid===M().ME&&window.AtlasRate&&AtlasRate.all){ const C=window.ATLAS_CANON, cf=(c,n)=>C?C.of(c,n):n, have=new Set(out.filter(x=>x.n).map(x=>x.c+'|'+cf(x.c,x.n)));
    // every real rating (parks, extras, places off any trip) shows too, once per linked place
    Object.keys(AtlasRate.all()).forEach(k=>{ const i=k.indexOf('|'), c=k.slice(0,i), n=k.slice(i+1); if(!c||!n||have.has(c+'|'+cf(c,n))) return; have.add(c+'|'+cf(c,n)); out.push({c,n,t:typeOf(c,n),v:'rec',sc:0}); }); }
  if(uid===M().ME&&window.AtlasRate){ out.forEach(x=>{ const v=x.n&&AtlasRate.get(x.c,x.n); if(v&&RT[v]){ x.v=v; x.real=1; x.sc=RT[v][2]+hsh(x.c+x.n+uid); } }); for(let i=out.length-1;i>=0;i--) if(!out[i].real) out.splice(i,1); } // Dec 26: your own list shows only places you actually rated (no made-up 'Loved' on unrated countries)
  ['country','territory','city','site','nature'].forEach(t=>{ const l=out.filter(x=>x.t===t).sort((a,b)=>b.sc-a.sc); l.forEach((x,i)=>{ x.rank=i+1; x.of=l.length; }); });
  return out; }
const RC={}; const ratingsC=uid=>uid===M().ME||window.ATLAS_REAL?ratingsOf(uid):(RC[uid]||(RC[uid]=ratingsOf(uid)));
const friends=()=>M().S.users.filter(u=>u.id!==M().ME);
const nm=x=>x.n||M().cname(x.c);
const ofLbl=(x)=>`#${x.rank} of ${x.of} ${x.t==='country'?'countries':x.t==='city'?'cities':x.t==='site'?'UNESCO sites':x.t==='territory'?'territories':'nature spots'}`;
const av=(u,sz)=>`<span class="av" style="background:${M().avBg(u)}${sz?`;width:${sz}px;height:${sz}px`:''}">${M().avIn(u)}</span>`;
const stack=us=>`<span class="mkstack">${us.slice(0,4).map(u=>av(u)).join('')}</span>`;
const grpPill=()=>{ const m=M(); return `<button type="button" class="gpill"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><circle cx="17" cy="9.5" r="2.6"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M15 14.6c3 0 6 1.9 6 5.4"/></svg><span>${m.esc(m.curG().name)}</span><svg class="gcar" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg></button>`; };
// the picker above a page: same list as Ranks, redraws the page for the chosen group
const grpRow=(extra='')=>{ const m=M(); return m.noGrp()?'':`<h3 class="lbgh lbtop">${grpPill()}${extra}</h3><div class="gsw" role="listbox" hidden>${m.GRPS.map(g=>`<button type="button" role="option" data-g="${m.esc(g.id)}" class="${g.id===m.curG().id?'on':''}"><span>${m.esc(g.name)}</span>${g.id===m.curG().id?'<b>✓</b>':''}</button>`).join('')}</div>`; };
const wireGrp=again=>{ const m=M(), p=m.body().querySelector('.gpill'), w=m.body().querySelector('.gsw'); if(!p||!w) return; p.setAttribute('aria-haspopup','listbox'); p.setAttribute('aria-expanded','false'); p.onclick=()=>{ w.hidden=!w.hidden; p.setAttribute('aria-expanded',!w.hidden); }; w.querySelectorAll('button').forEach(b=>b.onclick=()=>{ m.setGrp(b.dataset.g); again(); }); };
const art=(x,big)=>{ const m=M(), src=x.n?m.art(x.c,x.n):(m.banner(x.c)||''); return `<span class="mkart mkbadge${big?' big':''}">${src?`<img class="mkbimg${x.n?"":" mkban"}" src="${src}" alt="">`:m.circFlag(x.c)}<i class="mkfl">${m.placeFlag?m.placeFlag(x.c,x.n):m.circFlag(x.c)}</i></span>`; };
const atlasTog=fy=>`<div class="mktog"><a${fy?'':' class="on"'} href="#/passport">Explored</a><a${fy?' class="on"':''} href="#/foryou">For you</a></div>`;
const subl=(x,inCat)=>{ const m=M(); return x.t==='country'?'<span class="mkcn">Country</span>':`<span class="mkcn">${m.esc(m.cname(x.c))}</span>${inCat&&(x.t==='city'||x.t==='nature')?'':' · '+TL[x.t]}`; }; // inCat: list already filtered to City / Nature, so no gray type label
const MATCHTIP='Match is the average of how friends in this group rated this place, with each friend weighted by how similarly they rated places you have both visited. Friends whose taste matches yours count more.';
const placeHref=x=>`#/place/${x.c}${x.n?'/'+encodeURIComponent(x.n):''}`;

// ---------- 1) invites ----------
const linkOf=g=>(location.host+location.pathname).replace(/index\.html$/,'')+'?invite='+(window.ATLAS_REAL?encodeURIComponent(g&&g.code||''):'demo');
let LINK='';
function inviteCard(){ const m=M(), me=m.user(M().ME), gm=m.gMembers(m.curG()), FV={}; gm.forEach(u=>{ const f=m.firstVisit(u.id); Object.keys(f).forEach(c=>{ if(!FV[c]||f[c]<FV[c]) FV[c]=f[c]; }); }); const GC=m.allCountries().filter(c=>m.counted(c)&&gm.some(u=>m.stats(u.id,c))).sort((a,b)=>(FV[a]||'9').localeCompare(FV[b]||'9')||m.cname(a).localeCompare(m.cname(b))), n=GC.length; // flags: earliest visit first
  return `<div class="mkinv" style="--uc:${me.color}"><div class="mkinvtop"><div class="logo sm" role="img" aria-label="Atlas"><span aria-hidden="true">Atl<svg class="la"><use href="#lgA"/></svg>s</span></div><span class="mkinvtag">Invite</span></div>
   <div class="row" style="gap:12px;margin-top:14px">${av(me,54)}<div style="flex:1;min-width:0"><b class="mkinvh">${m.esc(me.name)} invited you to ${m.esc(m.curG().name)}</b><div class="sub">${gm.length} explorer${gm.length===1?'':'s'} · ${n} countr${n===1?'y':'ies'} explored</div></div></div>
   <div class="mkinvflags">${GC.slice(0,9).map(c=>m.circFlag(c)).join('')}${GC.length>9?`<span class="mkmore">+${GC.length-9}</span>`:''}</div>
   <div class="mkinvcta">Join the group</div></div>`; }
function showInvite(native){ const m=M(); LINK=linkOf(m.curG());
  if(window.ATLAS_REAL&&!m.curG().code){ if(m.noGrp()){ m.openSheet(`<h2>Invite friends</h2><div class="sub">You’re not in a group yet. Create one to get an invite link for your friends, or open a friend’s link to join theirs.</div><div class="gnew" id="gNew"></div>`,'full'); m.newGroup($('#gNew')); return; } m.openSheet(`<h2>Invite friends</h2><div class="sub">The invite link for <b>${m.esc(m.curG().name)}</b> is switched off right now.</div>${grpRow()}`,'full'); wireGrp(()=>showInvite()); return; }
  m.openSheet(`<h2>Invite friends</h2><div class="sub">Anyone with the link joins <b>${m.esc(m.curG().name)}</b>. Groups hold up to ${m.GMAX}.</div>
   ${grpRow(`<span class="mkseats">${m.gMembers(m.curG()).length}/${m.GMAX} seats</span>`)}
   <label class="mklbl">Preview</label>${inviteCard()}
   <label class="mklbl">Invite link</label><div class="mklink"><span>${LINK}</span><button class="sharesm mkcopy" id="mkCopy">${m.ico('copy',14,2.4)||''}Copy link</button></div>
   <button class="btn" id="mkShare"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 002 2h10a2 2 0 002-2v-6"/></svg>Share invite</button>
`,'full');
  wireGrp(()=>showInvite());
  const URL=location.protocol+'//'+LINK, TXT=m.user(M().ME).name+' invited you to '+m.curG().name+' on Atlas: '+URL;
  $('#mkCopy').onclick=()=>{ (navigator.clipboard?navigator.clipboard.writeText(URL):Promise.reject()).then(()=>m.toast('Invite link copied'),()=>m.toast('Invite link copied')); };
  m.body().querySelectorAll('[data-via]').forEach(b=>b.onclick=()=>{ const k=b.dataset.via, t=encodeURIComponent(TXT);
    if(k==='sms') location.href='sms:?&body='+t; else if(k==='wa') window.open('https://wa.me/?text='+t,'_blank'); else if(k==='mail') location.href='mailto:?subject='+encodeURIComponent('Join me on Atlas')+'&body='+t; else showQR(URL); });
  $('#mkShare').onclick=()=>{ if(navigator.share) navigator.share({title:'Join me on Atlas',text:m.user(M().ME).name+' invited you to '+m.curG().name,url:URL}).catch(()=>{}); else $('#mkCopy').click(); };
  if(native) $('#mkShare').click(); }
function showQR(url){ let o=$('#mkNat'); if(o) o.remove(); o=document.createElement('div'); o.id='mkNat';
  o.innerHTML=`<div class="mknat mkqr"><div class="mknathd"><div><b>Scan to join</b><small>${LINK}</small></div><span class="mknatx">✕</span></div><img alt="QR code" src="https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=8&data=${encodeURIComponent(url)}"></div>`;
  document.body.appendChild(o); o.onclick=e=>{ if(e.target===o||e.target.closest('.mknatx')) o.remove(); }; }
function nativeSheet(){ const m=M(); let o=$('#mkNat'); if(o) o.remove(); o=document.createElement('div'); o.id='mkNat';
  o.innerHTML=`<div class="mknat"><div class="mknathd"><div class="mknatth">${av(m.user(M().ME),40)}</div><div><b>Join me on Atlas</b><small>${LINK}</small></div><span class="mknatx">✕</span></div>
   <div class="mknatppl">${[['Noor','#b0a8c8'],['Felix','#a8c3b6'],['Priya','#d8b79c'],['Sam','#9fb6d1']].map(([n,c])=>`<span><i style="background:${c}">${n[0]}</i><small>${n}</small></span>`).join('')}</div>
   <div class="mknatapps">${[['#34c759','Messages'],['#25d366','WhatsApp'],['#1e88e5','Mail'],['#8e8e93','More']].map(([c,l])=>`<span><i style="background:${c}"></i><small>${l}</small></span>`).join('')}</div>
   <div class="mknatlist"><div>Copy <span>⧉</span></div><div>Add to Reading List <span>∞</span></div></div></div>`;
  document.body.appendChild(o); o.onclick=e=>{ if(e.target===o||e.target.closest('.mknatx')) o.remove(); }; }
function injectEntries(r){ const m=M(), b=m.body();
  // groups: invite icon is rendered by app.js showGroups (batch4: no top Invite button)
  if(r==='profile'){ // Invite friends lives under Share my map (rendered by app.js)
  }
  if(r==='otherprofile'){ const vm=b.querySelector('#viewMap'); const uid=location.hash.split('/')[2]; if(vm&&!b.querySelector('.mkfr')) vm.insertAdjacentHTML('afterend',`<button class="btn ghost mkfr" onclick="location.hash='#/friend/${uid}'">${AI('medal',18)} ${m.esc(m.user(uid).name)}'s rankings</button>`); }
}
// ---------- 2) for you ----------
let FYT='city'; // places only: countries are not rated
// place wish list (countries use the app's WISH)
const WP=()=>{ try{ return JSON.parse(localStorage.getItem('atlas.wishp'))||[]; }catch(e){ return []; } };
const wkey=(c,n)=>c+'|'+(n||'');
const isWished=(c,n)=>n?WP().includes(wkey(c,n)):M().WISH.includes(c);
function toggleWish(c,n){ const on=!isWished(c,n); if(n){ const l=WP().filter(k=>k!==wkey(c,n)); if(on) l.unshift(wkey(c,n)); localStorage.setItem('atlas.wishp',JSON.stringify(l)); } else M().setWish(on?M().WISH.concat(c):M().WISH.filter(x=>x!==c)); M().toast(on?`☆ ${n||M().cname(c)} added to wish list`:`Removed from wish list`); return on; }
window.MKWISH={is:(c,n)=>isWished(c,n),toggle:(c,n)=>toggleWish(c,n)};
function beenThere(c,n){ const m=M(); if(n){ if(!m.hasMine(c,n)) m.cityToggle(c,n,true); m.toast(`✓ ${n} added to To rate`); } else location.hash='#/country/'+c; }
window.MKWISHP=()=>{ const m=M(), l=WP().map(k=>{ const [c,n]=k.split('|'); return {c,n,t:typeOf(c,n)}; }); if(!l.length) return '';
  return `<h3 class="mkplh">${AI('city',16)} Places <em class="cnt">${l.length}</em></h3><div class="wlist">${l.map(x=>`<a class="card wrow" href="${placeHref(x)}"><div class="row">${art(x)}<div style="flex:1;min-width:0"><b>${m.esc(x.n)}</b><div class="sub">${subl(x)}</div></div><button class="wx" data-unwishp="${m.esc(wkey(x.c,x.n))}" aria-label="Remove" onclick="event.preventDefault();event.stopPropagation();localStorage.setItem('atlas.wishp',JSON.stringify((JSON.parse(localStorage.getItem('atlas.wishp'))||[]).filter(k=>k!==this.dataset.unwishp)));this.closest('.wrow').remove()">✕</button></div></a>`).join('')}</div>`; };
// friend ratings strip on map place cards (avatar + emoji)
window.MKFR=(c,n)=>{ const m=M(); if(!c||!n) return ''; const l=m.S.users.map(u=>({u,x:ratingsC(u.id).find(y=>y.n&&(y.n===n||(y.n.length>4&&n.includes(y.n))))})).filter(r=>r.x).sort((a,b)=>b.x.sc-a.x.sc); if(!l.length) return '';
  return `<div class="sxl">Friends' ratings</div><a class="mkfrs" href="${placeHref({c:l[0].x.c,n:l[0].x.n})}">${l.slice(0,6).map(r=>`<span class="mkfr1" title="${m.esc(r.u.id===M().ME?'Me':r.u.name)}: ${RT[r.x.v][1]}">${av(r.u)}<i>${RT[r.x.v][0]}</i></span>`).join('')}<em>See all ›</em></a>`; };
// country centroids from UNESCO coordinates, for "nearby" similarity
function cent(c){ const C=cent.m||(cent.m=(()=>{ const a={}; (window.WHC||[]).forEach(r=>(r[1]||[]).forEach(k=>{ (a[k]=a[k]||[0,0,0]); a[k][0]+=r[2]; a[k][1]+=r[3]; a[k][2]++; })); const o={}; for(const k in a) o[k]={lat:a[k][0]/a[k][2],lon:a[k][1]/a[k][2]}; return o; })()); return C[c]; }
const km=(a,b)=>{ const R=Math.PI/180,h=Math.sin((b.lat-a.lat)*R/2)**2+Math.cos(a.lat*R)*Math.cos(b.lat*R)*Math.sin((b.lon-a.lon)*R/2)**2; return 12742*Math.asin(Math.min(1,Math.sqrt(h))); };
// Friends we can calibrate with: someone else in this group rated a place I rated too
const rkey=x=>x.c+'|'+(window.ATLAS_CANON?window.ATLAS_CANON.of(x.c,x.n):x.n);
const calib=()=>{ const mine=new Set(ratingsC(M().ME).filter(x=>x.n).map(rkey)); return !!mine.size&&friends().some(u=>ratingsC(u.id).some(x=>x.n&&mine.has(rkey(x)))); };
function recs(){ const m=M(), mine=ratingsC(M().ME), seen=new Set(mine.map(x=>x.c+'|'+(x.n||'')));
  const C={}; friends().forEach(u=>ratingsC(u.id).forEach(x=>{ const k=x.c+'|'+(x.n||''); if(!x.n||seen.has(k)) return; (C[k]=C[k]||{c:x.c,n:x.n,t:x.t,by:[]}).by.push({u,x}); }));
  const MI={}; mine.forEach(x=>{ if(x.n) MI[rkey(x)]=RT[x.v][2]; });
  const SIM={}; friends().forEach(u=>{ let d=0,k=0; ratingsC(u.id).forEach(x=>{ const j=x.n&&MI[rkey(x)]; if(j){ d+=Math.abs(j-RT[x.v][2]); k++; } }); SIM[u.id]={w:k?Math.max(.05,1-d/k/3):.3,k}; });
  // taste: what I loved / liked, by type, country and continent
  const good=mine.filter(x=>x.v==='love'||x.v==='rec'), tw={}, cw={}, kw={};
  good.forEach(x=>{ const w=x.v==='love'?2:1; tw[x.t]=(tw[x.t]||0)+w; cw[x.c]=(cw[x.c]||0)+w; const k=m.continentOf(x.c); kw[k]=(kw[k]||0)+w; });
  const tmax=Math.max(1,...Object.values(tw)), kmax=Math.max(1,...Object.values(kw)), cmax=Math.max(1,...Object.values(cw));
  // Dec 27: match by vibe. A rec only cites (and only scores against) loved/liked places that share a vibe with it.
  const VB=(c,n,t)=>window.VIBES?VIBES(c,n,t):new Set(), vw={}; good.forEach(x=>{ if(!x.n) return; x.vb=VB(x.c,x.n,x.t); x.vb.forEach(v=>vw[v]=(vw[v]||0)+(x.v==='love'?2:1)); }); const vmax=Math.max(1,...Object.values(vw));
  const lovedOf=(c,n,t)=>{ const mv=VB(c,n,t); if(!mv.size) return null; return good.filter(x=>x.n&&x.vb&&[...x.vb].some(v=>mv.has(v))).map(x=>({x,sh:[...x.vb].filter(v=>mv.has(v)),st:x.t===t?1:0,nr:x.c===c||(cent(c)&&cent(x.c)&&km(cent(c),cent(x.c))<1500)?1:0})).sort((a,b)=>b.sh.length-a.sh.length||b.st-a.st||b.nr-a.nr||b.x.sc-a.x.sc).map(o=>Object.assign({},o.x,{vibe:o.sh[0]}))[0]||null; };
  const content=(c,t,n)=>{ const k=m.continentOf(c), mv=VB(c,n,t); let vs=0; mv.forEach(v=>{ vs=Math.max(vs,(vw[v]||0)/vmax); }); return .3*((tw[t]||0)/tmax)+.15*((kw[k]||0)/kmax)+.1*((cw[c]||0)/cmax)+.45*vs; };
  // content candidates: unvisited cities / UNESCO / nature in or near countries I loved
  const P=window.PLACES||{}, seeds=[...new Set(good.map(x=>x.c))], pool=new Set(seeds);
  seeds.forEach(s=>Object.keys(P).forEach(c=>{ if(cent(c)&&cent(s)&&km(cent(c),cent(s))<1500) pool.add(c); }));
  pool.forEach(c=>{ const Q=P[c]||{}; [['city',(Q.city||[]).slice(0,6)],['site',(Q.site||[]).slice(0,4)],['nature',(Q.nature||Q.nat||[]).slice(0,3)]].forEach(([t,l])=>l.forEach(n=>{ const k=c+'|'+n; if(seen.has(k)||m.hasMine(c,n)) return; C[k]=C[k]||{c,n,t,by:[]}; })); });
  return Object.values(C).map(r=>{ const love=r.by.filter(b=>b.x.v==='love'), cs=content(r.c,r.t,r.n);
    let fs=null; if(r.by.length){ let ws=0,wv=0; r.by.forEach(b=>{ const w=SIM[b.u.id].w; ws+=w; wv+=w*RT[b.x.v][2]; }); fs=(wv/ws-1)/3; }
    r.score=Math.round(100*(fs==null?.25+.55*cs:.6*fs+.4*cs));
    const lk=r.n?lovedOf(r.c,r.n,r.t):null;
    r.why=[love.length>1?`${love.length} friends loved it`:love.length?`${love[0].u.name} loved it`:lk?`Like ${lk.n}, which you ${lk.v==='love'?'loved':'liked'} · ${(window.VIBE_LABEL||{})[lk.vibe]||lk.vibe}`:r.by.length?`${r.by.length} friend${r.by.length>1?'s':''} rated it ${RT[r.by[0].x.v][1].toLowerCase()}`:`You loved ${m.continentOf(r.c)}`];
    r.src=r.by.length?'friends':'taste'; r.love=love; return r; }).filter(r=>!r.by.length||r.by.some(b=>b.x.v!=='no')).sort((a,b)=>b.score-a.score||b.love.length-a.love.length); }
// compact swipeable strip (Explored page)
function recStrip(){ if(!calib()) return ''; const m=M(), R=recs(), A=R.filter(r=>r.src==='friends'), B=R.filter(r=>r.src!=='friends'), L=[]; for(let i=0;i<Math.max(A.length,B.length);i++){ if(A[i]) L.push(A[i]); if(B[i]) L.push(B[i]); } const pick=[], seenT={}; L.forEach(r=>{ if(pick.length<10&&(seenT[r.c]||0)<2){ pick.push(r); seenT[r.c]=(seenT[r.c]||0)+1; } });
  if(!pick.length) return '';
  return `<div class="mkstrip"><div class="mksth"><h3>${AI('spark',18)} Recommended for you</h3><a href="#/foryou">See all ›</a></div><div class="mkrow">${pick.map(r=>`<a class="card mkmini" href="${placeHref(r)}">${art(r,1)}<b>${m.esc(nm(r))}</b><span class="sub">${r.n?m.esc(m.cname(r.c))+' · ':''}${TL[r.t]}</span><span class="mkpct">${r.score}% match</span><small class="mkwhy1">${r.by.length?stack((r.love.length?r.love:r.by).map(b=>b.u)):''}${m.esc(r.why[0])}</small><span class="mkacts">${r.n?`<button type="button" class="mkbeen" data-c="${r.c}" data-n="${m.esc(r.n)}">✓ Explored</button>`:''}<button type="button" class="mkwish${isWished(r.c,r.n)?' on':''}" data-c="${r.c}" data-n="${m.esc(r.n||'')}">${isWished(r.c,r.n)?'★':'☆'} Wish</button></span></a>`).join('')}</div></div>`; }
function wireActs(root,again){ root.querySelectorAll('.mkwish[data-c]').forEach(b=>b.onclick=e=>{ e.preventDefault(); e.stopPropagation(); const on=toggleWish(b.dataset.c,b.dataset.n||null); b.classList.toggle('on',on); b.innerHTML=(on?'★':'☆')+(b.classList.contains('mkwishsm')?'':b.textContent.includes('list')?' Wish list':' Wish'); });
  root.querySelectorAll('.mkbeen').forEach(b=>b.onclick=e=>{ e.preventDefault(); e.stopPropagation(); beenThere(b.dataset.c,b.dataset.n); if(again) setTimeout(again,350); }); }
function showForYou(){ const m=M(); if(!calib()){ m.openSheet(`${atlasTog(1)}<h2>For you</h2>${grpRow()}
   <div class="card mklock"><span class="mklocki">${m.ico('userplus',30,2.2)}</span><b>Travel is more fun with friends</b><p>Invite friends to see recommended places based on your shared taste!</p><a class="btn" href="#/invite">Invite friends</a></div>`,'full'); wireGrp(showForYou); return; }
  const all=recs(), L=all.filter(r=>r.t===FYT);
  const card=(r,i)=>`<a class="card mkrec${i===0?' mktop':''}" href="${placeHref(r)}"><div class="row">${art(r)}<div style="flex:1;min-width:0"><b>${m.esc(nm(r))}</b><div class="sub">${subl(r,1)}</div></div><div class="mkmatch"><b>${r.score}%</b><small>match <button type="button" class="mkinfo" aria-label="How match works">i</button></small></div></div>
    <div class="mkwhy">${stack((r.love.length?r.love:r.by).map(b=>b.u))}<span><b>${m.esc(r.why[0])}</b></span></div>
    <div class="mkvotes">${r.by.length?'':`<span>${r.src==='taste'?'Based on your ratings':''}</span>`}${r.by.map(b=>`<span title="${m.esc(b.u.name)}">${RT[b.x.v][0]} ${m.esc(b.u.name)}</span>`).join('')}<span class="mkacts">${r.n?`<button type="button" class="mkbeen" data-c="${r.c}" data-n="${m.esc(r.n)}">✓ Explored</button>`:''}<button type="button" class="mkwish${isWished(r.c,r.n)?' on':''}" data-c="${r.c}" data-n="${m.esc(r.n||'')}">${isWished(r.c,r.n)?'★':'☆'} Wish list</button></span></div></a>`;
  m.openSheet(`${atlasTog(1)}<h2>For you</h2><div class="sub">Places you've yet to explore, recommended by how friends with taste similar to yours rated them.</div>
   ${grpRow()}
   <div class="seg mkseg">${[['city','Cities'],['site','UNESCO'],['nature','Nature']].map(([k,l])=>`<button data-k="${k}" class="${FYT===k?'on':''}">${l}</button>`).join('')}</div>
   <div class="clist">${L.slice(0,20).map(card).join('')||'<div class="sub">Nothing yet</div>'}</div>`,'full');
  wireActs(m.body(),showForYou); wireGrp(showForYou);
  m.body().querySelectorAll('.mkseg button').forEach(b=>b.onclick=()=>{ FYT=b.dataset.k; showForYou(); });
  m.body().querySelectorAll('.mkinfo').forEach(b=>b.onclick=e=>{ e.preventDefault(); e.stopPropagation(); let t=document.querySelector('.mktip'); if(t){ t.remove(); if(t._b===b) return; } t=document.createElement('div'); t.className='mktip'; t._b=b; t.textContent=MATCHTIP; document.body.appendChild(t); const r=b.getBoundingClientRect(); t.style.top=(r.bottom+8)+'px'; t.style.left=Math.max(10,Math.min(innerWidth-270,r.right-250))+'px'; setTimeout(()=>addEventListener('click',()=>t.remove(),{once:true}),0); }); }
// ---------- 3) friends' rankings ----------
function showPlace(c,n){ const m=M(), t=n?typeOf(c,n):'country', rows=[], PI=n&&window.placeInfoX?placeInfoX(c,n):null;
  m.S.users.forEach(u=>{ const x=ratingsC(u.id).find(y=>y.c===c&&(y.n||null)===(n||null)); rows.push({u,x}); });
  const rated=rows.filter(r=>r.x).sort((a,b)=>b.x.sc-a.x.sc), not=rows.filter(r=>!r.x), cnt=k=>rated.filter(r=>r.x.v===k).length, avg=rated.length?rated.reduce((a,r)=>a+RT[r.x.v][2],0)/rated.length:0;
  const been=u=>!!(m.hasUser&&m.hasUser(c,n,u.id)), notR=not.filter(r=>n?been(r.u):(m.S.trips||[]).some(x=>x.user===r.u.id&&x.country===c)), notB=not.filter(r=>!notR.includes(r)), pillU=r=>`<a class="mkpill" href="#/friend/${r.u.id}">${av(r.u)}<b>${r.u.id===M().ME?'Me':m.esc(m.dn(r.u))}</b></a>`;
  const P=(window.PLACES||{})[c]||{}, SG=m.sgroups?m.sgroups(c):null, seenO=new Set(), opts=[['',m.cname(c),m.circFlag(c)],...(SG?[...SG.City.slice(0,10),...SG.UNESCO,...SG.Nature,...SG.Terr].map(x=>x[0]):[...(P.city||[]).slice(0,10),...(P.site||[])]).filter(x=>x&&!seenO.has(x)&&seenO.add(x)).map(x=>[x,x])].map(o=>{ if(o[2]==null){ const src=m.art(c,o[0]); o[2]=src?`<img class="adbadge" src="${src}" alt="">`:m.circFlag(c); } return o; });
  m.openSheet(`<div class="row mehead mkpt">${art({c,n},1)}<div style="flex:1;min-width:0"><h2 style="margin:0"${n&&n.length>16?` class="${n.length>44?'ptxl':'ptl'}"`:''}>${m.esc(n||m.cname(c))}</h2><div class="sub">${n?`<span class="mkcn">${m.esc(PI&&PI.where||m.cname(c))}</span>${t==='territory'?' · Territory':''}`:subl({c,n,t})}</div></div><button type="button" class="mkwish mkwishsm${isWished(c,n)?' on':''}" data-c="${c}" data-n="${m.esc(n||'')}" aria-label="${isWished(c,n)?'On wish list':'Add to wish list'}">${isWished(c,n)?'★':'☆'}</button></div>
   ${PI?PI.html:''}
   ${n?'':`<select class="mkplace" aria-label="Place">${opts.map(([v,l,ic])=>`<option value="${m.esc(v)}" data-ico="${m.esc(ic||'')}"${(n||'')===v?' selected':''}>${m.esc(l)}</option>`).join('')}</select>`}
   ${m.noGrp()?'':`<h3 class="lbgh lbtop">${grpPill()}</h3>`}
   <div class="card mkverdict"><div class="mkvh"><b>Ratings</b><span>${rated.length} of ${rows.length} rated</span></div>
    ${rated.length?['love','rec','neutral','no'].map(k=>{ const g=rated.filter(r=>r.x.v===k).map(r=>({r,l:r.u.id===M().ME?'Me':m.dn(r.u)})).sort((a,b)=>a.l.localeCompare(b.l)); return g.length?`<div class="mkrg v-${k}"><div class="mkrgh">${RT[k][0]}<b>${RT[k][1]}</b><em>${g.length}</em></div><div class="mkpills">${g.map(({r,l})=>`<a class="mkpill" href="#/friend/${r.u.id}">${av(r.u)}<b>${m.esc(l)}</b></a>`).join('')}</div></div>`:''; }).join(''):'<div class="sub" style="margin-top:8px">No friend has rated this yet.</div>'}</div>
   ${n&&window.AtlasRate&&(M().hasMine(c,n)||AtlasRate.get(c,n))?`<div class="card mkmyrt"><div class="mkvh"><b>My rating</b><span>${AtlasRate.get(c,n)?'Tap to change':'Tap to rate'}</span></div><div class="mkrtp">${['love','rec','neutral','no'].map(k=>`<button type="button" class="mkrtb${AtlasRate.get(c,n)===k?' on':''}" data-v="${k}" aria-pressed="${AtlasRate.get(c,n)===k}">${RT[k][0]}<b>${RT[k][1]}</b></button>`).join('')}</div></div>`:''}
   ${n&&!M().hasMine(c,n)?`<div class="mkacts mkpacts"><button type="button" class="mkbeen" data-c="${c}" data-n="${m.esc(n)}">✓ Explored, add to rate</button></div>`:''}
   ${notR.length?`<div class="mknot"><div class="mkvh"><b>Not rated yet</b></div><div class="mkpills">${notR.map(pillU).join('')}</div></div>`:''}
   ${notB.length?`<div class="mknot"><div class="mkvh"><b>Not explored yet</b></div><div class="mkpills">${notB.map(pillU).join('')}</div></div>`:''}`,'full');
  document.body.classList.toggle('mkplace1',!!n);
  m.body().querySelectorAll('.mkrtb').forEach(b=>b.onclick=()=>{ AtlasRate.set(c,n,b.dataset.v); m.toast(`Rated ${RT[b.dataset.v][1]}`); const sc=m.body().scrollTop; showPlace(c,n); m.body().scrollTop=sc; });
  wireActs(m.body(),()=>showPlace(c,n)); const s=m.body().querySelector('.mkplace'); if(s) s.onchange=()=>location.hash=`#/place/${c}${s.value?'/'+encodeURIComponent(s.value):''}`; }
let FRT=window.ATLAS_REAL?'city':'country'; // real accounts rate places, not whole countries
function showFriend(uid){ const m=M(), u=m.user(uid)||friends()[0]; if(!u||u.id===m.ME){ location.replace('#/leaderboard'); return; } const L=ratingsC(u.id).filter(x=>x.t===FRT||(FRT==='site'&&x.t==='site')).sort((a,b)=>a.rank-b.rank), mine=ratingsC(M().ME);
  m.openSheet(`<div class="row mehead">${av(u,52)}<div style="flex:1"><h2 style="margin:0" class="pname">${m.esc(u.name)}'s rankings</h2><div class="sub">${ratingsC(u.id).length} places rated</div></div></div>
   <select class="mkfsel" aria-label="Friend">${friends().map(f=>`<option value="${f.id}" data-ico="${m.esc(av(f,22))}"${f.id===u.id?' selected':''}>${m.esc(f.name)}</option>`).join('')}</select>
   <div class="seg mkseg">${[['country','Countries'],['city','Cities'],['site','UNESCO'],['nature','Nature']].map(([k,l])=>`<button data-k="${k}" class="${FRT===k?'on':''}">${l}</button>`).join('')}</div>
   ${L.map(x=>{ const j=mine.find(y=>y.c===x.c&&(y.n||null)===(x.n||null)); return `<a class="card lbrow mkfrow" href="${placeHref(x)}"><div class="row"><div class="rank">${x.rank}</div>${art(x)}<div class="lbn"><b class="lbname">${m.esc(nm(x))}</b><div class="sub">${x.n?m.esc(m.cname(x.c))+' · ':''}${j?`You: ${RT[j.v][0]} #${j.rank}`:'<span class="mkunv">You haven\'t been</span>'}</div></div><span class="mkrt v-${x.v}">${RT[x.v][0]}<small>${RT[x.v][1]}</small></span></div></a>`; }).join('')||'<div class="sub">No ratings yet</div>'}`,'full');
  m.body().querySelectorAll('.mkseg button').forEach(b=>b.onclick=()=>{ FRT=b.dataset.k; showFriend(u.id); });
  const s=m.body().querySelector('.mkfsel'); s.onchange=()=>location.hash='#/friend/'+s.value; }
// ---------- router hook ----------
const navOn=r=>document.querySelectorAll('#nav a').forEach(a=>a.classList.toggle('on',a.dataset.r===r));
window.MKROUTE=h=>{ const r=h[0];
  const enh=()=>setTimeout(()=>window.dispatchEvent(new Event('mk-enh')),0);
  if(r==='invite'){ navOn('profile'); showInvite(h[1]==='share'); return true; }
  if(r==='foryou'){ navOn('passport'); document.body.classList.add('sheetroot'); /* a tab beside Explored, so no Back */ showForYou(); enh(); return true; }
  if(r==='place'){ navOn('passport'); showPlace(h[1],h[2]?decodeURIComponent(h[2]):null); return true; }
  if(r==='friend'){ navOn('leaderboard'); showFriend(h[1]); return true; }
  if(r==='passport') setTimeout(()=>{ const b=M().body(); if(!b) return; if(!b.querySelector('.mktog')) b.insertAdjacentHTML('afterbegin',atlasTog(0)); /* Recommended strip parked: recStrip() kept for later placement */ },0);
  if(r==='country'&&h[1]&&h[2]!=='t') setTimeout(()=>{ const b=M().body(), c=h[1]; if(!b||b.querySelector('.mkcbtn')) return; const t=b.querySelector('.chero'); if(t) t.insertAdjacentHTML('beforeend',`<a class="mkcbtn" href="#/place/${c}" title="Friend ratings" aria-label="Friend ratings"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7.2 2h9.6L13.5 8.5h-3z" fill="#e8b33a" stroke="none"/><path d="M8 2l3.5 7M16 2l-3.5 7"/><circle cx="12" cy="15" r="6" fill="#f2c94c" stroke="#b8860b"/><path d="M12 12.3l.9 1.8 2 .3-1.45 1.4.35 2-1.8-.95-1.8.95.35-2L9.1 14.4l2-.3z" fill="#fff" stroke="none"/></svg></a>`); },0);
  if(r==='groups') setTimeout(()=>injectEntries('groups'),0);
  if(r==='profile') setTimeout(()=>injectEntries(!h[1]||h[1]===M().ME?'profile':'otherprofile'),0);
  return false; };
})();

addEventListener('hashchange',()=>document.body.classList.toggle('mkplace1',/^#\/place\/[^/]+\/./.test(location.hash)));
