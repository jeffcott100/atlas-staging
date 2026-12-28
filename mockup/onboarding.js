// Onboarding MOCKUP. Spliced inside app.js's closure at load time by onboarding-mockup.html (live app.js is untouched).
// Loaded only by onboarding-mockup.html. Never calls save(): nothing is written to your real Atlas data.
// Flow (Jeff 12-28): 1 Welcome · 2 Where have you lived (map) · 3 Lived details, one card per country · 4 Where have you visited (map) · 5 Trip details, one card per country · 6 Sites (optional) · Done
(function(){
const PRE = {};          // code -> visited details {yr,tn,tv,tu}
const LVD = {};          // code -> lived details {ly,yrs,mos,cur}
const TICK = {};         // code -> Set of ticked sites (mock only)
const LIV = new Set(), VIS = new Set();
let PATH = 'pick', MODE = null; // MODE 'lv' | 'vs' while a map step is open
const N = 6;
const dots = n => `<div class="onbdots">${Array.from({length:N},(_,i)=>`<i class="${i<n?'on':''}"></i>`).join('')}</div>`;
const step = (n, opt) => `${dots(n)}<div class="pkstep">Step ${n} of ${N}${opt?' · optional':''}</div>`;
const go = h => location.hash = '#/onb/'+h;
// ONE compact row: Back · Skip for now · Next
const foot = (next, opt={}) => `<div class="onbft">${opt.noBack?'':'<button type="button" class="btn ghost obk" id="oBack">‹ Back</button>'}${opt.noSkip?'':'<button type="button" class="btn ghost osk" id="oSkip">Skip for now</button>'}<button type="button" class="btn onx" id="oNext">${next}</button></div>`;
const LVC = '#f0b43c'; // lived = gold, same as the app's lived colour
function mapOn(mode){ MODE=mode; document.body.classList.add('onbmap','picking'); if(G&&G.resize) setTimeout(()=>G.resize(),0); setTimeout(()=>{ if(!G||!G.resize) return; G.resize(); if(!mapOn.fit){ mapOn.fit=1; G.fitBounds([[-165,-48],[175,72]],{padding:8,animate:false}); } },120); }
function mapOff(){ MODE=null; document.body.classList.remove('onbmap','picking'); PICK=null; pickLayer(); livedLayer(false); }
function livedLayer(show){ if(!G||!G.getLayer||!G.getLayer('cfill')) return; if(!G.getLayer('onblv')) G.addLayer({id:'onblv', type:'fill', source:'countries', filter:['in',['get','code'],['literal',[]]], paint:{'fill-color':LVC,'fill-opacity':.45}}, G.getLayer('pickfill')?'pickfill':undefined);
  G.setFilter('onblv',['in',['get','code'],['literal',show?[...LIV]:[]]]); }
function ctr(c){ const f=FEATURES.find(x=>codeOf(x)===c); if(!f) return null; let a=[180,90,-180,-90]; const walk=p=>typeof p[0]==='number'?(a=[Math.min(a[0],p[0]),Math.min(a[1],p[1]),Math.max(a[2],p[0]),Math.max(a[3],p[1])]):p.forEach(walk);
  const g=f.geometry; if(g.type==='MultiPolygon'){ let best=null,bs=-1; g.coordinates.forEach(pl=>{ const s=pl[0].length; if(s>bs){bs=s;best=pl;} }); walk(best); } else walk(g.coordinates); return [(a[0]+a[2])/2,(a[1]+a[3])/2]; }
function popAt(c){ const n=$('#oCnt'); if(n){ n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop'); }
  if(!G||!G.project) return; const ll=ctr(c); if(!ll) return; const p=G.project(ll), r=$('#globe').getBoundingClientRect();
  if(p.x<0||p.y<0||p.x>r.width||p.y>r.height) return;
  const d=document.createElement('div'); d.className='onbpop'; d.style.left=(r.left+p.x)+'px'; d.style.top=(r.top+p.y)+'px'; d.innerHTML=flagImg(c,26); document.body.appendChild(d); setTimeout(()=>d.remove(),900); }
// map tap + search both land here: instant fill, pop, running count. No toast, no navigation.
pickToggle = function(c){ if(!PICK||!BYCODE[c]||!MODE) return; const on=!PICK.has(c); on?PICK.add(c):PICK.delete(c); pickLayer(); drawSel(); if(on) popAt(c); };
function drawSel(){ const el=$('#pkSel'); if(!el||!PICK) return; const l=[...PICK].reverse();
  el.innerHTML = l.length ? l.map(c=>`<button type="button" class="onbchip" data-c="${c}" title="Remove ${esc(cname(c))}">${flagImg(c,18)}<span>${esc(cname(c))}</span><i>✕</i></button>`).join('') : `<div class="sub">Nothing yet. Tap the map or search.</div>`;
  el.querySelectorAll('.onbchip').forEach(b=>b.onclick=()=>pickToggle(b.dataset.c));
  const n=$('#oCnt'); if(n) n.querySelector('b').textContent=l.length;
  const nx=$('#oNext'); if(nx) nx.textContent = l.length ? `Next (${l.length})` : 'Next';
  const q=$('#pkQ'); if(q&&q.value) pkSearch(q.value); }

function s1(){ mapOff();
  openSheet(`${step(1)}<h2>Welcome to Atlas</h2><div class="sub onbline">A travel leaderboard with your friends: every country gets a score, and whoever has explored it most takes the #1 spot.</div>
   <div class="onbfacts"><div>🌍<b>Per-country score</b><small>time there + places seen</small></div><div>👑<b>Top explorer</b><small>explore the most, top the ranks</small></div><div>🏛️<b>Collect sites</b><small>UNESCO &amp; parks</small></div></div>
   <h3 class="lbl">How do you want to start?</h3>
   <button class="qstart" id="oPick">${ico('globe',18,2.4)}<span><b>Tap your countries on the map</b><small>Where you've lived, then where you've visited</small></span><em>›</em></button>
   <button class="qstart" id="oScan"><span style="flex:none;font-size:20px">📷</span><span><b>Scan photo locations</b><small>We read GPS + dates on your phone, nothing uploaded</small></span><em>›</em></button>
   <button class="qstart" id="oTl1"><span style="flex:none;font-size:20px">🗺️</span><span><b>Import Google Timeline</b><small>Your exported Timeline.json, read on this device</small></span><em>›</em></button>
   <button class="btn ghost" id="oLook">Just look around</button>`, innerWidth<900?'half pick':'full pick');
  $('#oPick').onclick=()=>{ PATH='pick'; go('lived'); }; $('#oScan').onclick=()=>{ PATH='scan'; go('scan'); }; $('#oTl1').onclick=()=>{ PATH='scan'; go('tl'); }; $('#oLook').onclick=()=>{ mapOff(); offOnb(); location.hash='#/'; };
}
// Map-first picker, shared by lived (step 2) and visited (step 4)
function mapStep(mode){ const lv=mode==='lv', SET=lv?LIV:VIS;
  PICK=SET; mapOn(mode); pickLayer(); if(G&&G.getLayer&&G.getLayer('pickfill')) G.setPaintProperty('pickfill','fill-color', lv?LVC:user(ME).color); livedLayer(!lv);
  openSheet(`${step(lv?2:4)}<div class="onbmh"><div><h2>${lv?'Where have you lived?':'Where have you visited?'}</h2><div class="sub">${lv?'Tap each country on the map, or search. Include where you live now.':'Tap every country you\'ve been on a trip. Places you lived count too, for trips before or after.'}</div></div>
   <div class="onbcnt" id="oCnt"><b>0</b><small>${lv?'lived':'visited'}</small></div></div>
   <div class="pksearch onbs">${ico('globe',18,2.2)}<input id="pkQ" type="search" placeholder="Search a country…" autocomplete="off"></div><div id="pkRes" class="onbres2"></div>
   <div id="pkSel" class="onbsel"></div>
   ${foot('Next')}`, 'half pick onbmapsheet');
  $('#pkQ').oninput=e=>pkSearch(e.target.value);
  $('#pkQ').onkeydown=e=>{ if(e.key==='Enter'){ const b=$('#pkRes .pkres'); if(b) b.click(); } };
  $('#oBack').onclick=()=>go(lv?'1':'lv/'+Math.max(0,LIV.size-1)); if(!lv&&!LIV.size) $('#oBack').onclick=()=>go('lived');
  $('#oSkip').onclick=()=>{ SET.clear(); go(lv?'visited':'sites'); };
  $('#oNext').onclick=()=>{ if(!SET.size) return go(lv?'visited':'sites'); go(lv?'lv/0':'vs/0'); };
  drawSel();
}
// Detail decks: one card per country, "2 of 5", same compact row
const curHome = () => Object.keys(LVD).find(c=>LIV.has(c)&&LVD[c].cur);
const yrSel = (cls, v, ph) => `<select class="${cls}"><option value="">${ph}</option>${Array.from({length:new Date().getFullYear()-1919},(_,i)=>new Date().getFullYear()-i).map(y=>`<option value="${y}"${y===+v?' selected':''}>${y}</option>`).join('')}</select>`;
function deck(mode, i){ const lv=mode==='lv', l=[...(lv?LIV:VIS)]; mapOff(); if(!l.length) return go(lv?'lived':'visited');
  i=Math.max(0,Math.min(l.length-1,+i||0)); const c=l[i];
  const card = lv ? (()=>{ const d=LVD[c]=LVD[c]||{ly:'',yrs:1,mos:0,cur:false}, ch=curHome(); return `
     <div class="fr2"><label>📅 <b>Year you moved there</b></label>${yrSel('oly',d.ly,'Pick a year')}</div>
     <label class="onbsw onbcur"><input type="checkbox" class="ocur"${d.cur?' checked':''}><span>🏠 <b>This is my current home</b>${ch&&ch!==c?`<small>replaces ${esc(cname(ch))}</small>`:''}</span></label>
     <div class="fr2 olen"${d.cur?' hidden':''}><label>⏳ <b>How long you lived there</b></label><span class="onbf2"><input type="number" class="pkn oyrs" min="0" value="${d.yrs}" inputmode="numeric" aria-label="Years"> yrs <input type="number" class="pkn omos" min="0" max="11" value="${d.mos}" inputmode="numeric" aria-label="Months"> mos</span></div>`; })()
   : (()=>{ const d=PRE[c]=PRE[c]||{yr:'',tn:1,tv:1,tu:'w'}; return `
     <div class="fr2"><label>📅 <b>Year of your first trip</b></label>${yrSel('oyr',d.yr,'Pick a year')}</div>
     <div class="fr2"><label>✈️ <b>Number of trips</b></label><span class="onbstp"><button type="button" class="ostm">−</button><b class="otn">${d.tn}</b><button type="button" class="ostp">+</button><em>${d.tn===1?'trip':'trips'}</em></span></div>
     <div class="fr2"><label>⏳ <b>Total time on those trips</b></label><span class="onbf2"><input type="number" class="pkn otv" min="1" value="${d.tv}" inputmode="numeric" aria-label="Total trip time"><select class="pku otu"><option value="d"${d.tu==='d'?' selected':''}>days</option><option value="w"${d.tu==='w'?' selected':''}>weeks</option><option value="m"${d.tu==='m'?' selected':''}>months</option></select></span></div>
     ${LIV.has(c)?'<div class="sub onbnote">Time while you lived here is not counted as trips.</div>':''}${PRE[c].scan?'<div class="sub onbnote">📷 filled in from your import</div>':''}`; })();
  openSheet(`${step(lv?3:5)}<h2>${lv?'Your homes':'Your trips'}</h2>
   <div class="onbprog"><span><b>${i+1} of ${l.length}</b></span><div class="pbar2"><i style="width:${(i+1)/l.length*100}%"></i></div></div>
   <div class="card onbcard" data-c="${c}"><div class="row">${flagImg(c,30)}<b class="onbcn">${esc(cname(c))}</b><em class="onbtag">${lv?'🏠 lived':'✈️ visited'}</em></div>${card}</div>
   ${foot(i<l.length-1?'Next':(lv?'Next: visited':'Next: sites'))}`, 'full pick onbdeck');
  const q=s=>body.querySelector('.onbcard '+s);
  const keep=()=>{ if(lv){ const d=LVD[c]; d.ly=q('.oly').value; d.cur=q('.ocur').checked; d.yrs=Math.max(0,+q('.oyrs').value||0); d.mos=Math.max(0,Math.min(11,+q('.omos').value||0)); if(d.cur) Object.keys(LVD).forEach(k=>{ if(k!==c) LVD[k].cur=false; }); }
    else { const d=PRE[c]; d.yr=q('.oyr').value; d.tn=Math.max(1,+q('.otn').textContent||1); d.tv=Math.max(1,+q('.otv').value||1); d.tu=q('.otu').value; } };
  if(lv) q('.ocur').onchange=e=>{ q('.olen').hidden=e.target.checked; };
  else { const st=dv=>{ const b=q('.otn'), n=Math.max(1,(+b.textContent||1)+dv); b.textContent=n; q('.onbstp em').textContent=n===1?'trip':'trips'; }; q('.ostm').onclick=()=>st(-1); q('.ostp').onclick=()=>st(1); }
  const nxt=()=> i<l.length-1 ? go(mode+'/'+(i+1)) : go(lv?'visited':'sites');
  $('#oNext').onclick=()=>{ keep(); nxt(); };
  $('#oSkip').onclick=()=>nxt(); // leave this country's details for later
  $('#oBack').onclick=()=>{ keep(); i>0 ? go(mode+'/'+(i-1)) : go(lv?'lived':'visited'); };
}
// Shape = app.js data schema: lived -> {weeks:0, lived:months, current?}; trips -> N records {weeks: totalWeeks/N}
function toRecords(c){ const r=[], today=new Date().toISOString().slice(0,10);
  if(LIV.has(c)){ const d=LVD[c]||{ly:'',yrs:1,mos:0,cur:false}, mo=d.cur&&d.ly?Math.max(1,(new Date().getFullYear()-d.ly)*12):Math.max(1,d.yrs*12+d.mos);
    r.push({country:c, start:yrStart(d.ly,today), ...(d.ly?{year:+d.ly}:{}), weeks:0, lived:mo, ...(d.cur?{current:1}:{})}); }
  if(VIS.has(c)){ const p=PRE[c]||{yr:'',tn:1,tv:1,tu:'w'}, n=Math.max(1,p.tn), w=p.tu==='m'?p.tv*4.35:p.tu==='d'?p.tv/7:p.tv;
    for(let k=0;k<n;k++) r.push({country:c, start:yrStart(p.yr,today), ...(p.yr?{year:+p.yr}:{}), weeks:+(w/n).toFixed(2)}); }
  return r; }
function sScan(){ mapOff();
  openSheet(`${step(2)}<h2>Scan photo locations</h2><div class="sub">Pick photos from your trips. We find the countries and how long you stayed.</div>
   <label class="scanbox" for="oFiles"><div style="font-size:30px">📷</div><b>Choose photos</b><div class="sub" style="margin-top:4px">🔒 Photos stay on your phone. Only GPS + date are read, right here; nothing is uploaded.</div></label>
   <input type="file" id="oFiles" accept="image/*,.heic,.heif,image/heic,image/heif" multiple class="hidden"><div id="scanOut"></div>
   <button class="qstart" id="oTl" style="margin-top:12px"><span style="flex:none;font-size:20px">🗺️</span><span><b>Import Google Timeline</b><small>Use your exported Timeline.json, read on this device</small></span><em>›</em></button>
   <button class="btn ghost" id="oDemo">Try with sample photos (mockup)</button><button class="btn ghost" id="oBack">‹ Back</button>`, 'full pick');
  $('#oBack').onclick=()=>go('1'); $('#oTl').onclick=()=>{ PATH='scan'; go('tl'); };
  const land = trips => { VIS.clear(); trips.forEach(t=>{ const c=normCode(t.c); VIS.add(c); const wk=Math.max(1,Math.round(((t.end-t.start)/864e5+1)/7)); const p=PRE[c]; PRE[c]={yr:'',scan:true,tn:(p?p.tn+1:1),tv:(p?p.tv:0)+wk,tu:'w'}; }); go('lived'); };
  $('#oDemo').onclick=()=>{ const d=(s,e)=>({start:new Date(s),end:new Date(e)}); land([{c:'ITA',...d('2024-06-01','2024-06-15')},{c:'PRT',...d('2024-09-03','2024-09-10')},{c:'JPN',...d('2025-03-20','2025-04-12')}]); };
  $('#oFiles').onchange = async e => { // same reading + grouping as scanForm() in app.js
    const files=[...e.target.files], out=$('#scanOut'); out.innerHTML=`<div class="sub" style="margin-top:12px">Reading ${files.length} photos…</div>`; const pts=[];
    for(const f of files){ try{ const d=await exifr.parse(f,{gps:true,pick:['DateTimeOriginal','CreateDate','latitude','longitude','GPSLatitude','GPSLongitude','GPSLatitudeRef','GPSLongitudeRef']});
      if(d&&d.latitude!=null){ const c=countryAt(d.latitude,d.longitude); if(c) pts.push({c,t:new Date(d.DateTimeOriginal||d.CreateDate||f.lastModified)}); } }catch(err){} }
    pts.sort((a,b)=>a.t-b.t); const trips=[]; pts.forEach(p=>{ const l=trips[trips.length-1]; if(l&&l.c===p.c&&(p.t-l.end)<=3*864e5){ l.end=p.t; } else trips.push({c:p.c,start:p.t,end:p.t}); });
    if(!trips.length){ out.innerHTML=`<div class="card" style="margin-top:12px">No location data found. Try originals from your camera roll, or pick countries instead.</div>`; return; }
    land(trips); };
}
// Google Timeline: same parser + review list as the live app (tlRead / tlReviewHTML in app.js). Ticked trips prefill steps 3 and 4.
function sTl(){ mapOff();
  openSheet(`${step(2)}<h2>Import Google Timeline</h2><div class="sub">Pick the Timeline.json you exported. We find the countries, when you first went, and places nearby.</div>
   ${tlBoxHTML('oTlF')}<button class="btn ghost" id="oBack">‹ Back</button>`, 'full pick');
  $('#oBack').onclick=()=>go('scan');
  $('#oTlF').onchange = async e => { const f=e.target.files[0], out=$('#tlOut'); e.target.value=''; if(!f) return; out.innerHTML=`<div class="sub" style="margin-top:12px">Reading your Timeline…</div>`;
    const r=await tlRead(f); if(r.err||!r.trips.length){ out.innerHTML=`<div class="card" style="margin-top:12px">${esc(r.err||'No trips found inside any country.')}</div>`; return; }
    out.innerHTML = tlReviewHTML(r) + `<button class="btn" id="oTlGo">Continue with selected</button>`; tlBind(out);
    $('#oTlGo').onclick=()=>{ const sel=tlPicked(out,r); if(!sel.length) return; PATH='scan'; VIS.clear();
      sel.forEach(t=>{ const c=t.c; VIS.add(c); const p=PRE[c], wk=Math.max(1,Math.round(t.weeks)), yr=String(r.first[c].getFullYear());
        PRE[c]={scan:true,yr,tn:(p?p.tn+1:1),tv:(p?p.tv:0)+wk,tu:'w'}; const s=TICK[c]=TICK[c]||new Set(); t.places.forEach(x=>s.add((x.k||'place')+'|'+x.n)); });
      go('lived'); };
  };
}
// Step 4: every scored site group. Same three categories and pill colours as the live country page and edit view
// (siteGroupItems in app.js): Cities · UNESCO sites · Parks & nature (official park list + nature places, merged). No 'Other'.
// Each item is [name, key]: key 'place' = trip places, 'np'/'nat' = S.extra tick lists. Empty groups are dropped (Cities stays for its search box).
function siteGroups(c){ const G=siteGroupItems(c), K=l=>l.map(([n,x])=>[n,x||'place']);
  return [['City','🏙️ Cities',K(G.City),'city'],['UNESCO','🏛️ UNESCO sites',K(G.UNESCO),'unesco'],['Parks & nature','🌲 Parks & nature',K(G.Nature),'nature']].filter(x=>x[2].length||x[3]==='city'); }
function s4(){ mapOff(); const l=[...new Set([...LIV,...VIS])]; if(!l.length) return go('lived');
  const key=(k,n)=>k+'|'+n, has=(c,k,n)=>(TICK[c]||new Set()).has(key(k,n));
  const chips=(c,list,col)=>list.map(([n,k])=>`<button type="button" class="pcard${has(c,k,n)?' on':''}" data-k="${k}" data-p="${esc(n)}" style="--c:${col};--l:${mix(col,.85)}"><span class="pchk">✓</span><span class="pnm">${esc(ptxt(n))}</span></button>`).join('');
  openSheet(`${step(6,1)}<h2>Sites you've seen</h2><div class="sub">Everything that counts toward a country's score. Search, or select a whole group.</div>
   <div class="onbsites">${l.map((c,i)=>{ const g=siteGroups(c), tot=g.reduce((a,x)=>a+x[2].length,0); return `<details class="pgrp onbc" data-c="${c}"${i===0?' open':''}><summary><span class="gl">${flagImg(c,22)} ${esc(cname(c))}</span><span class="gc">0/${tot}</span></summary>
     <div class="onbin"><div class="pksearch onbq">${ico('globe',16,2.2)}<input type="search" class="oq" placeholder="Filter ${tot} listed sites in ${esc(cname(c))}…" autocomplete="off"></div>
     ${g.map(([t,lbl,list,k])=>`<div class="onbg" data-k="${k}"><div class="onbgh"><h3 class="lbl">${lbl} <em class="cnt">${list.length}</em></h3>${list.length?'<button type="button" class="chip oall">Select all</button>':''}</div>${k==='city'?`<div class="pksearch onbcq">${ico('globe',16,2.2)}<input type="search" class="cq" placeholder="Search any city in ${esc(cname(c))}…" autocomplete="off"></div><div class="cres"></div>`:k==='unesco'&&list.length>6?grpSearchHTML('UNESCO',c):''}<div class="pchips">${chips(c,list,TYPES[t].c)}</div></div>`).join('')}
     <div class="sub onbnone" hidden>No sites match.</div></div></details>`; }).join('')}</div>
   ${foot('Finish')}`, 'full pick onbdeck');
  const sync=d=>{ const c=d.dataset.c, all=d.querySelectorAll('.pcard'), on=[...all].filter(x=>x.classList.contains('on')).length; d.querySelector('summary .gc').textContent=on+'/'+all.length;
    d.querySelectorAll('.onbg').forEach(g=>{ const v=[...g.querySelectorAll('.pcard')].filter(x=>!x.hidden); const oa=g.querySelector('.oall'); if(oa) oa.textContent=v.length&&v.every(x=>x.classList.contains('on'))?'Clear':'Select all'; }); };
  const set=(d,b,on)=>{ const c=d.dataset.c, s=TICK[c]=TICK[c]||new Set(), k=key(b.dataset.k,b.dataset.p); on?s.add(k):s.delete(k); b.classList.toggle('on',on); };
  body.querySelectorAll('.onbc').forEach(d=>{
    d.querySelectorAll('.pcard').forEach(b=>b.onclick=()=>{ set(d,b,!b.classList.contains('on')); sync(d); });
    d.querySelectorAll('.oall').forEach(a=>a.onclick=()=>{ const v=[...a.closest('.onbg').querySelectorAll('.pcard')].filter(x=>!x.hidden), on=!v.every(x=>x.classList.contains('on')); v.forEach(b=>set(d,b,on)); sync(d); });
    d.querySelector('.oq').oninput=e=>{ const q=anorm(e.target.value); let any=0; d.querySelectorAll('.onbg').forEach(g=>{ let n=0; g.querySelectorAll('.pcard').forEach(b=>{ b.hidden=!!q&&!anorm(ptxt(b.dataset.p)).includes(q); if(!b.hidden) n++; }); g.hidden=!n&&!(g.dataset.k==='city'&&!q); any+=n; }); d.querySelector('.onbnone').hidden=!!any; sync(d); };
    bindCity(d, ()=>sync(d)); d.querySelectorAll('.onbg').forEach(g=>bindGrpFilter(g, ()=>sync(d))); sync(d); });
  const fin=()=>{ // what the real save would write: trips[] (places on the first record) + S.extra np/nat lists
    const recs=[], extra={}; l.forEach(c=>{ const r=toRecords(c), s=[...(TICK[c]||[])]; r[0].places=s.filter(x=>x.startsWith('place|')).map(x=>x.slice(6));
      ['np','nat'].forEach(k=>{ const v=s.filter(x=>x.startsWith(k+'|')).map(x=>x.slice(k.length+1)); if(v.length) extra[c+'|'+k]=v; }); recs.push(...r); });
    window.__onbSave={trips:recs, extra}; console.log('[mockup] would save', window.__onbSave);
    mapOff(); go('done'); };
  $('#oNext').onclick=fin; $('#oSkip').onclick=fin; $('#oBack').onclick=()=>VIS.size?go('vs/'+(VIS.size-1)):go('visited');
}
// City search inside the sites step: same CITYDATA lookup as the country page (bindCitySearch in app.js), mock ticks only.
function bindCity(d, after){ const c=d.dataset.c, g=d.querySelector('.onbg[data-k="city"]'); if(!g) return; const q=g.querySelector('.cq'), res=g.querySelector('.cres'), T=TYPES.City;
  loadCities(c);
  const pick=n=>{ let el=[...g.querySelectorAll('.pcard')].find(x=>x.dataset.p===n);
    if(!el){ g.querySelector('.pchips').insertAdjacentHTML('beforeend',`<button type="button" class="pcard" data-k="place" data-p="${esc(n)}" style="--c:${T.c};--l:${mix(T.c,.85)}"><span class="pchk">✓</span><span class="pnm">${esc(n)}</span></button>`); el=g.querySelector('.pchips').lastElementChild;
      el.onclick=()=>{ const s=TICK[c]=TICK[c]||new Set(), k='place|'+n, on=!el.classList.contains('on'); on?s.add(k):s.delete(k); el.classList.toggle('on',on); after(); }; }
    if(!el.classList.contains('on')) el.click(); q.value=''; res.innerHTML=''; after(); };
  q.oninput=()=>{ const v=anorm(q.value); if(!v){ res.innerHTML=''; return; }
    const hits=(CITYDATA[c]||[]).filter(x=>anorm(x[0]).includes(v)).sort((a,b)=>anorm(b[0]).startsWith(v)-anorm(a[0]).startsWith(v)).slice(0,8);
    res.innerHTML=hits.map(x=>`<button type="button" class="cr" data-n="${esc(x[0])}">${esc(x[0])}<small>${x[3]>=1e6?(x[3]/1e6).toFixed(1)+'M':Math.round(x[3]/1e3)+'k'}</small></button>`).join('')
      +(hits.some(x=>anorm(x[0])===v)?'':`<button type="button" class="cr add" data-n="${esc(q.value.trim())}">＋ Add “${esc(q.value.trim())}”</button>`);
    res.querySelectorAll('.cr').forEach(b=>b.onclick=()=>pick(b.dataset.n)); };
  q.onkeydown=e=>{ if(e.key==='Enter'){ e.preventDefault(); const b=res.querySelector('.cr'); b&&b.click(); } }; }
// Done: score each picked country from ONLY what was entered here (friends' trips kept, my existing trips set aside), then restore S.
// The live map popup shows the country's current #1 (e.g. Kiri in Australia), not my score, so both are shown and labelled.
function sDone(){ const sv=window.__onbSave; if(!sv) return go('1'); mapOff(); const l=[...new Set(sv.trips.map(t=>t.country))];
  const keep={trips:S.trips, extra:S.extra}; let rows;
  try{ S.trips=S.trips.filter(t=>t.user!==ME).concat(sv.trips.map(t=>({...t,user:ME}))); S.extra={...(S.extra||{}), ...sv.extra};
    rows=l.map(c=>{ const me=stats(ME,c), b=board(c); return {c, me, top:b[0], lead:b.filter(x=>x.uid!==ME)[0]}; }); }
  finally{ S.trips=keep.trips; S.extra=keep.extra; }
  const n=Object.values(TICK).reduce((a,s)=>a+s.size,0), lv=sv.trips.filter(r=>r.lived).length;
  openSheet(`<h2>Your starting scores</h2><div class="sub">Scored only from what you entered: time there + sites ticked (${n||'no'} sites). Mockup, nothing was saved.</div>
   <div class="onbres">${rows.map(r=>{ const mine=r.me?r.me.score:0, you1=r.top&&r.top.uid===ME, L=r.lead&&user(r.lead.uid); return `<div class="card onbr"><div class="row">${flagImg(r.c,26)}<b>${esc(cname(r.c))}</b><span class="onbme">${pct(mine)}<small>your score</small></span></div>
     <div class="sub onbwhy">${r.me?`${r.me.seenCity.length} cities · ${r.me.seenSite.length+r.me.seenNat.length} sites · ${r.me.trips} ${r.me.trips===1?'entry':'entries'}${r.me.livedMo?' · lived '+r.me.livedMo+' mo':''}`:''}</div>
     ${!L?'<div class="onblead">👑 Nobody else has been here yet: the #1 spot is yours.</div>':you1?'<div class="onblead">👑 You take #1 here.</div>':`<div class="onblead">#1 here: <b>${esc(L.name)}</b> ${pct(r.lead.score)}, ${esc(L.name)}'s own score${r.lead.livedMo?` (lived ${Math.round(r.lead.livedMo/12)} yrs, ${r.lead.seen.length} places)`:` (${r.lead.seen.length} places)`}</div>`}</div>`; }).join('')}</div>
   <div class="onbft"><button type="button" class="btn ghost obk" id="oBack">‹ Back</button><button type="button" class="btn onx" id="oMap">Go to my map</button></div>`, 'full pick');
  $('#oMap').onclick=()=>{ offOnb(); location.hash='#/'; toast(`Mockup: ${l.length} countries, ${sv.trips.length-lv} trips${lv?`, ${lv} lived`:''}. Nothing was written.`); };
  $('#oBack').onclick=()=>go('sites'); }
// New-user search: the live Quick add hides countries already logged; the mockup acts as a brand new user, so every country is searchable.
pkSearch = function(q){ const box=$('#pkRes'); if(!box) return; q=q.trim().toLowerCase(); if(!q){ box.innerHTML=''; return; }
  const hit=FEATURES.map(f=>[codeOf(f),f.properties.NAME]).filter(([c,n])=>n && n.toLowerCase().startsWith(q)).slice(0,8);
  box.innerHTML = hit.length ? hit.map(([c,n])=>`<button class="pkres${PICK.has(c)?' on':''}" data-c="${c}">${flagImg(c,20)}<span>${esc(n)}</span><em>${PICK.has(c)?'✓ Added':'+ Add'}</em></button>`).join('') : '<div class="sub">No match</div>';
  box.querySelectorAll('.pkres').forEach(b=>b.onclick=()=>{ pickToggle(b.dataset.c); const i=$('#pkQ'); i.value=''; box.innerHTML=''; i.focus(); }); };
const offOnb=()=>{ mapOff(); document.body.classList.remove('onb'); };
const R = {'done':sDone,'1':s1,'lived':()=>mapStep('lv'),'visited':()=>mapStep('vs'),'lv':i=>deck('lv',i),'vs':i=>deck('vs',i),'scan':sScan,'tl':sTl,'sites':s4};
const orig = route;
route = function(){ const h=location.hash.replace(/^#\/?/,'').split('/'); if(h[0]==='onb'){ document.body.classList.add('onb'); (R[h[1]]||s1)(h[2]); return; } offOnb(); if(h[0]==='start') { location.replace('#/onb/1'); return; } return orig.apply(this,arguments); };
window.__onb = { pickToggle, LIV, VIS, LVD, PRE, get PICK(){ return PICK; }, pt:c=>{ const p=G.project(ctr(c)), r=$("#globe").getBoundingClientRect(); return [Math.round(r.left+p.x),Math.round(r.top+p.y)]; } }; // init in app.js calls route() once the map data is in
})();
