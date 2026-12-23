// Onboarding MOCKUP. Spliced inside app.js's closure at load time by onboarding-mockup.html (live app.js is untouched).
// Loaded only by onboarding-mockup.html. Never calls save(): nothing is written to your real Atlas data.
(function(){
const PRE = {};          // code -> {v,u,lv} prefill from photo scan
const TICK = {};         // code -> Set of ticked sites (mock only)
let PATH = 'pick';
const dots = n => `<div class="onbdots">${[1,2,3,4].map(i=>`<i class="${i<=n?'on':''}"></i>`).join('')}</div>`;
const step = (n, opt) => `${dots(n)}<div class="pkstep">Step ${n} of 4${opt?' · optional':''}</div>`;
const go = h => location.hash = '#/onb/'+h;

function s1(){ endPick();
  openSheet(`${step(1)}<h2>Welcome to Atlas</h2><div class="sub onbline">A travel leaderboard with your friends: every country gets a score, and whoever has explored it most takes the #1 spot. Explore the most and become the Top explorer.</div>
   <div class="onbfacts"><div>🌍<b>Per-country score</b><small>time there + places seen</small></div><div>👑<b>Top explorer</b><small>explore the most, top the ranks</small></div><div>🏛️<b>Collect sites</b><small>UNESCO &amp; parks</small></div></div>
   <h3 class="lbl">How do you want to start?</h3>
   <button class="qstart" id="oPick">${ico('globe',18,2.4)}<span><b>Pick countries</b><small>Search by name, about a minute</small></span><em>›</em></button>
   <button class="qstart" id="oScan"><span style="flex:none;font-size:20px">📷</span><span><b>Scan photo locations</b><small>We read GPS + dates on your phone, nothing uploaded</small></span><em>›</em></button>
   <button class="qstart" id="oTl1"><span style="flex:none;font-size:20px">🗺️</span><span><b>Import Google Timeline</b><small>Your exported Timeline.json, read on this device</small></span><em>›</em></button>
   <button class="btn ghost" id="oSkip">Just look around</button>`, innerWidth<900?'half pick':'full pick');
  $('#oPick').onclick=()=>{ PATH='pick'; go('2'); }; $('#oScan').onclick=()=>{ PATH='scan'; go('scan'); }; $('#oTl1').onclick=()=>{ PATH='scan'; go('tl'); }; $('#oSkip').onclick=()=>{ endPick(); offOnb(); location.hash='#/'; };
}
function s2(){ if(!PICK) PICK=new Set(); document.body.classList.add('picking'); pickLayer();
  openSheet(`${step(2)}<h2>Where have you been?</h2><div class="sub">Search for each country you've visited or lived in.</div>
   <div class="pksearch">${ico('globe',18,2.2)}<input id="pkQ" type="search" placeholder="Search a country…" autocomplete="off"></div><div id="pkRes"></div>
   <h3 class="lbl">Picked <em class="cnt" id="pkN">0</em></h3><div id="pkSel" class="pksel"></div>
   <button class="btn" id="pkGo"><span>Pick at least one</span></button><button class="btn ghost" id="oBack">‹ Back</button>`, innerWidth<900?'half pick':'full pick');
  $('#pkQ').oninput=e=>pkSearch(e.target.value);
  $('#pkQ').onkeydown=e=>{ if(e.key==='Enter'){ const b=$('#pkRes .pkres'); if(b) b.click(); } };
  $('#pkGo').onclick=()=>{ if(PICK.size) go('3'); }; $('#oBack').onclick=()=>go('1');
  drawPicked();
}
function sScan(){ endPick();
  openSheet(`${step(2)}<h2>Scan photo locations</h2><div class="sub">Pick photos from your trips. We find the countries and how long you stayed.</div>
   <label class="scanbox" for="oFiles"><div style="font-size:30px">📷</div><b>Choose photos</b><div class="sub" style="margin-top:4px">🔒 Photos stay on your phone. Only GPS + date are read, right here; nothing is uploaded.</div></label>
   <input type="file" id="oFiles" accept="image/*,.heic,.heif,image/heic,image/heif" multiple class="hidden"><div id="scanOut"></div>
   <button class="qstart" id="oTl" style="margin-top:12px"><span style="flex:none;font-size:20px">🗺️</span><span><b>Import Google Timeline</b><small>Use your exported Timeline.json, read on this device</small></span><em>›</em></button>
   <button class="btn ghost" id="oDemo">Try with sample photos (mockup)</button><button class="btn ghost" id="oBack">‹ Back</button>`, 'full pick');
  $('#oBack').onclick=()=>go('1'); $('#oTl').onclick=()=>{ PATH='scan'; go('tl'); };
  const land = trips => { PICK=new Set(); trips.forEach(t=>{ const c=normCode(t.c); PICK.add(c); const wk=Math.max(1,Math.round(((t.end-t.start)/864e5+1)/7)); const p=PRE[c]; PRE[c]={...DEF(),scan:true,tn:(p?p.tn+1:1),tv:(p?p.tv:0)+wk,tu:'w'}; }); go('3'); };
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
function sTl(){ endPick();
  openSheet(`${step(2)}<h2>Import Google Timeline</h2><div class="sub">Pick the Timeline.json you exported. We find the countries, when you first went, and places nearby.</div>
   ${tlBoxHTML('oTlF')}<button class="btn ghost" id="oBack">‹ Back</button>`, 'full pick');
  $('#oBack').onclick=()=>go('scan');
  $('#oTlF').onchange = async e => { const f=e.target.files[0], out=$('#tlOut'); e.target.value=''; if(!f) return; out.innerHTML=`<div class="sub" style="margin-top:12px">Reading your Timeline…</div>`;
    const r=await tlRead(f); if(r.err||!r.trips.length){ out.innerHTML=`<div class="card" style="margin-top:12px">${esc(r.err||'No trips found inside any country.')}</div>`; return; }
    out.innerHTML = tlReviewHTML(r) + `<button class="btn" id="oTlGo">Continue with selected</button>`; tlBind(out);
    $('#oTlGo').onclick=()=>{ const sel=tlPicked(out,r); if(!sel.length) return; PATH='scan'; PICK=new Set();
      sel.forEach(t=>{ const c=t.c; PICK.add(c); const p=PRE[c], wk=Math.max(1,Math.round(t.weeks)), yr=String(r.first[c].getFullYear());
        PRE[c]={...DEF(),scan:true,yr,tn:(p?p.tn+1:1),tv:(p?p.tv:0)+wk,tu:'w'}; const s=TICK[c]=TICK[c]||new Set(); t.places.forEach(x=>s.add((x.k||'place')+'|'+x.n)); });
      go('3'); };
  };
}
// Step 3: Lived and Trips are separate parts; both can be on. Shape maps to app.js scoring:
// lived -> one record {weeks:0, lived:months}; trips -> N records {weeks: totalWeeks/N} (stats() counts N trips, sums weeks).
const DEF = () => ({yr:'', lvOn:false, lv:1, lu:'y', trOn:true, tn:1, tv:1, tu:'w'});
const sel2 = (cls, list, v) => `<select class="${cls}">${list.map(([k,t])=>`<option value="${k}"${k===v?' selected':''}>${t}</option>`).join('')}</select>`;
function toRecords(c, p){ const r=[], start=yrStart(p.yr, new Date().toISOString().slice(0,10)), Y=p.yr?{start, year:+p.yr}:{start}; if(p.lvOn) r.push({country:c, ...Y, weeks:0, lived:Math.max(1,Math.round(p.lu==='y'?p.lv*12:p.lv))});
  if(p.trOn){ const n=Math.max(1,Math.round(p.tn)), w=p.tu==='m'?p.tv*4.35:p.tv; for(let i=0;i<n;i++) r.push({country:c, ...Y, weeks:+(w/n).toFixed(2)}); } return r; }
function s3(){ if(!PICK||!PICK.size) return go('2'); document.body.classList.remove('picking'); pickLayer();
  const l=[...PICK], scanned = Object.keys(PRE).length && PATH==='scan';
  openSheet(`${step(3)}<h2>Time in each country</h2><div class="sub">${scanned?'Trips filled in from your photos or Timeline. Add where you lived.':'Rough is fine. A country can have both.'}</div>
   <div class="pkdet">${l.map(c=>{ const p={...DEF(),...(PRE[c]||{})}; return `<div class="card pkd onbt" data-c="${c}"><div class="row">${flagImg(c,26)}<b>${esc(cname(c))}</b>${PRE[c]&&PRE[c].scan?'<em class="onbtag">📷 imported</em>':''}</div>
     <div class="onbpart${p.lvOn?' on':''}" data-k="lv"><label class="onbsw"><input type="checkbox" class="sw"${p.lvOn?' checked':''}><span>🏠 <b>Lived here</b></span></label>
       <div class="onbf"><span>for</span><input type="number" class="pkn lvn" min="1" value="${p.lv}" inputmode="numeric" aria-label="How long lived">${sel2('pku lvu',[['m','months'],['y','years']],p.lu)}</div></div>
     <div class="onbpart${p.trOn?' on':''}" data-k="tr"><label class="onbsw"><input type="checkbox" class="sw"${p.trOn?' checked':''}><span>✈️ <b>Trips</b></span></label>
       <div class="onbf"><input type="number" class="pkn trn" min="1" value="${p.tn}" inputmode="numeric" aria-label="Number of trips"><span>trips, total</span><input type="number" class="pkn trv" min="1" value="${p.tv}" inputmode="numeric" aria-label="Total time">${sel2('pku tru',[['w','weeks'],['m','months']],p.tu)}</div></div>
     <div class="onbyr"><label>📅 <b>Year you first went</b></label><select class="pky" aria-label="Year you first went">${yrOpts(p.yr)}</select></div></div>`; }).join('')}</div>
   <div class="sub onbwarn" id="oWarn" hidden>Turn on Lived here or Trips for every country.</div>
   <button class="btn" id="oNext">Next: sites you've seen</button><button class="btn ghost" id="oBack">‹ Back</button>`, 'full pick');
  body.querySelectorAll('.onbpart .sw').forEach(cb=>cb.onchange=()=>cb.closest('.onbpart').classList.toggle('on',cb.checked));
  const keep=()=>{ let ok=true; body.querySelectorAll('.pkd').forEach(d=>{ const q=s=>d.querySelector(s), c=d.dataset.c;
    PRE[c]={scan:PRE[c]&&PRE[c].scan, yr:q('.pky').value, lvOn:q('[data-k=lv] .sw').checked, lv:+q('.lvn').value||1, lu:q('.lvu').value, trOn:q('[data-k=tr] .sw').checked, tn:+q('.trn').value||1, tv:+q('.trv').value||1, tu:q('.tru').value};
    if(!PRE[c].lvOn&&!PRE[c].trOn) ok=false; }); return ok; };
  $('#oNext').onclick=()=>{ if(keep()) go('4'); else $('#oWarn').hidden=false; }; $('#oBack').onclick=()=>{ keep(); go(PATH==='scan'?'scan':'2'); };
}
// Step 4: every scored site group. Same three categories and pill colours as the live country page and edit view
// (siteGroupItems in app.js): Cities · UNESCO sites · Parks & nature (official park list + nature places, merged). No 'Other'.
// Each item is [name, key]: key 'place' = trip places, 'np'/'nat' = S.extra tick lists. Empty groups are dropped (Cities stays for its search box).
function siteGroups(c){ const G=siteGroupItems(c), K=l=>l.map(([n,x])=>[n,x||'place']);
  return [['City','🏙️ Cities',K(G.City),'city'],['UNESCO','🏛️ UNESCO sites',K(G.UNESCO),'unesco'],['Parks & nature','🌲 Parks & nature',K(G.Nature),'nature']].filter(x=>x[2].length||x[3]==='city'); }
function s4(){ if(!PICK||!PICK.size) return go('2'); const l=[...PICK];
  const key=(k,n)=>k+'|'+n, has=(c,k,n)=>(TICK[c]||new Set()).has(key(k,n));
  const chips=(c,list,col)=>list.map(([n,k])=>`<button type="button" class="pcard${has(c,k,n)?' on':''}" data-k="${k}" data-p="${esc(n)}" style="--c:${col};--l:${mix(col,.85)}"><span class="pchk">✓</span><span class="pnm">${esc(ptxt(n))}</span></button>`).join('');
  openSheet(`${step(4,1)}<h2>Sites you've seen</h2><div class="sub">Everything that counts toward a country's score. Search, or select a whole group.</div>
   <div class="onbsites">${l.map((c,i)=>{ const g=siteGroups(c), tot=g.reduce((a,x)=>a+x[2].length,0); return `<details class="pgrp onbc" data-c="${c}"${i===0?' open':''}><summary><span class="gl">${flagImg(c,22)} ${esc(cname(c))}</span><span class="gc">0/${tot}</span></summary>
     <div class="onbin"><div class="pksearch onbq">${ico('globe',16,2.2)}<input type="search" class="oq" placeholder="Filter ${tot} listed sites in ${esc(cname(c))}…" autocomplete="off"></div>
     ${g.map(([t,lbl,list,k])=>`<div class="onbg" data-k="${k}"><div class="onbgh"><h3 class="lbl">${lbl} <em class="cnt">${list.length}</em></h3>${list.length?'<button type="button" class="chip oall">Select all</button>':''}</div>${k==='city'?`<div class="pksearch onbcq">${ico('globe',16,2.2)}<input type="search" class="cq" placeholder="Search any city in ${esc(cname(c))}…" autocomplete="off"></div><div class="cres"></div>`:k==='unesco'&&list.length>6?grpSearchHTML('UNESCO',c):''}<div class="pchips">${chips(c,list,TYPES[t].c)}</div></div>`).join('')}
     <div class="sub onbnone" hidden>No sites match.</div></div></details>`; }).join('')}</div>
   <button class="btn" id="oDone">Finish</button><button class="btn ghost" id="oSkip4">Skip for now</button><button class="btn ghost" id="oBack">‹ Back</button>`, 'full pick');
  const sync=d=>{ const c=d.dataset.c, all=d.querySelectorAll('.pcard'), on=[...all].filter(x=>x.classList.contains('on')).length; d.querySelector('summary .gc').textContent=on+'/'+all.length;
    d.querySelectorAll('.onbg').forEach(g=>{ const v=[...g.querySelectorAll('.pcard')].filter(x=>!x.hidden); const oa=g.querySelector('.oall'); if(oa) oa.textContent=v.length&&v.every(x=>x.classList.contains('on'))?'Clear':'Select all'; }); };
  const set=(d,b,on)=>{ const c=d.dataset.c, s=TICK[c]=TICK[c]||new Set(), k=key(b.dataset.k,b.dataset.p); on?s.add(k):s.delete(k); b.classList.toggle('on',on); };
  body.querySelectorAll('.onbc').forEach(d=>{
    d.querySelectorAll('.pcard').forEach(b=>b.onclick=()=>{ set(d,b,!b.classList.contains('on')); sync(d); });
    d.querySelectorAll('.oall').forEach(a=>a.onclick=()=>{ const v=[...a.closest('.onbg').querySelectorAll('.pcard')].filter(x=>!x.hidden), on=!v.every(x=>x.classList.contains('on')); v.forEach(b=>set(d,b,on)); sync(d); });
    d.querySelector('.oq').oninput=e=>{ const q=anorm(e.target.value); let any=0; d.querySelectorAll('.onbg').forEach(g=>{ let n=0; g.querySelectorAll('.pcard').forEach(b=>{ b.hidden=!!q&&!anorm(ptxt(b.dataset.p)).includes(q); if(!b.hidden) n++; }); g.hidden=!n&&!(g.dataset.k==='city'&&!q); any+=n; }); d.querySelector('.onbnone').hidden=!!any; sync(d); };
    bindCity(d, ()=>sync(d)); d.querySelectorAll('.onbg').forEach(g=>bindGrpFilter(g, ()=>sync(d))); sync(d); });
  const fin=()=>{ // what the real save would write: trips[] (places on the first record) + S.extra np/nat lists
    const recs=[], extra={}; l.forEach(c=>{ const r=toRecords(c,{...DEF(),...(PRE[c]||{})}), s=[...(TICK[c]||[])]; r[0].places=s.filter(x=>x.startsWith('place|')).map(x=>x.slice(6));
      ['np','nat'].forEach(k=>{ const v=s.filter(x=>x.startsWith(k+'|')).map(x=>x.slice(k.length+1)); if(v.length) extra[c+'|'+k]=v; }); recs.push(...r); });
    window.__onbSave={trips:recs, extra}; console.log('[mockup] would save', window.__onbSave);
    endPick(); go('done'); };
  $('#oDone').onclick=fin; $('#oSkip4').onclick=fin; $('#oBack').onclick=()=>go('3');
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
function sDone(){ const sv=window.__onbSave; if(!sv) return go('1'); const l=[...new Set(sv.trips.map(t=>t.country))];
  const keep={trips:S.trips, extra:S.extra}; let rows;
  try{ S.trips=S.trips.filter(t=>t.user!==ME).concat(sv.trips.map(t=>({...t,user:ME}))); S.extra={...(S.extra||{}), ...sv.extra};
    rows=l.map(c=>{ const me=stats(ME,c), b=board(c); return {c, me, top:b[0], lead:b.filter(x=>x.uid!==ME)[0]}; }); }
  finally{ S.trips=keep.trips; S.extra=keep.extra; }
  const n=Object.values(TICK).reduce((a,s)=>a+s.size,0), lv=sv.trips.filter(r=>r.lived).length;
  openSheet(`<h2>Your starting scores</h2><div class="sub">Scored only from what you entered: time there + sites ticked (${n||'no'} sites). Mockup, nothing was saved.</div>
   <div class="onbres">${rows.map(r=>{ const mine=r.me?r.me.score:0, you1=r.top&&r.top.uid===ME, L=r.lead&&user(r.lead.uid); return `<div class="card onbr"><div class="row">${flagImg(r.c,26)}<b>${esc(cname(r.c))}</b><span class="onbme">${pct(mine)}<small>your score</small></span></div>
     <div class="sub onbwhy">${r.me?`${r.me.seenCity.length} cities · ${r.me.seenSite.length+r.me.seenNat.length} sites · ${r.me.trips} ${r.me.trips===1?'entry':'entries'}${r.me.livedMo?' · lived '+r.me.livedMo+' mo':''}`:''}</div>
     ${!L?'<div class="onblead">👑 Nobody else has been here yet: the #1 spot is yours.</div>':you1?'<div class="onblead">👑 You take #1 here.</div>':`<div class="onblead">#1 here: <b>${esc(L.name)}</b> ${pct(r.lead.score)}, ${esc(L.name)}'s own score${r.lead.livedMo?` (lived ${Math.round(r.lead.livedMo/12)} yrs, ${r.lead.seen.length} places)`:` (${r.lead.seen.length} places)`}</div>`}</div>`; }).join('')}</div>
   <button class="btn" id="oMap">Go to my map</button><button class="btn ghost" id="oBack">‹ Back to sites</button>`, 'full pick');
  $('#oMap').onclick=()=>{ offOnb(); location.hash='#/'; toast(`Mockup: ${l.length} countries, ${sv.trips.length-lv} trips${lv?`, ${lv} lived`:''}. Nothing was written.`); };
  $('#oBack').onclick=()=>{ PICK=new Set(l); go('4'); }; }
// New-user search: the live Quick add hides countries already logged; the mockup acts as a brand new user, so every country is searchable.
pkSearch = function(q){ const box=$('#pkRes'); if(!box) return; q=q.trim().toLowerCase(); if(!q){ box.innerHTML=''; return; }
  const hit=FEATURES.map(f=>[codeOf(f),f.properties.NAME]).filter(([c,n])=>n && n.toLowerCase().startsWith(q)).slice(0,8);
  box.innerHTML = hit.length ? hit.map(([c,n])=>`<button class="pkres${PICK.has(c)?' on':''}" data-c="${c}">${flagImg(c,20)}<span>${esc(n)}</span><em>${PICK.has(c)?'✓ Added':'+ Add'}</em></button>`).join('') : '<div class="sub">No match</div>';
  box.querySelectorAll('.pkres').forEach(b=>b.onclick=()=>{ pickToggle(b.dataset.c); const i=$('#pkQ'); i.value=''; box.innerHTML=''; i.focus(); }); };
const offOnb=()=>document.body.classList.remove('onb');
const R = {'done':sDone,'1':s1,'2':s2,'scan':sScan,'tl':sTl,'3':s3,'4':s4};
const orig = route;
route = function(){ const h=location.hash.replace(/^#\/?/,'').split('/'); if(h[0]==='onb'){ document.body.classList.add('onb'); (R[h[1]]||s1)(); return; } offOnb(); if(h[0]==='start') { location.replace('#/onb/1'); return; } return orig.apply(this,arguments); };
window.__onb = { pickToggle, get PICK(){ return PICK; } }; // init in app.js calls route() once the map data is in
})();
