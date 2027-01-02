(function(){
const CFG = window.SCORE_CONFIG, ME = window.ATLAS_ME = 'jeff', KEY = 'passport.v2';
const $ = s => document.querySelector(s);
const esc = s => String(s).normalize('NFC').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const A2FIX = {FRA:'FR',NOR:'NO',KOS:'XK',CYN:'CY',SOL:'SO',TWN:'TW',IOA:'AU',ATC:'AU'};

// ---------- state ----------
function seed(){
  return { users: SEED_USERS, trips: SEED_TRIPS.map((t,i)=>({id:'s'+i,user:t[0],country:t[1],start:t[2],weeks:t[3],places:t[4],...(t[5]&&t[5].lived?{lived:t[5].lived}:{})})) };
}
let S; try { S = JSON.parse(localStorage.getItem(KEY)); } catch(e){}
if(!S || !S.users) S = seed();
// profiles v3: fictional demo friends; reset saved data from older demo rosters
if(S.pal!==4 || S.lv!==1 || S.users.some(u=>!SEED_USERS.find(s=>s.id===u.id))){ const mine=(S.trips||[]).filter(t=>t.user==='jeff' && /^p/.test(t.id)); S = seed(); S.trips.push(...mine); S.pal=4; S.lv=1; localStorage.setItem(KEY, JSON.stringify(S)); }
(S.trips||[]).forEach(t=>{ if(t.places) t.places=[...new Set(t.places.map(x=>x==='New York City'?'New York':x))]; });
if(window.ATLAS_REAL){ S.users=S.users.filter(u=>u.id==='jeff'); S.trips=(S.trips||[]).filter(t=>t.user==='jeff'); } // signed-in accounts see real members only; demo keeps the fictional friends
// Real group members, loaded by cloud.js. They live in memory only: save() never writes them into this account.
const addPeople = () => { if(!window.ATLAS_REAL) return; const P=window.ATLAS_PEOPLE||[]; S.users=[...S.users.filter(u=>u.id==='jeff'), ...P.map(p=>({...p, trips:undefined}))]; S.trips=[...(S.trips||[]).filter(t=>t.user==='jeff'), ...P.flatMap(p=>p.trips.map(t=>({...t, user:p.id})))]; };
addPeople();
S.users.forEach(u=>{ if(!u.born && u.id!=='jeff'){ const d=SEED_USERS.find(x=>x.id===u.id); if(d&&d.born) u.born=d.born; } }); // every demo profile has a birth country
// one park, one name: registry entries also curated in English are renamed to the English name; saved ticks/trip places follow
const PARK_EN = window.PARK_EN || {CZE:{'České Švýcarsko':'Bohemian Switzerland'}};
Object.entries(PARK_EN).forEach(([c,m])=>{ const R=(window.NAT_PARKS||{})[c]; if(R) R.list=[...new Set(R.list.map(x=>m[x]||x))]; const G=window.PLACE_GEO=window.PLACE_GEO||{}; Object.entries(m).forEach(([l,e])=>{ if(G[c+'|'+l] && !G[c+'|'+e]) G[c+'|'+e]=G[c+'|'+l]; });
  S.extra=S.extra||{}; ['np','nat'].forEach(k=>{ const v=S.extra[c+'|'+k]; if(v) S.extra[c+'|'+k]=[...new Set(v.map(x=>m[x]||x))]; }); (S.trips||[]).forEach(t=>{ if(t.country===c && t.places) t.places=[...new Set(t.places.map(x=>m[x]||x))]; }); });
S.cgeo=S.cgeo||{}; { const mg={}; (window.ATLAS_PEOPLE||[]).forEach(p=>Object.assign(mg,p.cgeo)); S.cgeo=Object.assign(Object.create(mg),S.cgeo); } /* members' added cities are looked up behind mine, and never saved with mine */ // user-added cities: 'CODE|Name' -> [lat,lng]
const fmtWk = w => { w=+w||0; return w<10 ? String(+w.toFixed(1)) : String(Math.round(w)); };
const wkLabel = w => fmtWk(w)==='1' ? 'Week' : 'Weeks';
const pl = (n,w,ws) => `${n} ${n===1?w:(ws||w+'s')}`;
// Trips are entered/shown in days & weeks; lived-here in months & years. Storage is unchanged (trip.weeks, lived months), so old data converts losslessly.
const tripNU = w => { w=+w||0; if(w<=0) return {n:0,u:'w'}; if(w>=1 && Math.abs(w-Math.round(w))<0.03) return {n:Math.round(w),u:'w'}; return {n:Math.max(1,Math.round(w*7)),u:'d'}; };
const tripW = (n,u) => +(u==='d' ? (+n||0)/7 : (+n||0)).toFixed(4);
const TRU = [['d','days'],['w','weeks']], LVU = [['m','months'],['y','years']];
const durLabel = w => { const {n,u}=tripNU(w); return {v:String(n), l:u==='w'?(n===1?'week':'weeks'):(n===1?'day':'days')}; };
const durTxt = w => { const d=durLabel(w); return d.v+' '+d.l; };
// Places I've lived (Jeff, Dec 26): lived entries are a list (lived = months, optional city, at most one current:1).
// A stay of 2+ months is lived; under 2 months is a trip. Dec 26 rule change: ANY lived place (past or current) blocks trips.
// Its lived entry (total time incl. every visit since) alone carries the score; places just get tapped onto it.
const LIVED_MIN = 2;
const LVHINT = "Lived = your home base for 2+ months in one stretch (study abroad, internship, work posting). Trips that add up to 2 months don't count.";
const curRec = (code, uid=ME) => S.trips.find(t=>t.user===uid&&t.country===code&&+t.lived>0&&t.current);
const pastRec = (code, uid=ME) => S.trips.find(t=>t.user===uid&&t.country===code&&+t.lived>0&&t.current) || S.trips.find(t=>t.user===uid&&t.country===code&&+t.lived>0);
const livedRec = pastRec;
const livesIn = (code, uid=ME) => !!curRec(code, uid); // Dec 27 rule: only time while living there is not a trip (imports skip the current home); trips before moving and after leaving count
// Places explored with no trip (time at home, from an import): kept per country in S.extra 'CODE|pl', so nothing ever counts them as a trip
const plAdd = (code, n) => { S.extra=S.extra||{}; const k=code+'|pl'; S.extra[k]=[...new Set([...(S.extra[k]||[]),n])]; };
const plOff = (code, ...ns) => { const k=code+'|pl', v=(S.extra||{})[k]; if(!v) return; const l=v.filter(x=>!ns.includes(x)); if(l.length) S.extra[k]=l; else delete S.extra[k]; };
const tapPlace = (code, n) => { const r=pastRec(code); if(!r){ if(((S.extra||{})[code+'|pl']||[]).length && !S.trips.some(t=>t.user===ME&&t.country===code)){ plAdd(code,n); return true; } return false; } r.places=[...new Set([...(r.places||[]),n])]; return true; };
// keep only the lived entry for a country that is someone's current home; trip places move onto it
const residenceFix = ts => ts; const residenceFixOld = ts => { const lv=new Set(ts.filter(t=>+t.lived>0).map(t=>t.country)); return ts.filter(t=>{ if(+t.lived>0||!(lv.has(t.country)||livesIn(t.country,t.user))) return true; const r=ts.find(x=>x.country===t.country&&+x.lived>0)||pastRec(t.country,t.user); if(r&&(t.places||[]).length) r.places=[...new Set([...(r.places||[]),...t.places])]; return false; }); };
// make one lived entry the current home: clears current elsewhere and folds trips in that country into it
const foldTrips = r => {}; const foldTripsOld = r => { if(!(+r.lived>0)) return; const tr=S.trips.filter(t=>t.user===r.user&&t.country===r.country&&!t.lived); if(tr.length){ r.places=[...new Set([...(r.places||[]),...tr.flatMap(t=>t.places||[])])]; S.trips=S.trips.filter(t=>!tr.includes(t)); } };
const setCurrent = r => { S.trips.forEach(t=>{ if(t.user===r.user&&t!==r&&t.current) delete t.current; }); r.current=1; return; const tr=S.trips.filter(t=>t.user===r.user&&t.country===r.country&&!t.lived); if(tr.length){ r.places=[...new Set([...(r.places||[]),...tr.flatMap(t=>t.places||[])])]; S.trips=S.trips.filter(t=>!tr.includes(t)); } };
// under 2 months is a trip, not a home
const lvNorm = () => (S.trips||[]).forEach(t=>{ if(+t.lived>0 && +t.lived<LIVED_MIN){ t.weeks=+((+t.lived)*30.4/7).toFixed(4); delete t.lived; delete t.current; delete t.city; } });
const ymLabel = m => { m=Math.round(+m||0); const y=Math.floor(m/12), r=m%12, a=[]; if(y) a.push(y+(y===1?' year':' years')); if(r||!y) a.push(r+(r===1?' month':' months')); return a.join(' '); };
// one-time: the old single lived entry becomes the current home in the list
// Dec 26b fix: pick the home you still live in. still flag > a stay that runs to today (born country first, then longest) > longest > most recent.
const lvEnd = t => { const d=new Date(String(t.start||'').slice(0,10)); return isNaN(d) ? 0 : d.getTime()+(+t.lived||0)*30.44*864e5; };
const lvPick = (lr, u) => { const now=Date.now()-62*864e5, runs=lr.filter(t=>lvEnd(t)>=now), byLen=a=>a.slice().sort((a,b)=>(+b.lived||0)-(+a.lived||0)||String(b.start).localeCompare(String(a.start)));
  return lr.find(t=>t.still) || byLen(runs.filter(t=>u&&t.country===u.born))[0] || byLen(runs)[0] || byLen(lr)[0]; };
const lvMigrate = () => { lvNorm(); (S.users||[]).forEach(u=>{ const lr=S.trips.filter(t=>t.user===u.id&&+t.lived>0); if(!lr.length) return; const cur=lr.find(t=>t.current);
    if(!S.lvm){ if(!cur) lvPick(lr,u).current=1; return; }
    // lvm2: undo the old migration's "most recent start" pick when another entry clearly is still home (runs to today / still)
    if(!S.lvm2 && cur){ const k=lvPick(lr,u); if(k!==cur && !(lvEnd(cur)>=Date.now()-62*864e5) && !cur.still){ delete cur.current; k.current=1; } } });
  S.lvm=1; S.lvm2=1; };
lvMigrate();
const livedLabel = m => { m=+m||0; if(m>=12){ const y=+(m/12).toFixed(m%12?1:0); return y+(y===1?' year':' years'); } return m+(m===1?' month':' months'); };
const AVATARS=['p11','p3','p4','p7','p36','p42','p2','p33','p38','p5','p15','p18','p8','p1','p21','p16','p40','p44','p43','p41','p12','p35','p20','p39']; // girl/boy alternating (Dec 28)
const AVICONS=['p24','p25','p26','p27'];
const AVFALL={p9:'p8',p13:'p12',p14:'p11',p17:'p4',p19:'p33',p22:'p18',p23:'p4',p30:'p18',p31:'p4',p6:'p40',p10:'p39',p32:'p40',p34:'p39',p37:'p42',p28:'p26',p29:'p27'};
window.avFix=k=>AVFALL[k]||k;
const avFix=k=>AVFALL[k]||k;
const avSrc=k=>'assets/avatars/'+k+(/^p\d+$/.test(k)?'.webp?v=19':'.svg');
const avOf = u => avFix(u.id===ME ? (localStorage.getItem('atlas.avatar')||'') : (window.ATLAS_REAL ? u.avatar||'' : (SEED_USERS.find(s=>s.id===u.id)||{}).avatar||''));
const bornFlag = u => u&&u.born ? `<span class="avflag" title="Born in ${esc(pkName(bornKey(u)))}">${pkFlag(bornKey(u),14)}</span>` : '';
const avIn = (u,fm=0) => { const a=avOf(u); return (a?`<img class="avi" src="${avSrc(a)}" alt="">`:esc(u.name[0]))+(fm===2?bornCirc(u):fm?bornFlag(u):''); };
const bornCirc = u => u&&u.born ? `<span class="avflag avcirc" title="Born in ${esc(pkName(bornKey(u)))}">${pkCirc(bornKey(u))}</span>` : '';
const isPh=k=>/^p\d+$/.test(k||'')&&!(+k.slice(1)>=24&&+k.slice(1)<=29);
const avTint=c=>`color-mix(in srgb, ${c} 32%, #fff)`;
const avBg = u => LT(u.color);
const AVPRE=[]; const preAvAll=()=>{ if(AVPRE.length) return; AVATARS.concat(typeof AVICONS!=='undefined'?AVICONS:[]).forEach(k=>{ const i=new Image(); i.decoding='async'; i.src=avSrc(k); AVPRE.push(i); }); }; (window.requestIdleCallback||(f=>setTimeout(f,2500)))(()=>preAvAll(),{timeout:4000}); // warm all avatars (batch4 item 9)
let AVIMG=null; const preAv=()=>{ const k=avFix(localStorage.getItem('atlas.avatar')||''); AVIMG=null; if(k){ const i=new Image(); i.src=avSrc(k); AVIMG=i; } }; preAv();
// ---------- groups (prototype, local storage) ----------
let ALLU = S.users;
const GDEF = [{id:'friends',name:'Explorers Club',members:null},{id:'family',name:'Cott family',members:['jeff','kiri','theo']},{id:'work',name:'Lisbon offsite crew',members:['jeff','bao','amara','mateo']}];
let GRPS; try { GRPS = JSON.parse(localStorage.getItem('atlas.groups')); } catch(e){}
if(!Array.isArray(GRPS) || !GRPS.length) GRPS = window.ATLAS_REAL ? [{id:'friends',name:'Friends',members:null}] : GDEF;
GRPS.forEach(g=>{ if(g.id==='friends' && g.name==='Friends league') g.name='Explorers Club'; });
let GACT = localStorage.getItem('atlas.group') || 'friends'; if(!GRPS.find(g=>g.id===GACT)) GACT='friends';
// Signed in: groups come from the server. No group yet = just me.
const realGroups = () => { if(!window.ATLAS_REAL) return; const G=window.ATLAS_GROUPS||[]; GRPS = G.length ? G.map(g=>({id:g.id,name:g.name,code:g.code,members:g.members})) : [{id:'friends',name:'Friends',members:null}]; if(!GRPS.find(g=>g.id===GACT)) GACT=GRPS[0].id; };
realGroups();
const saveG = () => { if(!window.ATLAS_REAL) localStorage.setItem('atlas.groups', JSON.stringify(GRPS)); localStorage.setItem('atlas.group', GACT); };
const GMAX = 13; // group cap: one palette color each, same limit in the database
const capM = l => l.length<=GMAX ? l : [...l.filter(u=>u.id==='jeff').slice(0,1), ...l.filter(u=>u.id!=='jeff')].slice(0,GMAX);
GRPS.forEach(g=>{ if(g.members && g.members.length>GMAX){ const k=g.members.includes('jeff')?['jeff']:[]; g.members=[...k,...g.members.filter(x=>x!=='jeff')].slice(0,GMAX); } });
const gMembers = g => capM(g.members ? ALLU.filter(u=>g.members.includes(u.id)) : ALLU);
// Join/invite guard: returns false + friendly note when a group is full.
window.ATLAS_CAN_ADD = g => { g=g||curG(); if(gMembers(g).length>=GMAX){ (typeof toast==='function'?toast:alert)('This group is full: groups can have up to '+GMAX+' members.'); return false; } return true; };
const curG = () => GRPS.find(g=>g.id===GACT);
const noGrp = () => !!window.ATLAS_REAL && curG().id==='friends'; // signed in and in no group: the placeholder is never shown as a group
const inGrp = () => noGrp() ? '' : ' in '+curG().name;
const setGrp = id => { if(id===GACT||!GRPS.some(g=>g.id===id)) return; GACT=id; saveG(); applyGroup(); if(PLAYER && !user(PLAYER)) PLAYER=null; refresh(); renderLegend(); };
window.ATLAS_USER=id=>ALLU.find(u=>u.id===id);
window.ATLAS_GROUP=()=>{ const g=curG(); return {id:g.id,name:g.name,members:gMembers(g).map(u=>u.id)}; };
window.atlasViewTrip=(uid,code)=>{ location.hash='#/country/'+code; setTimeout(()=>{ if(uid && uid!==ME && user(uid)) setPlayer(uid); else if(PLAYER) setPlayer(null); },0); };
function applyGroup(){ if(!window.ATLAS_REAL && S.users!==ALLU && S.users.length>=ALLU.length) ALLU=S.users; S.users = gMembers(curG()); }
applyGroup();
// Group chat auto-post: each save that adds a trip or places for me posts one summary line, e.g. "Jeff added Japan: Tokyo, Kyoto".
let TSNAP = null, TIN = 0; ['pointerdown','keydown','click'].forEach(e=>addEventListener(e,()=>{ TIN=Date.now(); },true));
const tSnap = () => { const m = {}; (S.trips||[]).filter(t=>t.user===ME).forEach(t=>{ const c=t.country; if(!c) return; const o=m[c]||(m[c]={n:0,p:new Set()}); o.n++; (t.places||[]).forEach(x=>o.p.add(x)); }); Object.keys(S.extra||{}).forEach(k=>{ const [c]=k.split('|'); if(!/^[A-Z]{3}$/.test(c)||!Array.isArray(S.extra[k])||k.endsWith('|at')) return; const o=m[c]||(m[c]={n:0,p:new Set()}); S.extra[k].forEach(x=>o.p.add(x)); }); return m; }; // trips + extra place sets (national parks)
const tPost = () => { const now = tSnap(), was = TSNAP; TSNAP = now; if(!was || !window.chatPost || Date.now()-TIN>8000) return; /* only saves the user just made (boot-time migrations never post) */ const parts = [];
  Object.keys(now).forEach(c=>{ const a=now[c], b=was[c]; const np=[...a.p].filter(x=>!b||!b.p.has(x)); if(!b || np.length || a.n>b.n) parts.push(esc0(cname(c))+(np.length?': '+np.join(', '):'')); });
  if(!parts.length) return; const nm = ((user(ME)||{}).name||'I').split(' ')[0]; window.chatPost(nm+' added '+(parts.length>3?parts.slice(0,3).join(' · ')+' and '+(parts.length-3)+' more':parts.join(' · '))); };
const esc0 = x => String(x==null?'':x);
let TERRH = null; // set further down: a place inside a territory marks that territory too
const save = () => { lvNorm(); if(TERRH) try{ TERRH(); }catch(e){ console.warn('territory', e); } localStorage.setItem(KEY, JSON.stringify(window.ATLAS_REAL ? {...S, users:ALLU.filter(u=>u.id===ME), trips:S.trips.filter(t=>t.user===ME)} : {...S, users:ALLU})); try{ tPost(); }catch(e){ console.warn('chat post', e); } };
save();
// 13 distinct, well-separated saturated member colors, one per player (groups max 13). No light shades.
const LT = c => /^#[0-9a-f]{6}$/i.test(c||'') ? mix(c,.38) : c; // light UI/theme version of a saturated user color
const PALETTE = ['#e53935','#ff6d00','#f9a825','#43a047','#00897b','#00b8d4','#1e88e5','#3949ab','#8e24aa','#d81b60','#8d5524','#37474f','#a4c400'];
// Remap every player to the perceptually nearest palette color (hue first), unique per player:
// global greedy over (player,color) pairs so the closest matches win. One-time v2 pass re-reads seed colors.
const uniqueColors = ()=>{ const hsl=h=>{ h=String(h||'').replace('#',''); if(h.length===3) h=h.replace(/./g,'$&$&'); const n=parseInt(h,16)||0, r=(n>>16&255)/255,g=(n>>8&255)/255,b=(n&255)/255, mx=Math.max(r,g,b), mn=Math.min(r,g,b), l=(mx+mn)/2, dd=mx-mn;
    let H=0; if(dd){ H = mx===r ? ((g-b)/dd)%6 : mx===g ? (b-r)/dd+2 : (r-g)/dd+4; H*=60; if(H<0) H+=360; } return [H, dd? dd/(1-Math.abs(2*l-1)) : 0, l]; };
  const d=(a,b)=>{ const x=hsl(a),y=hsl(b); let dh=Math.abs(x[0]-y[0]); dh=Math.min(dh,360-dh)/180; const sw=Math.min(x[1],y[1]); return 4*(dh*sw)**2+(x[1]-y[1])**2*.1+(x[2]-y[2])**2*.5; };
  const v2=!localStorage.getItem('atlas.colmap4');
  const src=u=>{ const sd=v2&&(SEED_USERS.find(x=>x.id===u.id)); return String((sd&&sd.color)||u.color||'').toLowerCase(); };
  const pairs=[]; ALLU.forEach(u=>{ const c0=src(u); PALETTE.forEach((c,i)=>pairs.push([d(c0,c)+(i===12&&c0!==c?100:0),u,c])); }); // the 13th color goes only to someone who picked it or when the first 12 are taken, so nobody's color moved when it was added
  pairs.sort((a,b)=>a[0]-b[0]);
  const done=new Set(), used=new Set(); let ch=false;
  pairs.forEach(([,u,c])=>{ if(done.has(u)||used.has(c)) return; done.add(u); used.add(c); if(String(u.color).toLowerCase()!==c){ u.color=c; ch=true; } });
  localStorage.setItem('atlas.colmap4','1'); if(ch) save(); };
uniqueColors();
const user = id => S.users.find(u=>u.id===id);

// ---------- countries ----------
let FEATURES = [], BYCODE = {}, TERRF = [];
const codeOf = f => f.properties.ADM0_A3;
const placesOf = code => NOCOUNT.has(code) ? {size:'large',city:[],site:[],nature:[]} : (PLACES[code] || genericPlaces(code));
const placeList = code => { const p = placesOf(code); return [].concat(p.city,p.site,p.nature); };
const flag = code => { code = normCode(code); const f = BYCODE[code]; let a2 = A2FIX[code] || (f && f.properties.ISO_A2); if(!a2 || a2.length!==2) return '🏳️'; return String.fromCodePoint(...[...a2.toUpperCase()].map(c=>127397+c.charCodeAt(0))); };
// Accept ISO-2 (KE) as well as ADM0_A3 (KEN) codes everywhere.
// Territories, overseas departments and dependencies count toward their sovereign country.
const TERR = {FRA:'GUF GF REU RE MTQ MQ GLP GP MYT YT NCL NC PYF PF ATF TF SPM PM BLM BL MAF MF WLF WF',
  USA:'PRI PR GUM GU VIR VI ASM AS MNP MP UMI UM', GBR:'GIB GI FLK FK BMU BM CYM KY VGB VG TCA TC MSR MS AIA AI SHN SH PCN PN IOT IO SGS GS GGY GG JEY JE IMN IM',
  NLD:'ABW AW CUW CW SXM SX BES BQ', DNK:'FRO FO GRL GL', NOR:'SJM SJ BVT BV', AUS:'NFK NF CXR CX CCK CC HMD HM', NZL:'COK CK NIU NU TKL TK', CHN:'HKG HK MAC MO', FIN:'ALA ALD AX'};
const TERR_OF = {}; Object.entries(TERR).forEach(([k,v])=>v.split(' ').forEach(x=>TERR_OF[x]=k));
// Special cases kept as their own entry, with a note.
const SPECIAL = {DNK:'Includes Greenland, an autonomous territory of Denmark: trips there count toward Denmark.', ATA:'Antarctica is a continent, not a country. Log when you went; it counts toward your continents, not your country total.', SAH:'Western Sahara is a disputed territory, not a country. You can log and score it, but it does not count toward your country total.'};
const THE = new Set(['USA','GBR','NLD','PHL','BHS','GMB','CAF','COD','COG','CZE','DOM','ARE','MDV','MHL','SLB','SYC','COM','VAT','CYM','FLK','FRO','CHI','IMN']);
const theName = c => { const n=cname(c); return esc((THE.has(c)||/^(United|Republic|Kingdom|Federated|Democratic|Central African|Dominican|Czech)/.test(n))&&!/^The /.test(n)?'the '+n:n); };
const NOCOUNT = new Set(['SAH','ESH','EH','ATA']); if(!NOCOUNT.has('SAH')) throw new Error('Western Sahara must never count as a country'); const counted = c => !NOCOUNT.has(c); // territories: visitable and scored, never in country counts
const A3ALIAS = {SSD:'SDS',XKX:'KOS',ESH:'SAH',PSE:'PSX'}; // ISO-3166 alpha-3 -> map code
const A2TO3 = {}; const normCode = code => { code = String(code||'').toUpperCase(); if(A3ALIAS[code]) code = A3ALIAS[code]; if(TERR_OF[code]) return TERR_OF[code]; if(BYCODE[code]) return code; if(!Object.keys(A2TO3).length) FEATURES.forEach(f=>{ const a=A2FIX[codeOf(f)]||f.properties.ISO_A2; if(a&&a.length===2) A2TO3[a]=codeOf(f); }); return A2TO3[code] || code; };
const cname = code => { const c = normCode(code); if(!BYCODE[c]) return code; const p=BYCODE[c].properties; return /\./.test(p.NAME) ? (p.NAME_LONG && !/\./.test(p.NAME_LONG) ? p.NAME_LONG : p.ADMIN||p.NAME) : p.NAME; };
const iso2 = code => { code = normCode(code); const f = BYCODE[code]; const a2 = A2FIX[code] || (f && f.properties.ISO_A2); return a2 && a2.length===2 ? a2.toLowerCase() : null; };
const flagSvg = code => { const c = flagColors(code); return 'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 3 2"><rect width="1" height="2" fill="${c[0]}"/><rect x="1" width="1" height="2" fill="${c[1]||'#fff'}"/><rect x="2" width="1" height="2" fill="${c[2]||c[0]}"/></svg>`); };
const flagBox = (img, w) => `<span class="cfl" style="--fs:${w}px">${img}</span>`;
// a flag that fails to load: try the CDN copy, then the local file once more a little later, so a dropped request never leaves a blank
window.flagErr = i => { const n = i._n = (i._n||0)+1; i._s = i._s||i.src; if(n===1&&i.dataset.fb) i.src = i.dataset.fb; else if(n<4) setTimeout(()=>{ i.src = i._s.split('?')[0]+'?r='+n; }, 700*n); else i.onerror = null; };
const flagRaw = code => { const a = iso2(code); return a ? `<img class="fimg" src="assets/flags-circle/${a}.svg" data-fb="https://flagcdn.com/w160/${a}.png" onerror="flagErr(this)" alt="${esc(code)}">` : `<img class="fimg" src="${flagSvg(code)}" alt="${esc(code)}">`; };
// full rectangle: map labels and the big flag at the top of a country or territory page only
const flagRect = (code, w=28) => { const a = iso2(code), st = `width:auto;height:auto;max-width:${w}px;max-height:${w}px`; return `<img class="fimg" src="${a?`https://flagcdn.com/w160/${a}.png`:flagSvg(code)}" data-fb="${esc(flagSvg(code))}" onerror="this.onerror=null;this.src=this.dataset.fb" alt="${esc(code)}" style="${st}">`; };
const flagImg = (code, w=28) => flagBox(flagRaw(code), w); // true circle, same art as the home map flags
window.atlasFlag = window.atlasFlag || ((c,w)=>BYCODE[normCode(c)]?circFlag(c):""); // dropdowns use the same circle flags as the home map (batch4)
const flagUrl = code => { const a = iso2(code); return a ? `https://flagcdn.com/w320/${a}.png` : ''; };
const dark = (hex, t=.32) => { const n = parseInt(hex.slice(1),16); return '#'+[n>>16,(n>>8)&255,n&255].map(x=>Math.round(x*(1-t)).toString(16).padStart(2,'0')).join(''); };
const mix = (hex, t) => { const n = parseInt(hex.slice(1),16), r=n>>16, g=(n>>8)&255, b=n&255, m = x => Math.round(x+(255-x)*t); return '#'+[m(r),m(g),m(b)].map(x=>x.toString(16).padStart(2,'0')).join(''); };
const SYM = {
  'City':'<path d="M3 21V10l5-3v14M8 21V5l7-2v18M15 21V9l6 2v10M2 21h20" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  'UNESCO':'<path d="M3 9l9-5 9 5H3zM5 9v9M9.5 9v9M14.5 9v9M19 9v9M3 20h18" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>',
  'National park':'<path d="M12 2l5 7h-3l4 6h-4l3 4H7l3-4H6l4-6H7z" fill="currentColor"/><path d="M12 19v3" stroke="currentColor" stroke-width="2"/>',
  'Natural wonder':'<path d="M2 20l7-12 4 6 3-4 6 10z" fill="currentColor"/><path d="M7.5 10.5L9 8l1.6 2.4" fill="none" stroke="#fff" stroke-width="1.3"/>',
  'Territory':'<path d="M3 20.5h18M11 20.5c0-5 .6-8.5 2.6-11.5M13.6 9C11.8 5.8 8.4 5.6 6 8M13.6 9c-.8-3.4 1.4-5.6 4.4-5.6M13.6 9c2.6-1 5.6.2 6.4 3.4M13.6 9c-2.6.2-4.4 2-4.6 4.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  'Other':'<circle cx="12" cy="10" r="3.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M12 22s-7-6.5-7-12a7 7 0 0114 0c0 5.5-7 12-7 12z" fill="none" stroke="currentColor" stroke-width="2"/>' };
const ICO = {
  star:'<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
  cal:'<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  plane:'<path d="M2.5 13.5l19-8-5 15-4.5-5.5z"/><path d="M12 15l9.5-9.5"/>',
  pin:'<path d="M12 21s-7-6.2-7-11.5a7 7 0 0114 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',house:'<path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5h4v5"/>',
  globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3z"/>',
  book:'<rect x="5" y="3" width="14" height="18" rx="2.5"/><circle cx="12" cy="10.5" r="3.2"/><path d="M9 16.5h6"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  x:'<path d="M6 6l12 12M18 6L6 18"/>',
  trophy:'<path d="M8 4h8v5a4 4 0 01-8 0zM8 6H4.5a3 3 0 003.5 4M16 6h3.5a3 3 0 01-3.5 4M12 13v4M8.5 20h7M9.5 17h5"/>',
  user:'<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20a7.5 7.5 0 0115 0"/>',
  swords:'<path d="M4 4l9 9M20 4l-9 9M7 14l-3 3 3 3 3-3M17 14l3 3-3 3-3-3"/>',
  crown:'<path d="M4 18h16M4.5 15L3 7l5 4 4-6 4 6 5-4-1.5 8z"/>',
  badge:'<circle cx="12" cy="9" r="5.5"/><path d="M8.5 13.5L7 21l5-2.5 5 2.5-1.5-7.5"/>',
  chev:'<path d="M9 6l6 6-6 6"/>',
  pen:'<path d="M4 20l1-4.5L16 4.5a2.1 2.1 0 013 3L8 18.5z"/><path d="M14 6.5l3 3"/>',
  gear:'<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.9 1.9M16.6 16.6l1.9 1.9M5.5 18.5l1.9-1.9M16.6 7.4l1.9-1.9"/><circle cx="12" cy="12" r="6.6"/>',
  trash:'<path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5"/>',
  chat:'<path d="M20.5 11.5a8 8 0 01-11.8 7L4 20l1.4-4.4A8 8 0 1120.5 11.5z"/><path d="M9 10h7M9 13.5h4.5"/>',
  lock:'<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 018 0v3"/>',
  mtn:'<path d="M3 19l6-10 4 6 2-3 6 7z"/><path d="M7.5 11.5l1.5 1 1.5-1"/>',
  flag:'<path d="M5 21V4"/><path d="M5 4h12l-2.5 4 2.5 4H5"/>',
  medal:'<circle cx="12" cy="15" r="5.5"/><path d="M8.6 10.7L6 3h4l2 5 2-5h4l-2.6 7.7"/>',
  userplus:'<circle cx="9.5" cy="8" r="3.8"/><path d="M2.5 20.5a7 7 0 0114 0"/><path d="M19 8v6M16 11h6"/>',
  group:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0113 0"/><path d="M16 4.6a3.5 3.5 0 010 6.8M17.8 20a6.5 6.5 0 00-2.4-5"/>',
  isle:'<path d="M3 20.5h18M11 20.5c0-5 .6-8.5 2.6-11.5M13.6 9C11.8 5.8 8.4 5.6 6 8M13.6 9c-.8-3.4 1.4-5.6 4.4-5.6M13.6 9c2.6-1 5.6.2 6.4 3.4M13.6 9c-2.6.2-4.4 2-4.6 4.8"/>',
  map:'<path d="M3.5 6.5L9 4l6 2.5L20.5 4v13.5L15 20l-6-2.5L3.5 20zM9 4v13.5M15 6.5V20"/>',
  compass:'<circle cx="12" cy="12" r="9"/><path d="M16 8l-2.4 5.6L8 16l2.4-5.6z"/>',
  cam:'<path d="M4.5 7.5h2.8L9 5h6l1.7 2.5h2.8a2 2 0 012 2V17a2 2 0 01-2 2h-15a2 2 0 01-2-2V9.5a2 2 0 012-2z"/><circle cx="12" cy="13" r="3.4"/>',
  share:'<path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 002 2h10a2 2 0 002-2v-6"/>',
  dl:'<path d="M12 3v12M7 10l5 5 5-5M5 16v3a2 2 0 002 2h10a2 2 0 002-2v-3"/>',
  warn:'<path d="M12 4L2.8 19.5h18.4zM12 10v4.2M12 16.9v.1"/>',
  search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5l5 5"/>',
  bag:'<rect x="4.5" y="8" width="15" height="12.5" rx="2.5"/><path d="M9 8V5.5A1.5 1.5 0 0110.5 4h3A1.5 1.5 0 0115 5.5V8M9.5 12v4.5M14.5 12v4.5"/>',
  spark:'<path d="M10.5 4l1.9 5.6 5.6 1.9-5.6 1.9-1.9 5.6-1.9-5.6L3 11.5l5.6-1.9zM19 15.5v5M16.5 18h5"/>',
  check:'<circle cx="12" cy="12" r="9"/><path d="M7.8 12.4l2.9 2.9 5.5-5.9"/>',
  party:'<path d="M3.5 20.5l4.3-11.5 7.2 7.2zM12.5 8.5c.2-2.2 1-3.7 2.8-4.5M15.5 11.5c1.9-.9 3.6-.7 5 .5M14.5 9.7L18.8 5.5M9 4.5v.1M20.5 16.5v.1"/>',
  hand:'<path d="M9 14V4.8a1.8 1.8 0 013.6 0V11l4.9.9a3 3 0 012.4 3.4l-.5 2.9a3.4 3.4 0 01-3.4 2.8h-3.1a4 4 0 01-3-1.4l-4.7-4.9a1.7 1.7 0 012.5-2.3z"/>' };
// The one icon set for the app: no emoji. Icons take the colour of the text they sit in (white on dark or coloured, ink on light).

// Cities, UNESCO and parks always use the map legend's own drawings
const ICOSYM = {city:'City', temple:'UNESCO', tree:'National park'};
const ico = (n, sz=20, sw=2) => ICOSYM[n] ? `<svg class="ico ico-${n}" viewBox="0 0 24 24" width="${sz}" height="${sz}" aria-hidden="true">${SYM[ICOSYM[n]]}</svg>` : `<svg class="ico ico-${n}" viewBox="0 0 24 24" width="${sz}" height="${sz}" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[n]}</svg>`;
window.ATLAS_ICO = ico;
const symSvg = (t,sz) => `<svg viewBox="0 0 24 24" width="${sz}" height="${sz}">${SYM[t==='Parks & nature'?'National park':t]||SYM.Other}</svg>`;
// One standard pill colour per category, used everywhere (country page, edit view, map, onboarding mockup).
const TYPES = { 'City':{c:'#4f6bd8'}, 'UNESCO':{c:'#e3b008'}, 'Parks & nature':{c:'#2f9a5f'} };
const BANNERS = new Set(('FR IT ES PT GB DE NL CH GR NO IS US CA MX BR AR PE JP TH VN ID AU NZ MA ZA EG IN TR HR CZ AT IE CN KR ME '+(window.BANNERS_EXTRA||'')).trim().split(/\s+/));
const bannerUrl = code => { const a = iso2(code); return a && BANNERS.has(a.toUpperCase()) ? `assets/countries/${a.toUpperCase()}.webp` : ''; };
const WHCN = {}; let WHCBY = null;
function whcOf(code){ if(!WHCBY){ WHCBY={}; (window.WHC||[]).forEach(r=>{ WHCN[r[0]]=r; new Set(r[1].map(normCode)).forEach(c=>(WHCBY[c]=WHCBY[c]||[]).push(r[0])); }); } return WHCBY[code]||[]; }
const anorm = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
const ALIAS = {}; // code -> {officialName: curatedName}
const ALIAS_FIX = {'Kyoto Temples':/ancient kyoto/,'Mount Fuji':/^fujisan/,'Himeji Castle':/^himeji/};
function aliasOf(code){ if(ALIAS[code]) return ALIAS[code]; const a={}, p=placesOf(code), off=whcOf(code);
  p.site.concat(p.nature).forEach(c=>{ if(off.includes(c)) return; const q=anorm(c); const hit=(ALIAS_FIX[c]&&off.find(o=>ALIAS_FIX[c].test(anorm(o)))) || off.find(o=>{ const n=anorm(o); return n===q || (q.length>=5 && (n.includes(q)||q.includes(n))); }) || off.find(o=>{ const nt=anorm(o).split(' '), qt=q.split(' ').filter(w=>w.length>=4 && !/^(square|coast|city|town|old|park|national|cathedral)$/.test(w)); return qt.length && qt.every(w=>nt.some(x=>x.slice(0,5)===w.slice(0,5))); }); if(hit && !a[hit]) a[hit]=c; });
  return ALIAS[code]=a; }
const unescoList = code => { const off=whcOf(code), al=Object.values(aliasOf(code)); return [...off]; }; // official WHC only; curated non-UNESCO sites go under Other
const hasPlace = (code, sel, n) => sel.has(n) || (aliasOf(code)[n] && sel.has(aliasOf(code)[n]));
function rawType(code, name){ const p = placesOf(code); if(p.city.includes(name)) return 'City'; if(whcOf(code).includes(name)) return 'UNESCO'; if(PLACE_TYPE[name]==='National park') return isNatPark(code,name)?'National park':'Natural wonder'; if(PLACE_TYPE[name]) return PLACE_TYPE[name]; if(isNatPark(code,name)) return 'National park'; if(p.nature.includes(name)) return 'Natural wonder'; return 'Other'; }
// Display category: 3 only. National parks + natural wonders = 'Parks & nature'; the old 'Other' folds into the nearest one
// (official UNESCO name -> UNESCO, nature-ish name -> Parks & nature, else a landmark in Cities). Display only: stats() never reads it.
const NATRE = /\b(valleys?|lagoons?|islands?|bay|gardens?|atolls?|nile|mount(ains?)?|gorges?|(water)?falls|lakes?|reefs?|park|savannah|cliffs?|rocks?)\b/i, DROPPED = new Set(['Tuvalu Philatelic Bureau']);
// Names on the country's own city list, and (once loaded) every known city there. A city is a City whatever its name contains: Lakewood, Mountain View, River Valley.
const CITYSET = {}; const citySet = code => { const D=CITYDATA[code], c=CITYSET[code]; return c&&c.D===D ? c : CITYSET[code]={D, top:new Set(topCities(code).map(x=>x[0])), all:new Set((D||[]).map(x=>x[0]))}; };
function typeOf(code, name){ const cs = citySet(code); if(cs.top.has(name)) return 'City'; const r = rawType(code, name); if(r==='City'||r==='UNESCO') return r; if(r!=='Other') return 'Parks & nature'; whcOf(code); return !WHCN[name] && (cs.all.has(name)||(S.cgeo||{})[code+'|'+name]) ? 'City' : WHCN[name] ? 'UNESCO' : NATRE.test(name) ? 'Parks & nature' : 'City'; }
// Parks rule: a country with an official national park list shows ONLY those parks; otherwise its UNESCO Natural/Mixed sites stand in.
const pnorm = s => anorm(String(s).replace(/national park|parque nacional|parc national|nationalpark/ig,''));
function isNatPark(code, name){ const np=(window.NAT_PARKS||{})[code]; if(code==='USA') return (window.US_NP_GEO||[]).some(r=>r[0]===name); if(!np) return false; const q=pnorm(name); return q.length>=3 && np.list.some(x=>{ const n=pnorm(x); return n===q || (q.length>=5 && n.length>=5 && (n.includes(q)||q.includes(n))); }); }
function natSitesOf(code){ whcOf(code); return whcOf(code).filter(n=>WHCN[n] && /[NM]/.test(WHCN[n][4])); }
let GEOA = null, GEOAN = -1; // accent/case-insensitive fallback index: 'CODE|anorm(name)' -> [lat,lng]
const geoAcc = (code, name) => { const P=window.PLACE_GEO||{}, ks=Object.keys(P); if(ks.length!==GEOAN){ GEOA={}; ks.forEach(k=>{ const i=k.indexOf('|'); GEOA[k.slice(0,i)+'|'+anorm(k.slice(i+1))]=P[k]; }); GEOAN=ks.length; } return GEOA[code+'|'+anorm(name)] || null; };
const NIAG='Niagara Falls'; // Canada only: scored as a small nature stop (see stats)
const geoOf = (code, name) => (window.PLACE_GEO||{})[code+'|'+name] || (S.cgeo||{})[code+'|'+name] || (whcOf(code), WHCN[name] ? [WHCN[name][2],WHCN[name][3]] : null) || geoAcc(code, name);
function flagColors(code){ code = normCode(code); if(FLAG_COLORS[code]) return FLAG_COLORS[code]; const fa = (window.FLAG_COLORS_ALL||{})[code]; if(fa && fa.length) return [fa[0], fa[1]||'#ffffff', fa[2]||fa[0]]; let h=0; for(const ch of code) h=(h*31+ch.charCodeAt(0))%360; return [`hsl(${h},60%,48%)`,'#ffffff',`hsl(${(h+150)%360},55%,50%)`]; }
// Postcard banner: illustrated landmark, or a soft flag-color gradient with the flag.
function banner(code, cls='banner', thumb=false){
  const u = bannerUrl(code);
  // Stamp cards use 480px thumbs (~20KB vs ~90KB) loaded lazily: a full Atlas no longer fires ~4MB of eager 1200px banners
  // that starved every other image (stamps, avatar picker) on phones (batch4 items 1+9 root cause).
  if(u) return `<div class="${cls}"><img src="${thumb?u.replace('assets/countries/','assets/countries/t/'):u}" alt="${esc(cname(code))} landmark illustration"${thumb?' loading="lazy" decoding="async" width="480" height="320"':''}></div>`;
  return `<div class="${cls}"><img src="${sceneSvg(code)}" alt="${esc(cname(code))} illustration"></div>`;
}
// Landmark silhouette by geography: 0 peak, 1 spire, 2 dome, 3 pyramids/dunes, 4 tiered temple, 5 palm
const LMK_OVR = {NPL:0,BTN:0,KGZ:0,TJK:0,AFG:0,LSO:0,CHL:0,BOL:0,ARM:0,GEO:0,EGY:3,SDN:3,LBY:3,DZA:3,MLI:3,NER:3,TCD:3,MRT:3,ESH:3,SAU:3,OMN:3,YEM:3,IRQ:2,IRN:2,SYR:2,UZB:2,TKM:2,TUR:2,RUS:2,MEX:3,GTM:3,BLZ:3,HND:3,KHM:4,MMR:4,LAO:4,THA:4,LKA:4};
const LMK_CONT = {'Europe':[1,2,0],'Asia':[4,4,2,0],'Africa':[5,3,0],'North America':[1,0,5],'South America':[0,5,3],'Oceania':[5,0],'Seven seas (open ocean)':[5]};
function landmarkKind(code, rnd){ code=normCode(code); if(code in LMK_OVR) return LMK_OVR[code]; const f=BYCODE[code], l=LMK_CONT[f&&f.properties.CONTINENT]||[0,1,2,3,4,5]; return l[Math.floor(rnd()*l.length)]; }
// Illustrated fallback postcard: a seeded flat landscape + landmark in the country's flag colours.
function sceneSvg(code){
  let h=7; for(const ch of code) h=(h*131+ch.charCodeAt(0))>>>0; const rnd = () => (h=(h*1103515245+12345)>>>0, (h>>>8)/16777216);
  const fc = flagColors(code).map(x=>/^#[0-9a-f]{6}$/i.test(x)?x:'#6a8caf'), tint = (x,t)=>mix(x,t);
  const a = fc[0].toLowerCase()==='#ffffff' ? fc[2]||'#6a8caf' : fc[0], b = (fc[2]&&fc[2].toLowerCase()!=='#ffffff') ? fc[2] : a;
  const sky1 = tint(a,.82), sky2 = tint(b,.62), sunX = 150+rnd()*900, sunY = 120+rnd()*120;
  const hills = (y, amp, col) => { let d=`M0 800 L0 ${y}`; for(let x=0;x<=1200;x+=150){ d+=` Q${x+75} ${y-amp*(.4+rnd())} ${x+150} ${y+amp*(rnd()-.5)*.6}`; } return `<path d="${d} L1200 800Z" fill="${col}"/>`; };
  const ink = darken(a.length===7?a:'#557799',.45), lx = 380+rnd()*440, k = landmarkKind(code, rnd);
  const marks = [
    `<path d="M${lx-160} 560 L${lx} 300 L${lx+70} 400 L${lx+120} 340 L${lx+260} 560Z" fill="${ink}"/><path d="M${lx-34} 355 L${lx} 300 L${lx+30} 350 L${lx+8} 340Z" fill="#fff"/>`,
    `<rect x="${lx-14}" y="300" width="28" height="260" fill="${ink}"/><path d="M${lx-40} 560 L${lx} 250 L${lx+40} 560Z" fill="${ink}" opacity=".9"/>`,
    `<rect x="${lx-90}" y="440" width="180" height="120" fill="${ink}"/><path d="M${lx-80} 440 A80 80 0 0 1 ${lx+80} 440Z" fill="${ink}"/><rect x="${lx-4}" y="330" width="8" height="34" fill="${ink}"/>`,
    `<path d="M${lx-130} 560 L${lx} 380 L${lx+130} 560Z" fill="${ink}"/><path d="M${lx+120} 560 L${lx+200} 450 L${lx+280} 560Z" fill="${ink}" opacity=".8"/>`,
    `${[0,1,2].map(i=>`<path d="M${lx-90+i*10} ${560-i*70} L${lx+90-i*10} ${560-i*70} L${lx+60-i*10} ${530-i*70} L${lx-60+i*10} ${530-i*70}Z" fill="${ink}"/><rect x="${lx-50+i*10}" y="${490-i*70}" width="${100-i*20}" height="40" fill="${ink}" opacity=".85"/>`).join('')}`,
    `<path d="M${lx} 560 C${lx+6} 470 ${lx+14} 420 ${lx+30} 380" stroke="${ink}" stroke-width="14" fill="none"/>${[0,1,2,3,4].map(i=>`<path d="M${lx+30} 380 q${-90+i*45} ${-40+Math.abs(i-2)*20} ${-110+i*55} ${30+Math.abs(i-2)*15}" stroke="${ink}" stroke-width="10" fill="none" stroke-linecap="round"/>`).join('')}`
  ];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky1}"/><stop offset="1" stop-color="${sky2}"/></linearGradient></defs>
<rect width="1200" height="800" fill="url(#s)"/><circle cx="${sunX}" cy="${sunY}" r="70" fill="#fff6dc" opacity=".9"/>
<g fill="#fff" opacity=".75"><ellipse cx="${200+rnd()*300}" cy="${170+rnd()*60}" rx="90" ry="22"/><ellipse cx="${700+rnd()*300}" cy="${130+rnd()*60}" rx="120" ry="26"/></g>
${hills(470, 90, tint(b,.4))}${marks[k]}${hills(560, 60, tint(a,.3))}${hills(650, 50, tint(b,.15))}${hills(730, 30, darken(a.length===7?a:'#557799',.15))}</svg>`;
  return 'data:image/svg+xml,'+encodeURIComponent(svg);
}

// Visits logged under an island, state or alternate spelling count as the listed city (Dec 27 city audit).
const CITY_ALIAS = {MYS:{'Penang':'George Town','Penang Island':'George Town','Pulau Pinang':'George Town','Georgetown':'George Town','George Town, Penang':'George Town','KL':'Kuala Lumpur'},
  USA:{'New York City':'New York','NYC':'New York','Manhattan':'New York','Brooklyn':'New York','Queens':'New York','The Bronx':'New York','Staten Island':'New York','Bronx':'New York','Manhattan, NY':'New York','Manhattan, New York':'New York','Brooklyn, NY':'New York','Brooklyn, New York':'New York','Queens, NY':'New York','Queens, New York':'New York','Bronx, NY':'New York','The Bronx, NY':'New York','Staten Island, NY':'New York','BK':'New York','Bklyn':'New York','New York, NY':'New York','New York City, NY':'New York','NY':'New York','NYC, NY':'New York','Big Apple':'New York','The Big Apple':'New York','Washington DC':'Washington','Washington, D.C.':'Washington','Washington D.C.':'Washington','LA':'Los Angeles','San Fran':'San Francisco','Honolulu (Oahu)':'Honolulu','Oahu':'Honolulu'},
  IDN:{'Bali':'Denpasar'}, ESP:{'Mallorca':'Palma','Majorca':'Palma','Palma de Mallorca':'Palma'}, 
  IND:{'Bengaluru':'Bangalore','Bombay':'Mumbai','Calcutta':'Kolkata','Madras':'Chennai','New Delhi':'Delhi'}, VNM:{'Saigon':'Ho Chi Minh City','Ho Chi Minh':'Ho Chi Minh City','HCMC':'Ho Chi Minh City'},
  UKR:{'Kiev':'Kyiv'}, DEU:{'Köln':'Cologne','München':'Munich','Nürnberg':'Nuremberg','Frankfurt am Main':'Frankfurt'}, MAR:{'Fes':'Fez','Fès':'Fez'},
  ITA:{'Firenze':'Florence','Roma':'Rome','Milano':'Milan','Napoli':'Naples','Torino':'Turin'}, CZE:{'Praha':'Prague'}, AUT:{'Wien':'Vienna'}, DNK:{'København':'Copenhagen'},
  MEX:{'CDMX':'Mexico City','Ciudad de México':'Mexico City','Cancun':'Cancún'}, CHE:{'Genève':'Geneva','Zürich':'Zurich'}, BRA:{'Rio':'Rio de Janeiro'}, GBR:{'Edinburgh City':'Edinburgh'}};
// Normalize stored trips: borough/alt-spelling places become the listed city, deduped (Jeff: NYC boroughs are not cities)
const canonPlaces = () => (S.trips||[]).forEach(t=>{ const ca=CITY_ALIAS[t.country]; if(!ca) return; if(t.places) t.places=[...new Set(t.places.map(x=>ca[x]||x))]; if(t.city&&ca[t.city]) t.city=ca[t.city]; });
try{ canonPlaces(); }catch(e){}
// ---------- scoring ----------
const rw = (list, seen) => { let n=0, d=0; list.forEach((x,i)=>{ d+=1/Math.sqrt(i+1); if(seen.has(x)) n+=1/Math.sqrt(i+1); }); return d?n/d*100:0; };
// Dec 28 (Jeff): a birth country counts as explored by itself. Read from the profile every time, never stored as a trip, so clearing it undoes it.
let BORNOFF = false; // yearly recap badges compare trips year by year, so the birth country stays out of them
const bornIn = (uid, code) => { const b=(user(uid)||{}).born; return !BORNOFF && !!b && normCode(b)===normCode(code); };
const hasRec = (uid, code) => S.trips.some(t=>t.user===uid && t.country===code) || !!(extraOf(code,'np',uid).size || extraOf(code,'nat',uid).size || extraOf(code,'pl',uid).size); // something logged there: trips, lived time or ticked parks
// Dec 30 (Jeff): the country's own UNESCO list and parks & nature list, the size of each decides what one place is worth (score.js v8)
const SECS = {};
function secOf(code){ if(SECS[code]) return SECS[code]; const L=pickList(code), al=aliasOf(code), nm=l=>[...new Set(l.map(x=>al[x[0]]||x[0]))];
  return SECS[code]={secU:nm(L.UNESCO), secN:nm(L.Nature).filter(x=>!(code==='CAN'&&x===NIAG)), small:new Set(code==='CAN'?[NIAG]:[]), link:Object.fromEntries((SITE_LINK[code]||[]).map(([a,w])=>[al[a]||a, al[w]||w]).filter(([a,w])=>a!==w))}; }
function stats(uid, code){
  const ts = S.trips.filter(t=>t.user===uid && t.country===code);
  const rec = hasRec(uid, code); if(!rec && !bornIn(uid, code)) return null;
  const p = placesOf(code), size = p.size||'medium', iconic = p.iconic||[], all = new Set();
  ts.forEach(t=>(t.places||[]).forEach(x=>all.add(x))); extraOf(code,'pl',uid).forEach(x=>all.add(x));
  const al=aliasOf(code); [...all].forEach(x=>{ if(al[x]){ all.delete(x); all.add(al[x]); } });
  const ca=CITY_ALIAS[code]; if(ca) [...all].forEach(x=>{ const t=ca[x]; if(t){ all.delete(x); all.add(t); } }); // islands/states/alt spellings -> the listed city (Dec 27 audit)
  S.trips.filter(t=>t.user===uid && t.country!==code).forEach(t=>(t.places||[]).forEach(x=>{ const k=xbOf(t.country,x); if(!k) return; const loc=xbMembers(k).find(([c])=>c===code); if(loc) all.add(loc[1]); })); // transboundary: visited in one country = visited in each
  const cityList = p.city.filter(c=>!iconic.includes(c)); // no cap: every listed city counts, 1/rank weighted
  const tail = whcOf(code).filter(x=>!p.site.includes(x)&&!p.nature.includes(x)&&!al[x]); // UNESCO not already listed
  const siteList = [...p.site, ...p.nature, ...tail];
  const inList = x => p.city.includes(x)||siteList.includes(x);
  const seenCity = p.city.filter(x=>all.has(x)), seenSite = p.site.concat(tail).filter(x=>all.has(x)), seenNat = p.nature.filter(x=>all.has(x));
  const isXCity = x => !!(S.cgeo||{})[code+'|'+x] || top100(code).some(c=>c[0]===x) || typeOf(code,x)==='City';
  const xCity = [...all].filter(x=>!inList(x)&&isXCity(x)); seenCity.push(...xCity);
  const offList = [...all].filter(x=>!inList(x)&&!isXCity(x)), iconicSeen = iconic.filter(x=>all.has(x));
  const livedMo = ts.reduce((a,t)=>a+(+t.lived||0),0), cur = livedMo>0, trs = ts.filter(t=>!(+t.lived>0)), weeks = trs.reduce((a,t)=>a+(+t.weeks||0),0), tripsN = trs.reduce((a,t)=>a+(+t.n||1),0); // Dec 27: trip time and lived time are separate fields; trips before moving and after leaving both count (t.n = trip count on an aggregate record, old per-trip records count 1 each)
  let parks = 0; const sc = new Set(all); extraOf(code,'at',uid).forEach(x=>sc.delete(x.slice(0,x.indexOf('~')))); /* a territory marked by a place in it adds no points of its own: the place already counts */ const majorSet = new Set(siteList.filter(x=>x!==NIAG));
  const mineX = uid===ME || !!window.ATLAS_REAL, np = new Set(extraOf(code,'np',uid));
  if(code==='USA'){ (window.US_NP_GEO||[]).forEach(r=>{ majorSet.add(r[0]); if(all.has(r[0])) np.add(r[0]); }); SITE_LINK.USA.forEach(([pk,w])=>{ if(all.has(w)) np.add(pk); }); } // parks logged on trips, and parks that are also UNESCO sites, count for both
  parks = np.size; np.forEach(x=>{ sc.add(x); majorSet.add(x); }); const parkTotal = code==='USA' ? (window.US_NP||[]).length||(window.US_NP_GEO||[]).length : (((window.NAT_PARKS||{})[code]||{}).list||[]).length;
  extraOf(code,'nat',uid).forEach(x=>{ sc.add(x); majorSet.add(x); });
  const r = SCORE3.score(code, {...secOf(code), p, siteList:siteList.filter(x=>x!==NIAG) /* Dec 30 (Jeff): listed for Canada as an exception, worth little, and listing it must not shrink anyone else's score */, all:sc, majorSet, parkSet:np, cityPop:Object.fromEntries(top100(code).map(c=>[c[0],+c[3]||0])), isCity:x=>!(code==='CAN'&&x===NIAG)&&(p.city.includes(x)||!!(S.cgeo||{})[code+'|'+x]||top100(code).some(c=>c[0]===x)), weeks, livedMo, home: !!(user(uid)||{}).born && normCode((user(uid)||{}).born)===normCode(code), trips: tripsN + (livedMo>0 && tripsN ? 1 : 0)}); // living there counts as one visit, each trip a repeat
  // counts only, after the score: the same place ticked in the other list shows in both lines
  if(code!=='USA') (SITE_LINK[code]||[]).forEach(([a,w])=>{ const NL=((window.NAT_PARKS||{})[code]||{}).list||[]; if(NL.includes(a) && !np.has(a) && hasPlace(code,all,w)) parks++; });
  if(mineX){ const got=new Set([...seenSite,...seenNat]); siteList.forEach(x=>{ if(got.has(x)) return; const w=Object.keys(al).find(k=>al[k]===x)||x; if(whcOf(code).includes(w) && linkedOn(code,all,w,uid)) seenSite.push(x); }); }
  return { uid, code, bornOnly: !rec, trips: tripsN, weeks, livedMo, cur, parks, parkTotal, seenCity, seenSite, seenNat, offList, iconicSeen, cityCount:cityTotal(code),
    siteCount:siteList.length, seen:[...all], parts:r.parts, B:r.B, tiers:r.tiers, score:r.score };
}
// cloud.js calls this when it has newer member data
window.ATLAS_PEOPLE_CHANGED = () => { const own=S.trips.filter(t=>t.user===ME), me=ALLU.find(u=>u.id===ME); S.users=[me]; S.trips=own; addPeople(); const mg=Object.getPrototypeOf(S.cgeo); (window.ATLAS_PEOPLE||[]).forEach(p=>Object.assign(mg,p.cgeo)); ALLU=S.users; realGroups(); canonPlaces(); uniqueColors(); applyGroup(); if(PLAYER && !user(PLAYER)) PLAYER=null; refresh(); renderLegend(); if(/^#\/leaderboard/.test(location.hash)) showLeaderboard(); };
// cloud.js calls this when another device or tab changed the saved data. false = not now: someone is in the middle of an edit here (saving still merges, see cloud.js)
window.ATLAS_ADOPT = () => { const h=location.hash.replace(/^#\/?/,'').split('/')[0], a=document.activeElement;
  if(!window.ATLAS_REAL||PICK||OLMAP||/^(start|add|edit|editprofile|settings|feedback|deleteaccount)$/.test(h)||$('#rateDeck')||$('#invite')||document.querySelector('.scanbox.busy')||(a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) return false;
  const N=JSON.parse(localStorage.getItem(KEY)); if(!N||!N.users||!N.users.some(u=>u.id===ME)) return false; const more=Object.getPrototypeOf(S.cgeo), top=sheet.scrollTop;
  S={...N, users:N.users.filter(u=>u.id===ME), trips:(N.trips||[]).filter(t=>t.user===ME)}; S.cgeo=Object.assign(Object.create(more),N.cgeo||{}); ALLU=S.users; TSNAP=null; terrBase();
  try{ WISH=JSON.parse(localStorage.getItem('atlas.wish'))||[]; }catch(e){ WISH=[]; } preAv(); window.ATLAS_PEOPLE_CHANGED(); document.documentElement.style.setProperty('--jeff',LT(user(ME).color)); if(typeof rateBadge==='function') rateBadge(); if(h&&!sheet.classList.contains('hidden')){ route(); sheet.scrollTop=top; } return true; };
window.ATLAS_S=()=>S; window.ATLAS_STATS=(u,c)=>stats(u,c); window.ATLAS_ALLC=()=>allCountries();
function board(code){ return S.users.map(u=>stats(u.id,code)).filter(Boolean).sort((a,b)=>b.score-a.score); }
function allCountries(){ return [...new Set(S.trips.map(t=>t.country).concat(BORNOFF ? [] : S.users.filter(u=>u.born).map(u=>normCode(u.born))))]; }
function summary(){
  const leads = {}; S.users.forEach(u=>leads[u.id]=[]);
  const contested = [], status = {};
  allCountries().forEach(c=>{
    const b = board(c); if(!b.length) return;
    if(counted(c)) leads[b[0].uid].push(c); // territories (W. Sahara, Antarctica) never count toward crowns/rankings
    const mine = b.find(x=>x.uid===ME);
    // contested = 2+ travelers have been there; a sole visitor owns it
    status[c] = b.length>1 ? 'contested' : b[0].uid===ME ? 'mine' : 'other';
    if(status[c]==='contested') contested.push(c);
  });
  return { leads, contested, status };
}
const f1 = x => (Math.round(x*10+1e-7)/10).toFixed(1);
const pct = x => f1(x)+'%';

// ---------- flat world map (MapLibre mercator) ----------
let G, SUM, GMK = [], BASE = (localStorage.getItem('pp_base')==='sat'?'street':localStorage.getItem('pp_base')) || 'light', PROJ = localStorage.getItem('pp_proj') || 'flat';
window.atlasG=()=>G; // test hook: map instance
const hexA = (h,a) => h + Math.round(a*255).toString(16).padStart(2,'0');
const LAND = '#fbfcfd';
const darken = (hex, t) => { const n = parseInt(hex.slice(1),16), m = x => Math.round(x*(1-t)); return '#'+[m(n>>16),m((n>>8)&255),m(n&255)].map(x=>x.toString(16).padStart(2,'0')).join(''); };
function countryFC(){
  return {type:'FeatureCollection', features:FEATURES.map((f,i)=>{ const c=codeOf(f), st=SUM.status[c]||'', b = st ? board(c) : [], col = st ? user(b[0].uid).color : '#000000';
    const props = {code:c, st, col, lsc: st ? b[0].score : 0}; S.users.forEach(u=>{ const x=b.find(y=>y.uid===u.id); props['s_'+u.id] = x ? x.score : 0; });
    return {type:'Feature', id:i, geometry:f.geometry, properties:props}; })};
}
// Score -> shade: ~20% tint at low score, deep/full at 80-100%.
let DETAIL = null; let POP = null; const closePop = () => { if(POP){ POP.remove(); POP._code=null; } };
const dn = u => u&&u.id===ME?'Me':(u?u.name:'');
let PLAYER = null; // legend filter: show one player's countries only
const VU = () => PLAYER||ME; // person the country panel is showing
const RO = () => !!PLAYER && PLAYER!==ME; // viewing a friend: read only
function viewBar(){ let v=document.getElementById('viewBar'); if(!v){ v=document.createElement('div'); v.id='viewBar'; document.body.appendChild(v); }
  document.body.classList.toggle('viewing', RO()); if(!RO()){ v.hidden=true; return; } const u=user(PLAYER); v.hidden=false; v.style.setProperty('--c',u.color);
  v.innerHTML=`<span class="vdot"></span><span>Viewing <b>${esc(dn(u))}</b>'s map</span><button id="vbBack">← Back to my map</button>`; $('#vbBack').onclick=()=>{ PEPOCH++; setPlayer(null); if(!/^#\/?(unesco|parks)?$/.test(location.hash)) location.hash='#/'; }; }
let PEPOCH = 0; // r120: bumped by "Back to my map" so older history entries can't bring a friend's view back
let SCR=[0,100]; // live score range (score v3 sits ~4-35), refreshed from features
function scoreRange(){ try{ const v=[]; FEATURES.forEach(f=>{ const c=codeOf(f); if(SUM.status[c]){ const b=board(c); b.forEach(x=>{ if(x.score>0) v.push(x.score); }); } }); if(v.length){ const lo=Math.min(...v), hi=Math.max(...v); SCR = [Math.min(lo,1),Math.max(hi,30)]; } }catch(e){} return SCR; }
const ramp = key => { const [lo,hi]=scoreRange(), m=lo+(hi-lo)*.5; return ['interpolate',['linear'],['get',key],lo,.22,m,.6,hi,1]; }; // fixed scale (Dec 28, Jeff): 1% or less is pale, 30%+ is full depth, stretched only when scores go past that, so a map of all-low scores stays pale and deepens as each country grows
function fillPaint(){
  const st = BASE==='street', hv = ['boolean',['feature-state','hover'],false];
  if(H2H && !OPEN){ const e=Object.entries(H2H.col), op=['match',['get','code'],...e.flatMap(([c,v])=>[c,v[1][0]==='b'?1:.45]),1]; return e.length?['case',hv,.8,op]:1; }
  if(OPEN) return ['case',['==',['get','code'],OPEN],0,['case',hv,.35,st?.1:.55]];
  if(OLMAP&&!DETK&&!st) return ['interpolate',['linear'],['zoom'],1.8,1,3.2,.55];
  const key = PLAYER ? 's_'+PLAYER : 'lsc', has0 = PLAYER ? ['>',['get',key],0] : ['!=',['get','st'],''];
  const lf = LEADF ? ['case',['in',['get','code'],['literal',SUM.leads[ME]]],1,.3] : 1, has = has0;
  if(SITES) return ['interpolate',['linear'],['zoom'],1.8,['case',has,['*',ramp(key),.45],1],3.2,['case',has,['*',ramp(key),.4],.3]];
  if(st) return ['case',has,['*',ramp(key),['case',hv,.5,.35],lf], ['case',hv,.12,0]];
  // White overview: solid fills, easing out as you zoom so the road map underneath fades in.
  const full = ['case',has,['*',ramp(key),['case',hv,.85,1],lf],1];
  return ['interpolate',['linear'],['zoom'],1.8,full,3.2,['*',full,.55]];
}
let WISH = []; try { WISH = JSON.parse(localStorage.getItem('atlas.wish'))||[]; } catch(e){}
const saveWish = () => { localStorage.setItem('atlas.wish', JSON.stringify(WISH)); if(G && G.getLayer && G.getLayer('wline')) applyBase(); };
let OPEN = null; // country code currently opened: friend fills hidden while set
function setOpen(code){ OPEN = code||null; if(G && G.getLayer && G.getLayer('cfill')) applyBase(); if(G) buildLabels(); dockLb(); renderLegend(); }
// Open country: leaderboard docked bottom-left instead of a cursor-following card (keeps site dots hoverable).
function dockLb(){ let d=document.getElementById('dockLb');
  if(!OPEN || !location.hash.startsWith('#/country/')){ if(d) d.remove(); rateBadgeLay(); return; }
  if(!d){ d=document.createElement('div'); d.id='dockLb'; if(window.ResizeObserver) new ResizeObserver(rateBadgeLay).observe(d); d.classList.toggle('exp', localStorage.getItem('atlas.dockcol')!=='1'); d.onclick=e=>{ if(e.target.closest('a')) return; const x=d.classList.toggle('exp'); localStorage.setItem('atlas.dockcol', x?'0':'1'); }; document.body.appendChild(d); }
  d.innerHTML=resultsHTML(OPEN,false)+`<button type="button" class="dkar" aria-label="Collapse or expand">${ico('chev',14,2.6)}</button>`;
  const pos=()=>{ const lg=document.getElementById('legend'); if(!d.isConnected) return; if(innerWidth>=600 && lg && lg.offsetHeight) d.style.bottom=(innerHeight-lg.getBoundingClientRect().top+10)+'px'; else d.style.bottom=''; rateBadgeLay(); }; pos(); setTimeout(pos,300); setTimeout(pos,1500); }
let H2H = null; // {oid, col:{code:color}}
function h2hColors(oid){ const me=user(ME), o=user(oid), d=vsData(oid), out={};
  Object.keys(d.cat).forEach(c=>{ const m=d.mv.has(c), t=d.tv.has(c); if(m&&t){ const sm=stats(ME,c).score, st=stats(oid,c).score; out[c]= sm>=st ? mix(me.color,.0) : mix(o.color,.0); out[c]=[out[c], sm>=st?'bm':'bt']; } else out[c]=[m?me.color:o.color, m?'om':'ot']; });
  return out; }
function fillColor(){
  if(H2H && !OPEN){ const e=Object.entries(H2H.col); return e.length ? ['match',['get','code'],...e.flatMap(([c,v])=>[c,v[0]]),'#e3e5e9'] : '#e3e5e9'; }
  if(OPEN) return ['case',['==',['get','code'],OPEN],'#fbf7f0','#e6e8ec'];
  if(PLAYER) return ['case',['>',['get','s_'+PLAYER],0],user(PLAYER).color, '#e3e5e9'];
  return ['case',['==',['get','st'],''],'#d3d7dd',['get','col']];
}
// One road-map tile layer for everything: Streets shows it always; the white Map view fades it in on zoom or when a country opens.
function applyBase(){
  const st = BASE==='street';
  G.setPaintProperty('detail','raster-opacity', st||OPEN ? 1 : ['interpolate',['linear'],['zoom'],1.8,0,3.2,1]);
  G.setPaintProperty('detail','raster-saturation', st ? -0.3 : -0.45);
  G.setPaintProperty('detail','raster-brightness-min', st ? 0.16 : 0.2);
  G.setPaintProperty('bg','background-color', '#ffffff');
  G.setPaintProperty('cfill','fill-opacity', fillPaint());
  G.setPaintProperty('cfill','fill-color', OLMAP&&!DETK ? '#d3d7dd' : fillColor()); // onboarding map: others' colors greyed so your own picks stand out
  if(G.getLayer('terrbase')){ const tOp=OPEN?['case',['==',['get','code'],OPEN],0,st?.1:.55]:1; G.setPaintProperty('terrbase','fill-opacity',tOp); G.setPaintProperty('terrfill','fill-opacity',OPEN?['case',['==',['get','code'],OPEN],0,.6]:.6); } // country view: own territories (PR, Guam...) show basemap detail like the mainland
  if(G.getLayer('lakes')) G.setPaintProperty('lakes','fill-opacity', st ? 0 : 1);
  G.setPaintProperty('cline','line-width', OPEN ? ['interpolate',['linear'],['zoom'],1,['case',['==',['get','code'],OPEN],2,.6],5,['case',['==',['get','code'],OPEN],2,1.2]] : ['interpolate',['linear'],['zoom'],1,.6,5,1.4]);
  G.setPaintProperty('cline','line-opacity', OPEN ? 0 : st ? .8 : 1);
  G.setFilter('wline',['in',['get','code'],['literal',[]]]); G.setPaintProperty('wline','line-color', '#e0554f');
  G.setPaintProperty('cline','line-color', st ? '#9aa1ab' : '#ffffff');
}
function initGlobe(){
  const mob = innerWidth<600;
  G = new maplibregl.Map({container:'globe', attributionControl:false, maxPitch:0, dragRotate:false, pitchWithRotate:false, renderWorldCopies:true,
    center:[12,28], zoom: mob ? 0.15 : 1.15, minZoom: mob ? 0 : 0.8,
    style:{version:8, projection:{type:'mercator'},
      sources:{
        detail:{type:'raster', tileSize:256, maxzoom:19, tiles:['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a> contributors'},
        countries:{type:'geojson', data:countryFC(), tolerance:0.15}, lakes:{type:'geojson', data:'assets/lakes50m.json?v=2'}},
      layers:[
        {id:'bg', type:'background', paint:{'background-color':'#ffffff'}},
        {id:'detail', type:'raster', source:'detail', paint:{'raster-opacity':0,'raster-opacity-transition':{duration:900,delay:0},'raster-fade-duration':400}},
        {id:'cfill', type:'fill', source:'countries', filter:['!=',['get','code'],'AQ'], paint:{'fill-color':'#d3d7dd','fill-opacity':1,'fill-opacity-transition':{duration:900,delay:0},'fill-color-transition':{duration:900,delay:0}}},
        {id:'lakes', type:'fill', source:'lakes', paint:{'fill-color':'#ffffff','fill-opacity':1}},
        {id:'cline', type:'line', source:'countries', paint:{'line-color':'#ffffff','line-width':['interpolate',['linear'],['zoom'],1,.6,5,1.4]}},
        {id:'wline', type:'line', source:'countries', filter:['in',['get','code'],['literal',[]]], layout:{'line-join':'round','line-cap':'round'}, paint:{'line-color':'#e0554f','line-width':['interpolate',['linear'],['zoom'],0,1.4,5,2.6],'line-dasharray':[0.2,1.8],'line-opacity':0}}
      ]}});
  G.addControl(new maplibregl.AttributionControl({compact:false}), 'bottom-left');
  if(!mob) G.addControl(new maplibregl.NavigationControl({showCompass:false}), 'bottom-right');
  G.on('load', ()=>{ applyBase(); if(PROJ==='globe') applyProj(true); });
  { const dz=()=>{ if(DETAIL && G.getZoom()>=3.5){ G.off('zoomend',dz); DETAIL(); } }; G.on('zoomend',dz); G.on('load',dz); }
  const tg = document.createElement('div'); tg.id='baseToggle';
  tg.innerHTML = `<div class="sg"><button data-b="light">Map</button><button data-b="street">Streets</button></div><div class="sg"><button data-p="flat">Flat</button><button data-p="globe">Globe</button></div>`;
  document.body.appendChild(tg);
  const syncT = () => tg.querySelectorAll('button').forEach(x=>x.classList.toggle('on', x.dataset.b ? x.dataset.b===BASE : x.dataset.p===PROJ));
  tg.onclick = e => { const b=e.target.closest('button'); if(!b) return;
    if(b.dataset.p){ if(PROJ===b.dataset.p) return; PROJ=b.dataset.p; localStorage.setItem('pp_proj',PROJ); syncT(); applyProj(true); return; }
    BASE=b.dataset.b; localStorage.setItem('pp_base',BASE); syncT(); applyBase(); };
  syncT();
  let hov = null; const pop = POP = new maplibregl.Popup({closeButton:false, closeOnClick:false, offset:10, maxWidth:'280px', className:'rpop'});
  const touch = matchMedia('(hover: none)').matches;
  if(!touch) pop.options.className='rpop hpop'; // desktop hover card is a pure overlay: never steals the cursor (it flipped under the pointer near the top edge, causing leave/re-enter flicker)
  // Dark cursor over ocean/background (white map would swallow the default one); pointer over land.
  const DARKCUR = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='22' height='22' viewBox='0 0 22 22'%3E%3Cpath d='M3 2l14 8-6 1.6L8.4 18z' fill='%232d2a32' stroke='%23fff' stroke-width='1.4' stroke-linejoin='round'/%3E%3C/svg%3E\") 3 2, auto";
  G.getCanvas().style.cursor = DARKCUR;
  // Tiny countries: visible dot + enlarged invisible hit zone so they're hoverable/clickable.
  const SMALL = FEATURES.map((f,i)=>{ const c=codeOf(f); if(!c||['AQ','ATA','ALD','IOA','ATC','KAS','CYN'].includes(c)||countryArea(c)>=0.5||countryAreaSum(c)>=0.5) return null; const g=f.geometry, ps=g.type==='Polygon'?[g.coordinates]:g.coordinates;
    const big=ps.reduce((a,x)=>ringArea(x[0])>ringArea(a[0])?x:a, ps[0])[0]; let X=0,Y=0; big.forEach(q=>{X+=q[0];Y+=q[1];});
    return {type:'Feature', properties:{code:c, fid:i}, geometry:{type:'Point', coordinates:[X/big.length,Y/big.length]}}; }).filter(Boolean).filter((f,i,A)=>A.findIndex(g=>g.properties.code===f.properties.code)===i); // one dot per country
  // Every territory gets exactly one dot (+ hit zone) on its largest island, opening its territory card.
  const TSMALL = TERRF.map(f=>{ const g=f.geometry, ps=g.type==='Polygon'?[g.coordinates]:g.coordinates; const big=ps.reduce((a,x)=>ringArea(x[0])>ringArea(a[0])?x:a, ps[0])[0]; let X=0,Y=0; big.forEach(q=>{X+=q[0];Y+=q[1];}); return {type:'Feature', properties:f.properties, geometry:{type:'Point', coordinates:[X/big.length,Y/big.length]}}; }).filter(Boolean).filter((f,i,A)=>A.findIndex(g=>g.properties.tname===f.properties.tname)===i); // one dot per territory
  G.on('load', ()=>{ G.addSource('terr',{type:'geojson', data:{type:'FeatureCollection', features:TERRF}}); G.addLayer({id:'terrhit', type:'fill', source:'terr', paint:{'fill-color':'#000','fill-opacity':0}}); G.addLayer({id:'terrbase', type:'fill', source:'terr', paint:{'fill-color':'#d3d7dd'}}, 'lakes'); G.addLayer({id:'terrbline', type:'line', source:'terr', paint:{'line-color':'#ffffff','line-width':['interpolate',['linear'],['zoom'],1,.6,5,1.4]}}, 'lakes'); G.addLayer({id:'terrfill', type:'fill', source:'terr', filter:['in',['get','tname'],['literal',[]]], paint:{'fill-color':TERRT.c,'fill-opacity':.6}}, 'lakes'); G.addLayer({id:'terrline', type:'line', source:'terr', filter:['in',['get','tname'],['literal',[]]], paint:{'line-color':TERRT.c,'line-width':1.6}}); G.addSource('small',{type:'geojson', data:{type:'FeatureCollection', features:SMALL}});
    G.addSource('tsmall',{type:'geojson', data:{type:'FeatureCollection', features:TSMALL}}); G.addLayer({id:'tsmalldot', type:'circle', source:'tsmall', maxzoom:6, paint:{'circle-radius':['interpolate',['linear'],['zoom'],0,2.2,4,3.5],'circle-color':'#2d2a32','circle-opacity':.55,'circle-stroke-color':'#fff','circle-stroke-width':1}}); G.addLayer({id:'tsmallhit', type:'circle', source:'tsmall', maxzoom:6, paint:{'circle-radius':11,'circle-color':'#000','circle-opacity':0.01}});
    G.addLayer({id:'smalldot', type:'circle', source:'small', maxzoom:6, paint:{'circle-radius':['interpolate',['linear'],['zoom'],0,2.2,4,3.5],'circle-color':'#2d2a32','circle-opacity':.55,'circle-stroke-color':'#fff','circle-stroke-width':1}});
    G.addLayer({id:'smallhit', type:'circle', source:'small', maxzoom:6, paint:{'circle-radius':11,'circle-color':'#000','circle-opacity':0.01}}); });
  const hoverC = (id, code, lngLat, pt) => { if(hov!==null && hov!==id) G.setFeatureState({source:'countries',id:hov},{hover:false}); hov=id; G.setFeatureState({source:'countries',id:hov},{hover:true}); G.getCanvas().style.cursor='pointer';
    if(SITEHOV || (SITES && G.getLayer('sitept') && G.queryRenderedFeatures([[pt.x-4,pt.y-4],[pt.x+4,pt.y+4]],{layers:['sitept']}).length)){ pop.remove(); pop._code=null; return; }
    const c=code; if(OPEN && c===OPEN){ pop.remove(); pop._code=null; return; } if(pop._code!==c){ pop._code=c; pop.setHTML(resultsHTML(c,false)); } pop.setLngLat(lngLat).addTo(G); };
  const terrAt = pt => { if(!G.getLayer('terrhit')) return null; const t=G.queryRenderedFeatures(pt,{layers:['terrhit']})[0]||(G.getLayer('tsmallhit')&&G.queryRenderedFeatures(pt,{layers:['tsmallhit']})[0]); return t ? t.properties : null; };
  const terrHTML = (t, tap) => `<div class="rcard"><div class="rhead">${t.ta2&&/^[a-z]{2}$/.test(t.ta2)?flagBox(`<img class="fimg" src="assets/flags-circle/${t.ta2}.svg" data-fb="https://flagcdn.com/w160/${t.ta2}.png" onerror="flagErr(this)" alt="">`,30):flagImg(t.code,30)}<div><b>${esc(t.tname)}</b><small>${esc(cname(t.code))}</small></div>${tap?pwish(t.code,t.tname):''}</div>${tap?`<a class="rview" href="${esc(terrHash(t.code,t.tname))}">View ${esc(t.tname)} ›</a>`:''}</div>`;
  const unhover = () => { if(hov!==null) G.setFeatureState({source:'countries',id:hov},{hover:false}); hov=null; G.getCanvas().style.cursor=DARKCUR; pop.remove(); pop._code=null; };
  const onDot = e => { const t=e.originalEvent&&e.originalEvent.target; if(t&&t.closest&&t.closest('.pmk,.maplibregl-popup')) return true; const pt=e.point; return !!(G.getLayer('sitept') && G.queryRenderedFeatures([[pt.x-6,pt.y-6],[pt.x+6,pt.y+6]],{layers:['sitept']}).length); }; // place dot under cursor: only its card shows, never the country/territory card
  G.on('mousemove', e=>{ if(touch) return; if(SITEHOV || onDot(e)){ if(pop._code!=null){ pop.remove(); pop._code=null; } return; } const sh = G.getLayer('smallhit') && !terrAt(e.point) ? G.queryRenderedFeatures(e.point,{layers:['smallhit']}) : [];
    if(sh.length){ const p=sh[0].properties; hoverC(p.fid, p.code, e.lngLat, e.point); return; }
    const f = G.queryRenderedFeatures(e.point,{layers:['cfill']})[0]; const tq = !f && terrAt(e.point); if(tq){ G.getCanvas().style.cursor='pointer'; const k='T:'+tq.tname; if(pop._code!==k){ pop._code=k; pop.setHTML(terrHTML(tq)); } pop.setLngLat(e.lngLat).addTo(G); return; } if(!f && hov!==null) unhover(); else if(!f){ G.getCanvas().style.cursor=DARKCUR; if(String(pop._code).startsWith('T:')){ pop.remove(); pop._code=null; } } });
  G.on('mousemove','cfill', e=>{ if(touch) return; if(SITEHOV || onDot(e)){ pop.remove(); pop._code=null; return; } if(G.getLayer('smallhit') && !terrAt(e.point) && G.queryRenderedFeatures(e.point,{layers:['smallhit']}).length) return; const f=e.features.find(x=>x.properties.code==='SAH')||e.features[0]; if(hov!==null) G.setFeatureState({source:'countries',id:hov},{hover:false}); hov=f.id; G.setFeatureState({source:'countries',id:hov},{hover:true}); G.getCanvas().style.cursor='pointer';
    if(SITEHOV || (SITES && G.getLayer('sitept') && G.queryRenderedFeatures([[e.point.x-4,e.point.y-4],[e.point.x+4,e.point.y+4]],{layers:['sitept']}).length)){ pop.remove(); pop._code=null; return; }
    const tt=terrAt(e.point); if(tt){ const k='T:'+tt.tname; if(pop._code!==k){ pop._code=k; pop.setHTML(terrHTML(tt)); } pop.setLngLat(e.lngLat).addTo(G); return; }
    const c=f.properties.code; if(OPEN && c===OPEN){ pop.remove(); pop._code=null; return; } if(pop._code!==c){ pop._code=c; pop.setHTML(resultsHTML(c,false)); } pop.setLngLat(e.lngLat).addTo(G); });
  G.on('mouseleave','cfill', ()=>{ if(touch) return; unhover(); });
  // Onboarding steps 1-2 (color, avatar): map hover only, every map click (countries, dots, markers, popups) is swallowed so steps can't jump.
  { const _fire=G.fire.bind(G); G.fire=(ev,...a)=>{ if(onbMapLock() && ((ev&&ev.type)||ev)==='click') return G; return _fire(ev,...a); }; }
  G.on('click', e=>{ if(PICK){ if(G.getLayer('terrhit')){ const k=olHit(e.point); if(k){ pickToggle(k); pop.remove(); pop._code=null; return; } } const tp=terrAt(e.point), cx=G.queryRenderedFeatures(e.point,{layers:['cfill']}); if(tp&&tp.code&&!cx.length){ pickToggle(normCode(tp.code)); pop.remove(); pop._code=null; return; } /* territories (PR, Greenland, dots) pick like countries, same priority as the main map */ const sd=G.getLayer('smallhit')&&G.queryRenderedFeatures(e.point,{layers:['smallhit']}).find(f=>{ const q=G.project(f.geometry.coordinates); return Math.hypot(q.x-e.point.x,q.y-e.point.y)<=3; }), pf=sd||cx[0]||G.queryRenderedFeatures([[e.point.x-4,e.point.y-4],[e.point.x+4,e.point.y+4]],{layers:['cfill'].concat(G.getLayer('smallhit')?['smallhit']:[])})[0]; if(pf) pickToggle(pf.properties.code); pop.remove(); pop._code=null; return; } if(e.originalEvent.target.closest && e.originalEvent.target.closest('.pmk')) return; if(SITES && G.queryRenderedFeatures([[e.point.x-6,e.point.y-6],[e.point.x+6,e.point.y+6]],{layers:['sitept']}).length) return;
    const tt = terrAt(e.point), sh = G.getLayer('smallhit') && !tt ? G.queryRenderedFeatures([[e.point.x-4,e.point.y-4],[e.point.x+4,e.point.y+4]],{layers:['smallhit']}) : [];
    const cf = G.queryRenderedFeatures(e.point,{layers:['cfill']}), f = sh.length ? {properties:{code:sh[0].properties.code}} : tt && !cf.length ? {properties:{code:tt.code}} : cf.find(x=>x.properties.code==='SAH')||cf[0];
    const th = tt && !sh.length && !cf.length ? terrHash(tt.code, tt.tname) : null;
    if(!touch){ if(f) location.hash = th || '#/country/'+f.properties.code; return; }
    if(!f || OPEN || TOPEN){ pop.remove(); pop._code=null; if(f && (OPEN||TOPEN)) location.hash = th || '#/country/'+f.properties.code; return; }
    if(tt){ pop._code='T:'+tt.tname; pop.setHTML(terrHTML(tt,true)).setLngLat(e.lngLat).addTo(G); return; }
    const c=f.properties.code; pop._code=c; pop.setHTML(resultsHTML(c,true)).setLngLat(e.lngLat).addTo(G); });
  window.addEventListener('hashchange', ()=>{ pop.remove(); pop._code=null; });
  G.on('move', placeLabels); G.on('move', ()=>bubMove()); G.on('moveend', ()=>bubSoon());
  G.stopSpin = ()=>{}; window.PPMAP = G;
  addEventListener('resize', ()=>{ if(WORLDMODE) mobileWorld(true); });
}
// Election-night style results card for a country: everyone ranked by % explored.
function resultsHTML(c, tap){
  const b = board(c), rows = S.users.map(u=>({u, s:(b.find(x=>x.uid===u.id)||{score:0}).score})).sort((x,y)=>y.s-x.s);
  const top = b.length ? user(b[0].uid) : null;
  return `<div class="rcard"><div class="rhead">${flagImg(c,30)}<div><b>${esc(cname(c))}</b><small>${top?`<span class="lcr">${ico('crown',11,2.4)}</span>Most explored by ${top.id===ME?'me':esc(top.name)}`:'Not yet explored'}</small></div>${pwish(c,null)}</div>
  ${top?`<div class="rbars">${rows.filter(r=>r.s).map((r,i)=>`<div class="rb${i===0?' top':''}"><span class="av rav" style="background:${avBg(r.u)}">${avIn(r.u)}</span><span class="nm">${esc(r.u.id===ME?'Me':dn(r.u))}</span><span class="tr"><span style="width:${Math.max(r.s,0)}%;background:${r.u.color}"></span></span><b>${pct(r.s)}</b></div>`).join('')}</div>`:''}
  ${tap?`<a class="rview" href="#/country/${c}">View ${esc(cname(c))} ›</a>`:''}</div>`;
}
// Player view: flag + name labels on that player's explored countries; smaller countries hide on overlap.
let LBL = null, LBLS = [];
function ringArea(r){ let a=0; for(let i=0,j=r.length-1;i<r.length;j=i++) a+=(r[j][0]+r[i][0])*(r[j][1]-r[i][1]); return Math.abs(a/2); }
function countryAreaSum(code){ const f=BYCODE[code]; if(!f) return 0; const p=f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates; return p.reduce((a,x)=>a+ringArea(x[0]),0); }
function countryArea(code){ const f=BYCODE[code]; if(!f) return 0; const p=f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates; return Math.max(...p.map(x=>ringArea(x[0]))); }
function buildLabels(){
  if(!LBL){ LBL=document.createElement('div'); LBL.id='plabels'; $('#globe').appendChild(LBL); }
  LBL.innerHTML=''; LBLS=[];
  if(ONBL && G && !SITES){ LBLS=onbLblKeys().map(onbLbl).filter(x=>x&&x.at).sort((a,b)=>(b.pri-a.pri)||b.area-a.area); }
  else if(OPEN || H2H || SITES || !G || !PLAYER) return;
  else   LBLS = allCountries().filter(c=>PLAYER?stats(PLAYER,c):true).map(c=>({c, at:labelPt(c), area:countryArea(c)})).filter(x=>x.at).map(x=>{ const st=stats(PLAYER,x.c), u=user(PLAYER); x.pri=(u&&u.born===x.c)||(st&&st.livedMo>0)?1:0; return x; }).sort((a,b)=>(b.pri-a.pri)||b.area-a.area); // born/lived first
  LBLS.forEach(x=>{ const el=document.createElement('div'); el.className='plabel'; el.innerHTML=`${pkRect(x.c,16)}<span>${esc(pkName(x.c))}</span>`; LBL.appendChild(el); x.el=el; });
  placeLabels();
}
// Dec 28 (Jeff): the born, lived and first Add countries steps of onboarding label only what the user has picked, in the Me-view style:
// born = the birth country; lived = birth + picked lived; add countries = birth + lived + picked. Set by those steps, cleared by route().
let ONBL=false;
function onbLabels(on){ if(!on && !ONBL) return; ONBL=on; buildLabels(); if(on) [450,1500].forEach(ms=>setTimeout(()=>{ if(ONBL) placeLabels(); },ms)); } // again once the panel, fonts and flags have settled
function onbLblKeys(){ if(DETK) return [DETK]; const me=ALLU.find(x=>x.id===ME), l=PICK?[...PICK]:[]; if(PICK!==BNSET&&PICK!==OLIV){ l.push(bornKey(me)); if(PICK===OVIS) l.push(...ovTaken().keys()); else l.push(...livedList().map(livedKey)); } return [...new Set(l.filter(Boolean))]; }
function onbLbl(k){ const pri=k===bornKey(ALLU.find(x=>x.id===ME))?1:0; if(!pkTerr(k)) return {c:k, at:labelPt(k), area:countryArea(k), pri};
  const ps=((terrPicks()[k]||{}).feats||[]).flatMap(f=>f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates); if(!ps.length) return null; // a territory is labelled on its own shape, by its own name
  const big=ps.reduce((a,x)=>ringArea(x[0])>ringArea(a[0])?x:a); return {c:k, at:LBLPT[k]=LBLPT[k]||polePt(big), area:ringArea(big[0]), pri}; }
// Dec 27b: one fixed anchor per country (pole of inaccessibility of its largest polygon). Labels never move between spots on zoom:
// each is centred on its anchor (tiny countries: always just right of it), and only shows or hides, greedy by priority, so nothing overlaps.
const LBLPT={};
function polePt(rings){ const R=rings[0]; let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; R.forEach(([x,y])=>{ if(x<x0)x0=x; if(y<y0)y0=y; if(x>x1)x1=x; if(y>y1)y1=y; });
  const sd=(x,y)=>{ let ins=false, md=1e18; rings.forEach(r=>{ for(let i=0,j=r.length-1;i<r.length;j=i++){ const a=r[i],b=r[j]; if((a[1]>y)!==(b[1]>y) && x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]) ins=!ins;
    let px=a[0],py=a[1],dx=b[0]-px,dy=b[1]-py; if(dx||dy){ const t=Math.max(0,Math.min(1,((x-px)*dx+(y-py)*dy)/(dx*dx+dy*dy))); px+=t*dx; py+=t*dy; } const d=(x-px)**2+(y-py)**2; if(d<md) md=d; } }); return (ins?1:-1)*Math.sqrt(md); };
  const cell=(x,y,h)=>{ const d=sd(x,y); return {x,y,h,d,m:d+h*Math.SQRT2}; };
  const sz=Math.min(x1-x0,y1-y0); if(!sz) return {lng:x0,lat:y0}; let h=sz/2, q=[];
  for(let x=x0;x<x1;x+=sz) for(let y=y0;y<y1;y+=sz) q.push(cell(x+h,y+h,h));
  let best=cell((x0+x1)/2,(y0+y1)/2,0); const prec=Math.max(sz/200,0.01); let n=0;
  while(q.length && n++<4000){ q.sort((a,b)=>b.m-a.m); const c=q.shift(); if(c.d>best.d) best=c; if(c.m-best.d<=prec) continue; const k=c.h/2; q.push(cell(c.x-k,c.y-k,k),cell(c.x+k,c.y-k,k),cell(c.x-k,c.y+k,k),cell(c.x+k,c.y+k,k)); }
  return {lng:best.x, lat:best.y}; }
function labelPt(code){ if(LBLPT[code]) return LBLPT[code]; const f=BYCODE[code]; if(!f) return null; const p=f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates;
  const big=p.reduce((a,x)=>ringArea(x[0])>ringArea(a[0])?x:a); return LBLPT[code]=polePt(big); }
function placeLabels(){
  if(!LBLS.length) return; const W=G.getContainer().clientWidth, H=G.getContainer().clientHeight, P=4;
  const hit=(a,c)=>a.l<c.r&&a.r>c.l&&a.t<c.b&&a.b>c.t, placed=[];
  if(ONBL && !sheet.classList.contains('hidden')){ const g=G.getContainer().getBoundingClientRect(), s=sheet.getBoundingClientRect(); placed.push({l:s.left-g.left,r:s.right-g.left,t:s.top-g.top,b:s.bottom-g.top}); } // never half under the panel
  LBLS.forEach(x=>{ x.el.style.visibility='hidden'; const p=G.project([x.at.lng,x.at.lat]), w=x.el.offsetWidth||80, h=x.el.offsetHeight||20;
    if(PROJ==='globe'){ const c=G.getCenter(), R=Math.PI/180, cosd=Math.sin(c.lat*R)*Math.sin(x.at.lat*R)+Math.cos(c.lat*R)*Math.cos(x.at.lat*R)*Math.cos((x.at.lng-c.lng)*R); if(cosd<0.15) return; }
    if(!isFinite(p.x)) return; let cx=p.x+(x.area<0.6?w/2+6:0); const cy=p.y; if(ONBL&&p.x>0&&p.x<W) cx=Math.max(w/2+P,Math.min(W-w/2-P,cx)); // a pick at the map edge (New Zealand on a phone) still gets its label
    // tiny = fixed by geographic size, not zoom, so it never flips
    const b={l:cx-w/2-P,r:cx+w/2+P,t:cy-h/2-P,b:cy+h/2+P}; if(b.l<0||b.r>W||b.t<0||b.b>H||placed.some(o=>hit(b,o))) return;
    placed.push(b); x.el.style.visibility='visible'; x.el.style.opacity = LEADF && !ONBL && !SUM.leads[ME].includes(x.c) ? .35 : ''; x.el.style.transform=`translate(${Math.round(cx-w/2)}px,${Math.round(cy-h/2)}px)`; });
}
// Flat (mercator) vs Globe (3D rotatable) projection
// r120: initial globe zoom sized so the globe fills the card with a small side margin
function globeZoom(){ const el=$('#globe'), w=el.clientWidth||innerWidth, h=el.clientHeight||innerHeight, d=Math.max(120, Math.min(w-(w<600?24:48), h-(w<600?40:56))); return Math.log2(d*Math.PI/512)+0.096; }
function fitGlobe(){ G.jumpTo({center:[12,25], zoom:globeZoom()});
  try{ const el=$('#globe'), w=el.clientWidth, h=el.clientHeight, want=Math.min(w-(w<600?24:48), h-(w<600?40:56))/2;
    for(let it=0; it<2; it++){ const c=G.project([12,25]); let mx=-1e9; for(let k=0;k<=900;k++){ const y=G.project([12,25-k*0.1]).y; if(y>mx) mx=y; } const r=mx-c.y; if(!(r>10)) break; G.jumpTo({zoom:G.getZoom()+Math.log2(want/r)}); } }catch(e){} }
function applyProj(reset){
  if(!G) return; const mob = innerWidth<600, globe = PROJ==='globe';
  G.setProjection({type: globe ? 'globe' : 'mercator'});
  if(!reset || OPEN) return;
  if(globe){ G.setMinZoom(0); fitGlobe(); }
  else if(WORLDMODE) mobileWorld(true);
  else { G.setMinZoom(mob?0:0.8); G.jumpTo({center:[12,28], zoom: mob?0.15:1.15}); }
}
// Mobile world view: size the card to the world's Mercator aspect and fit lon -170..190, lat -56..78 with no empty band.
let WORLDMODE = false;
const WB = [[-170,-56],[190,78]];
function mobileWorld(on, keep, stay){
  if(!G) return;
  const el = $('#globe'), mob = innerWidth<600, was = WORLDMODE;
  WORLDMODE = on && mob;
  const lg=$('#legend'); if(lg && !(on&&mob)){ lg.style.top=''; lg.style.bottom=''; }
  if(!mob){ el.style.height=''; el.style.bottom=''; return; }
  if(on){
    el.style.height=''; const lg=$('#legend');
    if(lg && lg.offsetHeight) mobileWorld.lt = lg.getBoundingClientRect().top; // legend is display:none in head to head: reuse its last position, or the card collapses to 0px
    const lt = mobileWorld.lt || innerHeight-120;
    el.style.bottom=Math.round(innerHeight-lt+8)+'px'; G.resize(); if(window.mapLay) mapLay();
    if(stay) return; // keep current map position when closing a country panel
    if(keep && was) return; // r120: leaving UNESCO/Parks keeps the current view
    const my = l => Math.log(Math.tan(Math.PI/4 + l*Math.PI/360));
    if(PROJ==='globe'){ G.setMinZoom(0); fitGlobe(); return; }
    const f=(my(78)-my(-56))/(2*Math.PI), z=Math.max(1.3,Math.log2(el.clientHeight/(512*f)));
    G.setMinZoom(Math.max(0,z-0.6)); if(olStep()) return; // onboarding steps keep one camera (olPlace)
    G.jumpTo({center:[10,25], zoom:z});
  } else { el.style.height=''; el.style.bottom=''; G.resize(); if(window.mapLay) mapLay(); }
}
function clearGlobeMarkers(){ GMK.forEach(m=>m.remove()); GMK=[]; terrPaint([]); }
// Checked territories: filled polygon (+ marker at its centroid), same treatment as visited places.
const TALIAS = {'U.S. Virgin Islands':['United States Virgin Islands'],'Macao':['Macau','Macao SAR, China'],'Bonaire':['Caribbean Netherlands'],'Sint Eustatius':['Caribbean Netherlands'],'Saba':['Caribbean Netherlands'],'Cocos (Keeling) Islands':['Cocos Islands'],'Saint Helena, Ascension and Tristan da Cunha':['Saint Helena'],'Falkland Islands':['Falkland Islands / Malvinas'],'Hong Kong':['Hong Kong SAR, China'],'Åland Islands':['Aland','Aland Islands']};
const tnorm = x => anorm(String(x)).replace(/[^a-z]/g,'');
const terrFeat = (code, n) => { const keys=[n,...(TALIAS[n]||[])].map(tnorm); return TERRF.filter(f=>f.properties.code===code && keys.some(k=>{ const t=tnorm(f.properties.tname); return t===k || (k.length>5 && (t.includes(k)||k.includes(t))); })); };
function terrPaint(names){ if(!G||!G.getLayer||!G.getLayer('terrfill')) return; const f=['in',['get','tname'],['literal',names]]; G.setFilter('terrfill',f); G.setFilter('terrline',f); }
function centroid(code){
  const f = BYCODE[code]; if(!f) return null;
  let polys = f.geometry.type==='Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  let best = polys.reduce((a,p)=>p[0].length>a[0].length?p:a);
  let x=0,y=0; best[0].forEach(([lng,lat])=>{x+=lng;y+=lat;}); return {lng:x/best[0].length, lat:y/best[0].length};
}
function refresh(){
  SUM = summary();
  if(G && G.getSource('countries')) G.getSource('countries').setData(countryFC());
  $('#wonCount').textContent = SUM.leads[ME].length; renderHdr();
  $('#contCount').textContent = SUM.contested.filter(c=>stats(ME,c)).length;
  bubSoon(200); renderLegend(); dockLb(); if(G && G.getLayer && G.getLayer('cfill')) applyBase(); if(!OPEN && !SITES) buildLabels();
  if(POP && POP.isOpen && POP.isOpen() && POP._code && !String(POP._code).startsWith('T:')) POP.setHTML(resultsHTML(POP._code, !!POP.getElement().querySelector('.rview')));
}
// Header: countries visited, flag strip, Top explorer focus toggle.
let LEADF = false, FLAGX = false;
// Circle-designed flags (HatScripts circle-flags, MIT) for the header row; falls back to cover-cropped flag.
const circFlag = c => flagRaw(c);
const pfImg = c => `<span class="pfc">${circFlag(c)}</span>`; // profile flags: same circle crop + size as home map flags (batch4)
// Dec 30 (Jeff): his own flag row in his own order, years untouched. One account only; a country added later follows by date.
const FLAGORD={'2d684367-8288-4981-87da-ef8f4e089991':'USA CAN FRA BEL NLD CHE GBR BRA MEX DNK SWE NOR QAT MYS JPN IND ARE ARG URY SGP IDN SLV NGA RWA KEN GTM BRB MNE HRV BIH SVN ITA PRT DEU'.split(' ')};
const flagOrd=()=>FLAGORD[window.ATLAS_UID?ATLAS_UID():'']||FLAGORD[window.ATLAS_FLAGTEST];
const flagPos=c=>{ const l=flagOrd(); const i=l?l.indexOf(c):0; return i<0?999:i; };
function renderHdr(){
  const fd = firstDates(), mine = allCountries().filter(c=>counted(c)&&stats(ME,c)).sort((a,b)=>{ const bn=(user(ME)||{}).born||'USA'; return flagPos(a)-flagPos(b) || (b===bn)-(a===bn) || String(fd[a]).localeCompare(String(fd[b])) || cname(a).localeCompare(cname(b)); }), led = SUM.leads[ME];
  $('#visCount').textContent = mine.filter(counted).length;
  const FN=innerWidth<600?5:10, hf=$('#hflags'), more=mine.length-FN, HOFF=Math.max(0,FN-mine.length); hf.classList.toggle('open', FLAGX && more>0); // few flags: start at the far right, grow leftward
  hf.innerHTML = mine.map((c,i)=>`<a href="#/country/${c}" class="hf${i>=FN?' extra':''}" data-tip="${esc(cname(c))}" aria-label="${esc(cname(c))}" style="grid-row:${Math.floor(i/FN)+1};grid-column:${i%FN+1+HOFF}">${circFlag(c)}</a>`).join('') + (more>0?`<button type="button" class="hfmore" aria-expanded="${FLAGX}">${FLAGX?'−':'+'+more}</button>`:'');
  { const rows=Math.ceil(Math.min(mine.length, FLAGX?mine.length:FN)/FN), rh=innerWidth<600?13:16, g=innerWidth<600?4:5; hf.style.setProperty('--fh',(rows*rh+(rows-1)*g+12)+'px'); }
  const mb=hf.querySelector('.hfmore'); if(mb) mb.onclick=e=>{ e.preventDefault(); e.stopPropagation(); FLAGX=!FLAGX; renderHdr(); };
  if(window.mapLay) mapLay();
  $('#wonPill').classList.toggle('on', LEADF); $('#wonPill').setAttribute('aria-pressed', LEADF);
}
const visKey = t => { const st=String(t.start||''), y=String(t.year||st.slice(0,4)||'9999'); return y+'~'+String(+t.ord||999).padStart(3,'0')+'~'+(st||'9999'); }; // year first, then Jeff's within-year order (trip.ord; unordered after ordered), then date
// THE year of a country (Jan 2, Jeff): the EARLIER of first visit and moving there. Flag order, yearly counts and recaps all read it here.
// A year someone gave always beats a stand-in date (a place ticked without a trip carries the day it was ticked), and an entry with no year never counts as the earliest.
const recYr = t => +t.year || +String(t.start||'').slice(0,4) || 0; // the year one entry is filed under, 0 = none
function countryFirst(uid=ME){ const o={}; S.trips.filter(t=>t.user===uid).forEach(t=>{ const y=recYr(t), rank=(+t.year||tripYear(t))?0:y?1:2, key=visKey(t), b=o[t.country]; if(!b||rank<b.rank||(rank===b.rank&&key<b.key)) o[t.country]={rank,key,year:y}; }); return o; }
const firstBy = (uid,k) => Object.fromEntries(Object.entries(countryFirst(uid)).filter(([,v])=>v[k]).map(([c,v])=>[c,v[k]]));
function firstDates(){ return firstBy(ME,'key'); }
function lastDates(){ const d={}; S.trips.filter(t=>t.user===ME).forEach(t=>{ const v=t.end||t.start; if(v&&(!d[t.country]||v>d[t.country])) d[t.country]=v; }); return d; }
function setLeadF(on){ LEADF = on; renderHdr(); if(G && G.getLayer && G.getLayer('cfill')) applyBase(); placeLabels(); }
// Header stat popovers: flags behind Visited / Shared / Top explorer.
function statPop(kind, btn){
  let pp=$('#statPop'); if(pp && pp.dataset.k===kind){ closeStatPop(); return; } closeStatPop();
  const fd=firstDates(), mine=allCountries().filter(c=>stats(ME,c)).sort((a,b)=>String(fd[a]).localeCompare(String(fd[b])));
  const fyr=c=>{ const k=fd[c]?String(fd[c]).slice(0,4):''; return /^\d{4}$/.test(k)&&k!=='9999'?k:''; }, byRecent=mine.slice().sort((a,b)=>{ const x=fyr(a), y=fyr(b); if(x&&y&&x!==y) return y.localeCompare(x); if(!!x!==!!y) return x?-1:1; if(x&&y&&fd[a]!==fd[b]) return String(fd[b]).localeCompare(String(fd[a])); return cname(a).localeCompare(cname(b)); }); // first visit year, most recent first (Jeff, batch4)
  const list = kind==='vis' ? byRecent.sort((a,b)=>flagPos(b)-flagPos(a)) : /* his own flag order when he set one, flipped so the newest is on top (Jeff, Dec 31) */ kind==='won' ? mine.filter(c=>SUM.leads[ME].includes(c)) : SUM.contested.filter(c=>stats(ME,c)).sort((a,b)=>cname(a).localeCompare(cname(b)));
  const MS = c => (stats(ME,c)||{}).score||0; if(kind==='won') list.sort((a,b)=>MS(b)-MS(a));
  const fy = firstYears(), oth = c => board(c).map(x=>user(x.uid)).filter(u=>u&&u.id!==ME);
  const T={vis:['Visited','Countries I have been to, by year of first visit, most recent first'],won:['Top explorer','Countries where I am the top explorer'+inGrp()],cont:['Shared','Countries I have been to that at least one other group member also explored']}[kind];
  pp=document.createElement('div'); pp.id='statPop'; pp.dataset.k=kind;
  pp.innerHTML=`<div class="sph"><b>${T[0]} <em>${list.length}</em></b><button aria-label="Close">✕</button></div><small>${T[1]}</small><div class="spl">${list.map(c=>`<a href="#/country/${c}" title="${esc(cname(c))}">${flagImg(c,22)}<span>${esc(cname(c))}</span>${kind==='won'?`<i class="spv">${pct(MS(c))}</i>`:kind==='vis'?`<i class="spv">${fyr(c)||((stats(ME,c)||{}).bornOnly?'Born':'')}</i>`:`<i class="spav">${oth(c).map(u=>`<span class="av" title="${esc(u.name)}" style="background:${avBg(u)}">${avIn(u)}</span>`).join('')}</i>`}</a>`).join('')||'<div class="sub">None yet</div>'}</div>`;
  document.body.appendChild(pp); const r=btn.getBoundingClientRect(); pp.style.top=Math.round(r.bottom+8)+'px'; { const w=pp.offsetWidth, vw=document.documentElement.clientWidth; pp.style.left=Math.max(8,Math.min(Math.round(r.right-w),vw-w-8))+'px'; }
  pp.querySelector('button').onclick=closeStatPop; pp.querySelectorAll('a').forEach(a=>a.addEventListener('click',closeStatPop));
  btn.classList.add('open'); if(kind==='won') setLeadF(true);
}
function closeStatPop(){ const pp=$('#statPop'); if(!pp) return; if(pp.dataset.k==='won') setLeadF(false); pp.remove(); document.querySelectorAll('.counters .pill').forEach(b=>b.classList.remove('open')); }
$('#wonPill').onclick = () => statPop('won', $('#wonPill'));
$('#visPill').onclick = () => statPop('vis', $('#visPill'));
$('#contPill').onclick = () => statPop('cont', $('#contPill'));
document.addEventListener('click', e=>{ if(!e.target.closest('#statPop') && !e.target.closest('.counters .pill')) closeStatPop(); });
addEventListener('hashchange', closeStatPop);
// UNESCO / National Parks plotted on the home map (bundled data, no API key).
let SITEPOP = null, SITEHOV = 0, SITES = null, SITEALL = false, PREVVIEW = null;
const NP_ST = 'ME|American Samoa|UT|SD|TX|FL|CO|UT|UT|UT|NM|CA|AZ|SC|OR|OH|CA|AK|FL|FL|AK|MO|MT|AK|AZ|WY|NV|CO|TN · NC|TX|HI|HI|AR|IN|MI|CA|AK|AK|CA|AK|AK|CA|KY|CO|WA|WV|WA|GA|WA|AZ|CA|CA|CO|AZ|CA|VA|ND|US Virgin Islands|MN|NM|SD|AK|WY · MT · ID|CA|UT'.split('|');
function siteFC(kind){
  const rows = kind==='parks' ? (window.US_NP_GEO||[]).map((r,i)=>({n:r[0], codes:['USA'], lat:r[2], lon:r[3], where:npWhere(i), ico:npIcon(r[0])})) : (window.WHC||[]).map(r=>({n:r[0], codes:r[1], lat:r[2], lon:r[3], where:whereOf(r[1],r[6]), cat:r[4], ico:placeBadge(r[0],r[5])}));
  const SV = PLAYER||ME, E = badgeEarned(SV)[kind==='parks'?'np':'un'];
  return {type:'FeatureCollection', features:rows.filter(x=>x.lat!=null).map(x=>{ const who=badgeOwners(x.codes,x.n), me = E.has(x.n);
    return {type:'Feature', geometry:{type:'Point', coordinates:[x.lon,x.lat]}, properties:{n:x.n, ico:x.ico||'', where:x.where||'', me:me?1:0, who:who.filter(u=>u.id!==SV).map(u=>u.id===ME?'Me':u.name).join(', ')}}; }).sort((a,b)=>a.properties.me-b.properties.me)};
}
// ---------- site info (baked from UNESCO WHC + Wikipedia/NPS, assets/info.json) ----------
let INFO = null;
fetch('assets/info.json?v=6').then(r=>r.json()).then(d=>{ INFO=d; if(/^#\/(country|place)\//.test(location.hash)) route(); }).catch(()=>{});
function siteRows(){ if(siteRows.r) return siteRows.r; const r = {};
  (window.WHC||[]).forEach(x=>{ r[x[0]]={n:x[0], codes:x[1], lat:x[2], lon:x[3], cat:x[4], ico:placeBadge(x[0],x[5]), where:whereOf(x[1],x[6]), k:'un'}; });
  (window.US_NP_GEO||[]).forEach((x,i)=>{ if(!r[x[0]]) r[x[0]]={n:x[0], codes:['USA'], lat:x[2], lon:x[3], ico:npIcon(x[0]), where:npWhere(i), k:'np'}; });
  return siteRows.r=r; }
const kmBetween = (a,b) => { const R=Math.PI/180, dla=(b.lat-a.lat)*R, dlo=(b.lon-a.lon)*R, h=Math.sin(dla/2)**2+Math.cos(a.lat*R)*Math.cos(b.lat*R)*Math.sin(dlo/2)**2; return 2*6371*Math.asin(Math.min(1,Math.sqrt(h))); }; // haversine
function nearbySites(x, k=3){ const got = badgeEarned(PLAYER||ME)[x.k]; const pool = Object.values(siteRows()).filter(o=>o.k===x.k && o.n!==x.n && o.lat!=null && !got.has(o.n)); // closest sites this person has NOT explored
  return pool.map(o=>[kmBetween(x,o),o]).sort((a,b)=>a[0]-b[0]).slice(0,k).map(a=>a[1]); }
// Nearby unexplored: closest k places of any type (cities in loaded countries, UNESCO sites, national parks) this person has not explored.
function nearbyAny(pt, skip, k=3){ const SV=PLAYER||ME, E=badgeEarned(SV), out=[];
  Object.values(siteRows()).forEach(o=>{ if(o.lat==null||o.n===skip||E[o.k].has(o.n)) return; let q={lat:o.lat,lon:o.lon}; (o.codes||[]).forEach(c=>{ const g=(window.PLACE_GEO||{})[c+'|'+o.n]; if(g){ const h={lat:g[0],lon:g[1]}; if(q.g==null||kmBetween(pt,h)<kmBetween(pt,q)) q={...h,g:1}; } }); out.push({t:'s',n:o.n,lat:q.lat,lon:q.lon,o:{...o,lat:q.lat,lon:q.lon}}); }); // a shared site counts from its spot nearest this one
  Object.keys(CITYDATA).forEach(code=>{ const sel=myPlaces(code,SV); topCities(code).forEach(c=>{ if(c[1]==null||c[0]===skip||hasPlace(code,sel,c[0])) return; out.push({t:'c',n:c[0],code,lat:c[1],lon:c[2]}); }); });
  return out.map(o=>[kmBetween(pt,o),o]).sort((a,b)=>a[0]-b[0]).slice(0,k).map(a=>a[1]); }
function nearbyHTML(nb){ return nb.length?`<div class="sxl">Nearby unexplored</div><div class="nchips">${nb.map((o,i)=>`<button type="button" class="nchip" data-i="${i}">${o.t==='s'?`<img src="${esc(badgeSrc(o.o.ico))}" alt="">${esc(shortName(o.n))}`:`${pinBadge(o.code,o.n,'City',TYPES.City.c)}${esc(o.n)}`}</button>`).join('')}</div>`:''; }
function nearbyWire(el, nb){ el.querySelectorAll('.nchip').forEach(b=>b.onclick=e=>{ e.stopPropagation(); const o=nb[+b.dataset.i]; if(!o) return; const to=[o.lon,o.lat]; G.easeTo({center:to, duration:600}); if(o.t==='s'){ nbDot(o.o); openSitePop(o.n,to); } else openCityPop(o.code,o.n,to); }); }
const shortName = n => { if(PLACE_SHORT[n]) return PLACE_SHORT[n]; let t=ptxt(n).replace(/^(The|Historic Centre of( the)?|Historic Center of|Old Town of|Old City of|Ancient City of|Archaeological Site of)\s+/i,'').replace(/\s*\(.*?\)\s*/g,' ').trim(); const h=t.split(/,| – | - | \/ |: /)[0].trim(); t=h.length>=4?h:t; const a=t.split(' and ')[0].trim(); if(a!==t && a.split(' ').length>=2 && !/\b(of|the|de|du|des|di|del|la|le)$/i.test(a)) t=a; if(t.length<=30) return t; const w=t.slice(0,29); return (w.lastIndexOf(' ')>12?w.slice(0,w.lastIndexOf(' ')):w).replace(/[\s,;:–-]+(of|the|and|de|du|des|di|del|la|le)?$/i,'').trim()+'…'; };
const npWhere = i => { const m=stFull(NP_ST[i]).match(/American Samoa|Virgin Islands/); return m?(m[0]==='Virgin Islands'?'US Virgin Islands':m[0]):'United States'; }; // country only, no state
const whereOf = (codes,raw) => codes&&codes.length ? [...new Set(codes.map(c=>cname(normCode(c))))].join(', ') : (raw||'');
const PLACE_SHORT = {'The 20th-Century Architecture of Frank Lloyd Wright':'Frank Lloyd Wright','Mont-Saint-Michel and its Bay':'Mont-Saint-Michel','Palace and Park of Versailles':'Versailles','The Loire Valley between Sully-sur-Loire and Chalonnes':'Loire Valley','Independence Hall':'Independence Hall'};
// Wish-list star for any map pop-out (country, city, UNESCO, park, territory)
const pwish=(c,n)=>{ if(!c) return ''; const on=window.MKWISH?MKWISH.is(c,n):false; return `<button type="button" class="pwish${on?' on':''}" data-wc="${esc(c)}" data-wn="${esc(n||'')}" aria-label="${on?'On wish list':'Add to wish list'}">${on?'★':'☆'}</button>`; };
document.addEventListener('click',e=>{ const b=e.target.closest&&e.target.closest('.pwish'); if(!b||!window.MKWISH) return; e.preventDefault(); e.stopPropagation(); const on=MKWISH.toggle(b.dataset.wc,b.dataset.wn||null); b.classList.toggle('on',on); b.textContent=on?'★':'☆'; b.setAttribute('aria-label',on?'On wish list':'Add to wish list'); },true);
function siteCardX(n, ll){ const x = siteRows()[n]; if(!x) return ''; const I = INFO ? (x.k==='np' ? INFO.p : INFO.s)[n] : null;
  const mine = badgeEarned(ME)[x.k].has(n), SV = PLAYER||ME, theirs = SV===ME ? mine : badgeEarned(SV)[x.k].has(n);
  const UN = x.k==='un' || (x.k==='np' && NP_WHC[n]) ? '<span class="cat unesco">UNESCO</span>' : ''; // every UNESCO card (and parks that are also UNESCO sites) carries the UNESCO label
  const tag = UN + (x.k==='np' ? '<span class="cat natural">National park</span>' : x.cat==='N' ? '<span class="cat natural">Natural</span>' : x.cat==='M' ? '<span class="cat mixed">Mixed</span>' : '<span class="cat cultural">Cultural</span>');
  const yr = I && I[0] ? `<span>${x.k==='np'?'Established':'Inscribed'} ${I[0]}</span>` : '';
  const nb = nearbyAny(ll?{lat:+(ll.lat??ll[1]),lon:+(ll.lng??ll[0])}:x, n); siteCardX.nb = nb;
  return `<div class="rcard spop"><img class="bico" src="${esc(badgeSrc(x.ico))}" alt="" width="44" height="44" style="flex:none;width:44px;height:44px"><div><b>${esc(x.k==='np'?ptxt(n):n)}</b><small><span class="sxfl">${(x.codes||[]).map(c=>flagImg(c,18)).join('')}</span>${esc(x.where)}</small></div>${pwish((x.codes||[])[0],n)}</div>
<div class="sx"><div class="sxtags">${tag}${yr}</div>${I&&I[1]?`<p>${esc(I[1])}</p>`:''}${nearbyHTML(nb)}${window.MKFR?MKFR((x.codes||[])[0],n):''}${cardRO()?'':`<button type="button" class="btn sxbtn${mine?' done':''}">${mine?'✓ Explored':'Mark explored'}</button>`}</div>`; }
// Same tags + description as the map pop-out cards, for the Ratings place page (#/place/<c>/<n>).
function siteKeyOf(c,n){ const R=siteRows(); if(R[n]) return n; const a=aliasOf(c); const o=Object.keys(a).find(k=>a[k]===n); if(o&&R[o]) return o; return Object.keys(R).find(k=>R[k].k==='np'&&(R[k].codes||[]).includes(c)&&ptxt(k)===n)||null; }
function placeInfoX(c,n){ if(!n) return null; const k=siteKeyOf(c,n);
  if(k){ const h=siteCardX(k); const x=siteRows()[k]; const i=h.indexOf('<div class="sx">'); if(i<0) return null; const sx=h.slice(i); const j=sx.search(/<div class="sxnb|<button|<div class="mkfr|<section/); const tg=sx.match(/<div class="sxtags">[\s\S]*?<\/div>/), pp=sx.match(/<p>[\s\S]*?<\/p>/); return {where:(x.codes&&x.codes.length&&whereOf(x.codes))||x.where, flags:(x.codes||[]).map(q=>flagImg(q,18)).join(''), html:`<div class="sx mkpinfo">${tg?tg[0]:''}${pp?pp[0]:''}</div>`}; }
  if((CITYDATA[c]||[]).some(r=>r[0]===n)){ const h=cityCardX(c,n), tg=h.match(/<div class="sxtags">[\s\S]*?<\/div>/), pp=h.match(/<p>[\s\S]*?<\/p>/); return {where:cname(c), html:`<div class="sx mkpinfo">${tg?tg[0]:''}${pp?pp[0]:''}</div>`}; }
  const nx=natInfoX(c,n); if(nx) return {where:cname(c), html:`<div class="sx mkpinfo">${nx}</div>`};
  return null; }
// Non-US, non-UNESCO parks & nature places: tags + short description from info.json (n: "CODE|Name" -> [year, description, type]).
function natInfoX(c,n){ const I=INFO&&INFO.n&&INFO.n[c+'|'+n]; if(!I||!I[1]) return ''; return `<div class="sxtags"><span class="cat natural">${I[2]==='National park'?'National park':'Nature'}</span>${I[0]?`<span>Established ${I[0]}</span>`:''}</div><p>${esc(I[1])}</p>`; }
window.placeInfoX=placeInfoX;
// City pop-out card: badge, name, flag, country, detail (population rank).
let CITYPOP=null;
const ordEn = k => k+(k%100>=11&&k%100<=13?'th':['th','st','nd','rd'][k%10]||'th');
function cityNearby(code,n,k=3,explored=false){ const l=topCities(code), me=top100(code).find(c=>c[0]===n), sel=myPlaces(code, PLAYER||ME); if(!me||me[1]==null) return [];
  return l.filter(c=>c[0]!==n && c[1]!=null && (explored?hasPlace(code,sel,c[0]):!hasPlace(code,sel,c[0]))).map(c=>[kmBetween({lat:me[1],lon:me[2]},{lat:c[1],lon:c[2]}),c]).sort((x,y)=>x[0]-y[0]).slice(0,k).map(x=>x[1]); }
function cityCardX(code,n){ const l=CITYDATA[code]||[], i=l.findIndex(c=>c[0]===n), r=i>=0?l[i]:null, pop=r&&+r[3], me=hasPlace(code,myPlaces(code),n);
  const fmt=v=>v>=1e6?(+(v/1e6).toFixed(1))+'M':v>=1e3?Math.round(v/1e3)+'K':String(v);
  const rk=topCities(code).findIndex(c=>c[0]===n); // one rank source for both pill and sentence
  const tags=['<span class="cat city">City</span>', pop?`<span>Pop. ${fmt(pop)}</span>`:'', rk>=0?`<span>#${rk+1} by population</span>`:''].join('');
  const desc = rk>=0 ? `${n} is ${rk===0?'the most':'the '+ordEn(rk+1)+' most'} populous city in ${theName(code)}.` : '';
  const nb = r&&r[1]!=null ? nearbyAny({lat:r[1],lon:r[2]}, n) : []; cityCardX.nb = nb;
  return `<div class="rcard spop">${pinBadge(code,n,'City',TYPES.City.c)}<div><b>${esc(n)}</b><small><span class="sxfl">${flagImg(code,18)}</span>${esc(cname(code))}</small></div>${pwish(code,n)}</div><div class="sx"><div class="sxtags">${tags}</div>${desc?`<p>${esc(desc)}</p>`:''}${nearbyHTML(nb)}${window.MKFR?MKFR(code,n):''}${cardRO()?'':`<button type="button" class="btn sxbtn${me?' done':''}">${me?'✓ Explored':'Mark explored'}</button>`}</div>`; }
// Dec 30 (Jeff): places are added in one spot, the country panel and its map. Over a form or the Finalize details the same cards only inform.
const cardRO=()=>RO()||!!FORMC||(!!DETK&&!!detStep()[0]);
function cityToggle(code,n,on){ if(cardRO()) return; const had=hasRec(ME,code);
  if(on && tapPlace(code,n)){} else if(on){ const ts=S.trips.filter(t=>t.user===ME&&t.country===code&&!t.lived).sort((a,b)=>String(b.start).localeCompare(String(a.start))); if(ts.length) ts[0].places=[...(ts[0].places||[]),n]; else S.trips.push({id:'p'+Date.now(),user:ME,country:code,start:new Date().toISOString().slice(0,10),weeks:1,places:[n]}); }
  else S.trips.filter(t=>t.user===ME&&t.country===code).forEach(t=>t.places=(t.places||[]).filter(p=>p!==n)), plOff(code,n);
  save(); refresh(); syncCountryView(code); if(on){ try{ rateNew(code, n); }catch(e){} celFirst(code,had); } }
// A mark from a map pop-out lights the dot and the side panel pill right away (both were stale until reopening).
function syncCountryView(code){ try{ if(CMAP_DRAW) CMAP_DRAW(); const m=location.hash.match(/^#\/country\/([A-Z]{3})/); if(m && (!code || m[1]===code) && typeof showCountry==='function'){ const top=sheet.scrollTop; showCountry(m[1]); keepScroll(top); } }catch(e){} }
// Map dot hover tooltip: same short card for every dot type, plus a type label.
const dotType=t=>t==='City'?'City':t==='UNESCO'?'UNESCO':'Nature';
function dotTip(code,n,t,c){ return `<div class="rcard spop">${pinBadge(code,n,t,c)}<div><em class="ptype" style="color:${c}">${dotType(t)}</em><b>${esc(n)}</b><small><span class="sxfl">${flagImg(code,18)}</span>${esc(cname(code))}</small></div>${pwish(code,n)}</div>`; }
function openNatPop(code,n,t,ll){ const chip=()=>cardRO()||!location.hash.startsWith('#/country/'+code)?null:[...body.querySelectorAll('.pgrp[data-g="Nature"] .pcard')].find(c=>(c.dataset.p||c.dataset.x)===n); // the button is the panel's own chip, so both always agree
  if(SITEPOP) SITEPOP.remove(); if(!CITYPOP) CITYPOP=new maplibregl.Popup({closeButton:false, closeOnClick:false, offset:8, maxWidth:'300px', className:'rpop'});
  const T=TYPES[t]||{c:'#888'}, info=natInfoX(code,n)||`<div class="sxtags"><span class="cat natural">${dotType(t)}</span></div>`;
  CITYPOP.setMaxWidth('300px'); CITYPOP.setLngLat(ll).setHTML(`<div class="rcard spop">${pinBadge(code,n,t,T.c)}<div><b>${esc(n)}</b><small><span class="sxfl">${flagImg(code,18)}</span>${esc(cname(code))}</small></div>${pwish(code,n)}</div><div class="sx">${info}${chip()?(m=>`<button type="button" class="btn sxbtn${m?' done':''}">${m?'✓ Explored':'Mark explored'}</button>`)(chip().classList.contains('on')):''}</div>`).addTo(G); const el=CITYPOP.getElement(); if(el) el.classList.add('sxpop');
  const bt=el&&el.querySelector('.sxbtn'); if(bt) bt.onclick=e=>{ e.stopPropagation(); const c=chip(); if(!c) return; c.click(); POPSTAY=true; openNatPop(code,n,t,ll); }; popPlace(CITYPOP); }
// Finalize: the whole card stays in the part of the map the panel and the filter leave free
// Country page (Dec 31): a tapped dot's whole card, title to button, sits clear of the panel, the country box and the filters. A phone's panel drops to its low height first.
const popCty=()=>location.hash.startsWith('#/country/')&&sheet.classList.contains('country')&&!sheet.classList.contains('hidden');
let POPSTAY=false; // a card redrawn by its own button never moves the map
function popClear(p, stay, pass=0){ const el=p.getElement(), ct=el&&el.querySelector('.maplibregl-popup-content'); if(!ct||!popCty()) return;
  const g=G.getContainer().getBoundingClientRect(), L=Math.max(g.left,0)+8, R=Math.min(g.right,innerWidth)-8, T=Math.max(g.top,0)+8, B=Math.min(g.bottom,innerHeight)-8;
  const grow=OPEN&&!stats(ME,OPEN); // the first explored place adds a row to the country box: leave room for it now, the map stays still then
  const plan=()=>{ const r=el.getBoundingClientRect(), W=r.width, H=r.height, ob=['#top','#cmapKey','#siteKey','#layers','#mapGear','#gmPill','#mapChat','#dockLb','#rateBadge','#legend','#nav','#sheet'].map(q=>document.querySelector(q)).filter(e=>e&&e.offsetWidth&&getComputedStyle(e).visibility!=='hidden').map(e=>{ const b=e.getBoundingClientRect(), x=grow&&e.id==='dockLb'?54:0, up=innerWidth>=600; return {left:b.left,right:b.right+(x&&28),top:b.top-(up?x:0),bottom:b.bottom+(up?0:x),width:b.width,height:b.height}; }).filter(b=>b.width&&b.height);
    let best=null, tall={h:0}; for(const x of [r.left,L,R-W,...ob.flatMap(b=>[b.right+8,b.left-8-W])]){ if(x<L-.5||x+W>R+.5) continue; let y=T; const gap=end=>{ const h=end-y; if(h>=H){ const ny=Math.min(Math.max(r.top,y),end-H), d=Math.hypot(x-r.left,ny-r.top); if(!best||d<best.d) best={d,dx:r.left-x,dy:r.top-ny}; } if(h>tall.h+1) tall={h}; };
      ob.filter(b=>b.left<x+W+8&&b.right>x-8).sort((a,b)=>a.top-b.top).forEach(b=>{ gap(Math.min(B,b.top-8)); y=Math.max(y,b.bottom+8); }); gap(B); }
    return {best, tall:tall.h, extra:H-ct.offsetHeight}; };
  if(!pass){ ct.style.maxHeight=''; ct.style.overflowY=''; }
  if(!stay&&!pass&&innerWidth<600&&sheet.classList.contains('half')){ const had=sheet.classList.contains('mini'), from=sheet.offsetHeight; sheet.style.transition='none'; sheet.classList.add('mini'); sheet.scrollTop=0; let q=plan(); if(!q.best&&!sheet.classList.contains('tiny')){ sheet.classList.add('tiny'); q=plan(); } popClear.q=q; if(!had){ const to=sheet.offsetHeight; sheet.style.maxHeight=from+'px'; void sheet.offsetHeight; sheet.style.transition=''; sheet.style.maxHeight=to+'px'; setTimeout(()=>{ sheet.style.maxHeight=''; },240); } else sheet.style.transition=''; } else popClear.q=plan();
  let q=popClear.q; if(!q.best&&q.tall){ ct.style.maxHeight=Math.max(140,Math.floor(q.tall-q.extra)-1)+'px'; ct.style.overflowY='auto'; const f=sheet.style.maxHeight; if(f){ sheet.style.transition='none'; sheet.style.maxHeight=''; } q=plan(); if(f){ sheet.style.transition=''; } }
  if(stay||!q.best||q.best.d<1) return;
  const a=[...el.classList].map(c=>/^maplibregl-popup-anchor-(.+)$/.exec(c)).find(Boolean); if(a&&!p.options.anchor){ p.options.anchor=a[1]; p.once('close',()=>{ p.options.anchor=undefined; }); } // the card keeps its side of the dot while the map slides
  G.panBy([q.best.dx,q.best.dy],{duration:300}); if(pass<2) G.once('moveend',()=>{ if(p.isOpen()&&p.getElement()===el) popClear(p,false,pass+1); }); }
const popPlace=p=>{ const st=POPSTAY; POPSTAY=false; if(popCty()) popClear(p,st); else popFit(p); };
function popFit(p){ if(!DETK||!detStep()[0]) return; const el=p.getElement(), ct=el&&el.querySelector('.maplibregl-popup-content'); if(!ct) return; const s=sheet.getBoundingClientRect(), wide=olWide(), g=G.getContainer().getBoundingClientRect(), k=$('#cmapKey'), kr=k&&k.getBoundingClientRect(), top=Math.max(g.top,wide&&kr?kr.bottom:0)+8, bot=(wide?Math.min(g.bottom,innerHeight):s.top)-8, right=(wide?s.left:innerWidth)-8;
  ct.style.maxHeight=Math.max(140,bot-top-14)+'px'; ct.style.overflowY='auto'; requestAnimationFrame(()=>{ if(!el.isConnected) return; const r=el.getBoundingClientRect(); let dx=0, dy=0; if(r.top<top) dy=r.top-top; else if(r.bottom>bot) dy=Math.min(r.bottom-bot,r.top-top); if(r.left<8) dx=r.left-8; else if(r.right>right) dx=r.right-right; if(dx||dy) G.panBy([dx,dy],{duration:300}); }); }
function openCityPop(code,n,ll){ if(SITEPOP) SITEPOP.remove(); if(!CITYPOP) CITYPOP=new maplibregl.Popup({closeButton:false, closeOnClick:false, offset:8, maxWidth:'300px', className:'rpop'});
  CITYPOP.setMaxWidth('300px'); CITYPOP.setLngLat(ll).setHTML(cityCardX(code,n)).addTo(G); const el=CITYPOP.getElement(); if(!el) return; el.classList.add('sxpop'); popPlace(CITYPOP);
  nearbyWire(el, cityCardX.nb||[]);
  const bt=el.querySelector('.sxbtn'); if(bt) bt.onclick=e=>{ e.stopPropagation(); const _v=G?{c:G.getCenter(),z:G.getZoom(),b:G.getBearing(),p:G.getPitch()}:null; const _rv=()=>{ if(_v&&G){ G.stop(); G.jumpTo({center:_v.c,zoom:_v.z,bearing:_v.b,pitch:_v.p}); } }; const on=!hasPlace(code,myPlaces(code),n); cityToggle(code,n,on); POPSTAY=true; openCityPop(code,n,ll); _rv(); setTimeout(_rv,0); setTimeout(_rv,350); }; }
// Any map pop-out card closes on a tap/click outside it (markers open their own).
// A drag/pan/pinch keeps it open: only a short, still tap closes it.
let _popDn=null; document.addEventListener('pointerdown', e=>{ const t=e.target; if(!t.closest || t.closest('.maplibregl-popup') || t.closest('.pmk') || t.closest('.nbdot')){ _popDn=null; return; } _popDn = (_popDn&&_popDn.id!==e.pointerId) ? {multi:1} : {id:e.pointerId,x:e.clientX,y:e.clientY,t:Date.now()}; }, true);
document.addEventListener('pointerup', e=>{ const d=_popDn; _popDn=null; if(!d||d.multi||d.id!==e.pointerId||Math.hypot(e.clientX-d.x,e.clientY-d.y)>8||Date.now()-d.t>600) return; if(CITYPOP&&CITYPOP.isOpen()) CITYPOP.remove(); if(SITEPOP&&SITEPOP._pin) SITEPOP.remove(); }, true);
// Nearby unexplored chip: just an unfilled dot at the site's location, no popup.
let NBDOT=null;
function nbDot(o){ if(NBDOT){ NBDOT.remove(); NBDOT=null; } if(!o) return; const d=document.createElement('div'); d.className='nbdot'; d.title=o.n; d.addEventListener('click',ev=>{ ev.stopPropagation(); openSitePop(o.n,[o.lon,o.lat]); }); NBDOT=new maplibregl.Marker({element:d}).setLngLat([o.lon,o.lat]).addTo(G); NBDOT._n=o.n; if(!nbDot.b){ nbDot.b=1; addEventListener('hashchange',()=>nbDot(null)); } }
function openSitePop(n, ll){ if(!SITEPOP){ SITEPOP=new maplibregl.Popup({closeButton:false, closeOnClick:false, offset:8, maxWidth:'240px', className:'rpop'}); SITEPOP.on('close',()=>{ SITEPOP._pin=null; }); } if(CITYPOP) CITYPOP.remove(); const sp = SITEPOP, x = siteRows()[n]; if(!x) return; if(!NBDOT || NBDOT._n!==n) nbDot(null); ll = ll || [x.lon, x.lat];
  sp.setMaxWidth('300px'); sp.setLngLat(ll).setHTML(siteCardX(n, ll)).addTo(G); sp._pin = n; const el = sp.getElement(); if(!el) return; el.classList.add('sxpop'); if(!popCty()) POPSTAY=false;
  const ct=el.querySelector('.maplibregl-popup-content'), lim=Math.min(innerHeight,...['#legend','#nav'].map(s=>{ const b=document.querySelector(s); if(!b||!b.offsetParent&&getComputedStyle(b).position!=='fixed') return innerHeight; const q=b.getBoundingClientRect(); return q.height?q.top:innerHeight; }))-8; if(ct){ const tp=Math.max(70,...['#layers','#siteKey'].map(s=>{ const b=document.querySelector(s); if(!b||!b.offsetHeight||getComputedStyle(b).visibility==='hidden') return 0; const q=b.getBoundingClientRect(); return q.bottom>0&&q.bottom<innerHeight/2?q.bottom+8:0; })); ct.style.maxHeight=Math.max(160,lim-tp-14)+'px'; ct.style.overflowY='auto'; }
  if(popCty()||DETK&&detStep()[0]) popPlace(sp); else requestAnimationFrame(()=>{ const r=el.getBoundingClientRect(), vh=innerHeight, vw=innerWidth, top=Math.max(70,...['#layers','#siteKey'].map(s=>{ const b=document.querySelector(s); if(!b||!b.offsetHeight||getComputedStyle(b).visibility==='hidden') return 0; const q=b.getBoundingClientRect(); return q.bottom>0&&q.bottom<innerHeight/2?q.bottom+8:0; })), bot=innerHeight-lim; let dy=0, dx=0; if(r.top<top) dy=r.top-top; else if(r.bottom>vh-bot) dy=Math.min(r.bottom-(vh-bot), r.top-top); if(r.left<8) dx=r.left-8; else if(r.right>vw-8) dx=r.right-(vw-8); if(dx||dy) G.panBy([dx,dy],{duration:300}); });
  nearbyWire(el, siteCardX.nb||[]);
  const bt = el.querySelector('.sxbtn'); if(bt) bt.onclick=e=>{ e.stopPropagation(); const _v=G?{c:G.getCenter(),z:G.getZoom(),b:G.getBearing(),p:G.getPitch()}:null; const _rv=()=>{ if(_v&&G){ G.stop(); G.jumpTo({center:_v.c,zoom:_v.z,bearing:_v.b,pitch:_v.p}); } }; const on = !badgeEarned(ME)[x.k].has(n); setBadge({n, codes:x.codes, cat:x.k==='un'?x.cat:undefined}, on); if(SITES) setSites(SITES); else syncCountryView(); POPSTAY=true; openSitePop(n, ll); _rv(); setTimeout(_rv,0); setTimeout(_rv,350); }; }
function siteOpen(n){ const x = siteRows()[n]; if(!x) return; const go = () => { G.flyTo({center:[x.lon,x.lat], zoom:Math.max(G.getZoom(),4.5), duration:900}); setTimeout(()=>openSitePop(n), 950); };
  const want = x.k==='np' ? 'parks' : 'unesco'; if(SITES!==want){ location.hash = '#/'+want; setTimeout(go, 400); } else go(); }
window.siteOpen = siteOpen; addEventListener('hashchange',()=>{ if(SITEPOP && !/^#\/(unesco|parks)/.test(location.hash)) SITEPOP.remove(); });
function topSitesOf(code){ const off = whcOf(code); if(!off.length) return []; const al = aliasOf(code), p = placesOf(code), byCur = {}; Object.entries(al).forEach(([o,c])=>byCur[c]=o);
  const ord = []; p.site.concat(p.nature).forEach(c=>{ const o = off.includes(c) ? c : byCur[c]; if(o && !ord.includes(o)) ord.push(o); });
  off.filter(o=>!ord.includes(o)).sort((a,b)=>!!PLACE_BADGES[b]-!!PLACE_BADGES[a]).forEach(o=>ord.push(o)); return ord.slice(0,3).map(o=>[o, al[o]]); }
const fmtPop = n => n>=1e9 ? (n/1e9).toFixed(2).replace(/0$/,'')+' billion' : n>=1e6 ? (n/1e6).toFixed(n>=1e8?0:1).replace(/\.0$/,'')+' million' : Math.round(n/1e3)+'K';
function aboutHTML(code){ const c = INFO && INFO.c[code]; if(!c) return ''; const [intro, cap, pop, lang, cur, side] = c, n = whcOf(code).length, tops = topSitesOf(code);
  const fact = (l,v) => v ? `<div class="fact"><small>${l}</small><b>${esc(v)}</b></div>` : '';
  return `<h3 class="lbl">About ${esc(cname(code))}</h3><div class="about"><div class="facts">${fact('Capital',cap)}${fact('Population',pop?fmtPop(pop):'')}${fact('Language',lang)}${fact('Currency',cur)}${n&&counted(code)?`<button type="button" class="fact factgo" id="factUn" aria-label="UNESCO sites: ${n}. See the list"><small>UNESCO sites</small><b>${n}</b>${ico('chev',16,2.6)}</button>`:fact('UNESCO sites',String(n))}${fact('Drives on',side==='L'?'Left':side==='R'?'Right':'')}</div><div class="src">Sources: REST Countries · Wikidata · UNESCO WHC</div></div>`; }
function setSites(kind){
  if(!G || !G.isStyleLoaded || !G.getLayer('cfill')){ if(G) G.once('load',()=>{ SITES=null; setSites(kind); }); SITES=kind; return; }
  const was = SITES; SITES = kind||null;
  if(!SITES) PREVVIEW=null;
  if(SITES==='parks' && was!=='parks'){ PREVVIEW = {center:G.getCenter(), zoom:G.getZoom()}; G.fitBounds([[-124.8,24.4],[-66.9,49.4]], {padding:innerWidth<700?{top:70,bottom:90,left:12,right:12}:{top:80,bottom:80,left:40,right:40}, duration:900}); }
  else if(SITES!=='parks') PREVVIEW=null;
  const col = SITES==='parks' ? TYPES['Parks & nature'].c : TYPES.UNESCO.c;
  if(G.getLayer('sitept')){ G.setPaintProperty('sitept','circle-color',['case',['==',['get','me'],1],col,'#ffffff']); G.setPaintProperty('sitept','circle-stroke-color',['case',['==',['get','me'],1],'#ffffff',col]); }
  if(!G.getSource('sites')){
    G.addSource('sites',{type:'geojson', data:{type:'FeatureCollection',features:[]}});
    G.addLayer({id:'sitept', type:'circle', source:'sites', paint:{'circle-radius':['interpolate',['linear'],['zoom'],0,['case',['==',['get','me'],1],4.5,2.4],5,['case',['==',['get','me'],1],8,5]], 'circle-color':['case',['==',['get','me'],1],col,'#ffffff'], 'circle-stroke-color':['case',['==',['get','me'],1],'#ffffff',col], 'circle-stroke-width':['case',['==',['get','me'],1],1.6,1.2]}});
    const sp = new maplibregl.Popup({closeButton:false, closeOnClick:false, offset:8, maxWidth:'240px', className:'rpop'});
    const card = f => `<div class="rcard spop">${f.ico?`<img class="bico" src="${esc(badgeSrc(f.ico))}" alt="" width="44" height="44" style="flex:none;width:44px;height:44px">`:`<span class="sbadge" style="background:${col}">${symSvg(SITES==='parks'?'National park':'UNESCO',16)}</span>`}<div><b>${esc(SITES==="parks"?ptxt(f.n):f.n)}</b><small><span class="sxfl">${((siteRows()[f.n]||{}).codes||[]).map(c=>flagImg(c,18)).join('')}</span>${esc(f.where)}</small></div></div>`;
    SITEPOP = sp; sp.on('close',()=>{ sp._pin=null; }); document.addEventListener('click', e=>{ if(sp._pin && !e.target.closest('.maplibregl-popup') && !e.target.closest('.maplibregl-canvas')) sp.remove(); });
    G.on('click','sitept', e=>{ const f=e.features[0].properties; e.originalEvent.__site=1; if(POP){ POP.remove(); POP._code=null; } openSitePop(f.n, e.features[0].geometry.coordinates); });
    G.on('mousemove','sitept', e=>{ SITEHOV=1; if(POP){ POP.remove(); POP._code=null; } G.getCanvas().style.cursor='pointer'; if(sp._pin) return; const f=e.features[0].properties; sp.setLngLat(e.features[0].geometry.coordinates).setHTML(card(f)).addTo(G); });
    G.on('click', e=>{ if(!G.queryRenderedFeatures([[e.point.x-6,e.point.y-6],[e.point.x+6,e.point.y+6]],{layers:['sitept']}).length) sp.remove(); });
    G.on('mouseleave','sitept',()=>{ SITEHOV=0; if(matchMedia('(hover: none)').matches) return; G.getCanvas().style.cursor=''; if(!sp._pin) sp.remove(); });
  }
  const FC = SITES ? siteFC(SITES) : null; G.getSource('sites').setData(SITES ? {type:'FeatureCollection', features:FC.features.filter(f=>SITEALL||f.properties.me)} : {type:'FeatureCollection',features:[]});
  if(SITES){ const n=FC.features, me=n.filter(f=>f.properties.me).length; const shown=SITEALL?n.length:me, who=PLAYER&&PLAYER!==ME?esc(dn(user(PLAYER)))+"'s ":''; $('#siteKey').innerHTML=`<div class="skr skr1"><span class="seg sk"><button data-v="0"${SITEALL?'':' class="on"'}>Visited</button><button data-v="1"${SITEALL?' class="on"':''}>All</button></span><a class="skbadge" href="#/badges">${ico('badge',14)}Badges</a></div><div class="skr skr2"><span><i class="on" style="background:${col}"></i>Explored ${me}</span><span><i style="border-color:${col}"></i>Not yet ${n.length-me}</span></div>`;
    $('#siteKey').querySelectorAll('.sk button').forEach(b=>b.onclick=()=>{ SITEALL=b.dataset.v==='1'; setSites(SITES); }); }
  document.body.classList.toggle('sites', !!SITES);
  applyBase(); buildLabels();
}
function setPlayer(uid, fromPop){ closePop(); const np = uid && (fromPop || uid!==PLAYER) ? uid : null; if(!fromPop && np!==PLAYER){ const d=(history.state&&history.state.d)||0; history.pushState({d:d+1, player:np, pe:PEPOCH}, '', location.hash||'#/'); navState.last=d+1; }
  if(H2H && np && !fromPop){ setH2H(null); if(/^#\/compare/.test(location.hash)) history.replaceState({d:(history.state&&history.state.d)||0, player:np, pe:PEPOCH}, '', '#/'); }
  PLAYER = np; bubSoon(); updateBack(); renderLegend(); viewBar(); if(SITES) setSites(SITES); else if(G && G.getLayer && G.getLayer('cfill')) applyBase(); buildLabels(); const m=location.hash.match(/^#\/country\/([A-Z0-9_-]+)/i); if(m) showCountry(m[1]); }
function renderLegend(){
  const lg = $('#legend'); if(!lg) return;
  lg.classList.toggle('filtered', !!PLAYER);
  lg.innerHTML = `<button class="pchip${PLAYER?'':' on'}" data-u="">All</button>` + S.users.slice().sort((a,b)=>(b.id===ME)-(a.id===ME)||dn(a).localeCompare(dn(b))).map(u=>`<button class="pchip${PLAYER===u.id?' on':''}${PLAYER&&PLAYER!==u.id?' dim':''}" data-u="${u.id}">${avOf(u)?`<img class="pav" src="${avSrc(avOf(u))}" style="background:${avBg(u)}" alt="">`:`<i style="background:${u.id===ME?'var(--jeff)':u.color}"></i>`}${esc(dn(u))}</button>`).join('');
  // group name pill sits next to the map gear (not in the All/Me row)
  let gp=$('#gmPill'); if(!gp){ gp=document.createElement('a'); gp.id='gmPill'; gp.className='gmpill'; gp.href='#/groups'; document.body.appendChild(gp); }
  const gOn=GRPS.length>1||!!curG().name; gp.dataset.on=gOn?'1':''; gp.setAttribute('aria-label',noGrp()?'Friend groups':'Friend group: '+curG().name); gp.innerHTML=gOn?`${ico('group',13,2.4)}<span>${noGrp()?'Friend groups':esc(curG().name)}</span>`:''; window.gmPillLay&&gmPillLay();
  lg.querySelectorAll('.pchip').forEach(b=>b.onclick=()=>setPlayer(b.dataset.u||null));
  let card = $('#pcard'); if(!card){ card=document.createElement('div'); card.id='pcard'; document.body.appendChild(card); }
  if(!PLAYER){ card.hidden=true; return; }
  const u = user(PLAYER), cs = allCountries().filter(c=>stats(PLAYER,c)), tot = cs.reduce((a,c)=>a+stats(PLAYER,c).score,0);
  card.hidden=false; card.style.setProperty('--c',u.color);
  card.innerHTML = `<div class="av" style="background:${avBg(u)}">${avIn(u)}</div><div class="pci">${OPEN?(()=>{ const m=stats(PLAYER,OPEN); return `<b>${esc(dn(u))}</b><div class="sub pcpct"><em>${m?f1(m.score)+'%':'–'}</em> ${esc(cname(OPEN))}</div>`; })():`<b>${esc(dn(u))} <em>${Math.round(tot)} pts</em></b><div class="sub">${pl(cs.filter(counted).length,'country','countries')} · #1 in ${SUM.leads[PLAYER].length}</div>`}</div><button aria-label="Show all">✕</button>`;
  card.querySelector('button').onclick=e=>{ e.stopPropagation(); setPlayer(null); };
  card.setAttribute('role','link'); card.title='Open '+dn(u)+'\'s profile'; card.onclick=e=>{ if(e.target.closest('button')) return; location.hash='#/profile/'+u.id; };
  const lt = lg.getBoundingClientRect().top; if(lt>0) card.style.bottom = Math.round(innerHeight - lt + 10)+'px';
}

// ---------- point in polygon (photo scan) ----------
function inRing(pt, ring){ let c=false; for(let i=0,j=ring.length-1;i<ring.length;j=i++){ const [xi,yi]=ring[i],[xj,yj]=ring[j]; if(((yi>pt[1])!==(yj>pt[1])) && pt[0] < (xj-xi)*(pt[1]-yi)/(yj-yi)+xi) c=!c; } return c; }
function countryAt(lat,lng){
  for(const f of FEATURES){ const g=f.geometry, polys = g.type==='Polygon'?[g.coordinates]:g.coordinates;
    for(const p of polys){ if(inRing([lng,lat],p[0]) && !p.slice(1).some(h=>inRing([lng,lat],h))) return codeOf(f); } }
  return null;
}

// ---------- sheet / routing ----------
const sheet = $('#sheet'), body = $('#sheetBody');
let MAP = null;
function openSheet(html, mode){ const st0=(sheet.dataset.h===location.hash&&!sheet.classList.contains('hidden'))?sheet.scrollTop:0; if(MAP){ MAP.remove(); MAP=null; } clearGlobeMarkers(); body.style.removeProperty('--uc'); const keep=sheet.classList.contains('mini') && /country/.test(mode) && sheet.dataset.h===location.hash; body.innerHTML = html; sheet.className = 'sheet '+mode+(keep?' mini':'')+(keep&&sheet.classList.contains('tiny')?' tiny':''); if(sheet.dataset.h!==location.hash||!/onbmapsheet/.test(mode)) obSheet.reset(); sheet.dataset.h=location.hash; sheet.scrollTop = st0; obSheet(); }
// Mobile: country panel grip — tap toggles minimised, drag down minimises, drag up expands.
(function(){ let y0=null, moved=false;
  const ok=e=>innerWidth<600 && sheet.classList.contains('country') && sheet.classList.contains('half') && e.target.closest && e.target.closest('.sheethead') && !e.target.closest('button,a,input,select');
  // three heights: full -> mini -> tiny (just the grip row), so the map can be seen almost whole
  const set=m=>{ sheet.classList.toggle('mini',!!m); sheet.classList.toggle('tiny',m===2); if(m) sheet.scrollTop=0; };
  const lvl=()=>sheet.classList.contains('tiny')?2:sheet.classList.contains('mini')?1:0;
  sheet.addEventListener('pointerdown',e=>{ if(!ok(e)) return; y0=e.clientY; moved=false; });
  sheet.addEventListener('pointermove',e=>{ if(y0==null) return; const d=e.clientY-y0; if(Math.abs(d)>30){ moved=true; const l=lvl(); set(d>0?Math.min(2,l+1):Math.max(0,l-1)); y0=e.clientY; } });
  sheet.addEventListener('pointerup',()=>{ if(y0!=null && !moved) set(lvl()?0:1); y0=null; });
  sheet.addEventListener('pointercancel',()=>{ y0=null; }); })();
// Phones, onboarding (Dec 30, Jeff): the sheet is dragged by its top strip or title. Only the part above Back / Next shrinks or scrolls, so the buttons always stay.
function obSheet(){ const ft=body.querySelector('.onbft'); if(!sheet.classList.contains('onbmapsheet')||!ft) return; const s=document.createElement('div'); s.className='obscroll'; while(body.firstChild!==ft) s.appendChild(body.firstChild); body.insertBefore(s,ft); }
(function(){ let d=null, dragged=0; const grab=sheet.querySelector('.grab'), on=()=>innerWidth<900&&sheet.classList.contains('onbmapsheet');
  const free=()=>{ sheet.style.height=''; sheet.classList.remove('obdrag','oblow','obtall'); }; obSheet.reset=free;
  const lim=()=>{ const s=body.querySelector('.obscroll'), now=sheet.style.height, sc=s.scrollTop, was=sheet.classList.contains('obdrag'), tall=sheet.classList.contains('obtall'); sheet.style.height=''; sheet.classList.remove('obdrag','obtall'); const nat=sheet.offsetHeight; let more=s.scrollHeight-s.clientHeight; { const n0=s.scrollHeight; sheet.classList.add('obtall'); more+=Math.max(0,s.scrollHeight-n0); sheet.classList.toggle('obtall',tall); } /* pulled up, the one row of picks becomes the whole list */ sheet.style.height=now; sheet.classList.toggle('obdrag',was); s.scrollTop=sc; // nat = the height the step opens with
    return {lo:grab.offsetHeight+body.querySelector('.onbft').offsetHeight+16, nat, hi:Math.max(nat,Math.min(innerHeight*.82,nat+more))}; };
  const put=(h,L)=>{ sheet.style.height=Math.round(h)+'px'; sheet.classList.add('obdrag'); sheet.classList.toggle('oblow',h<L.lo+30); sheet.classList.toggle('obtall',h>L.nat+8); };
  sheet.addEventListener('pointerdown',e=>{ if(!on()||d||!e.isPrimary||!e.target.closest('.grab,.pkstep,.obscroll h2,.obscroll .onbmh')||e.target.closest('button,a,input,select')) return; d={id:e.pointerId,y:e.clientY,h:sheet.offsetHeight,L:lim()}; });
  sheet.addEventListener('pointermove',e=>{ if(!d||e.pointerId!==d.id) return; const m=d.y-e.clientY; if(!d.mv){ if(Math.abs(m)<5) return; d.mv=1; try{ sheet.setPointerCapture(e.pointerId); }catch(x){} } put(Math.max(d.L.lo,Math.min(d.L.hi,d.h+m)),d.L); });
  const end=e=>{ if(!d||e.pointerId!==d.id) return; const q=d; d=null; const h=sheet.offsetHeight; if(!q.mv) return; dragged=Date.now();
    if(Math.abs(h-q.L.nat)<20) free(); else if(h<q.L.lo+40) put(q.L.lo,q.L); };
  sheet.addEventListener('pointerup',end); sheet.addEventListener('pointercancel',end);
  // a tap on the strip folds the sheet, another one opens it. On click, not on finger up: by then the tap is over, so it can never land on what the opened sheet puts under the finger
  grab.addEventListener('click',()=>{ if(!on()||Date.now()-dragged<300) return; const L=lim(); if(sheet.offsetHeight<L.nat-8) free(); else put(L.lo,L); });
  sheet.addEventListener('focusin',e=>{ if(on()&&!d&&sheet.classList.contains('obdrag')&&e.target.closest('.obscroll')&&sheet.offsetHeight<lim().nat) free(); }); // typing needs the whole sheet
  addEventListener('resize',()=>{ if(!on()) free(); }); })();
const addScr = h => h[0]==='add' || h[0]==='edit' || (h[0]==='start' && !h[1]); // the plus button's screens
function closeSheet(){ obSheet.reset(); if(MAP){ MAP.remove(); MAP=null; } clearGlobeMarkers(); sheet.className = 'sheet hidden'; }
$('#sheetClose').onclick = () => location.hash = SITES && /^#\/groups/.test(location.hash) ? '#/'+SITES : '#/'; // friend groups opened over the UNESCO / Parks map: back to that map
(()=>{ const sb=document.createElement('button'); sb.id='sheetBack'; sb.className='back'; sb.setAttribute('aria-label','Back'); sb.innerHTML='‹ Back'; sb.onclick=()=>{ if(window.CHAT_BACK&&CHAT_BACK()) return; if(/^#\/recap/.test(location.hash)){ if(((history.state&&history.state.d)||0)>0) history.back(); else location.replace('#/profile'); return; } goBack(); }; { const sh=$('#sheet'), hd=document.createElement('div'); hd.className='sheethead'; sh.insertBefore(hd, sh.firstChild); hd.appendChild(sb); hd.appendChild($('#sheetClose')); }
  const mb=document.createElement('button'); mb.id='mapBack'; mb.className='back'; mb.setAttribute('aria-label','Back'); mb.innerHTML='‹ Back'; mb.onclick=goBack; document.body.appendChild(mb);
  const syncBack=()=>document.body.classList.toggle('incountry', /^#\/country\//.test(location.hash)); addEventListener('hashchange',syncBack); syncBack();
  const ls=document.createElement('div'); ls.id='layers'; ls.innerHTML=`<a href="#/" data-l="">${ico('globe',14,2.2)} Countries</a><a href="#/unesco" data-l="unesco">${ico('temple',14,2.2)} UNESCO</a><a href="#/parks" data-l="parks">${ico('tree',14,2.2)} US National Parks</a>`; document.body.appendChild(ls); })();
function toast(m,ic){ const t=$('#toast'); t.textContent=m; if(ic) t.insertAdjacentHTML('afterbegin',ico(ic,16,2.2)+' '); t.classList.remove('hidden'); clearTimeout(toast.t); toast.t=setTimeout(()=>t.classList.add('hidden'),2200); }
const toastOff=()=>{ clearTimeout(toast.t); $('#toast').classList.add('hidden'); };

function navState(){ const st=history.state; if(!st || st.d==null){ history.replaceState({d:navState.last==null?0:navState.last+1, player:PLAYER, pe:PEPOCH}, '', location.hash||'#/'); } navState.last=history.state.d; updateBack(); }
function updateBack(){ const hh=location.hash.replace(/^#\/?/,''); const root=(!hh||hh==='unesco'||hh==='parks') && !(typeof H2H!=='undefined'&&H2H); document.body.classList.toggle('canback', !root); }
function goBack(){ if(((history.state&&history.state.d)||0)>0) history.back(); else location.hash='#/'; }
// Dec 30 (Jeff): Back returns to the same spot in whatever list opened the page (Back button or the phone's own gesture). Each history entry remembers its scroll, open rows and the row that was tapped;
// if that row has moved since, the list scrolls to where it is now. X and fresh visits still open at the top.
const VIEWS={}; let POPPED=null, BACKTO=null, VCLK=null; sheet.addEventListener('click',e=>{ VCLK=e.target; },true);
const hdec=h=>{ try{ return decodeURIComponent(h||''); }catch(e){ return h||''; } };
function rowsFor(h){ const t=hdec(h), P=/^#\/place\/([^/]+)\/(.+)$/.exec(t); return [...body.querySelectorAll('a[href],[onclick],.trrow')].filter(e=>e.getClientRects().length&&(e.classList.contains('trrow')?!!P&&(e.dataset.id?e.dataset.id===P[1]+'|'+P[2]:e.dataset.c===P[1]&&e.dataset.n===P[2]):e.hasAttribute('href')?hdec(e.getAttribute('href'))===t:e.getAttribute('onclick').includes("'"+t+"'"))); }
function snapView(){ const d=navState.last, h=sheet.dataset.h, to=location.hash; if(d==null||!h||h===to||sheet.classList.contains('hidden')) return;
  const R=rowsFor(to), i=VCLK?R.findIndex(e=>e.contains(VCLK)):-1; VCLK=null;
  VIEWS[d]={h, st:sheet.scrollTop, bt:body.scrollTop, to, i, off:i<0?0:R[i].getBoundingClientRect().top-sheet.getBoundingClientRect().top, sort:LBSORT, det:[...body.querySelectorAll('details')].map(x=>x.open), lb:[...body.querySelectorAll('.lbrow.open')].map(x=>x.dataset.u), q:[...body.querySelectorAll('input[type=search]')].map(x=>x.value)}; }
function viewBack(){ const V=BACKTO; BACKTO=null; if(!V||V.h!==location.hash||sheet.classList.contains('hidden')) return;
  const D=body.querySelectorAll('details'), Q=body.querySelectorAll('input[type=search]'); if(D.length===V.det.length) D.forEach((x,k)=>{ if(x.open!==V.det[k]) x.open=V.det[k]; });
  V.lb.forEach(u=>{ const c=body.querySelector('.lbrow[data-u="'+u+'"]'), x=c&&c.querySelector('.lbx'); if(x){ c.classList.add('open'); x.hidden=false; } });
  if(Q.length===V.q.length) Q.forEach((x,k)=>{ if(x.value!==V.q[k]){ x.value=V.q[k]; x.dispatchEvent(new Event('input',{bubbles:true})); } });
  let live=true; const EV=['wheel','touchstart','pointerdown','keydown'], stop=()=>{ live=false; EV.forEach(k=>removeEventListener(k,stop,true)); }; EV.forEach(k=>addEventListener(k,stop,{capture:true,passive:true}));
  const go=()=>{ if(!live||location.hash!==V.h) return; sheet.scrollTop=V.st; body.scrollTop=V.bt; if(V.i<0) return; const R=rowsFor(V.to), r=R[V.i]||R[0]; if(!r) return; const m=r.getBoundingClientRect().top-sheet.getBoundingClientRect().top-V.off; if(Math.abs(m)>1) (body.scrollHeight>body.clientHeight+1&&/auto|scroll/.test(getComputedStyle(body).overflowY)?body:sheet).scrollTop+=m; };
  go(); requestAnimationFrame(go); [80,250,600].forEach(ms=>setTimeout(go,ms)); setTimeout(stop,650); }
addEventListener('popstate', e=>{ const st=e.state; snapView(); POPPED=location.hash; { const V=st&&st.d!=null?VIEWS[st.d]:null; BACKTO=V&&V.h===location.hash?V:null; } if(st && st.d!=null){ navState.last=st.d; const pl=(st.pe||0)===PEPOCH?(st.player||null):null; if(pl!==PLAYER) setPlayer(pl, true); updateBack(); } });
window.MK={GMAX,get INFO(){return INFO},firstVisit:uid=>firstVisit(uid),sgroups:(c)=>siteGroupItems(c,new Set()),ptype:(c,n)=>typeOf(c,n),isWhc:(c,n)=>{ const a=aliasOf(c); return whcOf(c).includes(n)||Object.keys(a).some(o=>a[o]===n); },get S(){return S},get ALLU(){return ALLU},ME,user,avIn,avBg,dn,esc,cname,flagImg,circFlag:c=>circFlag(c),placeFlag:(c,n)=>(n&&terrFlagImg(c,n))||circFlag(c),isTerr:(c,n)=>isTerrPlace(c,n),art:(c,n)=>rateArt(c,n),banner:c=>bannerUrl(c),openSheet,closeSheet:()=>closeSheet(),toast,ico,stats,allCountries,curG,gMembers,noGrp,setGrp,newGroup,get GRPS(){return GRPS},counted,body:()=>body,continentOf,cityToggle:(c,n,on)=>cityToggle(c,n,on),hasMine:(c,n)=>hasPlace(c,myPlaces(c),n),hasUser:(c,n,uid)=>{ if(hasPlace(c,myPlaces(c,uid),n)) return true; try{ const E=badgeEarned(uid); return !!((E.un&&E.un.has(n))||(E.np&&E.np.has(n))); }catch(e){ return false; } },get WISH(){return WISH},setWish:w=>{WISH=w;saveWish();}};
function route(){ if(POPPED!==location.hash){ snapView(); BACKTO=null; } POPPED=null;
  onbLabels(false); const olV=olStep()&&route.ol&&G?olView():null; if(route.ol&&!olStep()) olLeave(!!CELF); if(route.ol===false&&olStep()&&G&&olWide()&&PROJ!=='globe') olLeave.v={c:G.getCenter(), z:G.getZoom()}; route.ol=olStep();
  const h = location.hash.replace(/^#\/?/,'').split('/');
  const hasTrip=S.trips.some(t=>t.user===ME && !t.bornSpan && !t.outL), onbing=!localStorage.getItem('atlas.onb') && !hasTrip && !localStorage.getItem('atlas.tourSeen');
  if(hasTrip && h[0]!=='start' && !localStorage.getItem('atlas.onb')) localStorage.setItem('atlas.onb','1'); // has a map already: deleting every country later must not restart onboarding
  document.body.classList.toggle('onbing', onbing && h[0]==='start');
  if(onbing && h[0]!=='start'){ location.replace('#/start'); return; }
  document.querySelectorAll('#nav a').forEach(a=>a.classList.toggle('on', a.dataset.r === (['unesco','parks'].includes(h[0])?'home':(h[0]||'home')) )); // UNESCO / Parks are map layers: keep Map highlighted
  if(h[0]!=='start' || (olWide() && /^(color|avatar)$/.test(h[1]||''))) olMapOff(); // any step or screen without the onboarding map drops its layout, incl. Back to avatar
  closeMenu();
  if(window.MKROUTE && (navState(h), document.body.classList.remove('sheetroot','lbsheet'), window.MKROUTE(h))) return; // social routes (#/place, #/friend…) need a history depth too, or Back jumps to the world map
  if(H2H && h[0]!=='compare' && !(h[0]==='country')) setH2H(null);
  if(LBRET && !['compare','country','leaderboard'].includes(h[0])) LBRET=null;
  navState(h); document.querySelectorAll('#layers a').forEach(a=>a.classList.toggle('on', a.dataset.l===(['unesco','parks'].includes(h[0])?h[0]:'')));
  { const D=/^#\/start\/[lv]d\/(.+)/.exec(location.hash); document.body.classList.toggle('detmap', !!D&&!pkTerr(decodeURIComponent(D[1]))); }
  document.body.classList.toggle('incountry', h[0]==='country' && !!h[1]); mobileWorld(!(h[0]==='country' && h[1]), !!SITES && !['unesco','parks','badges','groups'].includes(h[0]), (route.wasC && !(h[0]==='country' && h[1])) || (h[0]==='unesco' && WORLDMODE) || route.wasA || (!!route.seen && addScr(h))); route.wasA=addScr(h); route.seen=1; /* the plus never moves the map (Dec 30, Jeff); turning the UNESCO layer on never moves the map (Dec 30, Jeff) */ route.wasC = h[0]==='country' && !!h[1]; if(SITES && h[0]!=='unesco' && h[0]!=='parks' && h[0]!=='badges' && h[0]!=='groups'){ SITEALL=false; setSites(null); }
  document.body.classList.toggle('sheetroot', h[0]==='passport' || (h[0]==='profile' && (!h[1]||h[1]===ME)));
  TOPEN = h[0]==='country' && h[1] && h[2]==='t' ? h[1] : null;
  { const D=/^#\/start\/[lv]d\/(.+)/.exec(location.hash), k=D?decodeURIComponent(D[1]):''; setOpen(h[0]==='country' && h[1] && !TOPEN ? h[1] : k && !pkTerr(k) && BYCODE[k] ? k : null); } // Finalize opens the country the way a tap on it does, so both draw the same map
  FORMC=''; document.body.classList.remove('formmap');
  hideCelebrate(); // Dec 28: before the country return, or 'Open <country>' on the new-flag popup left the overlay covering the sheet
  const cel=CELF; CELF='';
  if(TOPEN){ showTerr(h[1], decodeURIComponent(h.slice(3).join('/'))); if(cel) showCelebrate(pkCode(cel),cel); return; }
  if(h[0]==='country' && h[1]){ showCountry(h[1]); if(cel) showCelebrate(pkCode(cel),cel); return; }
  if(h[0]==='new' && h[1]) { if(h[2]==='done') return location.replace('#/'); closeSheet(); return showCelebrate(h[1]); }
  if(h[0]==='badges'){ if(SITES==='unesco'||SITES==='parks'){ const t=SITES==='parks'?'np':'un'; if(t!==badgeTab){ badgeTab=t; badgeMore=0; badgeQ=''; } } return showBadges(); }
  if(h[0]==='unesco' || h[0]==='parks'){ closeSheet(); return setSites(h[0]); }
  if(h[0]==='passport') return showPassport();
  document.body.classList.toggle('lbsheet', h[0]==='leaderboard');
  if(h[0]==='leaderboard'){ LBSORT=BACKTO?BACKTO.sort:'vis'; return showLeaderboard(); }
  if(h[0]==='whatsnew') return window.ATLAS_PUSH?ATLAS_PUSH.show():location.replace('#/');
  if(h[0]==='rate' && h[1]){ let n=''; try{ n=decodeURIComponent(h.slice(2).join('/')); }catch(e){} return rateOne(h[1],n); } // from a reminder: that place's card, over To rate
  if(h[0]==='chat' && h[1]){ if(!GRPS.some(g=>g.id===h[1])){ location.replace('#/leaderboard'); return; } if(h[1]!==GACT){ GACT=h[1]; saveG(); applyGroup(); if(PLAYER && !user(PLAYER)) PLAYER=null; refresh(); renderLegend(); } history.replaceState(history.state,'','#/chat'); h.length=1; } // that group's chat: from the inbox, the switcher, or a notification
  if(h[0]==='chats') return window.showInbox(()=>openSheet('', 'full'));
  if(h[0]==='chat' && !window.CHAT_CAN()){ location.replace('#/leaderboard'); return; }
  if(h[0]==='chat') return window.showChat(()=>openSheet('', 'full'));
  if(h[0]==='groups') return showGroups();
  if(h[0]==='wishlist') return showWishlist();
  if((h[0]==='add'||h[0]==='edit') && RO()) setPlayer(null, true);
  if(h[0]!=='start'){ olMapOff(); if(PICK) endPick(); } // leaving onboarding always restores the normal map
  if(h[0]==='start'){ showStart(h[1]); if(DETK&&/^(ld|vd)$/.test(h[1]||'')) detShow(DETK); else if(olStep()) olPlace(olV); return; }
  if(h[0]==='add'){ EDIT=null; return h[1] && BYCODE[normCode(h[1])] ? countryEdit(normCode(h[1])) : showAdd(); }
  if(h[0]==='edit'){ const t=S.trips.find(x=>x.id===h[1]); if(!t){ location.replace('#/'); return; } EDIT=null; return countryEdit(t.country); }
  if(h[0]==='compare'){ let oid=h[1]; if(!user(oid)||oid===ME){ const f=S.users.find(u=>u.id!==ME); oid=f&&f.id; } if(PLAYER){ PLAYER=null; renderLegend(); } closeSheet(); setH2H(oid); return; }
  if(h[0]==='share') return showShare();
  if(h[0]==='recap') return showRecap(h[1]);
  if(h[0]==='torate'){ if(!BACKTO&&(sheet.dataset.h!==location.hash||sheet.classList.contains('hidden'))){ RTWANT='todo'; RTSIDE=''; } return showToRate(); }
  if(h[0]==='settings') return showSettings();
  if(h[0]==='feedback') return showFeedback();
  if(h[0]==='privacy') return showPrivacy();
  if(h[0]==='deleteaccount') return showDeleteAccount();
  if(h[0]==='editprofile') return showEditProfile();
  if(h[0]==='lived') return showLived();
  if(h[0]==='profile') return showProfile(h[1]||ME);
  closeSheet();
}

function h2hHTML(code){ const b=board(code);
  return b.length ? `<h3 class="lbl">Head to head</h3>` + b.map((s,i)=>breakdownCard(s,i,b[0].score)).join('') : `<h3 class="lbl">Head to head</h3><div class="card sub">Nobody has explored this one yet. Be the first.</div>`; }
function redrawH2H(root, code){ const h=root.querySelector('#h2h'); if(!h) return; const open=[...h.querySelectorAll('details.bdx')].map(d=>d.open); h.innerHTML=h2hHTML(code); h.querySelectorAll('details.bdx').forEach((d,i)=>{ if(open[i]) d.open=true; }); }
// Pin popup badge: the place's own badge image, falling back to the type icon circle.
function pinBadge(code,n,t,c){ const fb=`<span class="sbadge" style="background:${c}">${symSvg(t,16)}</span>`, st=`flex:none;width:44px;height:44px;border-radius:50%;object-fit:cover`;
  if(t==='City'){ const f=cityFile(code,n); if(f) return `<img class="bico" src="assets/citybadges/${esc(f)}" alt="" width="44" height="44" style="${st}" onerror="this.style.visibility='hidden'">`; const pb=(window.PLACE_BADGES||{})[n]; if(pb) return `<img class="bico" src="${esc(badgeSrc(pb))}" alt="" width="44" height="44" style="${st}">`; return fb; }
  let r=null; try{ r=(siteRows()||{})[n]; }catch(e){} const ic=(r&&r.ico)||(window.PLACE_BADGES||{})[n]; if(ic) return `<img class="bico" src="${esc(badgeSrc(ic))}" alt="" width="44" height="44" style="${st}">`; const ra=rateArt(code,n); return ra.startsWith('data:')?fb:`<img class="bico" src="${esc(ra)}" alt="" width="44" height="44" style="${st}">`; } // a park listed under a short name (Teide, Komodo) uses the badge of its full name, as the lists do
const cityImg = (code,n) => { const f=cityFile(code,n); return f?`<img class="cimg" src="assets/citybadges/${esc(f)}" alt="" loading="lazy" width="22" height="22" style="width:22px;height:22px;vertical-align:middle;margin-right:4px;border-radius:50%" onerror="this.remove()">`:''; };
const cityN = code => (window.CITYN||{})[code] || 10;
const topCities = code => { const R=(window.CITYRANK||{})[code], T=top100(code); if(!R) return T.slice(0,cityN(code)); const m=new Map(T.map(c=>[c[0],c])); return R.map(n=>m.get(n)||[n]).slice(0,cityN(code)); };
const cityTotal = code => cityN(code);
function breakdownCard(s, rank, leaderScore){
  const u = user(s.uid), lead = rank===0;
  return `<div class="card" style="border-color:${lead?u.color:'transparent'};${s.uid===ME?'background:'+mix(u.color,.93):''}">
    <div class="row"><div class="av" style="background:${avBg(u)}">${avIn(u)}</div>
      <div><b>${esc(dn(u))}</b>${lead?` <span class="crown" style="background:${u.color};margin-left:8px">${ico('crown',12,2.4)} Top explorer</span>`:`<div class="sub">${pct(leaderScore-s.score)} behind</div>`}</div>
      <div class="score">${pct(s.score)}</div></div>
    <div class="bar"><b style="width:${s.score}%;background:${u.color}"></b></div>
    <details class="bdx"><summary>Score breakdown</summary><div class="bd">
      <span>Cities · ${(T=>s.seenCity.filter(x=>T.has(x)).length)(new Set(topCities(s.code).map(c=>c[0])))} of ${cityTotal(s.code)}</span><span>${f1(s.parts.cities)} pts</span>
      <span>Sites · ${s.seenSite.length+s.seenNat.length} of ${s.siteCount}</span><span>${f1(s.parts.sites+(s.parkTotal||s.parks?0:s.parts.parks||0))} pts</span>
      ${s.parkTotal||s.parks?`<span>Parks · ${s.parks} of ${s.parkTotal||s.parks}</span><span>${f1(s.parts.parks||0)} pts</span>`:''}
      <span>Time · ${s.livedMo?'lived '+livedLabel(s.livedMo)+(s.weeks?' + ':''):''}${s.bornOnly?'born here':(s.weeks||!s.livedMo?durTxt(s.weeks):'')+(s.parts.born?' · born here':'')}</span><span>${f1(s.parts.depth+s.parts.lived+(s.parts.born||0))} pts</span>
      <span>Visits · ${s.trips}</span><span>${f1(s.parts.freq)} pts</span></div></details></div>`;
}
const TNAMES = {FRA:'French Guiana, Réunion, Martinique, Guadeloupe, Mayotte, New Caledonia, French Polynesia and other overseas France', USA:'Puerto Rico, Guam, the US Virgin Islands and other US territories', GBR:'Gibraltar, the Falklands, Bermuda, the Cayman Islands and other British territories', NLD:'Aruba, Curaçao, Sint Maarten and the Caribbean Netherlands', DNK:'the Faroe Islands', NOR:'Svalbard', AUS:'Norfolk, Christmas and Cocos Islands', NZL:'the Cook Islands, Niue and Tokelau', CHN:'Hong Kong and Macau', FIN:'the Åland Islands'};
const terrNames = c => TNAMES[c]||'';
function heroInfo(code){
  const b = board(code), mine = b.find(x=>x.uid===ME), L = b[0] && user(b[0].uid);
  return `<div class="info"><div class="fwrow">${flagRect(code,48)}</div><div class="nrow"><h2>${esc(cname(code))}</h2>${L?b.length?(()=>{ const o=b.map(x=>user(x.uid)).filter(Boolean); return `<span class="lead cont shav">${o.slice(0,5).map(u=>`<span class="lav" data-tip="${esc(dn(u))}" style="background:${avBg(u)}">${avOf(u)?`<img src="${avSrc(avOf(u))}" alt="">`:esc(u.name[0])}</span>`).join('')}${o.length>5?`<span class="lav lmore">+${o.length-5}</span>`:''}</span>`; })():'':''}</div>${NOCOUNT.has(code)?`<div class="terrtag">${code==='ATA'?'Continent':'Disputed territory'}</div>`:''}
    <div class="prow">${mine&&mine.bornOnly?`<span class="lead lived">${ico('pin',13,2.2)} Born here</span>`:''}${mine&&mine.livedMo?`<span class="lead lived">${ico('pin',13,2.2)} Lived here · ${livedLabel(mine.livedMo)}</span>`:''}${(()=>{ if(!mine) return ''; const sc=S.users.map(u=>{ const s=stats(u.id,code); return s?s.score:0; }), pc=Math.ceil(100*(1+sc.filter(n=>n>mine.score).length)/sc.length); return pc<=25?`<span class="lead toppill">${ico('crown',13,2.4)} Top ${pc}% of Atlas users</span>`:''; })()}${L?`<span class="lgrp"><span class="lead most"><span class="lav" data-tip="${esc(dn(L))}" style="background:${avBg(L)}">${avOf(L)?`<img src="${avSrc(avOf(L))}" alt="">`:esc(L.name[0])}</span>${ico('crown',13,2.4)} ${b[0].uid===ME?'You lead':esc(L.name)+' leads'} · ${pct(b[0].score)}</span></span>`:`<span class="lead"><i style="background:#ddd"></i>Not yet explored</span>`}</div></div>`;
}
// Stats row, always the same three: score, visits (never lived time), total time (visits plus lived). Units sit beside the numbers. The ? explains each one.
const STIPS={star:['your score','How much of this country has been explored, from 0 to 100%. It is mostly the cities, UNESCO sites, and nature seen, plus a little for time spent, repeat visits, and living or being born there.'],
  plane:['visits','Number of visits. Time lived there is not included.'], globe:['total time','Rounded total of all time spent living in and visiting this country.']};
function statRow(m, scoreLbl){ const tile=(ic,v,l)=>`<div class="tile"><button type="button" class="tq" data-tip="${esc(STIPS[ic][1])}" aria-label="About ${STIPS[ic][0].replace('your ','the ')}" aria-describedby="atip">?</button><div class="ic">${ico(ic,18)}</div><b>${v}</b><small>${l}</small></div>`, d=tlDur(m?m.weeks+m.livedMo*30.44/7:0), n=m?m.trips:0;
  return `<div class="tiles tstat">${tile('star', m?f1(m.score)+'%':'–', scoreLbl)}${tile('plane', n, n===1?'Visit':'Visits')}${tile('globe', d.v+(d.l?` <i class="tu">${d.l}</i>`:''), 'Total time spent')}</div>`; }
// The place filter over a country's map: the country page and the Finalize steps draw the same one.
function cmapKeyDraw(){
  let ck=document.getElementById('cmapKey'); if(!ck){ ck=document.createElement('div'); ck.id='cmapKey'; document.body.appendChild(ck); }
  ck.innerHTML=`<div class="fchips" id="fchips">${Object.entries(TYPES).map(([t,v])=>`<button class="fchip" data-t="${t}" style="--c:${v.c}"><span class="tsym" style="background:${v.c}">${symSvg(t,12)}</span>${t==='Parks & nature'?'<span class="lgl">National parks &amp; nature</span><span class="lgs">Parks &amp; nature</span>':t}</button>`).join('')}<button class="fchip fall" data-t="all" style="--c:#3a3f4b"><span class="tsym" style="background:#3a3f4b">◎</span>Show all</button></div>`;
}
function showCountry(code){
  const nc = normCode(code); if(nc!==code && BYCODE[nc]){ location.replace('#/country/'+nc); return; }
  if(code==='SAH') return showTerr(code, cname(code), true);
  const b = board(code), p = placesOf(code), mine = b.find(x=>x.uid===ME), L = b[0] && user(b[0].uid), V = user(ME), vn = ME===ME?'me':esc(dn(V)), vr = b.findIndex(x=>x.uid===ME)+1;
  
  const myTrips = S.trips.filter(t=>t.user===ME && t.country===code);
  const tile = (ic,v,l) => `<div class="tile"><div class="ic">${ico(ic,18)}</div><b>${v}</b><small>${l}</small></div>`;
  let html = `<div class="chero">${banner(code)}<a class="visbtn" href="#/add/${code}">${ico(hasRec(ME,code)?'pen':'plus',15,2.6)}<span>${hasRec(ME,code)?'Edit visits':'Add visits'}</span></a>${false?'':`<button class="wishstar${WISH.includes(code)?' on':''}" id="wishBtn" aria-label="${WISH.includes(code)?'On wishlist':'Add to wishlist'}" aria-pressed="${WISH.includes(code)}">${ico('star',18,2.4)}</button>`}${heroInfo(code)}</div>`;
  { const sc=S.users.map(u=>{ const s=stats(u.id,code); return s?s.score:0; }), my=mine?mine.score:0, pc=Math.ceil(100*(1+sc.filter(n=>n>my).length)/sc.length);
    }
  html += statRow(mine, ME===ME?'Your score':esc(dn(V))+"'s score");
  if(SPECIAL[code] && code!=="DNK") html += `<div class="tnote">${ico('globe',15,2.2)}<span>${esc(SPECIAL[code])}</span></div>`;
  html += aboutHTML(code);
  if(counted(code)) html += `<h3 class="lbl">Where you've been</h3>${placeCards(code, myPlaces(code))}${extraMenus(code)}`;

  if(ME===ME && !false) html += timeEditHTML(code);
  html += `<div id="h2h">${h2hHTML(code)}</div>`;
  openSheet(html, innerWidth<900?'half country':'full country');
  body.style.setProperty('--uc', V.color);
  const oldLeg=document.getElementById('cmapLeg'); if(oldLeg) oldLeg.remove(); // bottom legend removed
  cmapKeyDraw();
  body.querySelectorAll('.about .top3').forEach(b=>b.onclick=()=>siteOpen(b.dataset.n));
  const fu=$('#factUn'); if(fu) fu.onclick=()=>{ const g=body.querySelector('.pgrp[data-g="UNESCO"]'); if(!g) return; g.open=true; g.querySelector('summary').focus({preventScroll:true}); g.scrollIntoView({block:'start',behavior:'smooth'}); }; // the count opens the list it counts
  const wb=$('#wishBtn'); if(wb) wb.onclick=()=>{ const on=!WISH.includes(code); WISH = on ? WISH.concat(code) : WISH.filter(x=>x!==code); saveWish(); wb.classList.toggle('on',on); wb.setAttribute('aria-pressed',on); wb.setAttribute('aria-label',on?'On wishlist':'Add to wishlist'); toast(on?cname(code)+' added to your wishlist':'Removed from wishlist'); };
  if(ME===ME && !false) bindTimeEdit(body, code);
  if(!false){ bindPlaceCards(body, code); bindExtra(body, code); } loadCities(code).then(()=>{ if(location.hash==='#/country/'+code) { redrawCityGroup(body, code); redrawH2H(body, code); CMAP_DRAW && CMAP_DRAW(); } });
  drawCountryMap(code);
}
// ---------- inline Lived / Trips editor in the country panel ----------
// Lived = check + months/years. Trips = count + how long each. Same record shape as before (one lived record, N trip records),
// so stats()/SCORE3 read it unchanged. Untouched data is never rewritten; places stay on the trip records they were saved on.
let TRIP_ORDER=null; // {code, ids}: row order frozen during an inline edit re-render; sorted by date otherwise
function timeState(code){ const mine=S.trips.filter(t=>t.user===ME&&t.country===code).sort((a,b)=>String(a.start).localeCompare(String(b.start))), lv=mine.reduce((a,t)=>a+(+t.lived||0),0), trs=mine.filter(t=>!t.lived);
  if(TRIP_ORDER&&TRIP_ORDER.code===code){ const o=TRIP_ORDER.ids, ix=t=>{ const i=o.indexOf(t.id); return i<0?1e9:i; }; trs.sort((a,b)=>ix(a)-ix(b)); } // keep on-screen order while editing
  const rows=trs.map(t=>{ const nu=tripNU(+t.weeks||1/7); return {id:t.id, n:nu.n, u:nu.u, w0:+t.weeks||0, y:t.year||(t.start?+String(t.start).slice(0,4):'')}; });
  const lr=mine.find(t=>t.lived), ly=lr?(lr.year||(lr.start?+String(lr.start).slice(0,4):'')):'', lm=lr?+lr.lived:0;
  return {lvOn:lv>0, yrs:Math.floor(lm/12), mos:lm%12, cur:!!(lr&&lr.current), ly, rows}; }
const s2sel=(cls,l,v,n)=>`<select class="pku ${cls}">${l.map(([k,t])=>`<option value="${k}"${k===v?' selected':''}>${+n===1?t.replace(/s$/,''):t}</option>`).join('')}</select>`;
const s2one=root=>root.querySelectorAll('.trow,.lvrow').forEach(r=>{ const n=r.querySelector('.trv,.lvn'), sel=r.querySelector('.pku'); if(n&&sel) [...sel.options].forEach(o=>{ const t=o.textContent.replace(/s$/,''); o.textContent=+n.value===1?t:t+'s'; }); });
const tripRowHTML=(r,i)=>`<div class="trow" data-id="${esc(r.id||'')}"><span class="tnum">${i+1}</span><input type="number" class="pkn trv" min="1" step="1" value="${r.n}" inputmode="numeric" aria-label="Trip length">${s2sel('tru',TRU,r.u,r.n)}<input type="number" class="pkn try" min="1900" max="2100" placeholder="Year" value="${r.y||''}" inputmode="numeric" aria-label="Year (optional)"><button type="button" class="trx" aria-label="Remove trip">×</button></div>`;
// Unit dropdowns read singular for 1 (1 day, 1 week, 1 month, 1 year) wherever a number input is followed by its unit select.
const unitPlu = n => { let sel=n&&n.nextElementSibling; if(sel&&sel.tagName!=='SELECT'&&sel.classList.contains('adw')) sel=sel.querySelector('select'); if(!sel||sel.tagName!=='SELECT'||!/^(d|w|m|y)$/.test(sel.options[0]&&sel.options[0].value)) return; const one=+n.value===1; let ch=0; [...sel.options].forEach(o=>{ const t=o.textContent.replace(/s$/,''); const v=one?t:t+'s'; if(o.textContent!==v){ o.textContent=v; ch=1; } }); if(ch) sel.selectedIndex=sel.selectedIndex; };
const unitPluAll = () => document.querySelectorAll('input[type=number]').forEach(unitPlu);
document.addEventListener('input', e=>unitPlu(e.target), true); document.addEventListener('change', ()=>requestAnimationFrame(unitPluAll), true);
{ let q=0; new MutationObserver(()=>{ if(!q){ q=1; requestAnimationFrame(()=>{ q=0; unitPluAll(); }); } }).observe(document.body,{childList:true,subtree:true}); }
const keepScroll = top => { const set=()=>{ sheet.scrollTop=top; }; set(); requestAnimationFrame(set); [80,250,600].forEach(ms=>setTimeout(set,ms)); };
function timeEditHTML(code){ return hasRec(ME,code) ? `<div class="tlpanel"><button type="button" class="tlunv" onclick="atlasUnvisit('${code}')">${ico('x',17,2.6)}<span>Remove ${esc(cname(code))} from my atlas</span></button></div>` : ''; } // Add / Edit visits sits on the picture at the top (Dec 30, Jeff)
// Dec 28: undo a country visit: clears my trips, lived time and saved sites there, so its flag leaves my atlas
window.atlasUnvisit = code => { if(RO() || !hasRec(ME,code)) return; const bn=bornIn(ME,code); if(!confirm(`Remove ${cname(code)} from your atlas?\n\nThis deletes your visits, lived time, and saved places there, ${bn?'but its flag stays because you were born there':'and its flag leaves your atlas'}.`)) return;
  S.trips = S.trips.filter(t=>!(t.user===ME && t.country===code)); if(S.extra) Object.keys(S.extra).forEach(k=>{ if(k.startsWith(code+'|')) delete S.extra[k]; });
  save(); refresh(); toast(bn?`${cname(code)} stays as your birth country`:`${cname(code)} removed from your atlas`); if(location.hash==='#/country/'+code) showCountry(code); else location.hash='#/country/'+code; };
function timeEditHTMLOld(code){ const P=timeState(code), LV=counted(code)&&P.lvOn, CUR=LV&&P.cur;
  return `<h3 class="lbl">${!counted(code)?'When you went':'Lived here'.replace(/^/,LV?'':'@@').replace('@@Lived here','Trips')}</h3><div class="card tedit tedtrips"><div class="trows">${LV?livedRowHTML(P):''}${LV?'':P.rows.map(tripRowHTML).join('')}</div>${LV?`<div class="sub lvnote">You ${CUR?'live':'lived'} here, so there are no trips to log. Your time here is the total, including every visit since. Just tap places below as visited.</div>`:`<div class="traddrow"><button type="button" class="chip tradd">+ Add trip</button>${code!=='ATA'&&!LV?'<button type="button" class="chip lvadd">'+ico('house',14,2.2)+' I lived here</button>':''}</div>`}</div>`; }
const livedRowHTML=P=>`<div class="lvrow" title="Lived here"><span class="tnum lvic">${ico('house',13,2.2)}</span><input type="number" class="pkn lvn" min="0" max="99" value="${P.yrs}" inputmode="numeric" aria-label="Years lived"><span class="lvu2">y</span><input type="number" class="pkn lvm" min="0" max="11" value="${P.mos}" inputmode="numeric" aria-label="Months lived"><span class="lvu2">m</span><input type="number" class="pkn lvy" min="1900" max="2100" placeholder="From" value="${P.ly||''}" inputmode="numeric" aria-label="Year you moved there (optional)"><button type="button" class="trx lvx" aria-label="Remove lived here">×</button></div><label class="lvcur"><input type="checkbox" class="lvc"${P.cur?' checked':''}> I live here now</label>`;
function bindTimeEdit(root, code){ let tmr=0; const q=s=>root.querySelector(s); if(!q('.tedit')) return; const pq=s=>root.querySelector('.lvrow '+s)||{};
  const apply = (quiet) => { clearTimeout(tmr); tmr=0; const P0=timeState(code), lvOn=!!q('.lvrow');
    const ly=Math.round(+pq('.lvy').value||0), cq=root.querySelector('.lvc'), P={lvOn, yrs:Math.max(0,Math.round(+pq('.lvn').value||0)), mos:Math.max(0,Math.min(11,Math.round(+pq('.lvm').value||0))), cur:!!(cq&&cq.checked), ly:ly>=1900&&ly<=2100?ly:''};
    const rows=[...root.querySelectorAll('.trow')].map(r=>{ const n=Math.max(1,Math.round(+r.querySelector('.trv').value||1)), u=r.querySelector('.tru').value, y=Math.round(+r.querySelector('.try').value||0), old=S.trips.find(t=>t.id===r.dataset.id), nu=old&&tripNU(+old.weeks||1/7); return {id:r.dataset.id, w:nu&&nu.n===n&&nu.u===u?old.weeks:tripW(n,u), y:y>=1900&&y<=2100?y:0}; });
    if(!P.lvOn && !rows.length){ const top=sheet.scrollTop, mine0=S.trips.filter(t=>t.user===ME&&t.country===code), pl0=[...new Set(mine0.flatMap(t=>t.places||[]))];
      if(mine0.length){ S.trips=S.trips.filter(t=>!(t.user===ME&&t.country===code)); if(P0.lvOn&&pl0.length){ const k=mine0[0]; const r={...k,id:k.id+'v',weeks:1,places:pl0}; delete r.lived; S.trips.push(r); } save(); refresh(); } // removing the last trip removes it for real (was a no-op when nothing was lived)
      if(!quiet){ showCountry(code); keepScroll(top); } return; }
    const mine=S.trips.filter(t=>t.user===ME&&t.country===code).sort((a,b)=>String(a.start).localeCompare(String(b.start))), before=board(code)[0];
    const start=mine.length?mine[0].start:new Date().toISOString().slice(0,10), yr=mine.length&&mine[0].year, id='c'+Date.now().toString(36);
    let lvRecs=mine.filter(t=>t.lived);
    if(P.lvOn!==P0.lvOn || (P.lvOn && (P.yrs!==P0.yrs||P.mos!==P0.mos||P.cur!==P0.cur||String(P.ly)!==String(P0.ly)))){ const mo=Math.max(LIVED_MIN,P.yrs*12+P.mos);
      if(P.lvOn){ const keep=lvRecs[0]; let r=keep?{...keep,lived:mo}:{id:id+'l',user:ME,country:code,start,...(yr?{year:yr}:{}),weeks:0,lived:mo,places:[]}; if(P.cur) r.current=1; else delete r.current;
        if(P.ly){ if(String(r.start).slice(0,4)!==String(P.ly)) r.start=P.ly+'-01-01'; r.year=P.ly; } else if(keep&&P0.ly) delete r.year;
        lvRecs = [r, ...lvRecs.slice(1)]; } else lvRecs=[]; }
    const byId=Object.fromEntries(mine.map(t=>[t.id,t]));
    const trRecs=rows.map((r,i)=>{ const old=byId[r.id]; let t=old?{...old,weeks:r.w}:{id:r.id||id+'t'+i,user:ME,country:code,start:r.y?r.y+'-01-01':new Date().toISOString().slice(0,10),weeks:r.w,places:[]};
      if(r.y){ if(String(t.start).slice(0,4)!==String(r.y)) t.start=r.y+'-01-01'; t.year=r.y; } else delete t.year; return t; });
    const CURN=P.lvOn&&lvRecs[0]; if(CURN){ CURN.places=[...new Set([...(CURN.places||[]),...trRecs.flatMap(t=>t.places||[])])]; trRecs.length=0; if(P.cur) S.trips.forEach(t=>{ if(t.user===ME&&t.country!==code&&t.current) delete t.current; }); } // lived: trips here fold into it
    const recs=lvRecs.concat(trRecs).sort((a,b)=>String(a.start).localeCompare(String(b.start)));
    const kept=new Set(recs.map(t=>t.id)), lost=[...new Set(mine.filter(t=>!kept.has(t.id)).flatMap(t=>t.places||[]))]; // never drop places from removed records
    if(lost.length){ recs[0]={...recs[0], places:[...new Set([...(recs[0].places||[]),...lost])]}; }
    S.trips = S.trips.filter(t=>!(t.user===ME && t.country===code)).concat(recs); save(); refresh();
    const after=board(code)[0], top=sheet.scrollTop; if(!quiet){ TRIP_ORDER={code, ids:trRecs.map(t=>t.id)}; try{ showCountry(code); } finally { TRIP_ORDER=null; } keepScroll(top); }
    if(after && after.uid===ME && (!before || before.uid!==ME)) toast(`You are now the top explorer of ${cname(code)}${inGrp()}!`,'crown'); };
  // number steppers: re-render once input settles (a full sheet re-render per arrow click felt laggy and dropped focus)
  const settle=()=>{ tmr=0; const live=document.body.contains(root), a=document.activeElement, row=live&&a&&a.closest&&(a.closest('.trow')||a.closest('.lvrow')), cls=row&&['trv','try','lvn','lvm','lvy'].find(c=>a.classList.contains(c)), idx=row?[...root.querySelectorAll('.trow,.lvrow')].indexOf(row):-1;
    apply(!live); if(cls){ const x=(document.querySelectorAll('.tedtrips .trow,.tedtrips .lvrow')[idx]||{}).querySelector?.('.'+cls); if(x){ x.focus({preventScroll:true}); } } };
  root.querySelectorAll('.tedit input, .tedit select').forEach(x=>{ if(x.type==='number'){ const later=()=>{ clearTimeout(tmr); if(x.matches('.try,.lvy') && x.value!=='' && String(x.value).length<4) return; tmr=setTimeout(settle,700); }; // a half-typed year ("20") waits for 4 digits instead of snapping to this year
      if(x.matches('.try,.lvy')) x.addEventListener('blur',()=>{ if(x.value!=='' && String(x.value).length<4){ clearTimeout(tmr); tmr=setTimeout(settle,50); } }); x.addEventListener('input',later); x.addEventListener('change',later); } else x.addEventListener('change',()=>apply()); });
  root.addEventListener('input',e=>{ if(e.target.matches('.trv')) s2one(root); });
  root.querySelectorAll('.trx').forEach(b=>b.onclick=()=>{ const lr=b.closest('.lvrow'); if(lr){ const c=root.querySelector('.lvcur'); if(c) c.remove(); } (b.closest('.trow')||lr).remove(); apply(); });
  const lva=q('.lvadd'); if(lva) lva.onclick=()=>{ q('.trows').insertAdjacentHTML('afterbegin', livedRowHTML({yrs:1,mos:0,ly:'',cur:false})); apply(); };
  const add=q('.tradd'); if(add) add.onclick=()=>{ const box=q('.trows'); box.insertAdjacentHTML('beforeend', tripRowHTML({id:'c'+Date.now().toString(36)+'n',n:1,u:'w',y:new Date().getFullYear()}, box.children.length)); apply(); }; }
// Cities: top 10 by population (GeoNames cities15000, lazy-loaded per country) + search for any other city/town/landmark
const CITYDATA = {};
const top100 = code => (CITYDATA[code]||[]).filter(c=>!/^(Queens|Brooklyn|Manhattan|The Bronx|Bronx|Staten Island)$/.test(c[0])).slice(0,100);
let _rT=null; const schedRefresh=()=>{ clearTimeout(_rT); _rT=setTimeout(()=>{ try{ refresh(); }catch(e){} },120); }; // scores depend on per-country city lists: recompute every derived view once they land
function loadCities(code){ const a=iso2(code); if(!a) return Promise.resolve(); if(CITYDATA[code]) return Promise.resolve(CITYDATA[code]);
  return fetch(`assets/cities/${a.toUpperCase()}.json?v=4`).then(r=>r.ok?r.json():[]).catch(()=>[]).then(d=>{ d.forEach(c=>{ if(c[0]==='New York City') c[0]='New York'; }); CITYDATA[code]=d; if(SUM && allCountries().includes(code)) schedRefresh(); window.PLACE_GEO=window.PLACE_GEO||{}; top100(code).forEach(c=>{ const k=code+'|'+c[0]; if(!PLACE_GEO[k]) PLACE_GEO[k]=[c[1],c[2]]; }); return d; }); }
function cityChips(code, sel, names){
  const d=CITYDATA[code], BORO=/^(Queens|Brooklyn|Manhattan|The Bronx|Bronx|Staten Island)$/;
  const base = (PLACES[code] || !d) ? placesOf(code).city.slice(0,10) : d.filter(c=>!BORO.test(c[0])).slice(0,10).map(c=>c[0]);
  const R = (window.CITYRANK||{})[code]||[], want = Math.min(10, cityN(code)); for(const n of R){ if(base.length>=want) break; if(!base.includes(n)) base.push(n); } return base;
}
const citySearch = code => `<div class="csrch"><input type="search" class="cq" placeholder="Search cities" aria-label="Search cities" autocomplete="off"><div class="cres"></div></div>`;
function bindCitySearch(root, code, tog=togglePlace){
  const g=root.querySelector('.pgrp[data-g="City"]'); if(!g) return; const q=g.querySelector('.cq'), res=g.querySelector('.cres'); if(!q) return;
  const pick = n => { const cc=top100(code).find(c=>c[0]===n); if(cc){ S.cgeo[code+'|'+n]=[cc[1],cc[2]]; save(); } let el=[...g.querySelectorAll('.pcard')].find(x=>x.dataset.p===n);
    if(!el){ const T=TYPES.City; g.querySelector('.pchips').insertAdjacentHTML('beforeend',`<button type="button" class="pcard" data-p="${esc(n)}" style="--c:${T.c};--l:${mix(T.c,.85)};--d:${dark(T.c)}"><span class="pchk">✓</span>${esc(ptxt(n))}</button>`); el=g.querySelector('.pchips').lastElementChild; el.onclick=()=>tog(root, code, el); }
    if(!el.classList.contains('on')) tog(root, code, el); q.value=''; res.innerHTML=''; };
  q.oninput = () => { const v=q.value.trim().toLowerCase(); if(!v){ res.innerHTML=''; return; }
    const norm = x => x.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase(), nv=norm(v);
    const ca=CITY_ALIAS[code]||{}, via=new Set(Object.keys(ca).filter(k=>norm(k)===nv||(nv.length>=3&&norm(k).startsWith(nv))).map(k=>ca[k])), T=top100(code);
    const hits=[...T.filter(c=>via.has(c[0])), ...T.filter(c=>norm(c[0]).startsWith(nv)&&!via.has(c[0]))].slice(0,8); // 'Brooklyn' -> New York
    res.innerHTML = hits.map(c=>`<button type="button" class="cr" data-n="${esc(c[0])}">${esc(c[0])}<small>${c[3]>=1e6?(c[3]/1e6).toFixed(1)+'M':Math.round(c[3]/1e3)+'k'}</small></button>`).join('');
    res.querySelectorAll('.cr').forEach(b=>b.onclick=()=>pick(b.dataset.n)); };
  q.onkeydown = e => { if(e.key==='Enter'){ e.preventDefault(); const b=res.querySelector('.cr'); b&&b.click(); } };
}
function redrawCityGroup(root, code){
  const g=root.querySelector('.pgrp[data-g="City"]'); if(!g) return; const open=g.open;
  const tmp=document.createElement('div'); tmp.innerHTML=placeCards(code, myPlaces(code));
  const ng=tmp.querySelector('.pgrp[data-g="City"]'); ng.open=open; g.replaceWith(ng); if(false) return;
  ng.querySelectorAll('.pcard:not(.xch)').forEach(el=>el.onclick=()=>togglePlace(root, code, el)); bindCitySearch(root, code); bindTopSearch(root);
}
function myPlaces(code, uid=ME){ const s=new Set(), ca=CITY_ALIAS[code]||{}; S.trips.filter(t=>t.user===uid&&t.country===code).forEach(t=>(t.places||[]).forEach(x=>s.add(ca[x]||x))); extraOf(code,'pl',uid).forEach(x=>s.add(ca[x]||x)); return s; }
// Territories & dependencies per sovereign (ISO 3166-1 dependent entries + overseas regions). Ticking one is a trip place in the parent country.
const TERRLIST = {USA:['Puerto Rico','Guam','U.S. Virgin Islands','American Samoa','Northern Mariana Islands'],
  GBR:['Gibraltar','Bermuda','Cayman Islands','British Virgin Islands','Turks and Caicos Islands','Anguilla','Montserrat','Falkland Islands','Saint Helena, Ascension and Tristan da Cunha','Pitcairn Islands','British Indian Ocean Territory','South Georgia and the South Sandwich Islands','Akrotiri and Dhekelia','Jersey','Guernsey','Isle of Man'],
  FRA:['French Guiana','Réunion','Martinique','Guadeloupe','Mayotte','French Polynesia','New Caledonia','Wallis and Futuna','Saint Pierre and Miquelon','Saint Barthélemy','Saint Martin','French Southern and Antarctic Lands','Clipperton Island'],
  NLD:['Aruba','Curaçao','Sint Maarten','Bonaire','Sint Eustatius','Saba'], DNK:['Greenland','Faroe Islands'], NOR:['Svalbard','Jan Mayen','Bouvet Island'],
  AUS:['Norfolk Island','Christmas Island','Cocos (Keeling) Islands','Heard Island and McDonald Islands','Ashmore and Cartier Islands','Coral Sea Islands'],
  NZL:['Cook Islands','Niue','Tokelau','Ross Dependency'], CHN:['Hong Kong','Macao'], ESP:['Canary Islands','Ceuta','Melilla'], PRT:['Azores','Madeira'], FIN:['Åland Islands']};
const TERRT = {c:'#0e9bb0'};
// Each territory flies its own flag (circle flag by ISO2) wherever the parent's flag badge would show.
const TERRISO = {'Puerto Rico':'pr','Guam':'gu','U.S. Virgin Islands':'vi','American Samoa':'as','Northern Mariana Islands':'mp','Gibraltar':'gi','Bermuda':'bm','Cayman Islands':'ky','British Virgin Islands':'vg','Turks and Caicos Islands':'tc','Anguilla':'ai','Montserrat':'ms','Falkland Islands':'fk','Saint Helena, Ascension and Tristan da Cunha':'sh','Pitcairn Islands':'pn','British Indian Ocean Territory':'io','South Georgia and the South Sandwich Islands':'gs','Jersey':'je','Guernsey':'gg','Isle of Man':'im','French Guiana':'gf','Réunion':'re','Martinique':'mq','Guadeloupe':'gp','Mayotte':'yt','French Polynesia':'pf','New Caledonia':'nc','Wallis and Futuna':'wf','Saint Pierre and Miquelon':'pm','Saint Barthélemy':'bl','Saint Martin':'mf','French Southern and Antarctic Lands':'tf','Aruba':'aw','Curaçao':'cw','Sint Maarten':'sx','Bonaire':'bq','Greenland':'gl','Faroe Islands':'fo','Svalbard':'sj','Bouvet Island':'bv','Norfolk Island':'nf','Christmas Island':'cx','Cocos (Keeling) Islands':'cc','Heard Island and McDonald Islands':'hm','Cook Islands':'ck','Niue':'nu','Tokelau':'tk','Hong Kong':'hk','Macao':'mo','Åland Islands':'ax'};
const terrFlagSrc = (code, n) => { const a = (TERRLIST[code]||[]).includes(n) && TERRISO[n]; return a ? `assets/flags-circle/${a}.svg` : ''; };
const terrFlagImg = (code, n) => { const a = terrFlagSrc(code,n); return a ? `<img class="fimg" src="${a}" data-fb="https://flagcdn.com/w160/${TERRISO[n]}.png" onerror="flagErr(this)" alt="${esc(n)}">` : ''; };
// Each territory has its own postcard illustration (assets/territories/<slug>.webp), same style as country banners. Never the parent's.
const terrSlug = n => String(n).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
// Dec 30 (Jeff): a city, UNESCO or nature place inside a territory marks that territory as visited too, however it was added: every way of adding ends in save().
// Only what a save adds or removes is looked at, so older saved data is never rewritten. S.extra 'CODE|at' = 'Territory~Place': territories marked this way and the places that did it.
// Such a territory goes again with its last place. One the user picked is never in that list, so it always stays.
const TERRBOX = {ESP:[['Canary Islands',-18.4,-13.2,27.4,29.6],['Ceuta',-5.4,-5.25,35.85,35.93],['Melilla',-2.98,-2.9,35.25,35.33]], PRT:[['Azores',-31.6,-24.7,36.7,40],['Madeira',-17.6,-15.7,29.9,33.4]],
  NLD:[['Bonaire',-68.5,-68.1,11.95,12.4],['Sint Eustatius',-63.03,-62.93,17.44,17.54],['Saba',-63.27,-63.2,17.6,17.67]], GBR:[['Gibraltar',-5.38,-5.32,36.1,36.16],['Akrotiri and Dhekelia',32.74,33.04,34.54,34.7]], NZL:[['Tokelau',-172.7,-171,-9.6,-8.4]],
  AUS:[['Christmas Island',105.4,105.8,-10.7,-10.3],['Cocos (Keeling) Islands',96.7,97.1,-12.3,-11.7]], CHN:[['Hong Kong',113.82,114.45,22.13,22.51],['Macao',113.52,113.61,22.1,22.22]]}; // no shape of their own in the map data
const degTo = (g, la, lo) => { const k=Math.cos(la*Math.PI/180); let md=1e9; (g.type==='Polygon'?[g.coordinates]:g.coordinates).forEach(p=>{ if(inRing([lo,la],p[0])){ md=0; return; } const q=p[0]; for(let i=0,j=q.length-1;i<q.length;j=i++){ const ax=(q[j][0]-lo)*k, ay=q[j][1]-la, dx=(q[i][0]-q[j][0])*k, dy=q[i][1]-q[j][1], L=dx*dx+dy*dy, t=L?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/L)):0, d=Math.hypot(ax+t*dx,ay+t*dy); if(d<md) md=d; } }); return md; };
const TERRM = {}; // 'CODE|place' -> territory name or ''
function terrOfPlace(code, n){ const key=code+'|'+n; if(n.startsWith('NP:')) return n.slice(3); if(key in TERRM) return TERRM[key]; if(!TERRLIST[code]||isTerrPlace(code,n)) return ''; const u=code==='USA'&&(window.US_NP_GEO||[]).find(x=>x[0]===n), g=u?[u[2],u[3]]:geoOf(code,n); if(!g) return ''; const [la,lo]=g;
  const b=(TERRBOX[code]||[]).find(([,x0,x1,y0,y1])=>lo>=x0&&lo<=x1&&la>=y0&&la<=y1); if(b||code==='CHN') return TERRM[key]=b?b[0]:''; // Shenzhen and Zhuhai touch the drawn shapes of Hong Kong and Macao
  let best=null, bd=.6; TERRF.forEach(f=>{ if(f.properties.code!==code) return; const d=degTo(f.geometry,la,lo); if(d<bd){ bd=d; best=f; } }); // coast and island places can sit just off the drawn shape
  if(best && BYCODE[code] && degTo(BYCODE[code].geometry,la,lo)<=bd) best=null; const t=best?terrName(code,best.properties.tname):''; return TERRM[key]=isTerrPlace(code,t)?t:''; }
let TERRB = null; // what was saved last, per country with territories
const terrNow = code => { const o=new Set(); S.trips.forEach(t=>{ if(t.user===ME&&t.country===code) (t.places||[]).forEach(x=>o.add(x)); }); ['pl','np','nat'].forEach(k=>extraOf(code,k).forEach(x=>o.add(k!=='pl'&&isTerrPlace(code,x)?'NP:'+x:x))); return o; }; // NP: = a park named like its territory (American Samoa, Guadeloupe)
const terrBase = () => { TERRB={s:S, m:Object.fromEntries(Object.keys(TERRLIST).map(c=>[c,terrNow(c)]))}; };
TERRH = () => { if(!TERRB||TERRB.s!==S) return terrBase(); if(!FEATURES.length) return;
  Object.keys(TERRLIST).forEach(code=>{ const was=TERRB.m[code], now=terrNow(code), add=[...now].filter(n=>!was.has(n)); if(!add.length && [...was].every(n=>now.has(n))) return;
    const K=code+'|at', F=new Map(), mine=S.trips.filter(t=>t.user===ME&&t.country===code), own=new Set(mine.map(t=>t.terr).filter(Boolean)), al=aliasOf(code), here=n=>[n,al[n],linkedName(code,n)].some(x=>x&&now.has(x));
    ((S.extra||{})[K]||[]).forEach(x=>{ const i=x.indexOf('~'), t=x.slice(0,i); if(!now.has(t)||own.has(t)) return; if(!F.has(t)) F.set(t,new Set()); if(here(x.slice(i+1))) F.get(t).add(x.slice(i+1)); });
    add.forEach(n=>{ const t=terrOfPlace(code,n); if(!t||t===n) return; if(F.has(t)){ F.get(t).add(n); return; } if(now.has(t)||own.has(t)||was.has(t)) return;
      F.set(t,new Set([...now].filter(x=>terrOfPlace(code,x)===t))); now.add(t); const r=mine.find(x=>(x.places||[]).includes(n))||mine.find(x=>+x.lived>0&&!x.terr)||mine.find(x=>!x.terr); if(r) r.places=[...new Set([...(r.places||[]),t])]; else plAdd(code,t); });
    F.forEach((c,t)=>{ if(c.size) return; F.delete(t); now.delete(t); mine.forEach(x=>{ if((x.places||[]).includes(t)) x.places=x.places.filter(p=>p!==t); }); plOff(code,t); });
    const l=[...F].flatMap(([t,c])=>[...c].map(p=>t+'~'+p)); S.extra=S.extra||{}; if(l.length) S.extra[K]=l; else delete S.extra[K]; TERRB.m[code]=now; }); };
// the open panel's territory chips follow
const terrChips = (root, code) => { const my=myPlaces(code), l=root.querySelectorAll('.pgrp[data-g="Terr"] .pcard'); l.forEach(c=>{ const on=!!hasPlace(code,my,c.dataset.p); c.classList.toggle('on',on); if(on) c.hidden=false; }); };
const isTerrPlace = (code, n) => (TERRLIST[code]||[]).includes(n);
const terrArt = n => 'assets/territories/'+terrSlug(n)+'.webp';
const terrBanner = (code, n) => `<div class="banner"><img src="${terrArt(n)}" alt="${esc(n)} illustration"></div>`;
// Territory page (#/country/<parent>/t/<name>): own map zoom + trips. Trips are parent-country trips tagged with the territory place, so scoring is unchanged.
let TOPEN = null;
const terrName = (code, tname) => (TERRLIST[code]||[]).find(n=>n===tname || terrFeat(code,n).some(f=>f.properties.tname===tname)) || tname;
const terrHash = (code, tname) => '#/country/'+code+'/t/'+encodeURIComponent(terrName(code, tname));
function showTerr(code, n, solo){
  if(!BYCODE[code]){ location.replace('#/'); return; }
  const fs = solo ? [] : terrFeat(code, n), ta2 = (fs[0]&&fs[0].properties.ta2)||'', here = location.hash;
  const mine = () => S.trips.filter(t=>t.user===ME && t.country===code && !t.lived && (solo || hasPlace(code, new Set(t.places||[]), n))).sort((a,b)=>String(a.start).localeCompare(String(b.start)));
  const ts = mine();
  const tile = (ic,v,l) => `<div class="tile"><div class="ic">${ico(ic,18)}</div><b>${v}</b><small>${l}</small></div>`;
  const fl = /^[a-z]{2}$/.test(ta2) ? `<img class="fimg" src="https://flagcdn.com/w160/${ta2}.png" data-fb="${esc(flagSvg(code))}" onerror="this.onerror=null;this.src=this.dataset.fb" style="width:56px;height:auto" alt="">` : flagRect(code,56);
  const rows = ts.map(t=>{ const nu=tripNU(+t.weeks||1); return {id:t.id, n:nu.n, u:nu.u, w0:+t.weeks||0, y:t.year||(t.start?+String(t.start).slice(0,4):'')}; });
  let html = `<div class="chero">${solo?banner(code):terrBanner(code, terrName(code, n))}<div class="info"><div class="fwrow">${fl}</div><div class="nrow"><h2>${esc(n)}</h2></div>${solo?`<div class="terrtag">${code==='ATA'?'Continent':'Disputed territory'}</div>`:''}</div></div>`;
  const done = ts.length>0 || extraOf(code,'pl').has(n);
  html += `<${RO()?'div':'button type="button"'} class="card tcheck ttog${done?' on':''}"><span class="tck">${done?'✓':''}</span><div><b>${done?'Explored':'Not explored yet'}</b>${solo?'':`<div class="sub">${done?'Counts toward '+esc(cname(code)):'Counts as one toward '+theName(code)}</div>`}</div></${RO()?'div':'button'}>`;
  if(!solo){ html += `<div class="tnote">${ico('globe',15,2.2)}<span>${esc(n)} is a territory of ${theName(code)}. Exploring it counts toward ${theName(code)}.</span></div>`;
  html += `<a class="btn tview" href="#/country/${code}">${flagImg(code,22)}<span>View ${esc(cname(code))}</span></a>`; }
  openSheet(html, innerWidth<900?'half country':'full country');
  const rerender = () => { save(); refresh(); const top=sheet.scrollTop; if(location.hash===here){ showTerr(code, n, solo); keepScroll(top); } };
  { const tg=body.querySelector('.ttog'); if(tg) tg.onclick = () => {
    if(done){ plOff(code,n); ts.forEach(t=>{ if(solo||t.terr===n) S.trips=S.trips.filter(x=>x!==t); else { const a=aliasOf(code)[n]; t.places=(t.places||[]).filter(x=>x!==n&&x!==a); } }); }
    else if(!solo && tapPlace(code,n)){} else { const y=new Date().getFullYear(); S.trips.push(solo?{id:'c'+Date.now().toString(36)+'t', user:ME, country:code, start:y+'-01-01', year:y, weeks:1, places:[]}:{id:'c'+Date.now().toString(36)+'t', user:ME, country:code, start:y+'-01-01', year:y, weeks:1, places:[n], terr:n}); }
    rerender(); }; }
  if(!G) return; G.stopSpin && G.stopSpin(); clearGlobeMarkers(); terrPaint([]); if(ts.length){ let g=null; if(fs.length){ const ps=fs.flatMap(f=>f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates), big=ps.reduce((a,x)=>ringArea(x[0])>ringArea(a[0])?x:a)[0]; let X=0,Y=0; big.forEach(q=>{X+=q[0];Y+=q[1];}); g=[Y/big.length,X/big.length]; } else g=geoOf(code,n); if(g){ const el=document.createElement('div'); el.className='pmk v'; el.style.setProperty('--c',TERRT.c); GMK.push(new maplibregl.Marker({element:el}).setLngLat([g[1],g[0]]).addTo(G)); } }
  const pad = innerWidth<600 ? {top:40, bottom:Math.round(innerHeight*.44), left:16, right:16} : innerWidth<900 ? {top:70, bottom:Math.round(innerHeight*.55), left:20, right:20} : {top:90, bottom:60, left:40, right:480};
  if(fs.length){ let ps=fs.flatMap(f=>f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates); { const cen=r=>{ let X=0,Y=0; r.forEach(q=>{X+=q[0];Y+=q[1];}); return [X/r.length,Y/r.length]; }, ar=r=>Math.abs(ringArea(r))*Math.cos(cen(r)[1]*Math.PI/180), big=ps.reduce((a,x)=>ar(x[0])>ar(a[0])?x:a), c0=cen(big[0]); ps=ps.filter(p=>{ const c=cen(p[0]); return Math.hypot(c[0]-c0[0],c[1]-c0[1])<4; }); } // scattered island groups (e.g. Saint Helena, Ascension, Tristan da Cunha): zoom to the main island, not the whole ocean
    const b=mainBounds({type:'MultiPolygon', coordinates:ps}); try{ G.fitBounds(b, {padding:pad, duration:1200, maxZoom:innerWidth<600?10:9}); }catch(e){} }
  else { const g=geoOf(code,n); if(g) G.flyTo({center:[g[1],g[0]], zoom:6, duration:1200}); }
}
const GROUPS = [['City',ico('city',16,2.2)+' Cities'],['UNESCO',ico('temple',16,2.2)+' UNESCO sites'],['Nature',ico('tree',16,2.2)+' <span class="lgl">National parks &amp; nature</span><span class="lgs">Parks &amp; nature</span>'],['Terr',ico('isle',16,2.2)+' Territories']];
// Display names without any parenthetical, e.g. "Anamalai (Indira Gandhi)" -> "Anamalai". Saved keys stay as-is.
const ptxt = n => String(n).replace(/\s*[(（][^)）]*[)）]/g,'').trim() || String(n);
// Search box that filters the chips inside one group (Cities / UNESCO) in the edit view and onboarding.
const grpSearchHTML = (k, code) => `<div class="pksearch onbcq gqw">${ico('globe',16,2.2)}<input type="search" class="gq" placeholder="Search ${k==='City'||k==='city'?'cities':'UNESCO sites'}" autocomplete="off"></div>`;
function bindGrpFilter(g, after){ const inp=g.querySelector('.gq, .cq'); if(!inp) return; inp.addEventListener('input', ()=>{ const v=anorm(inp.value);
  g.querySelectorAll('.pchips .pcard').forEach(b=>{ b.hidden = !!v && !anorm(ptxt(b.dataset.p||b.dataset.x||'')).startsWith(v); }); after&&after(); }); }
// Top 10 by real-world fame (Wikidata sitelinks + annual visitors, assets/poprank.js); list order breaks ties.
const popRank = (code, l) => { const c=window.POPRANK||{}; return [...l].map((it,i)=>[it,i]).sort((a,b)=>((c[b[0][0]]||0)-(c[a[0][0]]||0))||a[1]-b[1]).map(x=>x[0]); };
const topSearch = (k, code) => `<div class="csrch"><input type="search" class="gq" placeholder="Search ${k==='UNESCO'?'UNESCO sites':'national parks & nature'}" autocomplete="off" aria-label="Search ${k==='UNESCO'?'UNESCO sites':'national parks & nature'}"></div>`;
const SHOWALL = new Set(); // code|group with 'Show all' open
const azSort = l => [...l].sort((a,b)=>ptxt(a[0]).localeCompare(ptxt(b[0]),undefined,{sensitivity:'base'}));
function bindTopSearch(root){ root.querySelectorAll('.pgrp').forEach(g=>{ const inp=g.querySelector('.gq'), btn=g.querySelector('.gall');
  const apply=()=>{ const v=inp?anorm(inp.value.trim()):'', all=g.classList.contains('showall'); g.querySelectorAll('.pchips .pcard').forEach(b=>{ const t=b.dataset.top==='1'||(b.classList.contains('on')&&!g.dataset.top); b.hidden = v ? !anorm(ptxt(b.dataset.p||b.dataset.x||'')).startsWith(v) : !(t||all); }); };
  if(inp) inp.oninput=apply;
  if(btn) btn.onclick=e=>{ e.preventDefault(); e.stopPropagation(); g.open=true; const on=!g.classList.contains('showall'), key=btn.dataset.key; g.classList.toggle('showall',on); on?SHOWALL.add(key):SHOWALL.delete(key); btn.textContent=on?'Show top 10':btn.dataset.lbl; apply(); }; }); }
const grpHead = (lbl, n, tot, cls='') => `<summary><span class="gl">${lbl}</span><span class="gc ${cls}">${n}/${tot}</span></summary>`;
// Items per group: [name, k]. k '' = trip place (scored), 'np'/'nat' = S.extra tick list (official parks / UNESCO natural sites).
// Parks & nature is ONE group: official park list (or UNESCO natural sites when a country has none) + curated nature places, de-duplicated.
function siteGroupItems(code, sel){
  const p = placesOf(code), names = [...new Set([].concat(p.city,p.site,p.nature))].filter(n=>!DROPPED.has(n)), al=Object.values(aliasOf(code)), whc=whcOf(code);
  const rest = t => names.filter(n=>!al.includes(n)&&!whc.includes(n)&&typeOf(code,n)===t);
  const P = l => l.map(n=>[n,'']), out = {};
  const tc = topCities(code).map(c=>c[0]), city = tc.length ? tc.slice(0,10) : cityChips(code, sel||new Set(), names); out.City = P([...city, ...rest('City').filter(n=>!city.includes(n) && !tc.includes(n) && (sel||new Set()).has(n))]); // Dec 26: the city list is exactly the country's 10/25/50 (curated extras only show once ticked)
  out.UNESCO = P([...unescoList(code), ...rest('UNESCO')]);
  const nat = rest('Parks & nature'), NP = (window.NAT_PARKS||{})[code], same = (a,b) => { const x=pnorm(a), y=pnorm(b); return x===y || (x.length>=5 && y.length>=5 && (x.includes(y)||y.includes(x))); };
  const list = code==='USA' && window.US_NP ? [US_NP,'np'] : NP ? [NP.list,'np'] : code!=='SDS' ? [natSitesOf(code),'nat'] : [[], 'nat'];
  out.Nature = list[0].filter(x=>!nat.some(n=>same(n,x))).map(n=>[n,list[1]]).concat(P(nat));
  out.Terr = P(TERRLIST[code]||[]);
  // Anything already ticked that no group lists (a city past the top 10, a searched town) shows under Cities, so it is never hidden or lost.
  const shown = new Set([...out.City, ...out.UNESCO, ...out.Nature, ...out.Terr].filter(x=>!x[1]).map(x=>x[0])), ali = aliasOf(code);
  [...(sel||[])].filter(x=>!shown.has(x) && !Object.keys(ali).some(k=>ali[k]===x && shown.has(k))).forEach(x=>out.City.push([x,'']));
  return out;
}
// THE list of places a country offers: what the add/edit trip panel shows (with "Show all" open), and the only names an import may suggest.
// {City, UNESCO, Nature, Terr} of [name, k]; more = the listed cities behind "Show all"
function pickList(code, sel){ if(!counted(code)) return {City:[],UNESCO:[],Nature:[],Terr:[],more:[]}; const G=siteGroupItems(code, sel); G.more=topCities(code).map(c=>c[0]).filter(n=>!G.City.some(x=>x[0]===n)).map(n=>[n,'']); return G; }
function placeCards(code, sel){ if(!counted(code)) return '';
  const p = placesOf(code), G = pickList(code, sel);
  return `<div class="pcards">${GROUPS.map(([k,lbl],gi)=>{ const l = G[k]; if(!l.length && k!=='City') return '';
    const own = ([n,x]) => x ? (extraOf(code,x).has(n) || (code==='USA' && x==='np' && hasPlace(code,sel,n))) : hasPlace(code,sel,n), on = it => own(it) || (k!=='City' && k!=='Terr' && linkedOn(code,sel,it[0])), mir = it => on(it)&&!own(it) ? ' data-mir="1"' : '', TOP = k!=='City' && l.length>10, rk = TOP ? (k==='Terr'?azSort(l):popRank(code,l)) : l, top10 = new Set(TOP ? rk.slice(0,10) : l);
    const more = k==='City' ? G.more : [], full = l.concat(more), ord = azSort(full), key = code+'|'+k, SA = SHOWALL.has(key), ALLB = more.length;
    return `<details class="pgrp${SA?' showall':''}" data-g="${k}"${k==='City'?` data-tot="${cityN(code)}"`:''}${TOP?' data-top="1"':''}${gi===0?' open':''}>${(h=>ALLB&&k==='City'?h.replace('</summary>',`<button type="button" class="gall gtop" data-key="${esc(key)}" data-lbl="Show all ${cityN(code)}">${SA?'Show top 10':`Show all ${cityN(code)}`}</button></summary>`):(ALLB||TOP)&&k!=='City'?h.replace('</summary>',`<button type="button" class="gall gtop" data-key="${esc(key)}" data-lbl="Show all ${full.length}">${SA?'Show top 10':`Show all ${full.length}`}</button></summary>`):h)(grpHead(lbl, k==='City'?Math.min(cityN(code),l.filter(it=>on(it)&&topCities(code).some(c=>c[0]===it[0])).length):l.filter(on).length, k==='City'?cityN(code):full.length))}<div class="pchips">${ord.map(it=>{ const [n,x]=it, TA = TOP ? (top10.has(it)?' data-top="1"':(SA?'':' hidden')) : ALLB ? (top10.has(it)?' data-top="1"':(on(it)||SA?'':' hidden')) : '', T=k==='Terr'?TERRT:TYPES[k==='City'?'City':k==='UNESCO'?'UNESCO':'Parks & nature'], NAT=k==='Nature'?' nat':''; return x
      ? `<button type="button" class="pcard xch${NAT}${on(it)?' on':''}"${mir(it)}${TA} data-x="${esc(n)}" data-k="${x}" style="--c:${T.c};--l:${mix(T.c,.85)};--d:${dark(T.c)}"><span class="pchk">✓</span>${esc(ptxt(n))}</button>`
      : `<button type="button" class="pcard${NAT}${on(it)?' on':''}"${mir(it)}${TA} data-p="${esc(n)}" style="--c:${T.c};--l:${mix(T.c,.85)};--d:${dark(T.c)}"><span class="pchk">✓</span>${esc(ptxt(n))}${(p.iconic||[]).includes(n)?' '+(window.ATLAS_RI?ATLAS_RI('star',15):''):''}</button>`; }).join('')}</div>${k==='City'?citySearch(code):TOP?topSearch(k,code):''}</details>`; }).join('')}</div>`;
}
// Jurisdictions (states/provinces) and US National Parks: tick-off lists, saved per user, not scored
const extraOf = (code, k, uid=ME) => new Set(((uid===ME ? S.extra : (ALLU.find(u=>u.id===uid)||{}).extra)||{})[code+'|'+k]||[]); // demo friends have no tick lists; real members share theirs so scores match on every device
const npLabel = l => /commonwealth/i.test(l) ? 'Commonwealth national parks' : 'National parks';
function extraMenus(code){ return ''; } // official park lists moved into the single Parks & nature group (placeCards)
function bindExtra(root, code){
  root.querySelectorAll('.pcards .xch').forEach(el=>{ const k=el.dataset.k, g=el.closest('.pgrp'); el.onclick=()=>{
    S.extra = S.extra||{}; const key=code+'|'+k, set=new Set(S.extra[key]||[]), n=el.dataset.x;
    if(el.classList.contains('on')){ linkedOff(code,n,1); set.delete(n); } else { set.add(n); S.extra[key]=[...set]; } save(); el.classList.toggle('on', set.has(n)); mirrorChip(root, code, el); terrChips(root, code); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
    syncGroupCounts(root); refresh(); liveCountry(root, code); CMAP_DRAW && CMAP_DRAW(); if(set.has(n)) rateNew(code, n, k); }; });
}
function syncGroupCounts(root){ root.querySelectorAll('.pcards .pgrp').forEach(g=>{ const c=g.querySelectorAll('.pcard'); g.querySelector('.gc').textContent=[...c].filter(x=>x.classList.contains('on')).length+'/'+(g.dataset.tot?Math.max(+g.dataset.tot,c.length):c.length); }); }
// Side-by-side: who has been here, and who has which place
function whoViz(code, b){
  const p = placesOf(code), names = [...new Set([].concat(p.city,p.site,p.nature))], top = b[0].score||1;
  const cols = b.map((s,i)=>{ const u=user(s.uid); return `<div class="wcol${s.uid===ME?' me':''}"><div class="wbar"><b style="height:${Math.max(6,s.score/top*100)}%;background:${u.color}"></b></div><div class="av" style="background:${avBg(u)}">${avIn(u)}</div><small>${esc(dn(u))}</small><em>${pct(s.score)}</em>${i===0?'<span class="wcr">'+ico('crown',14,2.4)+'</span>':''}</div>`; }).join('');
  const row = n => { const t=typeOf(code,n); return `<tr><th><span class="tsym" style="color:${TYPES[t].c}">${symSvg(t,11)}</span>${esc(n)}</th>${b.map(s=>{ const u=user(s.uid), has=s.seen.includes(n); return `<td>${has?`<i style="background:${u.color}"></i>`:'<i class="no"></i>'}</td>`; }).join('')}</tr>`; };
  const seenAny = names.filter(n=>b.some(s=>s.seen.includes(n))), rest = names.filter(n=>!seenAny.includes(n));
  return `<h3>Who's been</h3><div class="card wviz"><div class="wcols">${cols}</div></div>
   <h3>Who has which place</h3><div class="card mtx"><div class="mscroll"><table><thead><tr><th></th>${b.map(s=>{ const u=user(s.uid); return `<td><div class="av sm" style="background:${avBg(u)}" title="${esc(dn(u))}">${avIn(u)}</div></td>`; }).join('')}</tr></thead><tbody>${seenAny.map(row).join('')}</tbody></table></div>
   ${rest.length?`<details class="mrest"><summary>${pl(rest.length,'place')} nobody has yet</summary><div class="places">${esc(rest.join(' · '))}</div></details>`:''}</div>`;
}
function bindPlaceCards(root, code){
  root.querySelectorAll('.pcards .pcard:not(.xch)').forEach(el=>el.onclick=()=>togglePlace(root, code, el));
  bindCitySearch(root, code); bindTopSearch(root);
}
function liveCountry(root, code){ const i=root.querySelector('.chero .info'); if(i){ const t=document.createElement('div'); t.innerHTML=heroInfo(code); i.replaceWith(t.firstElementChild); }
  const m=stats(ME,code), tl=root.querySelectorAll('.tiles .tile b'); if(tl.length) tl[0].textContent=m?f1(m.score)+'%':'–'; redrawH2H(root, code);
  const vb=root.querySelector('.visbtn'); if(vb){ const v=hasRec(ME,code); vb.innerHTML=`${ico(v?'pen':'plus',15,2.6)}<span>${v?'Edit visits':'Add visits'}</span>`; } }
function togglePlace(root, code, el){ if(false) return; {
    const had=hasRec(ME,code), n=el.dataset.p, on=!el.classList.contains('on'); el.classList.toggle('on',on); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
    const ts=S.trips.filter(t=>t.user===ME&&t.country===code).sort((x,y)=>y.start.localeCompare(x.start));
    if(on && tapPlace(code,n)){} else if(on){ if(ts.length){ ts[0].places=[...(ts[0].places||[]),n]; } else { S.trips.push({id:'p'+Date.now(),user:ME,country:code,start:new Date().toISOString().slice(0,10),weeks:1,places:[n]}); } }
    else { const a=aliasOf(code)[n]; ts.forEach(t=>t.places=(t.places||[]).filter(x=>x!==n&&x!==a)); plOff(code,n,a); if(!el.closest('.pgrp[data-g="City"]')) linkedOff(code,n); }
    mirrorChip(root, code, el); save(); terrChips(root, code); refresh(); syncGroupCounts(root); liveCountry(root, code);
    CMAP_DRAW && CMAP_DRAW(); if(on){ rateNew(code, n); celFirst(code,had); }
  }
}
const mapFilter = { off:new Set(), visited:true, all:true }; // Dec 30 (Jeff): a country map opens with all of its places; Show all turns the unvisited ones off
function cmapKeyBind(chips, draw){
  const sync = () => chips.querySelectorAll('.fchip').forEach(ch=>{ const t=ch.dataset.t; ch.classList.toggle('off', t==='visited' ? !mapFilter.visited : t==='all' ? !mapFilter.all : mapFilter.off.has(t)); });
  chips.querySelectorAll('.fchip').forEach(ch=>ch.onclick=()=>{ const t=ch.dataset.t; if(t==='visited') mapFilter.visited=!mapFilter.visited; else if(t==='all') mapFilter.all=!mapFilter.all; else mapFilter.off.has(t)?mapFilter.off.delete(t):mapFilter.off.add(t); sync(); draw(); });
  sync(); }
let CMAP_DRAW = null;
// The country map beside a trip form (computer): the same dots and filter as the country page (Dec 30, Jeff: the filter was missing here).
let FORMC='';
function formMap(code){ if(!code&&!FORMC) return; FORMC=code||''; document.body.classList.toggle('formmap',!!code); setOpen(code||null); if(!code) return clearGlobeMarkers(); cmapKeyDraw(); drawCountryMap(code); loadCities(code).then(()=>{ if(FORMC===code&&CMAP_DRAW) CMAP_DRAW(); }); }
// Every dot a country map can show: {n, g: spot, t: type, me: ticked}. all = also every place the country's list offers, not just the visited ones.
function cmapItems(code, sel, npSel, natSel, all){
  const p = placesOf(code), al = Object.values(aliasOf(code)), tick = n => npSel.has(n)||natSel.has(n); // ticked parks / natural sites count as visited dots too
  const names = [...new Set([].concat(p.city, unescoList(code), p.nature.filter(x=>!al.includes(x)), [...sel].filter(x=>!al.includes(x))))];
  const nps = code==='USA' ? (window.US_NP_GEO||[]).map(r=>({n:r[0], g:[r[2],r[3]], me:npSel.has(r[0])||sel.has(r[0])})) : [];
  const items = names.map(n=>({n, g:geoOf(code,n), t:typeOf(code,n), me:hasPlace(code,sel,n)||tick(n)})).concat(nps.filter(x=>!names.includes(x.n)).map(x=>({...x, t:'Parks & nature'})));
  if(code!=='USA') [...npSel,...natSel].forEach(n=>{ if(!items.some(x=>x.n===n)) items.push({n, g:geoOf(code,n), t:typeOf(code,n)==='UNESCO'?'UNESCO':'Parks & nature', me:true}); });
  if(all){ const seen=new Set(items.map(x=>x.n)), L=pickList(code,sel), add=(n,t)=>{ if(seen.has(n)||al.includes(n)) return; seen.add(n); items.push({n, g:geoOf(code,n), t, me:hasPlace(code,sel,n)||tick(n)}); };
    [...L.City,...L.more].forEach(x=>add(x[0],'City')); L.UNESCO.forEach(x=>add(x[0],'UNESCO')); L.Nature.forEach(x=>add(x[0],'Parks & nature')); }
  const mine=new Set(items.filter(x=>x.me).map(x=>x.n)); return items.filter(x=>x.me||!mine.has(linkedName(code,x.n))); } // one dot for a place that is both
const cmapDraw = code => {
  const draw = () => {
    clearGlobeMarkers(); if(FORMC!==code && !location.hash.startsWith('#/country/'+code) && !detHas(code)) return;
    const sel = myPlaces(code, VU()), npSel = extraOf(code,'np',VU()); // person filter: dots show the selected person's places
    const items = cmapItems(code, sel, npSel, extraOf(code,'nat',VU()), mapFilter.all);
    const tsel = (TERRLIST[code]||[]).filter(n=>hasPlace(code,sel,n)), tn=[];
    tsel.forEach(n=>{ const fs=terrFeat(code,n); fs.forEach(f=>tn.push(f.properties.tname)); if(mapFilter.off.has('Terr')) return;
      let g=null; if(fs.length){ const ps=fs.flatMap(f=>f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates), big=ps.reduce((a,x)=>ringArea(x[0])>ringArea(a[0])?x:a)[0]; let X=0,Y=0; big.forEach(q=>{X+=q[0];Y+=q[1];}); g=[Y/big.length,X/big.length]; } else g=geoOf(code,n);
      if(!g) return; const el=document.createElement('div'); el.className='pmk v'; el.style.setProperty('--c',TERRT.c); el.addEventListener('click',()=>{ if(detHas(code)) mk.togglePopup(); }); // Finalize keeps map clicks to itself, so the dot opens its own card
      const pp=new maplibregl.Popup({closeButton:false, offset:8, maxWidth:'240px', className:'rpop'}).setHTML(`<div class="rcard spop"><span class="sbadge" style="background:${TERRT.c}">${ico('isle',16,2.2)}</span><div><b>${esc(n)}</b><small><span class="sxfl">${flagImg(code,18)}</span>${esc(cname(code))}</small></div>${pwish(code,n)}</div>`);
      const mk=new maplibregl.Marker({element:el}).setLngLat([g[1],g[0]]).setPopup(pp).addTo(G); mk._n=n; GMK.push(mk);
      if(!matchMedia('(hover: none)').matches){ el.addEventListener('mouseenter',()=>{ if(!pp.isOpen()) mk.togglePopup(); }); el.addEventListener('mouseleave',()=>setTimeout(()=>{ const pe=pp.getElement(); if(pp.isOpen()&&!(pe&&pe.matches(':hover'))){ mk.togglePopup(); } else if(pe&&!pe._lv){ pe._lv=1; pe.addEventListener('mouseleave',()=>{ if(pp.isOpen()) mk.togglePopup(); pe._lv=0; },{once:true}); } },120)); } });
    terrPaint([]); // territories added as places show as a dot only, never a shaded polygon
    items.filter(x=>!tsel.includes(x.n)).sort((a,c)=>a.me-c.me).forEach(({n,g,t,me})=>{
      if(!g) return; const T = TYPES[t]; if(!T) return;
      if(mapFilter.off.has(t) || (!me && !mapFilter.all)) return;
      const el = document.createElement('div'); el.className='pmk '+(me?'v':''); el.style.setProperty('--c',T.c);
      const SV=PLAYER||ME, who=badgeOwners([code],n).filter(u=>u.id!==SV).map(u=>u.id===ME?'Me':u.name).join(', ');
      const html=dotTip(code,n,t,T.c);
      const pp=new maplibregl.Popup({closeButton:false, offset:8, maxWidth:'240px', className:'rpop'}).setHTML(html);
      const mk=new maplibregl.Marker({element:el}).setLngLat([g[1],g[0]]).setPopup(pp).addTo(G); mk._n=n; GMK.push(mk);
      if(!matchMedia('(hover: none)').matches){ el.addEventListener('mouseenter',()=>{ if(!pp.isOpen()) mk.togglePopup(); }); el.addEventListener('mouseleave',()=>setTimeout(()=>{ const pe=pp.getElement(); if(pp.isOpen()&&!(pe&&pe.matches(':hover'))){ mk.togglePopup(); } else if(pe&&!pe._lv){ pe._lv=1; pe.addEventListener('mouseleave',()=>{ if(pp.isOpen()) mk.togglePopup(); pe._lv=0; },{once:true}); } },120)); }
      if(t!=='City' && !siteRows()[n]) el.addEventListener('click',ev=>{ ev.stopPropagation(); setTimeout(()=>{ if(pp.isOpen()) mk.togglePopup(); openNatPop(code,n,t,[g[1],g[0]]); },0); }); // nature / other dots: expanded card on click
      if(t==='City' && !siteRows()[n]) el.addEventListener('click',ev=>{ ev.stopPropagation(); setTimeout(()=>{ if(pp.isOpen()) mk.togglePopup(); openCityPop(code,n,[g[1],g[0]]); },0); }); // cities: full pop-out card like UNESCO / parks
      if(siteRows()[n]) el.addEventListener('click',ev=>{ ev.stopPropagation(); setTimeout(()=>{ if(pp.isOpen()) mk.togglePopup(); if(!SITEPOP){ SITEPOP=new maplibregl.Popup({closeButton:false, closeOnClick:false, offset:8, maxWidth:'240px', className:'rpop'}); SITEPOP.on('close',()=>{ SITEPOP._pin=null; }); } openSitePop(n,[g[1],g[0]]); },0); }); // UNESCO / US park dots open the full description card
    });
  };
  return draw; };
function drawCountryMap(code){
  if(!G) return; G.stopSpin && G.stopSpin();
  const draw = cmapDraw(code); CMAP_DRAW = draw; draw();
  const pad = innerWidth<600 ? {top:40, bottom:Math.round(innerHeight*.44), left:16, right:16} : innerWidth<900 ? {top:70, bottom:Math.round(innerHeight*.55), left:20, right:20} : {top:90, bottom:60, left:40, right:480};
  if(BYCODE[code]){ G.fitBounds(mainBounds(BYCODE[code].geometry), {padding:pad, duration:1200, maxZoom:innerWidth<600?9:7}); }
  cmapKeyBind($('#fchips'), draw);
}
function continentOf(code){ const f = BYCODE[code]; return f ? f.properties.CONTINENT : 'Other'; }
let pMode = 'year';
function postcard(x){
  const [a,,c] = flagColors(x.c), tint = v => v.startsWith('#') ? mix(v,.86) : '#f3eee4';
  return `<div class="stampc" onclick="location.hash='#/country/${x.c}'" style="--pa:${tint(a)};--pc:${tint(c)}">
    <div class="sart">${banner(x.c,'simg',true)}<span class="sval">${pMode==='year'?pct(x.s.score):x.s.bornOnly?'Born here':x.s.trips+(x.s.trips===1?' trip':' trips')}</span></div>
    <div class="sfoot">${flagImg(x.c,22)}<b class="pname">${esc(cname(x.c))}</b><span class="pmeta">${x.year}</span></div></div>`;
}
const pOpen = new Set();
function showPassport(){
  const fy0 = firstYears(), fd0 = firstDates(), mine = allCountries().map(c=>({c, s:stats(ME,c)})).filter(x=>x.s).map(x=>{ return {...x, year:fy0[x.c]||(bornIn(ME,x.c)?'Born here':'No trips'), first:fd0[x.c]||'', lead: board(x.c)[0].uid===ME}; });
  const conts = new Set(mine.map(x=>continentOf(x.c)));
  let groups = {};
  const key = x => pMode==='year' ? x.year : pMode==='continent' ? continentOf(x.c) : cname(x.c)[0].toUpperCase();
  mine.forEach(x=>(groups[key(x)] = groups[key(x)]||[]).push(x));
  let keys = Object.keys(groups); keys.sort((a,b)=> pMode==='year' ? (+b||0)-(+a||0) : a.localeCompare(b));
  const CC = {'Europe':'#f08a7e','Asia':'#f0b43c','North America':'#5a8fd8','South America':'#3fae7a','Africa':'#c9764a','Oceania':'#4fb8c6'};
  const byC = {}; mine.forEach(x=>{ const k=continentOf(x.c); byC[k]=(byC[k]||0)+1; });
  const cs = Object.entries(byC).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])); // most to least, ties A to Z
  let html = `<div class="kicker">My atlas</div>
   <div class="hstat"><b>${mine.filter(x=>counted(x.c)).length}</b><span>${mine.filter(x=>counted(x.c)).length===1?'country':'countries'}</span></div>
   <div class="hsub">${conts.size} of 7 continents</div>
   <div class="cbar">${cs.map(([k,n])=>`<i style="flex:${n};background:${CC[k]||'#b9b2a6'}"></i>`).join('')}</div>
   <div class="ckey">${cs.map(([k,n])=>`<span><i style="background:${CC[k]||'#b9b2a6'}"></i>${esc(k)} <em>${n}</em></span>`).join('')}</div>
   <div class="slabel"><span>Badges</span></div>
   <a class="badgerow" href="#/badges"><span class="bi">${ico('badge',22)}</span><div><b>Badge collection</b><small>UNESCO sites and US National Parks</small></div>${ico('chev',18)}</a>
   <div class="slabel"><span>Stamps</span><span class="cnt">${mine.length}</span></div>
   <div class="seg pseg">${[['year','By year'],['continent','Continent'],['az','A to Z']].map(([k,l])=>`<button type="button" data-m="${k}" class="${pMode===k?'on':''}">${l}</button>`).join('')}</div>`;
  if(!pOpen.has(pMode+':init')){ pOpen.add(pMode+':init'); if(keys.length) pOpen.add(pMode+':'+keys[0]); }
  html += keys.map(k=>`<details class="pgroup pfold" data-k="${esc(pMode+':'+k)}"${pOpen.has(pMode+':'+k)?' open':''}><summary class="bchead"><b>${esc(k)}</b><em>${(()=>{ const n=groups[k].filter(x=>counted(x.c)).length, t=groups[k].length-n; return [n?n+' '+(n===1?'country':'countries'):'', t?t+' '+(t===1?'territory':'territories'):''].filter(Boolean).join(' · '); })()}</em><span class="bchev">›</span></summary><div class="sgrid">${groups[k].sort((a,b)=>pMode==='year'?b.first.localeCompare(a.first):cname(a.c).localeCompare(cname(b.c))).map(x=>postcard(x)).join('')}</div></details>`).join('');
  openSheet(html,'full');
  body.querySelectorAll('details.pfold').forEach(d=>d.addEventListener('toggle',()=>{ d.open?pOpen.add(d.dataset.k):pOpen.delete(d.dataset.k); }));
  const sg=body.querySelector('.pseg'); if(sg) sg.addEventListener('click',e=>{ const b=e.target.closest('button[data-m]'); if(!b||b.dataset.m===pMode) return; e.preventDefault(); e.stopPropagation(); sg.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b)); const st=sheet.scrollTop; pMode=b.dataset.m; showPassport(); sheet.scrollTop=st; });
}
function hideCelebrate(){ const c=$('#celebrate'); c.classList.add('hidden'); c.innerHTML=''; }
let CELF=''; // the pick just finalized: the country page it opens shows the celebration once, not again on Back or a refresh
function showCelebrate(code, fin){ const terr=fin&&pkTerr(fin);
  const el = $('#celebrate'), cols = flagColors(code), mineCs = allCountries().filter(c=>stats(ME,c));
  const n = mineCs.length, lead = board(code)[0] && board(code)[0].uid===ME;
  let conf = ''; for(let i=0;i<46;i++) conf += `<i class="conf" style="left:${Math.random()*100}%;background:${cols[i%3]==='#ffffff'?'#f6cf7c':cols[i%3]};animation-duration:${2.4+Math.random()*2.5}s;animation-delay:${Math.random()*1.2}s"></i>`;
  el.style.setProperty('--c1', mix(cols[0].startsWith('#')?cols[0]:'#e0554f', .45));
  el.innerHTML = `<div class="bg"></div><div class="rays"></div>${conf}
    <div class="kick">New flag earned</div>
    <div class="cwrap">${terr?`<div class="banner big"><img src="${terrArt(terr)}" alt=""></div>`:banner(code,'banner big')}${terr?`<img class="bigflag" src="https://flagcdn.com/w320/${terrIso(fin)}.png" alt="">`:flagUrl(code)?`<img class="bigflag" src="${flagUrl(code)}" alt="">`:''}</div>
    <h1>${esc(terr||cname(code))}!</h1>
    <div class="num">${terr?'Counts toward '+theName(code):fin?pl(visN(),'country','countries')+' in your atlas':`Country #${n} in your atlas`}</div>
    <div class="msg">${lead?`${ico('crown',18,2.2)} You are already its top explorer${esc(inGrp())}.`:`Now go see more of it to become its top explorer${esc(inGrp())}.`}</div>
    <p class="celp">Now ${fin?'finish adding':'add'} the places you've been in ${terr?esc(terr):theName(code)}.</p><button class="btn" id="celOpen">Add my places</button>`;
  $('#celOpen').onclick=fin?()=>{ hideCelebrate(); rateBadge(); }:()=>{ if(location.hash==='#/country/'+code){ hideCelebrate(); rateBadge(); } else location.hash='#/country/'+code; }; // after Finish the country is already open underneath; a new flag opens it
  el.classList.remove('hidden');
}
// a first place ticked on the country panel or its map puts the country on the atlas: same celebration, over the open country (Dec 30, Jeff)
const celFirst=(code,had)=>{ if(!had && hasRec(ME,code) && location.hash==='#/country/'+code) setTimeout(()=>{ if(location.hash==='#/country/'+code) showCelebrate(code); },450); };
let LBSORT = 'vis', LBRET = null; // LBRET: rankings view to return to after head to head
const rcAv = u => `<span class="av rcav" style="background:${avBg(u)}">${avIn(u)}</span>`;
function showLeaderboard(){
  const byV = LBSORT==='vis', rows = S.users.map(u=>({u, n:SUM.leads[u.id].length, visited:allCountries().filter(c=>counted(c)&&stats(u.id,c)).length})).sort((a,b)=>byV ? b.visited-a.visited||b.n-a.n : b.n-a.n||b.visited-a.visited);
  let html = `<h2>Rankings</h2>${noGrp()?'':`<h3 class="lbgh lbtop"><button type="button" class="gpill" id="lbGrp" aria-haspopup="listbox" aria-expanded="false"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><circle cx="17" cy="9.5" r="2.6"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M15 14.6c3 0 6 1.9 6 5.4"/></svg><span>${esc(curG().name)}</span><svg class="gcar" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg></button>${!window.CHAT_CAN()?'':`<a class="lbchat" href="#/chat" aria-label="Open ${esc(curG().name)} chat"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg><span>Chat</span><i class="cun" data-cun="${esc(GACT)}" hidden></i></a>`}</h3><div class="gsw" id="lbGsw" role="listbox" hidden>${GRPS.map(g=>`<button type="button" role="option" data-g="${esc(g.id)}" class="${g.id===GACT?'on':''}"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><circle cx="17" cy="9.5" r="2.6"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M15 14.6c3 0 6 1.9 6 5.4"/></svg><span>${esc(g.name)}</span><i class="cun" data-cun="${esc(g.id)}" hidden></i>${g.id===GACT?'<b>✓</b>':''}</button>`).join('')}</div>`}<div class="seg" id="lbSort"><button data-s="vis" class="${byV?'on':''}">Countries explored</button><button data-s="top" class="${byV?'':'on'}">Top explorer</button></div><div class="lb">`;
  html += rows.map((r,i)=>{ const go=r.u.id===ME?'#/profile/'+ME:'#/compare/'+r.u.id, lead=new Set(SUM.leads[r.u.id]), vc=allCountries().filter(c=>counted(c)&&stats(r.u.id,c)).sort((a,b)=>(byV?lead.has(b)-lead.has(a):0)||cname(a).localeCompare(cname(b))), fv=firstVisit(r.u.id), bnR=r.u.born||'', byFirst=(a,b)=>((b===bnR)-(a===bnR))||(fv[a]||'9').localeCompare(fv[b]||'9')||cname(a).localeCompare(cname(b)), strip=(byV?[...vc]:[...SUM.leads[r.u.id]]).sort(byFirst);
    return `<div class="card lbrow" style="cursor:pointer" data-u="${r.u.id}"><div class="row"><div class="rank">${i+1}</div><div class="av" style="background:${avBg(r.u)}">${avIn(r.u)}</div><div class="lbn"><div class="lbnm">${r.u.born?`<span class="lbborn" title="Born in ${esc(pkName(bornKey(r.u)))}">${pkFlag(bornKey(r.u),22)}</span>`:''}<a class="lbname" href="${go}" title="${r.u.id===ME?'My profile':'Head to head with '+esc(dn(r.u))}">${esc(dn(r.u))}</a></div><div class="sub lbfl">${strip.length?'':`<span class="lbnone">${byV?'No countries yet':'No top spots yet'}</span>`}${strip.slice(0,10).map(c=>circFlag(c)).join('')}${strip.length>10?`<span class="lbmore">+${strip.length-10}</span>`:''}</div></div><div class="score">${byV?r.visited:r.n}</div><span class="lbchev" aria-hidden="true">›</span></div><div class="lbx" hidden>${byV?`<div class="lbxh"><span class="lbxcr">${ico('crown',12,2.6)}</span> Top explorer in ${lead.size}</div>`:''}<div class="lbxl">${vc.map(c=>`<a class="lbxc${lead.has(c)?' lead':''}" href="#/country/${c}">${circFlag(c)}<span>${esc(cname(c))}</span>${lead.has(c)?ico('crown',11,2.6):''}</a>`).join('')||'<span class="sub">No countries yet</span>'}</div></div></div>`; }).join('');
  html += S.users.length>1 || !window.ATLAS_REAL ? `</div><h3 class="lbl lbh2h">Head to head</h3>${vsPicker(null)}` : `</div><div class="sub" style="margin:10px 0 14px">${noGrp()?NOGRP:curG().code?'You’re the first one here. Share the invite link to compare maps with friends.':'It’s just you for now. Open an invite link from a friend to compare maps.'}</div>${curG().code?`<a class="btn" href="#/invite" style="text-decoration:none">Invite friends</a>`:noGrp()?`<a class="btn" href="#/groups" style="text-decoration:none">Create new group</a>`:''}`;
  html += `<h3>Closest races</h3><div class="clist">`;
  const races = allCountries().map(c=>({c,b:board(c)})).filter(x=>x.b.length>1).sort((a,b)=>(a.b[0].score-a.b[1].score)-(b.b[0].score-b.b[1].score)).filter(x=>x.b[0].score-x.b[1].score<=5);
  html += (races.length?'':'<div class="sub">No races within 5 points right now</div>')+races.map(({c,b})=>`<div class="card" onclick="location.hash='#/country/${c}'"><div class="row">${flagImg(c,30)}<div><b>${esc(cname(c))}</b><div class="sub rc">${rcAv(user(b[0].uid))}${esc(dn(user(b[0].uid)))} ${pct(b[0].score)}<span class="rcvs">vs</span>${rcAv(user(b[1].uid))}${esc(dn(user(b[1].uid)))} ${pct(b[1].score)}</div></div><div class="score" style="font-size:14px;color:${b[0].uid===ME?'#2f9a5f':'var(--gold)'}">+${f1(b[0].score-b[1].score)}</div></div></div>`).join('');
  html += `</div><div>`;
  openSheet(html+'</div>', 'full');
  // overlapping flags: exactly 10, then +N
  body.querySelectorAll('#lbSort button').forEach(b=>b.onclick=()=>{ const st=body.scrollTop; LBSORT=b.dataset.s; showLeaderboard(); body.scrollTop=st; });
  window.CHAT_COUNT();
  { const gp=body.querySelector('#lbGrp'), sw=body.querySelector('#lbGsw'); if(gp&&sw){ gp.onclick=e=>{ e.stopPropagation(); sw.hidden=!sw.hidden; gp.setAttribute('aria-expanded',!sw.hidden); };
    sw.querySelectorAll('button').forEach(b=>b.onclick=()=>{ const st=body.scrollTop; if(b.dataset.g!==GACT){ GACT=b.dataset.g; saveG(); applyGroup(); if(PLAYER && !user(PLAYER)) PLAYER=null; refresh(); renderLegend(); toast('Comparing with '+curG().name); } showLeaderboard(); body.scrollTop=st; }); } }
  body.querySelectorAll('.lbrow').forEach(c=>{ c.onclick=e=>{ if(e.target.closest('a')) return; const x=c.querySelector('.lbx'), o=x.hidden; x.hidden=!o; c.classList.toggle('open',o); }; });
  body.querySelectorAll('a[href^="#/compare/"]').forEach(a=>a.addEventListener('click',()=>{ LBRET={st:body.scrollTop, sh:sheet.scrollTop, open:[...body.querySelectorAll('.lbrow.open')].map(c=>c.dataset.u)}; }));
  if(LBRET){ const r=LBRET; LBRET=null; r.open.forEach(u=>{ const c=body.querySelector('.lbrow[data-u="'+u+'"]'); if(c){ c.classList.add('open'); c.querySelector('.lbx').hidden=false; } }); const go=()=>{ body.scrollTop=r.st; sheet.scrollTop=r.sh; }; go(); requestAnimationFrame(go); setTimeout(go,120); }
}
let cSort='pct';
const BIOMAX=35;
function showProfile(uid){
  const u = user(uid) || user(ME), cs = allCountries().filter(c=>stats(u.id,c)).map(c=>({c,s:stats(u.id,c),b:board(c)})).sort((a,b)=>b.s.score-a.s.score);
  const weeks = cs.reduce((a,x)=>a+x.s.weeks,0);
  let html = `<div class="row mehead"><div class="avwrap"><div class="av" style="background:${avBg(u)};width:52px;height:52px;font-size:22px">${avIn(u,0)}</div>${u.id===ME?`<button type="button" class="avpen" id="editPf" aria-label="Edit profile" onclick="location.hash='#/editprofile'">${ico('pen',12,2.4)}</button>`:''}</div><div style="flex:1;min-width:0"><h2 style="margin:0" class="pname">${esc(dn(u))}${u.born?`<span class="pflag" title="Born in ${esc(pkName(bornKey(u)))}"><span class="pfc">${pkCirc(bornKey(u))}</span></span>`:''}</h2>${u.id===ME?`<textarea class="pbio" id="pBio" rows="1" maxlength="${BIOMAX}" placeholder="Add a short bio" aria-label="Short bio, up to ${BIOMAX} characters" enterkeyhint="done">${esc(u.bio||'')}</textarea>`:u.bio?`<div class="pbio">${esc(u.bio)}</div>`:''}</div>${u.id===ME?`<div class="mebtns shtr"><button type="button" class="sharesm" id="shareSm" onclick="location.hash='#/share'">${ico('plane',14,2.4)} Share my map</button></div>`:''}</div>${u.id!==ME?`<button class="btn" id="viewMap">${ico('map',18,2.2)} View ${esc(dn(u))}'s map</button><button class="btn ghost" onclick="location.hash='#/compare/${u.id}'">${ico('swords',18,2.2)} Compare 1v1</button>`:''}
   ${(()=>{ const all=S.users.map(x=>allCountries().filter(c=>counted(c)&&stats(x.id,c)).length), cn=cs.filter(x=>counted(x.c)).length, pc=Math.ceil(100*(1+all.filter(n=>n>cn).length)/all.length); return pc<=25?`<div class="bpct">${ico('crown',16,2.4)}<span>Top <b>${pc}%</b> of Atlas users · ${cn} countries</span></div>`:''; })()}
   <div class="stat stat3"><div><b>${cs.filter(x=>counted(x.c)).length}</b><small>Countries</small></div><div><b>${new Set(cs.map(x=>continentOf(x.c))).size}</b><small>Continents</small></div></div>`;
  if(u.id===ME) html += `<button class="btn" onclick="location.hash='#/recap'">${ico('cal',18,2.4)} My year recap</button>`  + (n=>`<a class="torate" href="#/torate"><span class="trs">${(window.ATLAS_RI?ATLAS_RI('star',15):'')}</span><b>To rate</b><em>${n?n:'All rated'}</em><span class="trc">›</span></a>`)(rateBacklog().length) + statsHTML() + milestonesHTML() + wishHTML();
  if(u.id===ME) html += `<label for="bornSel">Birth country</label><select id="bornSel" class="bornsel"><option value="">Not set</option>${u.born&&u.bornTerr?`<option value="${esc(bornKey(u))}" data-ico="${esc(pkCirc(bornKey(u)))}" selected>${esc(u.bornTerr)}</option>`:''}${countryOptions(u.born||'').replace(/ selected/g,'').replace(u.born&&!u.bornTerr?`value="${u.born}"`:'@@',`value="${u.born}" selected`)}</select>`;
  if(u.id===ME) html += livedSumHTML();
  html += `<h3>Countries</h3><div class="seg csort">${[['pct','% explored'],['az','A to Z']].map(([k,l])=>`<button type="button" data-m="${k}" class="${cSort===k?'on':''}">${l}</button>`).join('')}</div><div class="clist">` + (cSort==='az'?[...cs].sort((a,b)=>cname(a.c).localeCompare(cname(b.c))):cs).map(({c,s,b})=>{ const lead=b[0].uid===u.id; return `<div class="card" data-c="${c}" onclick="location.hash='#/country/${c}'"><div class="row">${pfImg(c)}<div><b>${esc(cname(c))}</b><div class="sub csub">${s.livedMo?`<span class="clived">${ico('house',12,2.4)} Lived ${livedLabel(s.livedMo)}${esc(livedTerr(u.id,c))}</span>`:''}${s.bornOnly?'Born here':(n=>!n&&!s.livedMo?'Places explored, no trips':n?`${s.livedMo?' · ':''}${pl(n,'trip')} · ${durTxt(s.weeks)}`:'')(s.cur?0:S.trips.filter(t=>t.user===u.id&&t.country===c&&!t.lived).length)}</div></div><div class="score" style="font-size:16px">${pct(s.score)}</div></div></div>`; }).join('') + `</div>`;
  if(u.id===ME){
    html += `<button class="btn ghost" id="resetBtn">Reset demo data</button>`;
  }
  openSheet(html,'full'); bindYChart(body);
  const bio=body.querySelector('#pBio'); if(bio){ let was=bio.value; const v0=was, fit=()=>{ bio.style.height='auto'; bio.style.height=bio.scrollHeight+'px'; };
    bio.oninput=()=>{ let v=bio.value.replace(/\s*\n\s*/g,' '); if(v.length>BIOMAX&&v.length>=was.length) v=was.length>=BIOMAX?was:v.slice(0,BIOMAX); if(v!==bio.value) bio.value=v; was=v; fit(); }; // some phone keyboards ignore maxlength
    const sv=()=>{ if(bio.value===v0&&v0===(user(ME).bio||'')) return; /* untouched: an older, longer bio stays as saved */ const v=bio.value.trim().slice(0,BIOMAX).trim(); if(v!==(user(ME).bio||'')){ user(ME).bio=v; save(); toast(v?'Bio saved':'Bio cleared'); } if(bio.value!==v){ bio.value=was=v; fit(); } };
    bio.onchange=sv; bio.onblur=sv; bio.onkeydown=e=>{ if(e.key==='Enter'){ e.preventDefault(); bio.blur(); } }; fit(); if(document.fonts) document.fonts.ready.then(fit); }
  const vm=$('#viewMap'); if(vm) vm.onclick=()=>{ const go=()=>setPlayer(u.id); if(location.hash==='#/'||location.hash===''){ closeSheet(); go(); } else { addEventListener('hashchange',()=>setTimeout(go,30),{once:true}); location.hash='#/'; } };
  const csg=body.querySelector('.csort'), cl=body.querySelector('.clist'); if(csg&&cl) csg.addEventListener('click',e=>{ const b=e.target.closest('button[data-m]'); if(!b||b.dataset.m===cSort) return; cSort=b.dataset.m; csg.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b)); const ord=(cSort==='az'?[...cs].sort((a,b)=>cname(a.c).localeCompare(cname(b.c))):cs).map(x=>x.c); ord.forEach(c=>{ const el=cl.querySelector('.card[data-c="'+c+'"]'); if(el) cl.appendChild(el); }); });
  body.querySelectorAll('[data-unwish]').forEach(b=>b.onclick=e=>{ e.stopPropagation(); WISH=WISH.filter(x=>x!==b.dataset.unwish); saveWish(); showProfile(ME); });
  const bsl=$('#bornSel'); if(bsl) bsl.onchange=()=>{ const me=ALLU.find(x=>x.id===ME); setBorn(me,bsl.value); save(); refresh(); route(); toast(me.born?'Birth country set':'Birth country cleared'); };
  const rb = $('#resetBtn'); if(rb && window.ATLAS_REAL) rb.hidden = true; // demo data never goes into a real account
  // Signed-in accounts with a saved baseline: reset restores that snapshot (trips, places, ratings) instead of wiping to demo data.
  if(rb && window.ATLAS_SB && window.ATLAS_REAL) ATLAS_SB.from('baselines').select('label,state').maybeSingle().then(({data})=>{ if(!data||!data.state) return; rb.hidden=false; rb.textContent='Reset to my saved baseline';
    rb.onclick = () => { if(!confirm('Restore your saved baseline ('+(data.label||'snapshot')+')? Changes since then are replaced.')) return; Object.entries(data.state).forEach(([k,v])=>localStorage.setItem(k,v)); toast('Baseline restored'); setTimeout(()=>{ try{ window.ATLAS_FLUSH&&ATLAS_FLUSH(); }catch(e){} location.reload(); },1500); }; }).catch(()=>{});
  if(rb && !window.ATLAS_REAL) rb.onclick = () => { if(confirm('Reset all trips to the demo data?')){ S = seed(); lvMigrate(); ALLU = S.users; applyGroup(); save(); refresh(); showProfile(ME); toast('Demo data restored'); } };
}

// ---------- Places I've lived ----------
const livedTerr = (uid,c) => { const l=S.trips.filter(t=>t.user===uid&&t.country===c&&+t.lived>0), n=[...new Set(l.map(t=>t.terr).filter(Boolean))]; return n.length ? (l.every(t=>t.terr)?' in ':' incl. ')+n.join(', ') : ''; }; // names the territory on the parent's profile row
const livedList = () => S.trips.filter(t=>t.user===ME&&+t.lived>0).sort((a,b)=>(b.current?1:0)-(a.current?1:0)||String(b.start).localeCompare(String(a.start)));
function livedSumHTML(){ const L=livedList();
  return `<h3>Places I've lived</h3><a class="card lvsum" href="#/lived">${L.length?L.map(t=>`<div class="lvsr"><span class="pfc">${pkCirc(livedKey(t))}</span><span><b>${esc(pkName(livedKey(t)))}</b><small>${ymLabel(t.lived)}</small></span>${t.current?'<em class="lvnow">Now</em>':''}</div>`).join(''):'<div class="sub">Add the places you have lived, 2 months or more.</div>'}<span class="lvedit">${L.length?'Edit':'Add'} ›</span></a>`; }
function showLived(){ const L=livedList(), ymIn=(cls,m,now)=>`<div class="lvym"><input type="number" class="pkn ${cls}y" min="0" max="99" value="${Math.floor(m/12)}" inputmode="numeric" aria-label="Years"><span>years</span><input type="number" class="pkn ${cls}m" min="0" max="11" value="${m%12}" inputmode="numeric" aria-label="Months"><span>months</span>${now}</div>`;
  const row=t=>`<div class="card lvl" data-id="${esc(t.id)}"><div class="row">${pkFlag(livedKey(t),26)}<b class="lvlc">${esc(pkName(livedKey(t)))}</b><button type="button" class="trx lvldel" aria-label="Remove">×</button></div>
    <input type="number" class="pfin lvlyr" min="1900" max="2100" placeholder="First year there" value="${t.year||''}" inputmode="numeric" aria-label="First year there">${ymIn('lvl',+t.lived,`<label class="lvcur"><input type="checkbox" class="lvlnow"${t.current?' checked':''}> I live here now</label>`)}</div>`;
  openSheet(`<h2>Places I've lived</h2><div class="sub">Living somewhere counts as 2+ months consecutively in one stretch (e.g., study abroad, internship, work project relocation).</div>
    ${L.map(row).join('')||'<div class="sub lvnone">Nothing yet.</div>'}
    <div class="card lvl lvnew"><b>Add a place</b><select id="lvaC" class="bornsel"><option value="">Choose a country</option>${countryOptions('').replace(/ selected/g,'')}</select><input type="number" id="lvaYr" class="pfin" min="1900" max="2100" placeholder="First year there" inputmode="numeric" aria-label="First year there">${ymIn('lva',12,'<label class="lvcur"><input type="checkbox" id="lvaNow"> I live here now</label>')}<button type="button" class="btn" id="lvaGo">Add place</button></div>
    <button class="btn ghost" onclick="location.hash='#/profile'">‹ Back to profile</button>`,'full');
  const keep=()=>{ const st=sheet.scrollTop; showLived(); keepScroll(st); }, rd=(el,cls)=>Math.max(0,Math.round(+el.querySelector('.'+cls+'y').value||0))*12+Math.max(0,Math.min(11,Math.round(+el.querySelector('.'+cls+'m').value||0)));
  body.querySelectorAll('.lvl[data-id]').forEach(el=>{ const t=S.trips.find(x=>x.id===el.dataset.id); if(!t) return;
    const upd=()=>{ const mo=rd(el,'lvl'), fy=Math.round(+el.querySelector('.lvlyr').value||0); if(fy>=1900&&fy<=2100){ t.year=fy; t.start=fy+'-01-01'; } else delete t.year;
      if(mo<LIVED_MIN){ t.lived=Math.max(1,mo); toast('Under 2 months counts as a trip, moved to trips'); } else t.lived=mo; delete t.nd; save(); refresh(); keep(); };
    el.querySelector('.lvlyr').onchange=upd; el.querySelectorAll('.lvlm,.lvly').forEach(x=>x.onchange=upd);
    el.querySelector('.lvlnow').onchange=e=>{ if(e.target.checked){ setCurrent(t); } else delete t.current; save(); refresh(); keep(); };
    el.querySelector('.lvldel').onclick=()=>{ if(!confirm(`Remove ${pkName(livedKey(t))}${t.city?' ('+t.city+')':''} from places you've lived?`)) return; if((t.places||[]).length){ delete t.lived; delete t.current; delete t.city; t.weeks=1; } else S.trips=S.trips.filter(x=>x!==t); save(); refresh(); keep(); }; });
  $('#lvaGo').onclick=()=>{ const el=body.querySelector('.lvnew'), c=normCode($('#lvaC').value||''), mo=rd(el,'lva'), city=''; if(!c){ toast('Choose a country first'); $('#lvaC').focus(); return; }
    const fy=Math.round(+$('#lvaYr').value||0), okY=fy>=1900&&fy<=2100, t={id:'l'+Date.now().toString(36), user:ME, country:c, start:okY?fy+'-01-01':new Date().toISOString().slice(0,10), ...(okY?{year:fy}:{}), weeks:0, lived:Math.max(1,mo), places:[], ...(city?{city}:{})};
    if(mo>=LIVED_MIN && S.trips.some(x=>x.user===ME&&x.country===c&&!x.lived) && !confirm(`You lived in ${cname(c)}, so its trips fold into this entry (places are kept). Continue?`)) return;
    S.trips.push(t); if(mo<LIVED_MIN){ toast('Under 2 months counts as a trip, saved as a trip'); lvNorm(); } else { foldTrips(t); if($('#lvaNow').checked) setCurrent(t); } save(); refresh(); keep(); if(mo>=LIVED_MIN) toast('Added to places you\'ve lived'); }; }

// ---------- wishlist page ----------
function showWishlist(){ openSheet(`<h2>Wish list</h2><div class="sub">Places you want to explore next.</div>`+wishHTML().replace(/^<h3>.*?<\/h3>/,''),'full');
  body.querySelectorAll('[data-unwish]').forEach(b=>b.onclick=e=>{ e.stopPropagation(); WISH=WISH.filter(x=>x!==b.dataset.unwish); saveWish(); showWishlist(); }); }
// ---------- my groups ----------
const NOGRP = 'You’re not in a group yet. Create one, or open an invite link from a friend to join theirs.';
// Name a group and create it. Signed in, the server makes it with its invite link, and the invite page opens so people can be added.
function newGroup(w, cancel){ w.innerHTML=`<div class="gcard gnewf"><b>New group</b><input class="gin" id="gNewIn" maxlength="40" placeholder="Group name" aria-label="Group name" autocomplete="off"><div class="acmsg bad" role="alert"></div><div class="gnewbt">${cancel?'<button type="button" class="btn ghost" id="gNewX">Cancel</button>':''}<button type="button" class="btn" id="gNewOk">Create</button></div></div>`;
  const inp=w.querySelector('#gNewIn'), ok=w.querySelector('#gNewOk'), x=w.querySelector('#gNewX'), msg=w.querySelector('.acmsg');
  const mk=async()=>{ const v=inp.value.trim(); if(!v){ inp.focus(); return; } if(ok.disabled) return;
    if(!window.ATLAS_REAL){ const g={id:'g'+Date.now().toString(36), name:v, members:[ME]}; GRPS.push(g); setGrp(g.id); toast('Created '+v); showGroups(); return; }
    ok.disabled=true; ok.textContent='Creating…'; msg.textContent=''; const r=await window.ATLAS_NEW_GROUP(v);
    if(r.err){ ok.disabled=false; ok.textContent='Create'; msg.textContent=r.err; return; }
    GACT=r.id; ATLAS_PEOPLE_CHANGED(); saveG(); toast('Created '+r.name); if(!inp.isConnected) return; if(location.hash==='#/invite') route(); else location.hash='#/invite'; };
  ok.onclick=mk; if(x) x.onclick=cancel; inp.onkeydown=ev=>{ if(ev.key==='Enter') mk(); if(ev.key==='Escape'&&cancel) cancel(); }; return inp; }
function showGroups(){
  const card = g => { const ms = gMembers(g), on = g.id===GACT;
    return `<div class="gcard${on?' on':''}" data-g="${g.id}"><div class="ghead"><b class="gname">${esc(g.name)}</b>${on?'<span class="gcur">Current</span>':''}${window.ATLAS_REAL?'':`<button class="gren" data-r="${g.id}" aria-label="Rename ${esc(g.name)}">✎ Rename</button>`}</div>
      <div class="gavs">${ms.map(u=>`<span class="gm"><span class="av" style="background:${avBg(u)};box-shadow:0 0 0 2.5px ${u.color}">${avIn(u)}</span><small>${esc(u.id===ME?'Me':u.name)}</small></span>`).join('')}<a class="gm mkgadd" href="#/invite" data-ig="${g.id}" aria-label="Invite to ${esc(g.name)}"><span class="av ginv">${ico('userplus',18,2.2)}</span><small>Invite</small></a></div>
      <div class="sub">${ms.length}/${GMAX} explorers</div></div>`; };
  openSheet(`<h2>Friend groups</h2>${noGrp()?`<div class="sub gnone">${NOGRP}</div>`:`<div class="glist">${GRPS.map(card).join('')}</div>`}<div class="gnew" id="gNew"><button type="button" class="btn${noGrp()?'':' ghost'}" id="gNewB">${ico('plus',16,2.6)} Create new group</button></div>`,'full');
  { const nb=$('#gNewB'); nb.onclick=e=>{ e.stopPropagation(); newGroup($('#gNew'), showGroups).focus(); }; }
  body.querySelectorAll('.mkgadd[data-ig]').forEach(a=>a.onclick=e=>{ e.stopPropagation(); if(a.dataset.ig!==GACT){ GACT=a.dataset.ig; saveG(); applyGroup(); if(PLAYER && !user(PLAYER)) PLAYER=null; refresh(); renderLegend(); } }); // invite icon lives in the row itself, so it survives re-render (batch4)
  document.querySelectorAll('.gcard[data-g]').forEach(c=>c.onclick=e=>{ if(e.target.closest('.gren')||e.target.closest('input')||e.target.closest('.mkgadd')) return; GACT=c.dataset.g; saveG(); applyGroup(); if(PLAYER && !user(PLAYER)) PLAYER=null; refresh(); renderLegend(); toast('Switched to '+curG().name); showGroups(); });
  document.querySelectorAll('.gren').forEach(b=>b.onclick=e=>{ e.stopPropagation(); const g=GRPS.find(x=>x.id===b.dataset.r), nm=b.parentNode.querySelector('.gname');
    const inp=document.createElement('input'); inp.className='gin'; inp.value=g.name; inp.maxLength=40; nm.replaceWith(inp); b.textContent='Save'; inp.focus(); inp.select();
    const done=()=>{ const v=inp.value.trim(); if(v){ g.name=v; saveG(); } showGroups(); };
    b.onclick=ev=>{ ev.stopPropagation(); done(); }; inp.onkeydown=ev=>{ if(ev.key==='Enter') done(); if(ev.key==='Escape') showGroups(); }; });
}

// ---------- 1v1 compare ----------
const CONT_ORDER = ['Europe','Asia','North America','South America','Africa','Oceania'];
function vsData(oid){
  const visitedBy = id => new Set(allCountries().filter(c=>stats(id,c)));
  const mv = visitedBy(ME), tv = visitedBy(oid), cat = {};
  new Set([...mv,...tv]).forEach(c=>{
    const lead = board(c)[0].uid, m = mv.has(c), t = tv.has(c);
    cat[c] = m&&t ? (lead===ME?'you':lead===oid?'them':'other') : m ? (lead===ME?'onlyyou':'other') : (lead===oid?'onlythem':'other');
  });
  const ml = SUM.leads[ME], tl = SUM.leads[oid], common = [...mv].filter(c=>tv.has(c));
  return {mv, tv, cat, ml, tl, common};
}
function vsPicker(cur){ return `<div class="vspick">${S.users.filter(u=>u.id!==ME).map(u=>`<a class="vsp${u.id===cur?' on':''}" href="#/compare/${u.id}" style="--c:${u.color}"><span class="av" style="background:${avBg(u)}">${avIn(u)}</span>${esc(dn(u))}</a>`).join('')}</div>`; }
function setH2H(oid){
  H2H = oid ? {oid, col:h2hColors(oid)} : null;
  document.body.classList.toggle('h2h', !!H2H);
  let bar=$('#h2hbar'); if(!bar){ bar=document.createElement('div'); bar.id='h2hbar'; document.body.appendChild(bar); }
  if(!H2H){ bar.hidden=true; } else { const me=user(ME), o=user(oid), v=Object.values(H2H.col), n=k=>v.filter(x=>x[1]===k).length;
    bar.hidden=false;
    bar.innerHTML=`<div class="hh"><b class="hhn">${rcAv(me)}Me vs ${rcAv(o)}${esc(o.name)}</b><span class="hhb"><button id="h2hRk" aria-label="Back to rankings">‹ Back to rankings</button><button id="h2hX" aria-label="Exit head to head">✕ Exit</button></span></div>
     <div class="hpick">${S.users.filter(u=>u.id!==ME).map(u=>`<a class="${u.id===oid?'on':''}" href="#/compare/${u.id}">${esc(dn(u))}</a>`).join('')}</div>
     <div class="hleg"><span><i style="background:${me.color};opacity:.45"></i>Only me <em>${n('om')}</em></span><span><i style="background:${o.color};opacity:.45"></i>Only ${esc(o.name)} <em>${n('ot')}</em></span><span><i style="background:${me.color}"></i>Both, I lead <em>${n('bm')}</em></span><span><i style="background:${o.color}"></i>Both, ${esc(o.name)} leads <em>${n('bt')}</em></span></div>`;
    $('#h2hX').onclick=()=>{ location.hash=LBRET?'#/leaderboard':'#/'; }; $('#h2hRk').onclick=()=>{ location.hash='#/leaderboard'; }; }
  if(G && G.getLayer && G.getLayer('cfill')) applyBase();
}
function showCompare(oid){
  if(!oid){ const f=S.users.find(u=>u.id!==ME); if(f) oid=f.id; }
  const o = user(oid); if(!o || oid===ME){ location.hash='#/leaderboard'; return; }
  const me = user(ME), d = vsData(oid);
  const col = {you:me.color, them:o.color, onlyyou:mix(me.color,.55), onlythem:mix(o.color,.55), other:'#cfc6b8'};
  const lab = {you:'Most explored by me', them:'Most explored by '+esc(o.name), onlyyou:'Only me', onlythem:'Only '+esc(o.name), other:'Both, someone else explored most'};
  const tile = (v,l,c) => `<div><b style="${c?'color:'+c:''}">${v}</b><small>${l}</small></div>`;
  let html = `<div class="vshead"><div class="av" style="background:${avBg(me)}">${avIn(me)}</div><span>vs</span><div class="av" style="background:${avBg(o)}">${avIn(o)}</div><h2 style="margin:0 0 0 6px">Me vs ${esc(o.name)}</h2></div>
   <div class="sub" style="margin-top:6px">Compare against:</div>${vsPicker(oid)}
   <div class="sub">Each country is colored by who has explored it most.</div>
   <div id="vsmap"></div>
   <div class="mlegend" id="vslegend">${Object.keys(col).map(k=>`<span><i style="background:${col[k]}"></i>${lab[k]}</span>`).join('')}</div>
   <div class="stat vsstat">${tile([...d.tv].filter(counted).length, esc(o.name)+"'s total")}${tile(d.ml.length,'I explored most',me.color)}${tile(d.tl.length,esc(o.name)+' explored most',o.color)}</div>
   <h3>Continent race</h3><div class="race">`;
  const conts = CONT_ORDER.concat([...new Set([...d.ml,...d.tl].map(continentOf))].filter(c=>!CONT_ORDER.includes(c)));
  html += conts.map(ct=>{
    const a = d.ml.filter(c=>continentOf(c)===ct).length, b = d.tl.filter(c=>continentOf(c)===ct).length, tot = Math.max(a+b,1);
    const verdict = a>b ? `<em style="color:${me.color}">I explored more</em>` : b>a ? `<em style="color:${o.color}">${esc(o.name)} explored more</em>` : `<em>Tied</em>`;
    return `<div class="rrow"><div class="rtop"><b>${esc(ct)}</b>${verdict}</div><div class="rbar"><i style="width:${a/tot*100}%;background:${me.color}"></i><i style="width:${b/tot*100}%;background:${o.color}"></i></div><div class="rnum"><span>${a}</span><span>${b}</span></div></div>`;
  }).join('') + `</div><button class="btn" onclick="location.hash='#/share'">${ico('share',18,2.4)} Share my map</button>`;
  openSheet(html,'full');
  if(!window.L) return;
  MAP = L.map('vsmap', {zoomControl:false, attributionControl:true, scrollWheelZoom:false, worldCopyJump:false, minZoom:0}).setView([25,10], 0.6);
  L.geoJSON({type:'FeatureCollection', features:FEATURES}, {style:f=>{ const k = d.cat[codeOf(f)]; return {color:'#fff', weight:.6, fillColor:k?col[k]:'#ece6da', fillOpacity:1}; },
    onEachFeature:(f,l)=>{ const k=d.cat[codeOf(f)]; if(k) l.bindPopup(`<b>${esc(cname(codeOf(f)))}</b><br>${k==='you'||k==='them'?`<span class="lcr" style="background:${col[k]}">${ico('crown',10,2.6)}</span>`:''}${lab[k]}`); }}).addTo(MAP);
  MAP.fitBounds([[-56,-170],[78,180]]);
}

// ---------- share card ----------
async function drawShareCard(){
  const W=1080, H=1350, cv=document.createElement('canvas'); cv.width=W; cv.height=H; const x=cv.getContext('2d');
  const me=user(ME), visited=allCountries().filter(c=>stats(ME,c)), vis=new Set(visited), conts=new Set(visited.map(continentOf).filter(c=>CONT7.includes(c))), E=badgeEarned(ME);
  const fd=firstDates(), flagCodes=visited.filter(counted).sort((a,b)=>String(fd[a]).localeCompare(String(fd[b]))).map(c=>[c,iso2(c)]).filter(([c,a])=>a);
  const imgs=await Promise.all(flagCodes.slice(0,13).map(([c,a])=>new Promise(r=>{ const im=new Image(); im.onload=()=>r(im); im.onerror=()=>r(null); im.src=`assets/flags-circle/${a.toLowerCase()}.svg`; })));
  x.fillStyle='#fbf6ee'; x.fillRect(0,0,W,H);
  x.fillStyle='#fff'; x.beginPath(); x.roundRect(48,48,W-96,H-96,48); x.fill();
  const LY=150; x.fillStyle='#2d2a32'; x.font='900 72px Nunito, sans-serif'; x.textBaseline='alphabetic'; x.fillText('Atl', 100, LY); let logoEnd; { const aw=x.measureText('Atl').width, sz=72*0.56, ox=100+aw+72*0.02, oy=LY-sz, k=sz/60; x.save(); x.translate(ox,oy); x.scale(k,k);
    x.lineWidth=11; x.strokeStyle='#2d2a32'; x.beginPath(); x.arc(26,33,20,0,7); x.stroke(); x.fillStyle='#f0705f'; x.beginPath(); x.moveTo(26,18); x.lineTo(30.2,33); x.lineTo(21.8,33); x.fill();
    x.fillStyle='#2d2a32'; x.beginPath(); x.moveTo(26,48); x.lineTo(21.8,33); x.lineTo(30.2,33); x.fill(); x.fillStyle='#fff'; x.beginPath(); x.arc(26,33,2.6,0,7); x.fill(); x.fillStyle='#2d2a32'; x.beginPath(); x.roundRect(41,13,11,40,5.5); x.fill(); x.restore();
    const sx=ox+sz-72*0.07; x.fillText('s', sx, LY); logoEnd=sx+x.measureText('s').width; }
  x.fillStyle='#8a8090'; x.font='700 32px Nunito, sans-serif'; x.fillText('Explore the world with friends', logoEnd+28, LY-8);
  const mx=100, my=210, mw=W-200, mh=mw/2.1;
  x.fillStyle='#eef5f7'; x.beginPath(); x.roundRect(mx-20,my-20,mw+40,mh+40,28); x.fill();
  const P=([lng,lat])=>[mx+(lng+180)/360*mw, my+(84-lat)/(84+58)*mh];
  x.save(); x.beginPath(); x.rect(mx-20,my-20,mw+40,mh+40); x.clip();
  FEATURES.forEach(f=>{ const g=f.geometry, polys = g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[]; const c=codeOf(f); if(c==='ATA') return;
    x.fillStyle = vis.has(c)?me.color : '#e4ddd0'; x.strokeStyle='#fff'; x.lineWidth=1;
    polys.forEach(p=>{ x.beginPath(); p.forEach(r=>r.forEach((pt,i)=>{ const [a,b]=P(pt); i?x.lineTo(a,b):x.moveTo(a,b); })); x.fill('evenodd'); x.stroke(); }); });
  x.restore();
  const ly=my+mh+62; x.font='700 30px Nunito, sans-serif'; let lx=100; [[me.color,'Visited'],['#e4ddd0','Not yet']].forEach(([c,l])=>{ x.fillStyle=c; x.beginPath(); x.arc(lx+18,ly,16,0,7); x.fill(); x.fillStyle='#3a3340'; x.fillText(l,lx+46,ly+10); lx += 46+x.measureText(l).width+48; });
  const sy=ly+50, g=20, bw=(W-200-g)/2, bh=170;
  [[visited.filter(counted).length,'Countries visited'],[conts.size,'Continents visited'],[E.un.size,'UNESCO sites'],[E.np.size,'US national parks']].forEach(([v,l],i)=>{
    const bx=100+(i%2)*(bw+g), by=sy+Math.floor(i/2)*(bh+g); x.fillStyle='#fbf6ee'; x.beginPath(); x.roundRect(bx,by,bw,bh,28); x.fill();
    x.textAlign='center'; x.fillStyle=i?'#3a3340':me.color; x.font='600 88px Fredoka, sans-serif'; x.fillText(v, bx+bw/2, by+100); x.fillStyle='#8a8090'; let fz=26; do{ x.font=`800 ${fz}px Nunito, sans-serif`; }while(x.measureText(l.toUpperCase()).width>bw-24 && --fz>12); x.fillText(l.toUpperCase(), bx+bw/2, by+145); x.textAlign='left'; });
  const fy=sy+2*bh+g+40, fs=56, fg=10, fl=imgs.filter(Boolean), more=flagCodes.length-fl.length, tw=fl.length*(fs+fg)-fg+(more>0?fg+fs+20:0); let fx=(W-tw)/2;
  fl.forEach(im=>{ x.save(); x.beginPath(); x.arc(fx+fs/2,fy+fs/2,fs/2,0,7); x.clip(); x.drawImage(im,fx,fy,fs,fs); x.restore(); fx+=fs+fg; });
  if(more>0){ x.fillStyle='#8a8090'; x.font='800 28px Nunito, sans-serif'; x.fillText('+'+more, fx+4, fy+fs/2+10); }
  return cv;
}
async function showShare(){
  openSheet(`<h2>Share my map</h2><div class="sub">A card of the countries you have visited.</div><div class="sharewrap"><img id="shareImg" alt="Share card"></div><button class="btn" id="shareBtn">${ico('share',18,2.4)} Share</button><button class="btn ghost" id="dlBtn">${ico('dl',18,2.4)} Download PNG</button>`,'full');
  try{ await document.fonts.ready; }catch(e){}
  const cv = await drawShareCard(); $('#shareImg').src = cv.toDataURL('image/png');
  const blob = await new Promise(r=>cv.toBlob(r,'image/png')), file = new File([blob],'atlas-map.png',{type:'image/png'});
  const dl = () => { const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='atlas-map.png'; a.click(); };
  $('#dlBtn').onclick = dl;
  $('#shareBtn').onclick = async () => {
    if(navigator.canShare && navigator.canShare({files:[file]})){ try{ await navigator.share({files:[file], title:'My Atlas map', text:`I've explored ${pl(allCountries().filter(c=>counted(c)&&stats(ME,c)).length,'country','countries')} on Atlas`}); }catch(e){} }
    else { dl(); toast('Sharing not supported here, downloaded instead'); }
  };
}

// ---------- wishlist / stats / milestones / recap ----------
const CONT7 = ['Europe','Asia','North America','South America','Africa','Oceania','Antarctica'];
const myCountries = uid => allCountries().filter(c=>counted(c)&&stats(uid||ME,c));
function firstVisit(uid){ return firstBy(uid||ME,'key'); } // sort key per country: flag strips run earliest -> latest
function firstYears(uid){ return firstBy(uid||ME,'year'); }
function wishHTML(){
  const l = WISH.filter(c=>BYCODE[c]), wp = window.MKWISHP ? MKWISHP() : '';
  return `<h3>${ico('star',16,2.4)} Wishlist <em class="cnt">${l.length}</em></h3>` + (l.length ? `<div class="wlist">${l.map(c=>`<div class="card wrow" onclick="location.hash='#/country/${c}'"><div class="row">${pfImg(c)}<div><b>${esc(cname(c))}</b><div class="sub">${esc(continentOf(c))}${stats(ME,c)?' · Explored':''}</div></div><button class="wx" data-unwish="${c}" aria-label="Remove">✕</button></div></div>`).join('')}</div>` : `<div class="card sub wempty">${ico('star',18,2)} Tap the star on any country, city, UNESCO site, park or territory to save it here. </div>`) + wp;
}
function statsHTML(){
  const cs = myCountries(), conts = new Set(allCountries().filter(c=>stats(ME,c)).map(continentOf).filter(c=>CONT7.includes(c))), pctW = cs.length/195*100;
  const fy = firstYears(), years = {}, byYr = {}; Object.entries(fy).forEach(([c,y])=>{ if(!stats(ME,c)) return; years[y]=(years[y]||0)+1; (byYr[y]=byYr[y]||[]).push(c); });
  const ys = Object.keys(years).map(Number), y0 = Math.min(...ys), y1 = Math.max(...ys, new Date().getFullYear()), mx = Math.max(1,...Object.values(years));
  const bars = ys.length ? Array.from({length:y1-Math.min(y0,y1-10)+1},(_,i)=>Math.min(y0,y1-10)+i) : []; // continuous years, 11 in view, scroll right for older/more
  const rows = S.users.map(u=>({u,n:myCountries(u.id).length})).sort((a,b)=>b.n-a.n), rank = rows.findIndex(r=>r.u.id===ME)+1;
  return `<h3>${ico('globe',16,2.4)} Stats</h3><div class="stx">
   <div class="card sring"><svg viewBox="0 0 42 42" width="74" height="74"><circle cx="21" cy="21" r="16" fill="none" stroke="#f1eadf" stroke-width="6"/><circle cx="21" cy="21" r="16" fill="none" stroke="var(--jeff)" stroke-width="6" stroke-linecap="round" stroke-dasharray="${(pctW/100*100.5).toFixed(1)} 100.5" transform="rotate(-90 21 21)"/></svg><div><b>${f1(pctW)}%</b><small>of the world</small><div class="sub">${cs.length} of 195 countries</div></div></div>
   <div class="card"><div class="shd"><b>${conts.size}<span>/7</span></b><small>continents</small></div><div class="c7">${[...CONT7].sort((a,b)=>(conts.has(b)-conts.has(a))||a.localeCompare(b)).map(c=>`<span class="${conts.has(c)?'on':''}">${c.replace('North ','N. ').replace('South ','S. ')}</span>`).join('')}</div></div>
   <div class="card ychart"><div class="shd"><small>New countries by year</small></div>${ys.length?`<div class="ybars">${bars.map(y=>{ const n=years[y]||0, l=byYr[y]||[]; return `<button type="button" class="yb" data-y="${y}" data-n="${n}" data-c="${esc(l.map(cname).join(', '))}" aria-label="${y}: ${n} new"><b>${n||''}</b><i style="height:${n/mx*100}%"></i><span>'${String(y).slice(2)}</span></button>`; }).join('')}</div><div class="xl">Year of first visit</div><div class="ytip" hidden></div>`:'<div class="sub">No trips yet</div>'}</div></div>`;
}
function bindYChart(root){ const ch=root.querySelector('.ychart'); if(!ch) return; const tip=ch.querySelector('.ytip'); const ybs=ch.querySelector('.ybars'); if(ybs){ const end=()=>{ ybs.scrollLeft=ybs.scrollWidth; }; end(); requestAnimationFrame(end); ybs.addEventListener('scroll',()=>{ tip.hidden=true; ch.querySelectorAll('.yb.on').forEach(x=>x.classList.remove('on')); },{passive:true}); }
  if(!ybs) return; // no trips yet: no bars to bind (this crashed the profile before its birth country menu was wired)
  const show=b=>{ ch.querySelectorAll('.yb').forEach(x=>x.classList.toggle('on',x===b)); const n=+b.dataset.n; tip.innerHTML=`<b>${b.dataset.y}</b> · ${n} new ${n===1?'country':'countries'}${n?`<div>${b.dataset.c}</div>`:''}`; tip.hidden=false;
    const r=b.getBoundingClientRect(), cr=ch.getBoundingClientRect(); tip.style.left=Math.max(4,Math.min(cr.width-tip.offsetWidth-4, r.left-cr.left+r.width/2-tip.offsetWidth/2))+'px'; };
  ch.querySelectorAll('.yb').forEach(b=>{ b.onmouseenter=e=>{ if(matchMedia('(hover:hover)').matches) show(b); }; b.onclick=e=>{ e.stopPropagation(); if(b.classList.contains('on')&&!tip.hidden&&matchMedia('(hover:none)').matches){ tip.hidden=true; b.classList.remove('on'); } else show(b); }; });
  ch.querySelector('.ybars').onmouseleave=()=>{ if(matchMedia('(hover:hover)').matches){ tip.hidden=true; ch.querySelectorAll('.yb').forEach(x=>x.classList.remove('on')); } }; }
// Continent silhouettes for the badges: scripts/build-continents.py draws them from the app's own map
const CONT_SHAPE = {"Europe":"M1.2 19.0L2.0 19.2L2.4 19.9L3.0 19.7L3.8 19.9L4.8 19.1L4.7 18.7L5.1 18.3L6.1 17.8L6.2 17.2L6.5 17.1L7.2 17.4L8.2 16.9L8.6 17.4L8.0 17.8L7.8 19.4L8.3 19.4L8.3 18.1L8.5 17.8L8.8 17.8L10.6 19.3L10.4 19.8L9.4 19.9L9.3 20.0L10.0 20.5L10.0 21.0L10.4 20.1L11.1 19.5L11.1 19.1L11.7 18.9L12.3 19.4L12.2 19.8L12.9 20.5L13.4 20.7L13.4 20.2L13.6 20.1L13.8 20.4L14.8 20.4L15.0 20.9L15.3 20.3L14.5 19.6L14.5 19.1L14.2 19.0L14.3 19.6L14.0 19.8L13.5 19.0L13.7 18.8L14.1 18.9L14.4 17.9L14.8 17.7L14.7 17.2L15.4 15.6L15.9 15.5L16.5 16.2L17.5 15.6L18.7 16.0L20.5 15.7L21.6 16.0L21.7 15.5L20.7 14.5L21.0 13.5L19.9 12.9L19.7 12.3L20.1 12.0L20.0 11.7L20.3 11.1L21.0 10.7L21.5 10.9L22.3 10.2L22.7 10.1L22.8 9.9L17.4 3.0L17.2 3.0L17.0 3.3L16.5 3.5L16.3 3.9L15.7 3.7L16.0 4.4L15.8 4.6L15.5 4.4L15.0 4.5L15.3 4.9L15.2 5.3L14.6 4.9L13.3 4.7L12.6 4.3L11.9 4.2L10.2 5.4L9.9 5.9L10.1 6.2L9.3 7.4L8.0 8.5L8.0 10.2L8.4 10.4L9.0 10.1L9.3 10.2L9.2 10.5L8.5 11.0L8.4 12.4L7.5 12.5L6.8 13.4L6.3 13.4L6.5 12.7L6.2 12.4L5.7 10.8L6.0 10.3L5.8 9.9L6.1 9.4L6.0 9.3L5.7 9.6L4.8 9.6L4.5 10.1L4.7 10.5L4.6 10.8L3.4 11.2L3.4 11.7L3.0 12.1L3.1 12.4L4.2 12.4L4.3 12.1L4.6 12.1L4.7 12.4L4.4 12.5L4.5 13.0L4.1 13.4L4.9 13.4L5.2 13.6L4.8 14.1L4.1 14.2L4.2 14.6L4.7 15.0L4.9 15.9L4.5 16.8L2.6 16.1L2.0 16.2L1.9 17.2L1.3 18.2L1.4 18.5zM17.6 15.3L16.9 15.4L16.9 15.1L17.5 14.8zM14.1 6.2L14.9 6.0L15.0 6.3L14.2 6.5zM9.9 12.2L10.0 12.0L10.3 12.0L10.2 11.5L10.6 11.4L10.8 11.1L11.3 10.8L11.3 10.5L10.9 10.7L10.7 10.5L11.3 9.6L12.1 9.5L11.8 11.8L11.4 12.1L10.4 12.1L10.2 12.4zM11.6 7.1L11.8 6.8L12.1 6.9L12.0 7.6L11.7 7.6zM9.4 16.8L9.7 16.6L10.8 17.7L11.6 18.0L11.8 18.3L11.8 18.8L11.5 18.8L10.8 18.4L10.7 18.1L10.1 18.0L9.4 17.0zM10.8 9.0L11.1 8.1L11.5 8.0L11.7 9.2L11.1 9.4zM2.8 5.7L3.4 6.3L4.3 6.3L4.7 6.0L4.8 5.4L3.7 5.0L3.4 4.6L2.9 4.8z","Asia":"M1.2 11.6L1.5 15.8L3.2 15.9L4.6 15.5L5.2 14.9L5.0 14.5L5.2 14.2L6.5 14.6L7.2 15.7L7.6 15.9L7.7 16.9L8.2 18.5L8.5 18.7L8.9 18.7L9.1 19.2L9.4 19.0L9.0 18.3L9.2 17.2L10.8 16.0L11.6 15.9L12.2 16.7L12.1 17.1L12.9 17.1L13.1 18.9L13.6 19.4L13.3 19.7L12.4 19.3L12.5 20.0L13.6 21.2L14.1 21.2L14.1 21.6L14.4 21.5L14.8 21.8L15.4 21.9L17.8 21.8L18.8 22.0L20.1 20.9L20.6 20.9L20.8 20.6L20.5 20.8L20.1 20.8L18.5 21.5L18.4 20.9L19.1 20.8L18.7 20.3L18.8 20.0L19.3 19.9L19.6 20.2L20.8 19.7L21.0 19.9L20.9 20.3L21.3 20.3L21.4 19.8L21.9 19.7L22.2 20.0L22.0 20.4L22.5 20.2L22.8 20.3L22.6 18.8L21.5 18.8L20.2 19.2L19.9 18.7L19.7 18.7L19.6 19.7L19.3 19.8L18.9 19.7L19.2 19.0L18.9 19.4L18.0 19.6L17.7 19.5L17.5 19.0L18.0 18.6L17.5 18.6L17.3 18.2L17.9 17.3L18.4 17.7L18.1 18.5L18.6 18.1L19.2 18.3L19.2 18.9L19.5 18.5L18.9 16.8L18.5 16.5L18.1 16.4L17.7 15.4L17.5 16.3L17.7 16.9L17.6 17.5L17.1 18.7L16.4 19.4L15.8 19.8L15.3 19.4L15.6 19.8L15.5 20.8L15.1 20.9L14.8 20.6L14.6 19.8L13.6 18.9L13.4 18.3L13.5 17.9L13.8 17.8L14.5 18.6L15.0 18.5L15.0 18.2L15.5 17.5L15.3 16.9L14.6 16.3L14.6 16.1L15.0 15.8L15.2 16.3L15.4 16.3L15.6 15.6L16.6 15.0L16.9 14.5L17.5 15.0L17.6 14.3L17.1 14.0L17.3 13.1L16.5 12.1L16.8 11.6L16.6 11.3L16.6 11.1L16.9 11.0L17.4 11.4L17.7 12.2L18.0 12.1L18.7 12.5L18.7 11.9L19.7 10.7L19.5 9.7L19.1 9.3L19.5 8.4L19.5 7.5L19.3 8.2L18.9 8.5L18.5 7.9L18.5 7.6L17.6 6.8L17.1 7.0L16.8 6.8L16.8 5.9L17.7 5.0L17.4 4.6L17.6 4.4L17.9 4.5L18.0 5.0L18.3 5.4L19.1 6.1L19.5 6.8L18.9 4.7L18.3 4.4L18.2 4.1L18.3 3.6L18.0 2.5L17.4 2.2L16.1 2.0L15.9 3.0L14.6 3.6L14.3 3.4L14.4 3.1L14.2 2.8L14.0 2.8L13.6 3.4L14.4 4.0L14.0 4.2L13.4 4.1L13.2 4.3L12.8 4.3L12.5 3.9L11.3 3.1L11.5 3.7L11.2 3.9L11.2 4.3L10.8 4.2L10.6 4.6L10.0 4.5L9.3 5.1L9.0 5.0L7.2 8.6L6.6 8.6L6.1 8.1L5.5 8.2L5.2 8.5L5.4 10.2L5.0 11.3L4.7 11.3L4.5 10.9L4.9 10.5L4.4 9.6L3.8 9.0L3.8 9.5L3.3 9.4L3.0 8.9L2.4 8.6L2.0 8.0L1.6 8.3L1.3 9.1L1.8 9.7L1.7 10.1L2.1 10.4L1.6 10.9zM17.5 10.6L17.6 9.9L18.1 9.4L18.1 8.3L18.4 8.2L18.8 8.8L18.8 9.3L19.2 9.9L19.0 10.9L18.5 11.0L18.5 11.5L18.2 11.6L18.0 11.2L18.1 10.9L17.8 11.0zM15.0 21.2L15.7 20.7L16.3 20.9L17.3 20.8L17.6 19.8L17.8 19.7L18.0 19.9L17.9 20.5L18.3 21.3L18.2 21.6L17.5 21.7L16.5 21.3L16.3 21.5L15.7 21.7L15.0 21.5z","Africa":"M2.0 7.7L2.2 8.9L2.8 9.3L3.0 10.0L4.4 11.0L5.6 10.8L6.2 10.9L7.3 10.5L8.1 10.5L8.6 11.1L9.2 11.1L9.3 11.4L9.7 11.5L9.4 12.6L10.4 14.0L11.0 15.8L10.4 17.2L10.4 17.8L11.2 19.1L11.4 20.3L12.3 21.9L12.3 22.6L12.7 22.8L14.8 22.3L16.2 21.0L16.5 20.1L17.1 19.7L17.1 18.4L18.6 17.4L18.9 16.9L18.9 15.7L18.6 15.0L18.8 13.5L21.2 11.0L22.0 9.1L21.8 8.6L20.1 9.1L19.8 9.0L19.6 8.4L17.8 6.6L17.6 5.7L16.6 4.3L16.8 3.5L16.5 2.9L15.7 2.9L15.1 3.1L13.2 2.5L12.8 2.8L12.7 3.2L12.5 3.3L11.6 3.0L11.5 2.7L10.5 2.4L10.5 1.3L10.1 1.3L8.0 1.4L7.1 1.8L6.1 1.5L5.8 2.0L5.1 2.4L4.7 3.3L3.4 4.1L2.5 5.4L2.3 5.8L2.5 6.7zM19.4 19.1L19.5 20.0L19.8 20.2L20.3 20.1L21.7 17.2L21.4 16.1L20.7 17.0L19.9 17.4L19.8 18.5z","North America":"M3.1 4.3L4.3 5.4L4.8 5.3L4.8 5.7L6.2 5.6L7.1 6.5L7.1 7.9L6.8 8.7L6.9 9.0L7.2 9.2L7.1 9.8L7.3 10.4L6.5 12.5L6.7 14.5L7.2 15.1L7.3 16.4L7.9 17.2L7.9 17.6L8.3 18.2L8.7 17.8L9.1 18.0L9.3 18.4L9.1 18.7L9.8 19.7L11.3 20.5L12.2 20.5L13.0 21.1L14.0 21.3L14.6 22.1L16.0 22.8L16.5 22.4L16.9 22.7L17.0 22.2L16.4 22.1L15.8 22.3L15.3 22.0L15.3 20.8L14.0 20.3L14.2 19.0L13.4 19.2L13.0 19.8L12.3 19.9L11.8 19.7L11.4 18.7L11.8 17.3L12.5 16.9L13.6 17.1L13.9 16.8L14.9 16.8L15.5 18.0L15.4 18.5L14.7 19.0L15.8 18.8L16.5 19.1L16.7 19.9L17.1 19.8L16.9 19.5L17.1 19.2L17.7 19.7L20.3 19.0L20.9 19.3L20.9 19.0L20.5 18.9L19.2 19.2L18.2 19.0L18.1 18.5L17.5 18.3L16.5 17.4L15.9 17.5L15.4 16.5L15.9 15.7L16.6 15.1L16.5 14.6L16.8 13.7L17.5 13.2L17.3 12.6L17.8 12.3L18.2 12.4L18.9 11.7L19.0 10.9L19.5 10.9L20.0 10.6L18.8 9.2L17.7 8.8L16.7 7.9L16.4 6.9L16.5 6.2L15.8 6.0L14.3 4.8L14.2 4.1L14.4 3.9L14.9 4.1L15.5 4.0L17.9 6.5L18.7 6.9L19.3 6.8L18.7 5.3L18.8 3.7L18.6 3.0L18.0 2.7L17.6 2.2L16.5 1.8L15.9 1.2L15.0 1.6L14.6 2.4L13.8 2.5L12.8 3.4L11.3 3.8L10.3 4.9L9.2 4.7L8.5 3.0L7.5 2.6L7.1 3.0L6.6 2.8L6.2 3.5L5.1 3.6L5.2 4.2L5.0 5.1zM18.0 11.0L18.3 10.8L18.4 10.4L18.8 10.4L18.7 11.0L18.2 11.3zM15.8 18.1L16.2 17.9L16.5 18.3L16.8 18.2L17.3 18.4L17.4 18.7L17.0 18.9L16.5 18.5L15.8 18.5zM12.8 8.5L13.5 7.6L14.2 8.0L14.6 8.0L14.9 8.3L14.8 8.7L15.0 8.9L14.9 9.8L14.2 9.9L13.1 9.3zM14.2 7.2L14.5 6.5L14.9 6.6L14.7 7.3z","South America":"M4.7 6.9L4.7 7.3L5.4 8.0L6.5 9.9L8.3 11.1L8.3 15.6L8.0 17.1L8.1 17.7L7.9 20.1L8.5 21.9L9.3 22.5L10.0 22.8L10.7 22.3L10.0 22.1L9.6 21.4L9.6 21.1L10.2 20.3L9.8 19.7L10.6 18.7L10.6 18.3L10.9 18.0L11.0 17.6L12.1 17.2L12.3 16.8L12.3 16.3L13.0 16.1L14.0 15.0L14.6 14.3L14.8 13.4L15.0 13.1L16.0 12.7L16.7 12.7L17.1 12.4L17.8 11.1L18.0 9.7L19.3 8.2L19.3 7.3L17.9 6.2L16.6 6.0L16.3 5.6L14.8 5.1L14.2 3.7L13.8 4.3L13.5 4.3L13.3 3.7L13.4 3.2L12.4 3.1L11.3 2.3L10.9 1.7L10.2 1.6L8.9 1.8L8.2 1.3L7.7 1.2L6.6 1.7L6.1 2.4L5.8 2.6L5.6 3.0L5.8 4.2L5.0 5.1L4.7 5.7L4.9 6.4z","Oceania":"M21.8 10.3L21.9 11.0L22.1 11.0L22.8 10.1zM16.5 19.5L16.6 20.1L17.1 20.0L17.8 19.3L18.2 19.3L18.7 18.7L19.2 18.6L20.1 17.8L20.3 17.5L19.7 17.4L19.7 16.7L19.2 16.0L19.3 17.3L18.8 18.0L18.4 18.1L17.8 18.7zM17.4 10.6L17.7 11.1L18.4 11.6L18.7 11.2L18.4 10.9L18.2 10.7L17.9 10.9zM1.3 12.2L1.4 13.0L1.2 13.2L2.6 15.2L2.7 16.1L3.4 16.2L4.0 15.7L5.0 15.5L5.6 14.8L7.2 14.3L7.9 14.6L8.8 15.7L9.5 15.6L9.9 16.3L10.8 16.7L11.3 18.1L11.5 18.3L11.8 18.3L12.1 17.8L12.1 17.0L11.9 17.0L11.9 17.3L11.5 17.4L11.0 17.1L10.9 16.7L11.1 16.5L11.6 16.8L12.0 16.4L12.6 16.2L13.8 13.2L13.9 11.9L13.5 11.7L13.0 10.9L12.7 10.7L12.5 10.1L11.7 9.7L11.3 8.3L10.7 7.9L10.3 6.5L11.1 5.8L11.5 5.9L12.1 6.6L13.2 6.8L13.3 6.1L12.8 6.3L12.4 6.1L12.1 5.6L12.4 5.2L13.3 5.2L14.3 4.6L14.0 4.5L13.9 4.2L13.0 3.9L13.6 4.3L13.5 4.8L12.3 5.0L9.7 4.0L9.8 6.3L10.1 6.4L10.2 6.9L9.8 9.0L9.5 9.1L9.4 8.8L8.9 8.9L8.4 8.5L8.4 7.0L7.8 7.4L6.9 7.1L6.2 7.2L6.2 7.7L5.8 8.5L5.5 8.5L5.0 8.2L4.5 8.6L4.2 9.1L3.6 9.6L3.4 10.5L2.3 11.2L1.6 11.3zM14.6 4.9L15.2 6.1L17.2 7.2L16.7 6.2L15.7 5.9z","Antarctica":"M1.2 6.6L1.6 6.7L2.5 8.5L2.9 8.3L3.3 8.6L3.0 9.1L3.2 9.9L3.7 10.1L4.3 10.0L4.7 10.4L4.4 10.8L4.7 11.2L4.2 11.9L4.2 12.6L3.9 13.0L3.9 13.3L4.1 13.8L4.6 14.1L5.0 13.5L5.4 13.6L5.7 14.2L5.3 14.6L5.4 15.1L5.9 16.6L6.5 16.5L6.8 16.8L8.3 17.5L9.3 17.2L9.8 17.5L10.0 16.7L10.2 16.6L10.5 17.0L10.6 16.7L10.1 16.3L10.0 15.8L10.5 15.7L10.8 15.9L10.7 15.2L11.2 15.1L11.6 15.3L11.4 14.7L11.9 14.7L13.2 15.8L13.5 16.5L13.4 16.9L13.1 17.0L13.0 17.6L13.6 17.6L13.8 18.1L13.9 18.5L13.7 19.2L13.2 19.4L13.2 20.2L13.8 20.5L14.7 20.5L15.1 20.7L16.2 20.8L16.3 20.5L17.1 20.3L18.0 20.4L19.4 19.7L20.0 19.0L20.0 18.5L20.5 18.3L21.0 16.8L21.9 16.3L21.7 15.5L22.3 14.7L22.7 14.6L22.7 14.1L22.3 13.8L22.5 13.3L22.3 12.8L22.8 12.6L22.4 12.5L22.3 12.2L22.4 11.2L20.2 9.2L20.3 8.9L21.2 8.7L20.6 7.0L20.7 5.9L19.7 5.2L18.0 4.9L17.6 5.0L17.2 4.7L17.1 4.1L16.8 4.6L16.1 4.5L15.9 4.1L14.9 3.9L14.5 3.4L13.6 3.6L13.3 3.4L12.8 3.5L12.1 3.2L12.0 3.8L11.5 3.3L10.4 3.7L10.2 4.0L10.1 4.6L9.7 4.6L9.8 5.5L9.5 5.5L9.3 5.3L9.3 5.5L9.7 5.9L9.2 6.5L8.8 7.4L9.1 8.3L9.4 8.2L9.6 8.4L9.1 10.3L8.8 10.4L8.5 10.3L8.4 9.9L8.6 9.7L8.9 9.0L8.3 8.3L8.0 8.3L7.9 8.6L8.3 9.2L8.4 9.7L8.0 9.8L7.8 10.2L7.1 10.1L7.4 10.8L7.2 11.1L6.4 10.4L6.1 9.2L5.4 8.3L3.8 7.8L3.7 7.5L3.2 7.9L2.9 7.9L2.7 7.0L2.2 6.6L2.4 6.0L2.2 5.3L1.9 5.5L1.7 6.2L1.5 6.0L1.4 5.5z"};
Object.entries(CONT_SHAPE).forEach(([k,d])=>{ ICO['c-'+k.replace(' ','')]=`<path d="${d}" fill="currentColor" stroke="none"/>`; });
// The year a trip is known to be from. A place ticked without a trip gets today's date as a stand-in: that is not a known year.
const tripYear=t=>{ const st=String(t.start||''), id=String(t.id||''), a=/^p(\d{13})$/.exec(id), b=/^c([0-9a-z]{8})/.exec(id), at=a?+a[1]:b?parseInt(b[1],36):0; if(t.nd) return 0; if(+t.year) return +t.year; return /^\d{4}/.test(st)&&!(at&&new Date(at).toISOString().slice(0,10)===st)?+st.slice(0,4):0; };
// Every place the Parks & nature lists offer, once each: a park across a border is one place
const allLands=()=>[...new Set(FEATURES.map(codeOf))].filter(c=>counted(c)&&!TERR_OF[c]); // everything in the country picker, visited or not
let NATALL=null; const natAll=()=>NATALL||(NATALL=allLands().flatMap(c=>siteGroupItems(c).Nature.map(([n,x])=>({c,n,x,k:xbOf(c,n)||c+'|'+n}))));
function natSeen(E){ const m={}, out=new Set(); natAll().forEach(({c,n,x,k})=>{ if(out.has(k)) return; const sel=m[c]=m[c]||myPlaces(c); if((x&&extraOf(c,x).has(n))||(c==='USA'&&x==='np'&&E.np.has(n))||E.un.has(n)||linkedOn(c,sel,n)) out.add(k); }); return out; }
// On the map with an entry of their own, but not among the app's 195 countries: a sweep never needs them
const NOT195=new Set(['TWN','KOS','SOL','CYN','IOA','ATC','KAS']);
// The map files these island countries under open ocean
const contIn=c=>({SYC:'Africa',MUS:'Africa',MDV:'Asia'})[c]||continentOf(c);
function milestones(){
  const cs = myCountries(), conts = new Set(allCountries().filter(c=>stats(ME,c)).map(continentOf)), seen = [], mine = S.trips.filter(t=>t.user===ME), me = user(ME);
  mine.forEach(t=>(t.places||[]).forEach(x=>seen.push(rawType(t.country,x))));
  const has = t => seen.includes(t), n = cs.length, cities = mine.reduce((a,t)=>a+(t.places||[]).filter(x=>rawType(t.country,x)==='City').length,0);
  const E = badgeEarned(ME), un = E.un.size, parkSet = new Set([...E.np]); mine.forEach(t=>{ if(t.country!=='USA') (t.places||[]).forEach(x=>{ if(rawType(t.country,x)==='National park') parkSet.add(t.country+':'+x); }); }); Object.keys(window.NAT_PARKS||{}).forEach(c=>extraOf(c,'np').forEach(x=>parkSet.add(c+':'+x))); Object.keys(SITE_LINK).forEach(c=>{ const NL=((window.NAT_PARKS||{})[c]||{}).list||[]; if(c!=='USA') SITE_LINK[c].forEach(([a,w])=>{ if(NL.includes(a) && mine.some(t=>t.country===c&&hasPlace(c,new Set(t.places||[]),w))) parkSet.add(c+':'+a); }); });
  const parks = E.np.size, lived = new Set(mine.filter(t=>t.lived && t.country!==(me&&me.born)).map(t=>t.country)), born = me && me.born;
  const yrC = {}; mine.filter(t=>!t.lived&&t.start&&counted(t.country)).forEach(t=>{ const y=String(t.year||t.start).slice(0,4); (yrC[y]=yrC[y]||new Set()).add(t.country); }); const yrMax = Math.max(0,...Object.values(yrC).map(x=>x.size)), longT = Math.max(0,...mine.filter(t=>!t.lived).map(t=>+t.weeks||0));
  const fr = (v,g) => `${Math.min(v,g)}/${g}`, best = a => a.reduce((m,x)=>x[0]/x[1]>m[0]/m[1]?x:m,[0,1]), frb = a => { const b=best(a); return `${b[0]}/${b[1]}`; };
  const fullC = a => a.filter(x=>x[1]>0&&x[0]>=x[1]).length;
  const npC = cs.map(c=>{ const s=stats(ME,c); return [s?s.parks:0, s?s.parkTotal:0]; }).filter(x=>x[1]>0);
  const unC = cs.map(c=>{ const l=whcOf(c); return [l.filter(x=>E.un.has(x)).length, l.length]; }).filter(x=>x[1]>0);
  const contTot = {}; FEATURES.forEach(f=>{ const c=codeOf(f); if(counted(c)&&!TERR_OF[c]){ const k=f.properties.CONTINENT; (contTot[k]=contTot[k]||new Set()).add(c); } });
  const ctC = Object.keys(contTot).filter(k=>k!=='Antarctica'&&k!=='Seven seas (open ocean)').map(k=>[cs.filter(c=>contTot[k].has(c)).length, contTot[k].size]);
  const trC = Object.keys(TERRLIST).map(c=>{ const sel=myPlaces(c); return [TERRLIST[c].filter(n=>hasPlace(c,sel,n)).length, TERRLIST[c].length]; });
  const num = v => v.toLocaleString('en-US'), fn = (v,g) => `${num(Math.min(v,g))}/${num(g)}`, ladder = tot => [100,250,500,1000].filter(v=>v<tot);
  const unT = new Set((window.WHC||[]).map(r=>r[0])).size, natT = new Set(natAll().map(x=>x.k)).size, nat = natSeen(E).size;
  const ty = {}, now = new Date().getFullYear(); mine.filter(t=>!(+t.lived>0)).forEach(t=>{ const y=tripYear(t); if(y&&y<=now) (ty[y]=ty[y]||new Set()).add(t.country); });
  const cyMax = Math.max(0,...Object.values(ty).map(x=>[...x].filter(counted).length)), kyOf = x => new Set([...x].map(contIn).filter(k=>CONT7.includes(k))), kyMax = Math.max(0,...Object.values(ty).map(x=>kyOf(x).size)), k6Max = Math.max(0,...Object.values(ty).map(x=>[...kyOf(x)].filter(k=>k!=='Antarctica').length));
  let run = 0; Object.keys(ty).map(Number).forEach(y=>{ let k=1; while(ty[y+k]) k++; run=Math.max(run,k); });
  const cityN2 = new Set(mine.flatMap(t=>(t.places||[]).filter(x=>rawType(t.country,x)==='City').map(x=>t.country+'|'+x))).size;
  const contAll = {}; allLands().forEach(c=>{ if(!NOT195.has(c)) (contAll[contIn(c)]=contAll[contIn(c)]||[]).push(c); });
  const sweep = k => { const l=contAll[k]||[], v=l.filter(c=>cs.includes(c)).length; return ['c-'+k.replace(' ',''),k+' sweep','Visit every country in '+k, l.length>0&&v>=l.length, fr(v,l.length),'Continents']; };
  const C = (c,i='c-'+c.replace(' ','')) => [i,c==='Oceania'?'Down under':c,'Visit a country in '+c, conts.has(c), conts.has(c)?'1/1':'0/1', 'Continents'];
  return [
    ['plane','1st stamp','Visit your 1st country', n>=1, fr(n,1),'Countries'],
    ['pin','Getting going','Visit 5 countries', n>=5, fr(n,5),'Countries'],
    ['crown','Jet setter','Visit 25 countries', n>=25, fr(n,25),'Countries'],
    ['book','Half century','Visit 50 countries', n>=50, fr(n,50),'Countries'],
    ['trophy','Centurion','Visit 100 countries', n>=100, fr(n,100),'Countries'],
    ['trophy','Explorer 150','Visit 150 countries', n>=150, fr(n,150),'Countries'],
    ['globe','World complete','Visit all 195 countries', n>=195, fr(n,195),'Countries'],
    ['globe','Continental sweep','Visit every country on a continent', fullC(ctC)>=1, frb(ctC),'Continents'],
    ['swords','Three continents','Set foot on 3 continents', conts.size>=3, fr(conts.size,3),'Continents'],
    ['globe','Five continents','Set foot on 5 continents', conts.size>=5, fr(conts.size,5),'Continents'],
    ['trophy','Every continent','Reach all 6 inhabited continents', conts.size>=6, fr(conts.size,6),'Continents'],
    C('Europe'), C('Asia'), C('Africa'), C('North America'), C('South America'), C('Oceania'),
    ['c-Antarctica','Polar explorer','Set foot on Antarctica', conts.has('Antarctica'), conts.has('Antarctica')?'1/1':'0/1','Continents'],
    sweep('Europe'), sweep('Asia'), sweep('Africa'), sweep('North America'), sweep('South America'), sweep('Oceania'),
    ['badge','Heritage','Visit your 1st UNESCO site', un>=1||has('UNESCO'), fr(Math.max(un,has('UNESCO')?1:0),1),'Heritage'],
    ['badge','Heritage hunter','Visit 10 UNESCO sites', un>=10, fr(un,10),'Heritage'],
    ['badge','Heritage legend','Visit 25 UNESCO sites', un>=25, fr(un,25),'Heritage'],
    ['badge','Heritage 50','Visit 50 UNESCO sites', un>=50, fr(un,50),'Heritage'],
    ...ladder(unT).map(v=>['badge','Heritage '+v,`Visit ${num(v)} UNESCO sites`, un>=v, fn(un,v),'Heritage']),
    ['badge','World heritage',`Visit all ${num(unT)} UNESCO sites`, un>=unT, fn(un,unT),'Heritage'],
    ['badge','Heritage completionist','Visit every UNESCO site in a country', fullC(unC)>=1, frb(unC),'Heritage'],
    ['badge','Heritage trio','Complete the UNESCO list of 3 countries', fullC(unC)>=3, fr(fullC(unC),3),'Heritage'],
    ['badge','Heritage ten','Complete the UNESCO lists of 10 countries', fullC(unC)>=10, fr(fullC(unC),10),'Heritage'],
    ['tree','Into the wild','Visit your 1st US national park', parks>=1, fr(parks,1),'Nature'],
    ['tree','Park ranger','Visit 10 US national parks', parks>=10, fr(parks,10),'Nature'],
    ['tree','Trailblazer','Visit 25 US national parks', parks>=25, fr(parks,25),'Nature'],
    ['tree','Ranger 50','Visit 50 US national parks', parks>=50, fr(parks,50),'Nature'],
    ['tree','All 64','Visit all 64 US national parks', E.np.size>=64, fr(E.np.size,64),'Nature'],
    ['tree','Park completionist','Visit every national park in a country', fullC(npC)>=1, frb(npC),'Nature'],
    ...[50,...ladder(natT)].map(v=>['tree','Nature '+v,`Visit ${num(v)} parks and nature places worldwide`, nat>=v, fn(nat,v),'Nature']),
    ['tree','All of nature',`Visit all ${num(natT)} parks and nature places`, nat>=natT, fn(nat,natT),'Nature'],
    ['city','City hopper','Explore 20 cities', cities>=20, fr(cities,20),'Life & travel'],
    ['city','City collector','Explore 100 different cities', cityN2>=100, fr(cityN2,100),'Life & travel'],
    ['user','Life abroad','Live outside your birth country', lived.size>=1, fr(lived.size,1),'Life & travel'],
    ['user','Nomad','Live in 5 countries outside your birth country', lived.size>=5, fr(lived.size,5),'Life & travel'],
    ['cal','Regular','Make 5 trips to one country', cs.some(c=>stats(ME,c).trips>=5), fr(Math.max(0,...cs.map(c=>stats(ME,c).trips)),5),'Life & travel'],
    ['plane','Busy year','Visit 5 different countries in one calendar year', yrMax>=5, fr(yrMax,5),'Life & travel'],
    ...[[10,'Big year'],[20,'Epic year'],[30,'Legendary year']].map(([v,t])=>['plane',t,`Visit ${v} different countries in one calendar year`, cyMax>=v, fr(cyMax,v),'Life & travel']),
    ['globe','Five continent year','Set foot on 5 continents in one calendar year', kyMax>=5, fr(kyMax,5),'Life & travel'],
    ['globe','Around the world','Reach all 6 inhabited continents in one calendar year', k6Max>=6, fr(k6Max,6),'Life & travel'],
    ['cal','Decade of travel','Take a trip 10 years in a row', run>=10, fr(run,10),'Life & travel'],
    ['pin','Long haul','Take a single trip of 4 weeks or more', longT>=4, fr(Math.floor(longT),4),'Life & travel'],
  ].map(([i,t,d,on,pr,g])=>({i,t,d,on,pr,g}));
}
function milestonesHTML(){
  const m = milestones(), got = m.filter(x=>x.on).length;
  return `<h3>${ico('badge',16,2.4)} Milestones <em class="cnt">${got}/${m.length}</em></h3>${[...new Set(m.map(x=>x.g))].map(g=>{ const l=m.filter(x=>x.g===g); return `<details class="mgd"><summary class="mgh">${esc(g)} <em>${l.filter(x=>x.on).length}/${l.length}</em></summary><div class="mgrid">${l.map(x=>`<div class="mst${x.on?' on':''}"><div class="mi">${ico(x.on?x.i:'lock',22,2.2)}</div><b>${esc(x.t)}</b><small>${esc(x.d)}</small><em>${x.on?'Unlocked':x.pr}</em></div>`).join('')}</div></details>`; }).join('')}`;
}
function yearBadges(year){ const keep=S.trips, fy=firstYears(), at=y=>{ S.trips=keep.filter(t=>recYr(t)&&recYr(t)<=y&&(t.user!==ME||fy[t.country]<=y)); BORNOFF=true; try{ return milestones().filter(m=>m.on).map(m=>m.t); } finally { S.trips=keep; BORNOFF=false; } };
  let now, before; try{ now=at(year); before=new Set(at(year-1)); } catch(e){ S.trips=keep; return []; }
  const all=milestones(); return now.filter(t=>!before.has(t)).map(t=>all.find(m=>m.t===t)).filter(Boolean); }
function recapYears(){ const fy=firstYears(); return [...new Set(S.trips.filter(t=>t.user===ME&&recYr(t)>=fy[t.country]).map(recYr))].filter(Boolean).sort((a,b)=>b-a); }
function recapData(year){
  const fy = firstYears(), ts = S.trips.filter(t=>t.user===ME && recYr(t)===year && fy[t.country]<=year);
  const cs = [...new Set(ts.map(t=>t.country))], fresh = cs.filter(c=>fy[c]===year);
  const per = {}; ts.forEach(t=>{ per[t.country]=(per[t.country]||0)+(t.lived?0:(t.weeks||0))*7+(t.places||[]).length; });
  const top = cs.slice().sort((a,b)=>per[b]-per[a])[0];
  const places = ts.reduce((a,t)=>a+(t.places||[]).length,0), weeks = ts.reduce((a,t)=>a+(t.lived?0:(+t.weeks||0)),0);
  const wk={}; ts.forEach(t=>{ if(!t.lived) wk[t.country]=(wk[t.country]||0)+(+t.weeks||0); });
  return {year, cs, fresh, top, places, weeks, wk};
}
const loadImg = src => new Promise(r=>{ if(!src) return r(null); const i=new Image(); i.crossOrigin='anonymous'; i.onload=()=>r(i); i.onerror=()=>r(null); i.src=src; });
function drawLogo(x,X,Y,fs,ink,cor){
  x.save(); x.font=`900 ${fs}px Nunito, sans-serif`; x.fillStyle=ink; x.textBaseline='alphabetic';
  x.fillText('Atl',X,Y); const w1=x.measureText('At').width, w2=x.measureText('Atl').width, lw=w2-w1;
  const u=fs*.56/60; let ax=X+w2+fs*.03; const ay=Y-fs*.56;
  x.strokeStyle=ink; x.lineWidth=11*u; x.beginPath(); x.arc(ax+26*u,ay+33*u,20*u,0,7); x.stroke();
  const P=(pts,c)=>{x.fillStyle=c;x.beginPath();pts.forEach(([a,b],i)=>x[i?'lineTo':'moveTo'](ax+a*u,ay+b*u));x.fill();};
  P([[26,7.5],[31,33],[21,33]],cor); P([[26,58.5],[21,33],[31,33]],ink);
  x.globalAlpha=.55; P([[.5,33],[26,28.6],[26,37.4]],ink); P([[51.5,33],[26,37.4],[26,28.6]],ink); x.globalAlpha=1;
  x.fillStyle=ink; x.beginPath(); x.roundRect(ax+41*u,ay+13*u,11*u,40*u,5.5*u); x.fill();
  x.fillText('s',ax+53*u,Y); const end=ax+53*u+x.measureText('s').width;
  x.restore(); return end;
}
const RECAP_BADGE_FROM=2027; // Dec 31 (Jeff): places and badges were never tied to a year before 2027, so older recaps leave badges out
async function drawRecap(year){
  const BG=year>=RECAP_BADGE_FROM, W=1080, H=BG?1350:1150, cv=document.createElement('canvas'); cv.width=W; cv.height=H; const x=cv.getContext('2d');
  const me=user(ME), d=recapData(year), coral=me.color, ink='#2d2a32', soft='#8a8494';
  x.fillStyle='#fbf7f0'; x.fillRect(0,0,W,H);
  x.fillStyle=mix(coral,.75); x.beginPath(); x.arc(W-60,90,260,0,7); x.fill(); x.fillStyle=mix(coral,.88); x.beginPath(); x.arc(60,H-40,220,0,7); x.fill();
  x.fillStyle='#fff'; x.beginPath(); x.roundRect(56,56,W-112,H-112,56); x.fill();
  const le=drawLogo(x,110,165,62,ink,'#f0705f');
  x.fillStyle=soft; x.font='700 28px Nunito, sans-serif'; x.fillText('Explore the world with friends',le+22,158);
  x.fillStyle=ink; x.font='700 200px Fredoka, sans-serif'; x.fillText(String(year),100,380);
  x.fillStyle=soft; x.font='800 40px Nunito, sans-serif'; x.fillText('Year in travel',108,445);
  const by=500, bn=BG?3:2, bw=(W-220-20*(bn-1))/bn;
  const svgI=(n,c)=>'data:image/svg+xml,'+encodeURIComponent(ico(n,40,2.2).replace(/class="[^"]*" /,'xmlns="http://www.w3.org/2000/svg" ').replace(/currentColor/g,c));
  const tIco=await Promise.all(['flag','globe','medal'].map(n=>loadImg(svgI(n,dark(coral))))); // small icon by each recap number (batch4)
  [[d.fresh.filter(counted).length,'New countries'],[d.cs.filter(counted).length,'Total countries'],...(BG?[[yearBadges(year).length,'Badges']]:[])].forEach(([v,l],i)=>{ const bx=110+i*(bw+20);
    x.fillStyle=mix(coral,.88); x.beginPath(); x.roundRect(bx,by,bw,190,32); x.fill(); x.textAlign='center';
    x.fillStyle=dark(coral); x.font='700 100px Fredoka, sans-serif'; { const isz=44, gap=12, tw=x.measureText(String(v)).width, sx=bx+bw/2-(tw+isz+gap)/2; if(tIco[i]) x.drawImage(tIco[i],sx,by+118-36-isz/2,isz,isz); x.textAlign='left'; x.fillText(v,sx+isz+gap,by+118); x.textAlign='center'; } x.fillStyle=dark(coral); x.font='800 28px Nunito, sans-serif'; { let fz=28; while(x.measureText(l.toUpperCase()).width>bw-32 && --fz>14) x.font=`800 ${fz}px Nunito, sans-serif`; } x.fillText(l.toUpperCase(),bx+bw/2,by+162); x.textAlign='left'; });
  const drawFlag=(c,im,fx,fy,fw,fh,rr)=>{ rr=fw/2; fh=fw; x.save(); x.beginPath(); x.roundRect(fx,fy,fw,fh,rr); x.clip();
    if(im){ const iw=im.naturalWidth||im.width, ih=im.naturalHeight||im.height, k=Math.min(fw/iw,fh/ih), dw=iw*k, dh=ih*k; x.drawImage(im,fx+(fw-dw)/2,fy+(fh-dh)/2,dw,dh); } else { const fc=flagColors(c); fc.forEach((col,k)=>{ x.fillStyle=col; x.fillRect(fx+k*fw/3,fy,fw/3+1,fh); }); }
    x.restore(); x.strokeStyle='#ece5d8'; x.lineWidth=3; x.beginPath(); x.roundRect(fx,fy,fw,fh,rr); x.stroke(); };
  const more=(t,bx,byy,bw,bh)=>{ bh=bw; x.fillStyle='#f1eadf'; x.beginPath(); x.roundRect(bx,byy,bw,bh,bw/2); x.fill(); x.fillStyle=soft; x.textAlign='center'; x.font='800 24px Nunito, sans-serif'; x.fillText(t,bx+bw/2,byy+bh/2+9); x.textAlign='left'; };
  const FW=Math.floor((W-220-8*14)/9); // one flag size for both rows
  // Row 1: countries new this year. Row 2: returning countries (no overlap).
  const imgs = await Promise.all(d.cs.map(c=>{ const a=iso2(c); return loadImg(a?'assets/flags-circle/'+a+'.svg':flagUrl(c)); }));
  const ret = d.cs.filter(c=>!d.fresh.includes(c));
  const flagRow=(list,label,ly,empty)=>{ x.fillStyle=ink; x.font='800 32px Nunito, sans-serif'; x.fillText(label,110,ly);
    const fi=list.map(c=>imgs[d.cs.indexOf(c)]), m=list.length, cols=9, fw=FW, fy=ly+22, cap=m>cols?cols-1:cols;
    list.slice(0,cap).forEach((c,i)=>drawFlag(c,fi[i],110+i*(fw+14),fy,fw,fw,12));
    if(m>cols) more('+'+(m-cap),110+cap*(fw+14),fy,fw,fw);
    if(!m){ x.fillStyle=soft; x.font='700 30px Nunito, sans-serif'; x.fillText(empty,110,fy+40); } };
  flagRow(d.fresh,'NEW COUNTRIES',760,'No new countries this year');
  flagRow(ret,'RETURN EXPLORATIONS',910,'No return explorations this year');
  if(BG){ const nb=yearBadges(year), by0=1080; x.fillStyle=ink; x.font='800 32px Nunito, sans-serif'; x.fillText('BADGES COLLECTED',110,by0);
    if(!nb.length){ x.fillStyle=soft; x.font='700 30px Nunito, sans-serif'; x.fillText('No new badges this year',110,by0+62); }
    const cols=3, cw=(W-220-2*20)/3, show=nb.slice(0,9), icons=await Promise.all(show.map(b=>loadImg('data:image/svg+xml,'+encodeURIComponent(ico(b.i,40,2.2).replace(/class="[^"]*" /,'xmlns="http://www.w3.org/2000/svg" ').replace(/currentColor/g,dark(coral)))))) ;
    { const maxW=W-220, PH=64, GX=16, GY=12; x.font='800 24px Nunito, sans-serif';
      const pw=t=>{ let fz=24; x.font=`800 ${fz}px Nunito, sans-serif`; while(x.measureText(t).width>maxW-82&&fz>14){ fz--; x.font=`800 ${fz}px Nunito, sans-serif`; } return {fz,w:Math.ceil(x.measureText(t).width)+60+24}; };
      const items=nb.slice(0,show.length).map((b,k)=>({b,k,...pw(b.t)})); let rows=[[]], rw=0;
      items.forEach(it=>{ if(rows[rows.length-1].length&&rw+GX+it.w>maxW){ rows.push([]); rw=0; } rows[rows.length-1].push(it); rw+=(rw?GX:0)+it.w; });
      let extra=nb.length-show.length; if(rows.length>2){ extra+=rows.slice(2).flat().length; rows=rows.slice(0,2); }
      if(extra>0){ const mt='+'+extra+' more', mw=pw(mt).w-36; const r=rows[rows.length-1]; while(r.length&&r.reduce((a,it)=>a+it.w+GX,0)+mw>maxW){ r.pop(); extra++; } r.push({more:'+'+extra+' more',w:mw}); }
      rows.forEach((r,ri)=>{ let bx=110; const byy=by0+22+ri*(PH+GY); r.forEach(it=>{
        if(it.more){ x.fillStyle='#f1eadf'; x.beginPath(); x.roundRect(bx,byy,it.w,PH,32); x.fill(); x.fillStyle=soft; x.textAlign='center'; x.font='800 24px Nunito, sans-serif'; x.fillText(it.more,bx+it.w/2,byy+41); x.textAlign='left'; bx+=it.w+GX; return; }
        x.fillStyle=mix(coral,.88); x.beginPath(); x.roundRect(bx,byy,it.w,PH,32); x.fill();
        if(icons[it.k]) x.drawImage(icons[it.k],bx+14,byy+14,36,36);
        x.fillStyle=dark(coral); x.font=`800 ${it.fz}px Nunito, sans-serif`; x.fillText(it.b.t,bx+60,byy+PH/2+it.fz*.35); bx+=it.w+GX; }); }); } }
  return cv;
}
async function showRecap(y){
  const yrs = recapYears(), year = +y || yrs[0] || new Date().getFullYear(), prevImg = (document.getElementById('recapImg')||{}).src || '';
  openSheet(`<div class="rechd"><h2>Year recap</h2><div class="recyr"><select id="recYr" aria-label="Year">${(yrs.length?yrs:[year]).map(v=>`<option value="${v}"${v===year?' selected':''}>${v}</option>`).join('')}</select></div></div><div class="sharewrap recapwrap"><img id="recapImg" alt="Year recap card" style="aspect-ratio:1080/${year>=RECAP_BADGE_FROM?1350:1150}"></div><button class="btn" id="rShare">${ico('plane',18,2.4)} Share</button><button class="btn ghost" id="rDl">Download PNG</button>`,'full');
  if(prevImg && $('#recapImg')) $('#recapImg').src = prevImg;
  { const ys=$('#recYr'); if(ys) ys.onchange=()=>location.replace('#/recap/'+ys.value); }
  try{ await document.fonts.ready; }catch(e){}
  const cv = await drawRecap(year); if(location.hash.indexOf('#/recap')) return;
  let blob; try { blob = await new Promise(r=>cv.toBlob(r,'image/png')); $('#recapImg').src = URL.createObjectURL(blob); } catch(e){ toast('Could not render card'); return; }
  const fn = `atlas-${year}.png`, file = new File([blob],fn,{type:'image/png'});
  const dl = () => { const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=fn; a.click(); };
  $('#rDl').onclick = dl;
  $('#rShare').onclick = async () => {
    if(navigator.canShare && navigator.canShare({files:[file]})){ try{ await navigator.share({files:[file], title:`My ${year} on Atlas`}); }catch(e){} }
    else { dl(); toast('Sharing not supported here, downloaded instead'); } };
}


// ---------- quick first-run: pick countries (search + map tap), then optional details ----------
let PICK = null;
function pickLayer(){ if(ONBL) buildLabels(); if(!G || !G.getLayer || !G.getLayer('cfill')) return; if(!G.getLayer('pickfill')){ G.addLayer({id:'pickfill', type:'fill', source:'countries', filter:['in',['get','code'],['literal',[]]], paint:{'fill-color':user(ME).color,'fill-opacity':.85}}, G.getLayer('terrhit')?'terrbase':G.getLayer('lakes')?'lakes':undefined); G.addLayer({id:'pickline', type:'line', source:'countries', filter:['in',['get','code'],['literal',[]]], paint:{'line-color':'#fff','line-width':1.2}}); }
  if(!G.getLayer('pickterr') && G.getSource('terr')) G.addLayer({id:'pickterr', type:'fill', source:'terr', filter:['in',['get','code'],['literal',[]]], paint:{'fill-color':user(ME).color,'fill-opacity':1}}, G.getLayer('lakes')?'lakes':undefined);
  const ls=PICK&&!(OLMAP&&DETK)?[...PICK]:[]; if(OLMAP&&!DETK&&PICK===OVIS) ovTaken().forEach((w,k)=>{ if(!ls.includes(k)) ls.push(k); }); // onboarding: only lived picks are lit on the lived step (Dec 30, Jeff: not the birth country), birth and lived countries on the visited step. Finalize lights nothing, it is the normal country map
  if(!G.getLayer('pickterrdot') && G.getSource('tsmall')) G.addLayer({id:'pickterrdot', type:'circle', source:'tsmall', maxzoom:6, filter:['in',['get','code'],['literal',[]]], paint:{'circle-radius':['interpolate',['linear'],['zoom'],0,4,4,5.5],'circle-color':user(ME).color,'circle-stroke-color':'#fff','circle-stroke-width':1.2}}); // small islands stay visible when picked
  const T=terrPicks(), raw=ls.flatMap(k=>T[k]&&!T[k].own?T[k].raw:[]), f=['in',['get','code'],['literal',ls.map(k=>T[k]?T[k].own:k).filter(Boolean)]], tf=['in',['concat',['get','code'],'~',['get','tname']],['literal',raw]];
  G.setFilter('pickfill',f); G.setFilter('pickline',f); ['pickterr','pickterrdot'].forEach(l=>{ if(G.getLayer(l)) G.setFilter(l,tf); }); } // a territory lights alone, never with its parent
// Dec 28 (Jeff): in onboarding a territory is its own pick. Pick key = 'USA~Puerto Rico'; saved as the parent country plus a territory name
// (user.born + user.bornTerr, lived trip.country + trip.terr), so points, country counts and older profiles read exactly as before.
const pkKey=(code,terr)=>code&&terr?code+'~'+terr:(code||''), pkCode=k=>String(k||'').split('~')[0], pkTerr=k=>String(k||'').split('~')[1]||'';
const pkName=k=>pkTerr(k)||cname(k), bornKey=u=>u&&u.born?pkKey(u.born,u.bornTerr):'', livedKey=t=>pkKey(normCode(t.country),t.terr);
const OWNF={IOA:'AUS',ATC:'AUS'}; // Australian territories drawn as their own shape in the country layer
let TPK=null; // pick key -> {k, code, n, iso, raw names, feats}
function terrPicks(){ if(TPK) return TPK; const o={}; if(!TERRF.length) return o;
  const add=(code,raw,ta2,f,own)=>{ const n=raw==='Caribbean Netherlands'?raw:terrName(code,raw), k=pkKey(code,n), e=o[k]=o[k]||{k,code,n,iso:TERRISO[n]||(/^[a-z]{2}$/.test(ta2)?ta2:iso2(code)),raw:[],feats:[],own}; e.raw.push(code+'~'+raw); e.feats.push(f); };
  TERRF.forEach(f=>add(f.properties.code,f.properties.tname,f.properties.ta2,f));
  FEATURES.forEach(f=>{ const c=codeOf(f); if(OWNF[c]) add(OWNF[c],f.properties.NAME,'',f,c); });
  return TPK=o; }
const terrPickKey=(code,raw)=>(Object.values(terrPicks()).find(e=>e.raw.includes(code+'~'+raw))||{}).k||'';
const terrIso=k=>(terrPicks()[k]||{}).iso||TERRISO[pkTerr(k)]||iso2(pkCode(k));
const pkFlag=(k,w=28)=>flagBox(pkCirc(k),w);
const pkRect=(k,w=28)=>pkTerr(k)?`<img class="fimg" src="https://flagcdn.com/w160/${terrIso(k)}.png" data-fb="${esc(flagSvg(pkCode(k)))}" onerror="this.onerror=null;this.src=this.dataset.fb" alt="${esc(pkTerr(k))}" style="width:auto;height:auto;max-width:${w}px;max-height:${w}px">`:flagRect(k,w); // map labels
const pkCirc=k=>{ if(!pkTerr(k)) return circFlag(k); const a=terrIso(k); return `<img class="fimg" src="assets/flags-circle/${a}.svg" data-fb="https://flagcdn.com/w160/${a}.png" onerror="flagErr(this)" alt="${esc(pkTerr(k))}">`; };
const pkDot=k=>`<span class="pfc">${pkCirc(k)}</span>`; // true circle flag, same crop as the rest of the app
// every onboarding choice: countries + territories, [key, name, other spellings]
const pkChoices=()=>FEATURES.filter(f=>!OWNF[codeOf(f)]).map(f=>[codeOf(f),f.properties.NAME,'']).concat(Object.values(terrPicks()).map(e=>[e.k,e.n,e.raw.map(r=>r.split('~')[1]).join(' ')])).filter(x=>x[1]).sort((a,b)=>a[1].localeCompare(b[1]));
const pkNorm=x=>anorm(String(x||'').replace(/[.'’]/g,'').replace(/&/g,' and '));
// THE country search, used by every box that looks up a country: any word of the name, ignoring accents, case and punctuation. Best first: the whole name, its start, the start of a later word, then anywhere inside.
const CALT={USA:['USA','US','United States of America'],GBR:['UK','Great Britain','England','Scotland','Wales','Northern Ireland'],NLD:['Holland'],ARE:['UAE'],CIV:['Ivory Coast'],MMR:['Burma'],CZE:['Czech Republic'],SWZ:['Swaziland'],TUR:['Turkey','Türkiye'],CPV:['Cape Verde'],TLS:['East Timor'],MKD:['Macedonia']};
function countryFind(q, items, get){ const nq=pkNorm(q); if(!nq) return q.trim()?[]:[...items];
  const rk=(n,alt)=>n===nq?0:n.startsWith(nq)?1:(' '+n).includes(' '+nq)?2:!alt&&n.includes(nq)?3:9; // other names only count from the start of a word
  const hit=items.map((it,i)=>{ const [k,n,more]=get?get(it):it; return {it,i,r:k?Math.min(rk(pkNorm(n)),...[...(CALT[k]||[]),...(more?[more]:[])].map(a=>rk(pkNorm(a),1))):9}; }).filter(x=>x.r<9).sort((a,b)=>a.r-b.r||a.i-b.i).map(x=>x.it);
  return hit.length?hit:items.filter(it=>String((get?get(it):it)[0]).toLowerCase()===nq); } // nothing by name: a three letter code still works
window.atlasCountryFind=countryFind;
const terrDot=f=>{ if(f._dot) return f._dot; const g=f.geometry, ps=g.type==='Polygon'?[g.coordinates]:g.coordinates, big=ps.reduce((a,x)=>ringArea(x[0])>ringArea(a[0])?x:a, ps[0])[0]; let X=0,Y=0; big.forEach(q=>{X+=q[0];Y+=q[1];}); return f._dot=[X/big.length,Y/big.length]; }; // same spot as the map dot
// Onboarding tap: the territory's own shape first, then the closest dot. A country's fill still wins unless the tap is right on the dot.
function olHit(pt){ const far=f=>{ const q=G.project(terrDot(f)); return Math.hypot(q.x-pt.x,q.y-pt.y); };
  const ps=G.queryRenderedFeatures(pt,{layers:['terrhit']}).map(p=>TERRF.find(f=>f.properties.code===p.properties.code&&f.properties.tname===p.properties.tname)).filter(Boolean);
  if(ps.length){ const p=ps.concat(TERRF.filter(f=>far(f)<=3)).map(f=>[f,far(f)]).sort((a,b)=>a[1]-b[1])[0][0]; return terrPickKey(p.properties.code,p.properties.tname); } // two territories on one island (Saint Martin / Sint Maarten): the closer one
  const L=['tsmallhit','smallhit'].filter(x=>G.getLayer(x)); if(!L.length) return ''; const inC=G.queryRenderedFeatures(pt,{layers:['cfill']}).length>0;
  const d=G.queryRenderedFeatures(pt,{layers:L}).map(f=>{ const q=G.project(f.geometry.coordinates); return {f,d:Math.hypot(q.x-pt.x,q.y-pt.y)}; }).sort((a,b)=>a.d-b.d)[0]; if(!d) return '';
  if(d.f.layer.id==='smallhit') return inC?'':d.f.properties.code; return !inC||d.d<=5?terrPickKey(d.f.properties.code,d.f.properties.tname):''; }
// Dec 28 (Jeff): quick add and the plus button never add what is already on the map (born, lived or visited); it opens that country instead.
// Territories are separate: Puerto Rico on the map leaves the United States addable, and the other way round. Returns pick keys.
function onMapKeys(){ const o=new Set(), b=bornKey(ALLU.find(x=>x.id===ME)), by={}; if(b) o.add(b);
  S.trips.filter(t=>t.user===ME).forEach(t=>{ const c=normCode(t.country); (by[c]=by[c]||[]).push(t); }); Object.keys(S.extra||{}).forEach(k=>{ const c=k.split('|')[0], v=S.extra[k]||[]; if(k.endsWith('|at')) return; if(!k.endsWith('|pl')){ if(v.length) o.add(c); } else v.forEach(n=>o.add(pkKey(c,isTerrPlace(c,n)?n:''))); });
  Object.keys(by).forEach(c=>{ const T=new Set([...(TERRLIST[c]||[]),...Object.values(terrPicks()).filter(e=>e.code===c).map(e=>e.n)]), al=aliasOf(c), has=new Set(by[c].flatMap(t=>t.places||[])), isT=n=>[...T].some(x=>x===n||al[x]===n);
    T.forEach(n=>{ if(hasPlace(c,has,n)) o.add(pkKey(c,n)); });
    by[c].forEach(t=>{ if(!t.terr) o.add(c); else { if(+t.lived>0) o.add(pkKey(c,t.terr)); if((t.places||[]).some(n=>!isT(n))) o.add(c); } }); });
  return o; }
let PKKEEP=null; // picks not saved yet wait here while an existing country is open
function openOnMap(k){ let kept=0; if(PICK&&!OLMAP&&PICK.size){ body.querySelectorAll('#pkSel .pkd').forEach(d=>{ const t=d.querySelector('.tle'); if(t) PKD[d.dataset.c]=teRead(t,1); }); PKKEEP={l:[...PICK], d:{...PKD}}; kept=PICK.size; }
  if(!localStorage.getItem('atlas.onb')) localStorage.setItem('atlas.onb','1'); location.hash='#/country/'+pkCode(k); toast(pkName(k)+' is on your map'+(kept?'. Your picks are kept in Quick add.':'')); }
function endPick(){ PICK=null; document.body.classList.remove('picking'); if(G&&G.getLayer&&G.getLayer('pickfill')){ G.setPaintProperty('pickfill','fill-color',user(ME).color); G.setPaintProperty('pickfill','fill-opacity',.85); G.setPaintProperty('pickline','line-width',1.2); } pickLayer(); }
function pickToggle(c){ if(OWNF[c]) c=(Object.values(terrPicks()).find(e=>e.own===c)||{}).k||c; if(!PICK||!(BYCODE[c]||terrPicks()[c])) return; if(!OLMAP&&!PICK.has(c)&&onMapKeys().has(c)) return openOnMap(c); if(OLMAP&&PICK===BNSET&&window.onbBornPick){ onbBornPick(c); return; } if(OLMAP&&(PICK===OLIV||PICK===OVIS)){ const V=PICK===OVIS, L=PICK, on=!L.has(c); if(V&&on&&ovTaken().has(c)){ toast(ovWhy(c)); return; } on?L.add(c):L.delete(c); if(!V&&on) OVIS.delete(c); /* lived wins: it leaves the visited picks and cards */ olDraft(); pickLayer(); olDraw(); if(on) olPop(c); const q=$('#pkQ'); if(q&&q.value) pkSearch(q.value); return; } const on=!PICK.has(c); on?PICK.add(c):PICK.delete(c); pickLayer(); drawPicked(); if(on) olPop(c); }
const pkCount=l=>{ const t=l.some(pkTerr); return l.length+' '+(l.length===1?(t?'territory':'country'):(t?'places':'countries')); };
let PKD={}; // inline details per picked country: {n,u,lv,y}
const pkUnits=lv=>lv?LVU:TRU;
function drawPicked(){ const el=$('#pkSel'); if(!el) return; const l=[...PICK].sort((a,b)=>pkName(a).localeCompare(pkName(b))); // Dec 30 (Jeff): same pills as onboarding, details come after with Finish
  el.innerHTML = l.length ? l.map(c=>`<button type="button" class="onbchip" data-c="${esc(c)}" title="Remove ${esc(pkName(c))}">${pkDot(c)}<span>${esc(pkName(c))}</span><i>✕</i></button>`).join('') : `<div class="sub">Nothing picked yet. Tap the map or search.</div>`;
  el.querySelectorAll('.onbchip').forEach(b=>b.onclick=()=>pickToggle(b.dataset.c));
  $('#pkN').textContent=l.length; $('#pkGo').disabled=!l.length; $('#pkGo').querySelector('span').textContent = l.length ? `Add ${pkCount(l)}` : 'Pick at least one';
  const q=$('#pkQ'); if(q) pkSearch(q.value); }
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const moOpts=(ph)=>`<option value="">${ph}</option>`+MON.map((m,i)=>`<option value="${i+1}">${m}</option>`).join('');
const yOpts=(ph,now)=>`<option value="">${ph}</option>`+(now?'<option value="now">Still there</option>':'')+Array.from({length:new Date().getFullYear()-1919},(_,i)=>new Date().getFullYear()-i).map(y=>`<option value="${y}">${y}</option>`).join('');
// birth-country lived span (month + year pickers) -> one lived trip in the birth country
function bornLivedTrip(){ const me=ALLU.find(x=>x.id===ME), g=k=>{ const e=$('#'+k); return e?e.value:''; }; if(!me||!me.born) return null;
  const fy=+g('bfY'), fm=+g('bfM')||1, ty=g('btY'), tm=+g('btM')||12; if(!fy) return null;
  const now=new Date(), Y=ty==='now'||!ty?now.getFullYear():+ty, M=ty==='now'||!ty?now.getMonth()+1:tm, mo=Math.max(1,(Y-fy)*12+(M-fm)+1);
  if(S.trips.some(t=>t.user===ME&&t.country===me.born&&t.bornSpan)) return null;
  return {id:'p'+Date.now().toString(36)+'b', user:ME, country:me.born, start:fy+'-'+String(fm).padStart(2,'0')+'-01', year:fy, places:[], weeks:0, lived:mo, bornSpan:1}; }
function pkSearch(q){ const box=$('#pkRes'); if(!box) return; const sel=OLMAP?$('#pkSel'):null; if(sel) sel._pos=olPos(sel)||sel._pos; q=q.trim().toLowerCase(); if(!q){ box.innerHTML=''; olGlide(sel); return; }
  const VT=OLMAP&&PICK===OVIS?ovTaken():null, OM=OLMAP?new Set():onMapKeys(), om=c=>!PICK.has(c)&&OM.has(c), all=pkChoices().filter(([c])=>!OLMAP || VT || PICK.has(c) || pkTerr(c) || !hasRec(ME,c)), hit=countryFind(q,all).slice(0,8);
  box.innerHTML = hit.length ? hit.map(([c,n])=>`<button class="pkres${PICK.has(c)?' on':om(c)||(VT&&VT.has(c))?' onmap':''}" data-c="${esc(c)}">${pkDot(c)}<span class="pkrn">${esc(n)}</span><em>${PICK.has(c)?'✓ Added':VT&&VT.has(c)?(VT.get(c)==='lived'?'Lived':'On your map'):om(c)?'On your map ›':'+ Add'}</em>${PICK.has(c)?`<i class="pkrx" title="Remove ${esc(n)}">✕</i>`:''}</button>`).join('') : '<div class="sub">No match</div>';
  box.querySelectorAll('.pkres').forEach(b=>b.onclick=()=>{ if(om(b.dataset.c)) return openOnMap(b.dataset.c); if(VT&&VT.has(b.dataset.c)){ toast(ovWhy(b.dataset.c)); return; } pickToggle(b.dataset.c); const q=$('#pkQ'); q.value=''; box.innerHTML=''; olGlide(sel); q.focus(); }); }
const needBorn = () => false;
function bornNag(){ const pb=$('#pkBorn'); toast('Pick your birth country first'); if(pb){ pb.classList.add('bad'); pb.focus(); } }
// First-run onboarding: 1) pick your color (themes the rest of onboarding + app) 2) pick an avatar (built-in set, no upload) 3) countries 4) details. Saved to the profile.
const ONBS='atlas.onbStyle', ONBC='atlas.onbColor';
// Only onboarding steps 1-2 (color, avatar) and the per-country lived cards lock map clicks. Bare #/start is Add countries fast, where a map tap must pick.
function onbMapLock(){ return /^#\/?start\/(color|avatar|vi|(ld|vd|lp|vp)\/.*)\/?$/.test(location.hash||''); }
['click','dblclick'].forEach(t=>window.addEventListener(t,e=>{ if(onbMapLock() && e.target.closest && e.target.closest('#globe')){ if(e.target.closest('.maplibregl-ctrl')||(detStep()[0]&&(e.target.closest('.maplibregl-popup')||(!e.isTrusted&&e.target.closest('.pmk'))))) return; e.stopPropagation(); e.preventDefault(); if(t==='click') detTap(e); } },true));
// Dec 30 (Jeff): on phones steps 1 and 2 sit on the same map as the later steps (birth country lit on the way Back). Desktop keeps its centered card.
function showOnbStyle(step){ const ph=!olWide(); if(ph){ const m=ALLU.find(x=>x.id===ME)||{}; PICK=new Set(m.born?[bornKey(m)]:[]); olMapOn(); pickLayer(); olGold(); } else { olMapOff(); if(PICK) endPick(); }
  const u=user(ME), taken={}; ALLU.filter(x=>x.id!==ME).forEach(x=>taken[x.color.toLowerCase()]=x.name);
  const theme=c=>document.documentElement.style.setProperty('--jeff', LT(c));
  if(step==='color'){
    openSheet(`<div class="pkstep">Step 1 of 5</div><h2>Welcome to Atlas!<br>Pick your theme</h2><div class="sub">Change it anytime in Profile.</div>
     <div class="swatches onbsw2">${PALETTE.map(c=>{ const t=taken[c.toLowerCase()]; return `<button class="sw${localStorage.getItem(ONBC)&&u.color.toLowerCase()===c?' on':''}${t?' taken':''}" data-c="${c}" style="--c:${LT(c)}" ${t?`disabled title="Taken by ${esc(t)}" aria-label="${c}, taken by ${esc(t)}"`:`aria-label="${c}"`}></button>`; }).join('')}</div>
     ${onbFoot('Next',{noBack:1,noSkip:1})}`,ph?'half pick onbmapsheet onbst':'full onb1 onbdeck');
    const gate=()=>{ $('#onbNext').disabled=!localStorage.getItem(ONBC); }; gate();
    body.querySelectorAll('.sw:not([disabled])').forEach(b=>b.onclick=()=>{ user(ME).color=b.dataset.c; localStorage.setItem(ONBC,'1'); theme(b.dataset.c); save(); try{ refresh(); }catch(e){} if(OLMAP) olGold(); body.querySelectorAll('.sw').forEach(x=>x.classList.toggle('on',x===b)); gate(); });
    $('#onbNext').onclick=()=>{ if(!localStorage.getItem(ONBC)) return; location.hash='#/start/avatar'; }; return; }
  if(!localStorage.getItem(ONBC)){ location.replace('#/start/color'); return; }
  const cur=localStorage.getItem('atlas.avatar')||'';
  openSheet(`<div class="pkstep">Step 2 of 5</div><h2>Pick your avatar</h2><div class="sub">How friends see you on Atlas.</div>
   <div class="pfav"><div class="av" style="background:${avBg(u)}">${avIn(u,0)}</div></div>
   <div class="avpick">${[...AVATARS,...AVICONS].map(k=>`<button class="avo${cur===k?' on':''}" data-a="${k}"><img src="${avSrc(k)}" style="background:#eef0f3" alt="${k}"></button>`).join('')}</div>
   ${onbFoot('Next',{noSkip:1})}`,ph?'half pick onbmapsheet onbst':'full onbdeck');
  const gate=()=>{ $('#onbNext').disabled=!(localStorage.getItem(ONBC)&&localStorage.getItem('atlas.avatar')); }; gate();
  body.querySelectorAll('.avo').forEach(b=>b.onclick=()=>{ localStorage.setItem('atlas.avatar',b.dataset.a); gate(); if(typeof preAv==='function') preAv(); body.querySelectorAll('.avo').forEach(x=>x.classList.toggle('on',x===b)); const pa=body.querySelector('.pfav'); if(pa) pa.innerHTML=`<div class="av" style="background:${avBg(user(ME))}">${avIn(user(ME),0)}</div>`; });
  $('#onbBack').onclick=()=>{ location.hash='#/start/color'; };
  $('#onbNext').onclick=()=>{ if($('#onbNext').disabled) return; localStorage.setItem(ONBS,'1'); save(); refresh(); location.hash='#/start/born'; };
}
const cddHtml=(cls,v,id)=>`<div class="cdd ${cls}"${id?` id="${id}"`:''} data-v="${v}"><button type="button" class="cddb" aria-haspopup="listbox" aria-label="Country"></button><button type="button" class="cddx" aria-label="Remove country">✕</button><div class="cddp hidden"><input type="search" placeholder="Search a country…" autocomplete="off"><div class="cddl" role="listbox"></div></div></div>`;
function cddBind(dd,onPick){ const db=dd.querySelector('.cddb'), dp=dd.querySelector('.cddp'), dq=dp.querySelector('input'), dl=dp.querySelector('.cddl');
  const all=pkChoices();
  const lab=()=>{ const v=dd.dataset.v; dd.classList.toggle('has',!!v); db.innerHTML=v?`${pkDot(v)}<span class="cddn">${esc(pkName(v))}</span>`:`<span class="ph">Country</span><i>▾</i>`; };
  const set=v=>{ dd.dataset.v=v; dp.classList.add('hidden'); lab(); if(onPick) onPick(v); }; // '' = removed
  dd.pick=set; dd.querySelector('.cddx').onclick=()=>set('');
  const list=q=>{ q=(q||'').trim(); dl.innerHTML=(q?countryFind(q,all):all.filter(x=>x[0]===dd.dataset.v).concat(all.filter(x=>x[0]!==dd.dataset.v))).map(([c,n])=>`<button type="button" class="cddo${c===dd.dataset.v?' on':''}" data-c="${esc(c)}">${pkDot(c)}<span class="cddn">${esc(n)}</span>${c===dd.dataset.v?`<i class="pkrx" title="Remove ${esc(n)}">✕</i>`:''}</button>`).join('')||'<div class="sub">No match</div>';
    dl.querySelectorAll('.cddo').forEach(b=>b.onclick=()=>set(b.dataset.c===dd.dataset.v?'':b.dataset.c)); };
  lab(); const place=()=>{ dp.classList.remove('up'); dl.style.maxHeight=''; const r=db.getBoundingClientRect(), vh=innerHeight, below=vh-r.bottom-14, above=r.top-14, need=300, phone=innerWidth<900; const up=phone&&below<need&&above>below; dp.classList.toggle('up',up); dl.style.maxHeight=Math.max(120,Math.min(240,(up?above:below)-70))+'px'; }; // opens down; up only on phone when there's no room below; list never leaves the viewport
  db.onclick=()=>{ const o=dp.classList.toggle('hidden'); if(!o){ place(); list(''); dq.value=''; dq.focus({preventScroll:true}); } }; dq.oninput=()=>list(dq.value);
  document.addEventListener('click',e=>{ if(!dd.contains(e.target)) dp.classList.add('hidden'); }); }
// Dec 28 (Jeff approved mockup): 3 Born (country + optional year) · 4 Lived map (pick all at once) · 4b one card per country · one compact Back/Skip/Next row on every step.
const onbFoot=(next,o={})=>`<div class="onbft">${o.noBack?'':'<button type="button" class="btn ghost obk" id="onbBack">‹ Back</button>'}${o.noSkip?'':'<button type="button" class="btn ghost osk" id="onbSkip">Skip for now</button>'}<button type="button" class="btn onx" id="onbNext">${next}</button></div>`;
const olTrips=k=>S.trips.filter(t=>t.user===ME&&!(+t.lived>0)&&livedKey(t)===k), olTripN=l=>l.reduce((a,t)=>a+(+t.n||1),0); // trips logged besides living there
const OLIV=new Set(), OLVD={}; let OLMAP=false, OLINIT=false;
const OLC='#f0b43c';
// Dec 29 (Jeff): order is born > lived > lived cards > visited > visited cards > done. The visited step never came up before because the last lived card ended onboarding.
const OVIS=new Set(), OVVD={}, ODK='atlas.onbDraft'; // picks and card answers not saved yet survive a refresh (this tab, this account only)
const olWho=()=>{ try{ const k=Object.keys(localStorage).find(x=>/^sb-.*-auth-token$/.test(x)); return k?((JSON.parse(localStorage.getItem(k))||{}).user||{}).id||'':''; }catch(e){ return ''; } };
function olDraft(){ try{ sessionStorage[ODK]=(JSON.stringify({w:olWho(),at:location.hash,l:[...OLIV],ld:OLVD,v:[...OVIS],vd:OVVD,tr:OVTR,hm:OVHM})); }catch(e){} }
function olAt(){ const d=olDraftGet()||{w:olWho(),l:null}; d.at=location.hash; try{ sessionStorage[ODK]=JSON.stringify(d); }catch(e){} } // where to pick up again
const olDraftGet=()=>{ try{ const d=JSON.parse(sessionStorage.getItem(ODK)); return d&&d.w===olWho()?d:null; }catch(e){ return null; } };
function ovTaken(){ const o=new Map(), b=bornKey(ALLU.find(x=>x.id===ME)); if(b) o.set(b,'born'); livedList().map(livedKey).concat([...OLIV]).forEach(k=>o.set(k,'lived')); return o; } // not pickable as visited
const ovWhy=k=>ovTaken().get(k)==='lived' ? `You lived in ${pkName(k)}, so it's already covered` : `${pkName(k)} is already on your map`;
const ovList=()=>{ const t=ovTaken(); [...OVIS].forEach(k=>{ if(t.has(k)) OVIS.delete(k); }); return [...OVIS]; };
function olInit(){ if(OLINIT) return; OLINIT=true; const D=olDraftGet(); if(D&&D.l&&!localStorage.getItem('atlas.onb')){ (D.l||[]).forEach(k=>OLIV.add(k)); Object.assign(OLVD,D.ld||{}); (D.v||[]).forEach(k=>OVIS.add(k)); Object.assign(OVVD,D.vd||{}); OVTR.push(...(D.tr||[])); Object.assign(OVHM,D.hm||{}); return; } livedList().forEach(t=>{ const c=livedKey(t); if(!c||OLIV.has(c)) return; OLIV.add(c); OLVD[c]=t.nd?{id:t.id,y:'',yrs:'',mos:'',now:false}:{id:t.id, y:t.year||'', yrs:Math.floor((t.lived||0)/12), mos:(t.lived||0)%12, now:!!t.current, out:olTripN(olTrips(c))||''}; }); }
function olGold(){ if(!G||!G.getLayer||!G.getLayer('pickfill')) return; applyBase(); const h=user(ME).color, uc=mix(h,.4); // the main map's mid depth (.6 over white), what a first country gets there
  G.setPaintProperty('pickfill','fill-color',uc); G.setPaintProperty('pickfill','fill-opacity',1); G.setPaintProperty('pickline','line-width',0); if(G.getLayer('pickterr')) G.setPaintProperty('pickterr','fill-color',uc); if(G.getLayer('pickterrdot')) G.setPaintProperty('pickterrdot','circle-color',h); } // picks use the user's theme color, no outline, lakes and borders on top like the main map
function olMapOn(){ OLMAP=true; document.body.classList.add('onbmap','picking'); if(G&&G.once&&!(G.getLayer&&G.getLayer('terrbase'))) G.once('idle',()=>{ if(OLMAP){ pickLayer(); olGold(); } }); }
// Dec 28 (Jeff): the map never zooms or jumps between onboarding steps. The world view of the born step is set once, on the first step opened, and every
// step change resizes the map in the same frame with each country staying at the same spot on screen (the color/avatar map card is smaller than the born map).
function olStep(){ const h=location.hash||''; return /^#\/?start\/(color|avatar|born|lived|visited|vi|ld|vd|lp|vp)(\/|$)/.test(h) || (olWide() && !localStorage.getItem('atlas.onb') && /^#\/?start\/?$/.test(h)); } // desktop: the add countries step uses the same camera too, during onboarding only. From the plus the map stays where it is (Dec 30, Jeff)
function olWide(){ return innerWidth>=900; }
function olView(){ const r=G.getContainer().getBoundingClientRect(); return {c:G.getCenter(), z:G.getZoom(), x:r.left+r.width/2, y:r.top+r.height/2}; }
function olFit(full){ const cl=document.body.classList, had=cl.contains('onbmap'); cl.add('onbmap'); const r=G.getContainer().getBoundingClientRect(); if(!had) cl.remove('onbmap'); // the born step's map box
  const my=l=>Math.log(Math.tan(Math.PI/4+l*Math.PI/360))/(2*Math.PI), a=my(-48), b=my(72);
  // Dec 29 (Jeff): desktop fits the whole world left of the 460px panel (180° sits just before it), so Australia and New Zealand are never behind it.
  if(olWide() && !full){ const R=innerWidth-16-460-10, ws=Math.max(R-r.left-8, r.height+1), m=Math.min((a+b)/2, (ws-r.height)/2/ws-1e-4); return {c:[0,Math.atan(Math.sinh(Math.max(0,m)*2*Math.PI))*180/Math.PI], z:Math.log2(ws/512), x:R-ws/2, y:r.top+r.height/2}; }
  const H=olWide()?r.height:Math.min(r.height,Math.max(270,innerHeight-OLSEE-r.top)); // phones: the map runs on behind the sheet, the world sits in the part above it
  const z=Math.log2(Math.min((r.width-16)/(340/360),(H-16)/(b-a))/512);
  return {c:[5,Math.atan(Math.sinh((a+b)*Math.PI))*180/Math.PI], z:Math.max(G.getMinZoom(),z), x:r.left+r.width/2, y:r.top+H/2}; }
const OLSEE=450; // phones: px at the bottom of the screen the sheet usually covers
// The world is shorter than the phone's tall map box; without this the map would zoom in to fill it.
function olFree(on){ if(!G||!G.setTransformConstrain||!!olFree.on===on) return; olFree.on=on; G.setTransformConstrain(on?(c,z)=>({center:new maplibregl.LngLat(c.lng,Math.max(-84,Math.min(DETK?84:60,c.lat))), zoom:Math.min(G.getMaxZoom(),Math.max(G.getMinZoom(),z))}):null); }
function olPlace(v){ if(!G||!G.resize) return; olFree(!olWide()&&PROJ!=='globe'); G.resize(); if(PROJ==='globe'){ if(!v) G.fitBounds([[-165,-48],[175,72]],{padding:olWide()?8:{top:8,left:8,right:8,bottom:Math.max(8,$('#globe').getBoundingClientRect().bottom-innerHeight+OLSEE)},animate:false}); return; }
  v=v||olFit(); if(olWide()&&v.z<G.getMinZoom()) G.setMinZoom(v.z); const r=G.getContainer().getBoundingClientRect(); G.easeTo({center:v.c, zoom:v.z, offset:[v.x-r.left-r.width/2, v.y-r.top-r.height/2], animate:false}); }
function olLeave(stay){ if(stay&&G){ detShow.g=olLeave.v=null; if(olWide()&&PROJ!=='globe') G.setMinZoom(0.8); return; } // Finalize to its country page: the map is already there
  if(G&&PROJ==='globe'&&detShow.g){ G.jumpTo(detShow.g); detShow.g=null; } if(!G||!olWide()||PROJ==='globe') return; G.setMinZoom(0.8); const v=olLeave.v||olFit(true); olLeave.v=null; G.jumpTo({center:v.c, zoom:v.z}); } // back to the view from before add countries, or the full width world after onboarding
function olMapOff(){ detClear(); if(!OLMAP) return; OLMAP=false; olFree(false); document.body.classList.remove('onbmap'); if(G&&G.getLayer&&G.getLayer('pickfill')){ G.setPaintProperty('pickfill','fill-color',user(ME).color); G.setPaintProperty('pickfill','fill-opacity',.85); G.setPaintProperty('pickline','line-color','#fff'); G.setPaintProperty('pickline','line-width',1.2); applyBase(); } endPick(); }
function olCtr(c){ const f=pkTerr(c)?((terrPicks()[c]||{}).feats||[])[0]:FEATURES.find(x=>codeOf(x)===c); if(!f) return null; let a=[180,90,-180,-90]; const walk=p=>typeof p[0]==='number'?(a=[Math.min(a[0],p[0]),Math.min(a[1],p[1]),Math.max(a[2],p[0]),Math.max(a[3],p[1])]):p.forEach(walk);
  const g=f.geometry; if(g.type==='MultiPolygon'){ let best=null,bs=-1; g.coordinates.forEach(pl=>{ if(pl[0].length>bs){bs=pl[0].length;best=pl;} }); walk(best); } else walk(g.coordinates); return [(a[0]+a[2])/2,(a[1]+a[3])/2]; }
function olPop(c){ const n=$('#oCnt'); if(n){ n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop'); }
  if(!G||!G.project) return; const ll=olCtr(c); if(!ll) return; const p=G.project(ll), r=$('#globe').getBoundingClientRect(); if(p.x<0||p.y<0||p.x>r.width||p.y>r.height) return;
  const d=document.createElement('div'); d.className='onbpop'; d.style.left=(r.left+p.x)+'px'; d.style.top=(r.top+p.y)+'px'; d.innerHTML=pkDot(c); document.body.appendChild(d); setTimeout(()=>d.remove(),900); }
// Dec 29 (Jeff): pills are always A to Z and never jump. Existing pills keep their node (the flag never reloads), a new one fades in at its spot and the ones after it glide over.
// Spots are measured inside the pill box, mid-glide positions included, so rapid picks carry on from where each pill is on screen.
function olPos(el){ if(!el||!el.getClientRects().length) return null; const b=el.getBoundingClientRect(), m=new Map(); el.querySelectorAll('.onbchip').forEach(c=>{ const r=c.getBoundingClientRect(); m.set(c.dataset.c,[r.left-b.left+el.scrollLeft, r.top-b.top+el.scrollTop]); }); return m; }
function olGlide(el){ if(!el||!el._from||!el.getClientRects().length) return; const from=el._from; el._from=null; const still=matchMedia('(prefers-reduced-motion: reduce)').matches, cs=[...el.querySelectorAll('.onbchip')];
  cs.forEach(c=>{ if(c._gl){ c._gl.cancel(); c._gl=null; } }); if(still||!el.animate) return; const to=olPos(el);
  cs.forEach(c=>{ const a=from.get(c.dataset.c), b=to.get(c.dataset.c); if(!a){ c.animate([{opacity:0},{opacity:1}],{duration:200,easing:'ease-out'}); return; }
    const x=a[0]-b[0], y=a[1]-b[1]; if(Math.abs(x)>.5||Math.abs(y)>.5) c._gl=c.animate([{transform:`translate(${x}px,${y}px)`},{transform:'none'}],{duration:200,easing:'ease-out'}); }); }
function olDraw(){ const el=$('#pkSel'); if(!el) return; const l=[...(PICK===OVIS?OVIS:OLIV)].filter(c=>!OVNEW.includes(c)).sort((a,b)=>pkName(a).localeCompare(pkName(b))), has=new Set(l); // A to Z
  el._from=el._from||olPos(el)||el._pos||new Map(); // the box is hidden while search results show: glide from where the pills were last seen
  const old=new Map(); [...el.children].forEach(c=>{ if(c.dataset.c&&has.has(c.dataset.c)) old.set(c.dataset.c,c); else c.remove(); });
  let fresh=null; let at=el.firstElementChild; l.forEach(c=>{ const o=old.get(c); if(o){ if(o===at) at=at.nextElementSibling; else el.insertBefore(o,at); return; }
    const b=document.createElement('button'); b.type='button'; b.className='onbchip'; b.dataset.c=c; b.title='Remove '+pkName(c); b.innerHTML=`${pkDot(c)}<span>${esc(pkName(c))}</span><i>✕</i>`; b.onclick=()=>pickToggle(c); el.insertBefore(b,at); fresh=b; });
  if(!l.length) el.innerHTML='<div class="sub">Nothing yet. Tap the map or search.</div>';
  olGlide(el); if(fresh&&el.scrollWidth>el.clientWidth+1&&getComputedStyle(el).flexWrap==='nowrap') el.scrollLeft=fresh.offsetLeft-el.offsetLeft-20;
  const n=$('#oCnt'); if(n) n.querySelector('b').textContent=l.length; const nx=$('#onbNext'); if(nx) nx.textContent=l.length?`Next (${l.length})`:'Next'; }
let BNSET=null, DETK=''; // DETK = the one country whose details are open
function setBorn(u,k){ u.born=pkCode(k)||undefined; if(pkTerr(k)) u.bornTerr=pkTerr(k); else delete u.bornTerr; }
function showBorn(){ olMapOff(); const me=ALLU.find(x=>x.id===ME)||{}, ny=new Date().getFullYear();
  BNSET=new Set(me.born?[bornKey(me)]:[]); PICK=BNSET; olMapOn(); pickLayer(); olGold();
  openSheet(`<div class="pkstep">Step 3 of 5</div><h2>Where were you born? <span class="onbopt">(optional)</span></h2><div class="sub">Pick from the list or tap the map.</div>
   <div class="obf">${cddHtml('',esc(bornKey(me)),'bnC')}<select class="bornsel" id="bnY" aria-label="Birth year"><option value="">Year</option>${Array.from({length:ny-1919},(_,i)=>ny-i).map(y=>`<option value="${y}"${y===+me.bornYear?' selected':''}>${y}</option>`).join('')}</select></div>
   ${onbFoot('Next')}`,'half pick onbmapsheet onbborn');
  const dd=$('#bnC'); cddBind(dd, c=>{ BNSET.clear(); if(c) BNSET.add(c); else { setBorn(ALLU.find(x=>x.id===ME),''); save(); } pickLayer(); }); // removed = gone from the profile too, even on Skip or reload
  body.querySelector('.obf').append(dd.querySelector('.cddx')); // Country, Year, then the x at the far right
  const keep=()=>{ const m=ALLU.find(x=>x.id===ME); setBorn(m,dd.dataset.v); const y=+$('#bnY').value; if(y) m.bornYear=y; else delete m.bornYear; save(); };
  $('#onbBack').onclick=()=>{ keep(); location.hash='#/start/avatar'; };
  $('#onbSkip').onclick=()=>{ location.hash='#/start/lived'; };
  $('#onbNext').onclick=()=>{ keep(); refresh(); location.hash='#/start/lived'; };
  window.onbBornPick=c=>dd.pick(BNSET.has(c)?'':c); // map tap: tapping the picked country removes it
  onbLabels(true);
}
function showLivedMap(){ olInit(); if(!PICK||PICK!==OLIV) PICK=OLIV; olMapOn(); pickLayer(); olGold();
  openSheet(`<div class="pkstep">Step 4 of 5</div><div class="onbmh"><div><h2>Where have you lived?</h2><div class="onbdef">Lived = your home base for 2+ months in a row.</div><div class="sub">Tap every country on the map, or search. <b class="onbinc">Include where you live now.</b></div></div><div class="onbcnt" id="oCnt"><b>0</b><small>lived</small></div></div>
   <div class="pksearch onbs">${ico('globe',18,2.2)}<input id="pkQ" type="search" placeholder="Search a country…" autocomplete="off"></div><div id="pkRes" class="onbres2"></div>
   <div id="pkSel" class="onbsel"></div>${onbFoot('Next')}`,'half pick onbmapsheet');
  $('#pkQ').oninput=e=>pkSearch(e.target.value);
  $('#pkQ').onkeydown=e=>{ if(e.key==='Enter'){ const b=$('#pkRes .pkres'); if(b) b.click(); } };
  $('#onbBack').onclick=()=>{ location.hash='#/start/born'; };
  $('#onbSkip').onclick=olSave; $('#onbNext').onclick=olSave; // picks are kept either way, details come later on the map
  olDraw(); onbLabels(true); }
// Dec 29 (Jeff): the lived and visited cards wear the add/edit country panel's own classes (tlHTML), so they always look like it.
const tlvFit=n=>{ n.style.width=tlvW(n.value); n.parentElement.onclick=()=>n.focus(); };
const obStep=(cls,v,min,max,lab,id)=>`<div class="frow ftimes tlstep"><button type="button" class="ftb" data-d="-1" aria-label="One fewer trip">−</button><span class="tlmid"><input type="number" class="tlvn ${cls}"${id?` id="${id}"`:''} min="${min}" max="${max}" step="1" value="${v}" style="width:${tlvW(v)}" inputmode="numeric" aria-label="${lab}"><span class="ftl">${+v===1?'trip':'trips'}</span></span><button type="button" class="ftb" data-d="1" aria-label="One more trip">+</button></div>`;
function obBind(card, keep){ const n=card.querySelector('.tlvn'), lo=+n.min, hi=+n.max, lab=()=>{ n.parentElement.querySelector('.ftl').textContent=+n.value===1?'trip':'trips'; tlvFit(n); }; lab();
  card.querySelectorAll('.ftb').forEach(b=>b.onclick=()=>{ n.value=Math.min(hi,Math.max(lo,Math.round(+n.value||0)+(+b.dataset.d))); lab(); keep(); });
  card.addEventListener('input',()=>{ lab(); keep(); }); card.addEventListener('change',()=>{ lab(); keep(); }); }
// Dec 30 (Jeff): the lived and visited cards left onboarding. They open one country at a time from its bubble on the map (#/start/ld/KEY, #/start/vd/KEY).
const DETD={}; // answers typed but not saved yet, by pick key
// Next finishes the country: its prompt goes away, the celebration plays once and the normal country page is open under it. The X does not finish it and keeps what was typed.
function detDone(c){ S.trips.forEach(x=>{ if(x.user===ME&&livedKey(x)===c) delete x.imp; }); save(); refresh(); delete DETD[c]; toastOff(); CELF=c; location.replace(pkTerr(c)?terrHash(pkCode(c),pkTerr(c)):'#/country/'+c); }
function detOpen(k){ DETK=k; detClear(); if(!pkTerr(k)){ cmapKeyDraw(); cmapKeyBind($('#fchips'),detDots); } PICK=onMapKeys(); olMapOn(); pickLayer(); olGold(); }
function showLivedCard(c){ const t=S.trips.find(x=>x.user===ME&&detPend(x)&&+x.lived>0&&livedKey(x)===c); if(!t) return location.replace('#/');
  detOpen(c); const d=DETD[c]=DETD[c]||{...(t.imp&&!t.nd?{y:t.year||'',yrs:Math.floor((+t.lived||0)/12)||'',mos:(+t.lived||0)%12||''}:{y:'',yrs:'',mos:''}),now:!!t.current,out:olTripN(olTrips(c))||''}, ch=livedList().find(x=>x!==t&&x.current);
  openSheet(`<div class="pkstep">Where you lived</div>
   <div class="onbcard tledit-wrap" data-c="${esc(c)}"><div class="row tlehd">${pkDot(c)}<b>${esc(pkName(c))}</b></div>
    <div class="tle" data-m="l"><div class="fcard tlsec tllv"><div class="tlh">${ico('house',17,2.2)} <b>Lived</b></div>
     <label class="tll1">First Year You Visited or Moved There</label>${tlYr('oly',d.y,'Select a year')}
     <label class="fcheck tlcurl"><input type="checkbox" class="ocur"${d.now?' checked':''}><span class="box">✓</span><span><b>Current home</b><small>You still live here${ch?` · replaces ${esc(pkName(livedKey(ch)))}`:''}</small></span></label>
     <label class="tll1">Total Time Spent</label><div class="obnote">Include all time living and visiting in your life.</div><div class="frow lvym"><input type="number" class="pkn oyrs" min="0" max="99" step="1" value="${d.yrs}" placeholder="0" inputmode="numeric" aria-label="Years lived"><span>years</span><input type="number" class="pkn omos" min="0" max="11" step="1" value="${d.mos}" placeholder="0" inputmode="numeric" aria-label="Months lived"><span>months</span></div>
     <label class="tll1" for="oOut"># trips taken, don't include lived as a trip</label>${obStep('oout',+d.out||0,0,200,"# trips taken, don't include lived as a trip",'oOut')}</div></div></div>
   ${onbFoot('Next',{noSkip:1,noBack:1})}`,'half pick onbmapsheet onbcards onbfin');
  const q=s=>body.querySelector('.onbcard '+s);
  const keep=()=>{ d.y=q('.oly').value; const nb=(c,hi)=>{ const v=q(c).value; return v===''?'':Math.max(0,Math.min(hi,Math.round(+v)||0)); }; d.yrs=nb('.oyrs',99); d.mos=nb('.omos',11); d.now=q('.ocur').checked; d.out=nb('.oout',200); };
  obBind(body.querySelector('.onbcard'),keep);
  $('#onbNext').onclick=()=>{ keep(); const mo=(+d.yrs||0)*12+(+d.mos||0); if(mo<LIVED_MIN&&!(d.now&&!mo&&d.y)){ toast(d.now?'Add the first year or the total time':'Add at least 2 months total'); return; }
    olPut([olRow(c,{...d,id:t.id})]); detDone(c); };
}
const detPlNow=c=>{ const k=pkCode(c), own=ovTerrs(k); return {p:[...myPlaces(k)].filter(n=>!own.includes(n)), np:[...extraOf(k,'np')], nat:[...extraOf(k,'nat')]}; };
const detStep=()=>(/^#\/start\/([lv])d\//.exec(location.hash||'')||[]);
function detClear(){ if(!DETK) return; if(CITYPOP) CITYPOP.remove(); if(SITEPOP) SITEPOP.remove(); clearGlobeMarkers(); }
// Dec 30 (Jeff): the same dots, cards and buttons as the normal country map, drawn by the same code
const detHas=code=>!!DETK&&DETK===code&&!!detStep()[0];
function detDots(){ const c=DETK; if(!G||!c||!detStep()[0]) return detClear(); if(!pkTerr(c)){ CMAP_DRAW=cmapDraw(c); return CMAP_DRAW(); }
  clearGlobeMarkers(); const f=((terrPicks()[c]||{}).feats||[])[0]; if(!f) return; const el=document.createElement('div'); el.className='pmk v'; el.style.setProperty('--c',TERRT.c); GMK.push(new maplibregl.Marker({element:el}).setLngLat(terrDot(f)).addTo(G)); } // a territory: its one dot, as on its own page
const detKeyR=()=>{ const k=$('#cmapKey'), r=document.body.classList.contains('detmap')&&k?k.getBoundingClientRect():{left:innerWidth,bottom:0}; return {b:r.bottom, w:innerWidth-r.left}; }; // the filter: a column at the right on a phone, a row on top on a computer
function detShow(c){ if(!G||!G.resize) return; if(PROJ==='globe'&&!detShow.g) detShow.g={center:G.getCenter(),zoom:G.getZoom()}; olFree(!olWide()&&PROJ!=='globe'); G.resize(); detDots(); if(!pkTerr(c)&&!CITYDATA[c]) loadCities(c).then(()=>{ if(DETK===c) detDots(); });
  const f=pkTerr(c)?((terrPicks()[c]||{}).feats||[]):[BYCODE[c]].filter(Boolean); if(!f.length) return; const b=mainBounds({type:'MultiPolygon',coordinates:f.flatMap(x=>x.geometry.type==='Polygon'?[x.geometry.coordinates]:x.geometry.coordinates)});
  if(olWide()){ try{ G.fitBounds(b,{padding:{top:90,bottom:60,left:40,right:480},duration:1200,maxZoom:pkTerr(c)?9:7}); }catch(e){} return; } // a computer: the country page's own view, so Next moves nothing
  { const [[x0,y0],[x1,y1]]=b, X=Math.max(1,(x1-x0)*.25), Y=Math.max(1,(y1-y0)*.25); if(!pkTerr(c)) GMK.forEach(m=>{ let {lat:la,lng:lo}=m.getLngLat(); if(x1>180&&lo<0) lo+=360; if(lo<x0-X||lo>x1+X||la<y0-Y||la>y1+Y) return; b[0][0]=Math.min(b[0][0],lo); b[1][0]=Math.max(b[1][0],lo); b[0][1]=Math.min(b[0][1],la); b[1][1]=Math.max(b[1][1],la); }); } // nearby islands with places (Sicily) are part of the view, far ones (Hawaii) are a drag away
  const g=G.getContainer().getBoundingClientRect(), s=sheet.getBoundingClientRect(), wide=olWide(); // the free part: left of the card on a computer, above it on a phone
  const pad=wide?{top:Math.max(90,detKeyR().b-g.top+14),bottom:Math.max(60,g.bottom-($('#nav')?$('#nav').getBoundingClientRect().top:g.bottom)+20),left:40,right:Math.max(40,g.right-s.left+24)}:{top:Math.max(34,($('#menuBtn')?$('#menuBtn').getBoundingClientRect().bottom:0)-g.top+10),left:22,right:Math.max(22,detKeyR().w+10),bottom:Math.max(20,g.bottom-(innerHeight-parseFloat(getComputedStyle(sheet).bottom||0)-sheet.offsetHeight)+22)};
  try{ G.fitBounds(b,{padding:pad,duration:900,maxZoom:wide?7:9}); }catch(e){} }
{
  // the dot nearest the finger, within 22px on a phone: small dots stay easy to hit and crowded ones never steal each other's tap
  window.detTap=e=>{ const [,lv]=detStep(); if(!lv||!DETK||tapMoved()) return; const r=G.getContainer().getBoundingClientRect(), [X,Y]=TAPAT.a||[e.clientX,e.clientY], x=X-r.left, y=Y-r.top; let best=null, bd=matchMedia('(hover: none)').matches?22:12;
    GMK.forEach(m=>{ const p=G.project(m.getLngLat()), D=Math.hypot(p.x-x,p.y-y); if(D<bd){ bd=D; best=m; } }); if(best) best.getElement().click(); }; }
// Dec 29 (Jeff): countries visited, then the same flip through cards as the lived ones, with trip fields only. Lived countries never show up here.
function showVisitedMap(){ if(localStorage.getItem('atlas.onb')) return location.replace('#/start'); olInit(); ovList(); PICK=OVIS; olMapOn(); pickLayer(); olGold(); olDraft();
  openSheet(`<div class="pkstep">Step 5 of 5</div><div class="onbmh"><div><h2>Add countries you've visited</h2><div class="onbdef">Visited = a trip of any length.</div><div class="sub">Tap every country on the map, or search. Countries you've lived in are already covered.<span class="ovpriv">${ico('lock',14,2.2)} Read on this device only, never uploaded.</span></div></div><div class="onbcnt" id="oCnt"><b>0</b><small>visited</small></div></div>
   <div class="pksearch onbs">${ico('globe',18,2.2)}<input id="pkQ" type="search" placeholder="Search a country…" autocomplete="off"></div><div id="pkRes" class="onbres2"></div>
   ${ovImpHTML()}<div id="pkSel" class="onbsel"></div>${onbFoot('Next')}`,'half pick onbmapsheet onbvis');
  ovImpBind();
  $('#pkQ').oninput=e=>pkSearch(e.target.value);
  $('#pkQ').onkeydown=e=>{ if(e.key==='Enter'){ const b=$('#pkRes .pkres'); if(b) b.click(); } };
  $('#onbBack').onclick=()=>{ location.hash='#/start/lived'; };
  $('#onbSkip').onclick=()=>ovSave(!ovList().length); $('#onbNext').onclick=()=>ovSave(); // Skip with nothing picked: no congrats
  olDraw(); onbLabels(true); if(OVNEW.length) setTimeout(()=>{ const l=OVNEW; OVNEW=[]; if(PICK!==OVIS||!$('#oCnt')) return; olDraw(); l.forEach((c,i)=>setTimeout(()=>{ if(PICK===OVIS&&$('#oCnt')) olPop(c); },Math.min(i*40,800))); },400); }
// ---------- step 5: countries from the camera roll or Google Timeline. Same readers and review as Add a trip; the ticked trips go to the visited cards, not straight to the atlas ----------
// OVTR = ticked trips {k,a,b,days}, OVHM = ticked places of countries that get no visited card (home or lived in), by pick key. Both live in the onboarding draft.
const OVTR=[], OVHM={}; let OVREV=null, OVNEW=[];
const ovLive=()=>{ const t=ovTaken(); return OVTR.filter(x=>OVIS.has(x.k)||t.has(x.k)); }; // a country taken off the list again can be imported again
const ovTrips=()=>OVTR.length?ovLive().map(x=>({user:ME, country:pkCode(x.k), start:x.a, weeks:x.days/7, places:pkTerr(x.k)?[pkTerr(x.k)]:[], ...(pkTerr(x.k)?{terr:pkTerr(x.k)}:{})})):[];
const ovImpHTML=()=>`${achNote(1)}<div class="ovimp"><label class="scanbox" for="ovPh"><span>${ico('cam',18,2.2)}</span><b>Camera roll</b></label><label class="scanbox" for="ovTl"><span>${ico('map',18,2.2)}</span><b>Google Timeline</b></label></div>
   <input type="file" id="ovPh" accept="${PHACC}" multiple class="hidden"><input type="file" id="ovTl" accept=".json,application/json" class="hidden">
   ${TL_HOW}`;
function ovImpBind(){ const P=$('#ovPh'), T=$('#ovTl'), sp=impBox(P), st=impBox(T), open=(r,foot,from)=>{ OVREV={r,foot,from}; location.hash='#/start/vi'; };
  P.onchange=e=>go([...e.target.files]); const go=async files=>{ if(!files.length) return; const nm=pl(files.length,'photo'); sp.start(nm,'Starting…');
    let r; try{ r=await photoRead(files,(m,p)=>sp.say(m,p)); }catch(x){ console.warn('photos',x); if(!sp.gone) sp.fail(photoErr(x,files.length,'pick countries on the map'),nm,()=>go(files)); return; } if(sp.gone) return;
    if(!r.trips.length){ sp.fail(photoNone(r).replace(/add (the trip|it) manually/,'pick the country on the map'),nm,r.bad?()=>go(files):null); return; }
    const sk=r.noGps+r.outside+r.noDate+r.air+r.bad; open(r, sk?`Skipped ${pl(sk,'photo')}: ${photoSkips(r)}.`:'', 'your photos'); };
  T.onchange=async e=>{ const f=e.target.files[0]; e.target.value=''; if(!f) return; const mb=f.size/1e6; st.start(f.name, mb<1?'Opening the file…':`Opening the file, ${Math.round(mb)} MB…`);
    const r=await tlRead(f,(m,p)=>st.say(m,p)); if(st.gone) return; if(r.err||!r.trips.length){ st.fail(r.err||'No trips found inside any country.',f.name); return; }
    open(r, r.outside?`Skipped ${pl(r.outside,'point')} outside any country.`:'', 'Google Timeline'); }; }
function showVisitedReview(){ if(localStorage.getItem('atlas.onb')) return location.replace('#/start'); olInit(); if(!OVREV) return location.replace('#/start/visited'); // a refresh here: nothing was confirmed yet
  const {r,foot,from}=OVREV, taken=ovTaken(); PICK=OVIS; olMapOn(); pickLayer(); olGold();
  r.note=t=>!taken.has(t.k)?'':(taken.get(t.k)==='lived'?`You lived in ${pkName(t.k)}, so no trip is added`:`${pkName(t.k)} is already on your map, so no trip is added`)+(t.places.length?'. Only these places are saved.':'.');
  openSheet(`<div class="pkstep">Step 5 of 5 · From ${from}</div><div class="onbcard ovrv">${tlReviewHTML(r,foot)}</div>${onbFoot('Add selected',{noSkip:1})}`,'half pick onbmapsheet onbcards onbrev');
  const out=body.querySelector('.ovrv'); tlBind(out);
  $('#onbBack').onclick=()=>{ OVREV=null; location.replace('#/start/visited'); };
  $('#onbNext').onclick=()=>{ const sel=tlPicked(out,r); if(!sel.length){ toast('Tick a trip first'); return; } OVREV=null; ovAdd(sel); location.replace('#/start/visited'); }; }
// Ticks on a visited card, split the way the trip panel saves them: d.p = trip places, d.x = the park / natural site lists. Older drafts kept every name in d.p.
function ovX(k,d){ if(d.x||pkTerr(k)) return d; const ip=d.ip||{}, x=n=>(ip[n]||{}).k; d.x={np:[...extraOf(k,'np')],nat:[...extraOf(k,'nat')]}; (d.p||[]).forEach(n=>{ if(x(n)&&!d.x[x(n)].includes(n)) d.x[x(n)].push(n); }); d.p=(d.p||[]).filter(n=>!x(n)); return d; }
const ovOn=d=>[...(d.p||[]),...((d.x||{}).np||[]),...((d.x||{}).nat||[])];
function ovTick(k,d,ip){ ovX(k,d); const c=pkCode(k); Object.keys(ip).forEach(n=>{ const on=ovOn(d), o=linkedName(c,n); if(on.includes(n)||(o&&on.includes(o))) return; const l=d.x&&d.x[ip[n].k]; (l||d.p).push(n); }); } // never the same place under two names
// territories picked on their own have their own card and record
const ovTerrs=k=>[...new Set([...[...OVIS].filter(x=>pkTerr(x)&&pkCode(x)===k).map(pkTerr),...S.trips.filter(t=>t.user===ME&&t.terr&&t.country===k).map(t=>t.terr)])];
function ovAdd(sel){ const taken=ovTaken(), keep=ovLive(), was=keep.slice(), had=new Set(OVIS), fresh=new Set(), up=new Set(); let home=0;
  sel.forEach(t=>{ if(!OVIS.has(t.k)&&!taken.has(t.k)&&!fresh.has(t.k)&&OVVD[t.k]&&OVVD[t.k].a) delete OVVD[t.k]; // was imported, then taken off the list: start clean
    const ip={}; t.places.forEach(p=>{ const c=p.g==='City'&&impList(t.c).cities.find(q=>q.n===p.n); ip[p.n]={k:p.k||'', ...(c?{at:[c.la,c.ln]}:{})}; });
    if(!t.stay){ const o=was.find(x=>x.k===t.k&&x.a===t.from&&x.b===t.to)||was.find(x=>x.k===t.k&&isoDayN(x.a)<=isoDayN(t.to)&&isoDayN(x.b)>=isoDayN(t.from)); // the same trip from the other source, or the same file again
      if(!o){ keep.push({k:t.k,a:t.from,b:t.to,days:t.days}); up.add(t.k); } else if(t.from<o.a||t.to>o.b||t.days>o.days){ if(t.from<o.a) o.a=t.from; if(t.to>o.b) o.b=t.to; o.days=Math.max(o.days,t.days); up.add(t.k); } }
    if(t.stay||taken.has(t.k)){ if(t.terr&&taken.has(t.k)) return; const h=OVHM[t.k]=OVHM[t.k]||{}; Object.keys(ip).forEach(n=>{ if(!h[n]) home++; }); Object.assign(h,ip); return; }
    fresh.add(t.k); OVIS.add(t.k); const d=OVVD[t.k]=OVVD[t.k]||{y:'',n:1,t:1,u:'w',p:[]}; ovTick(t.k,d,ip); d.ip={...d.ip,...ip}; });
  OVTR.length=0; OVTR.push(...keep); up.forEach(k=>{ if(fresh.has(k)) ovTotals(k); }); olDraft();
  OVNEW=[...fresh].filter(k=>!had.has(k)); const old=[...up].filter(k=>had.has(k)&&fresh.has(k)).length;
  toast([OVNEW.length?OVNEW.length+' added':'', old?pl(old,'country','countries')+' updated':'', home?pl(home,'place')+' saved without a trip':''].filter(Boolean).join(' · ')||'Already added, nothing new'); }
// One card per country: first year, number of trips, and days of all its imported trips. What was typed on the card stays, and is only raised when the import proves more.
function ovTotals(k){ const d=OVVD[k], l=OVTR.filter(x=>x.k===k), ys=l.map(x=>+x.a.slice(0,4)), DAYS={d:1,w:7,m:30.44}, dn=x=>(+x.t||1)*DAYS[x.u||'w'];
  if(!d.a) d.b=d.y||+d.n>1||+d.t>1||d.u!=='w' ? {y:d.y,n:+d.n||1,t:+d.t||1,u:d.u||'w'} : null; const b=d.b;
  let y=Math.min(...ys), n=l.length, days=l.reduce((a,x)=>a+x.days,0), T=null;
  if(b){ const apart=b.y&&!ys.includes(+b.y); if(b.y) y=Math.min(y,+b.y); // a year no imported trip has: that trip comes on top
    if(apart&&b.n===1){ n++; days+=dn(b); } else { n=Math.max(b.n,apart?n+1:n); if(dn(b)>=days) T={t:b.t,u:b.u}; } }
  days=Math.max(1,Math.round(days)); T=T||(days%7?{t:days,u:'d'}:{t:days/7,u:'w'}); const a=d.a, A={y:String(y),n,...T};
  if(!a||String(d.y)===a.y) d.y=A.y; else if(d.y&&y<Math.min(+d.y,+a.y)) d.y=A.y;
  if(!a||+d.n===a.n) d.n=n; else d.n=Math.max(+d.n,n);
  if(!a||(+d.t===a.t&&d.u===a.u)||dn(A)>dn(d)&&dn(A)>dn(a)){ d.t=A.t; d.u=A.u; } d.a=A; }
const ovGeo=(k,ps)=>ps.forEach(p=>{ if(p.at){ S.cgeo=S.cgeo||{}; S.cgeo[pkCode(k)+'|'+p.n]=p.at; } });
// The ticked places of countries without a visited card, saved the way the regular importer saves places at home
function ovHomeSave(){ const taken=ovTaken(), H={}; Object.keys(OVHM).forEach(k=>{ H[k]={...OVHM[k]}; });
  Object.keys(OVVD).forEach(k=>{ const d=OVVD[k]; if(d.ip&&taken.has(k)) ovOn(d).forEach(n=>{ if(d.ip[n]) (H[k]=H[k]||{})[n]=d.ip[n]; }); }); // imported first, marked as lived in later
  const ks=Object.keys(H); if(!ks.length) return; ks.forEach(k=>{ const ps=Object.keys(H[k]).map(n=>({n,...H[k][n]})); if(pkTerr(k)&&taken.has(k)) return; ovGeo(k,ps); impHome({c:pkCode(k),terr:pkTerr(k),places:ps}); }); save(); refresh(); }
// What the visited card opens with. An import already knows the years, trips and days: those are filled in, and was = the same answers, to tell whether anything was changed.
const detAns=d=>[d.y,d.n,d.t,d.u].join('|');
function detStart(c){ const l=olTrips(c); if(!l.some(t=>t.imp)) return {y:'',n:1,t:1,u:'w'}; const ys=l.map(tlYOf).filter(Boolean), nu=tlNU(l.reduce((a,t)=>a+(+t.weeks||0),0)||1), d={y:ys.length?String(Math.min(...ys)):'', n:olTripN(l)||1, t:nu.n, u:nu.u}; d.was=detAns(d); return d; }
function showVisitedCard(c){ const t=S.trips.find(x=>x.user===ME&&detPend(x)&&!(+x.lived>0)&&livedKey(x)===c); if(!t) return location.replace('#/');
  detOpen(c); const d=DETD[c]=DETD[c]||detStart(c);
  openSheet(`<div class="pkstep">Where you visited</div>
   <div class="onbcard tledit-wrap" data-c="${esc(c)}"><div class="row tlehd">${pkDot(c)}<b>${esc(pkName(c))}</b></div>
    <div class="tle" data-m="v"><div class="fcard tlsec tlv"><div class="tlh">${ico('plane',17,2.2)} <b>Trips</b></div>
     <label class="tll1">Year of first trip</label>${tlYr('oly',d.y,'Select a year')}
     <label class="tll1">Number of trips</label>${obStep('ovn',+d.n||1,1,200,'Number of trips')}
     <label class="tll1">Total time across all trips</label><div class="frow"><input type="number" class="pkn ovt" min="1" step="1" value="${+d.t||1}" inputmode="numeric" aria-label="Total time across all trips"><select class="pku ovu" aria-label="Unit">${TLU.map(([k,t])=>`<option value="${k}"${k===d.u?' selected':''}>${t}</option>`).join('')}</select></div></div></div></div>
   ${onbFoot('Next',{noSkip:1,noBack:1})}`,'half pick onbmapsheet onbcards onbfin');
  const q=s=>body.querySelector('.onbcard '+s);
  const keep=()=>{ d.y=q('.oly').value; d.n=Math.max(1,Math.min(200,Math.round(+q('.ovn').value||1))); d.t=Math.max(1,Math.round(+q('.ovt').value||1)); d.u=q('.ovu').value;};
  obBind(body.querySelector('.onbcard'),keep);
  $('#onbNext').onclick=()=>{ keep(); if(!d.y){ toast('Pick the year of your first trip'); return; } const l=olTrips(c); if(d.was!==detAns(d)){ /* nothing changed: the trips stay exactly as saved */ if(pkTerr(c)) S.trips=S.trips.filter(x=>!l.includes(x)); else { const o=detPlNow(c); d.p=o.p; d.x={np:o.np,nat:o.nat}; } const r=ovPut(c,d); S.trips.push(...r); /* ovPut swaps S.trips for a new list, so it has to run first */ d.was=detAns(d); } detDone(c); };
}
// Same records as quick add: one trip record per country {n: trips, weeks: total time, year: first trip}. A skipped card still puts the country on the map as one trip.
// No year yet (picked, not imported) = details still to add: the record is marked nd and carries no date.
function ovPut(k,d){ const P={...TLD(), vy:+d.y||'', vn:d.n||1, vt:d.t||1, vu:d.u||'w'}, ip=d.ip||{}; let r;
  if(pkTerr(k)) r=terrRecs(k,P); else { const own=ovTerrs(k); if(d.p) ovX(k,d); ovGeo(k,ovOn(d).filter(n=>ip[n]).map(n=>({n,...ip[n]}))); if(d.x) ['np','nat'].forEach(x=>{ S.extra=S.extra||{}; if(d.x[x].length) S.extra[k+'|'+x]=[...d.x[x]]; else delete S.extra[k+'|'+x]; }); r=tlRecs(k,P,[...(d.p||[]).filter(n=>!own.includes(n)),...S.trips.filter(t=>t.user===ME&&t.country===k&&t.terr).map(t=>t.terr)],ME,true); /* territories saved on their own stay */ S.trips=S.trips.filter(t=>!(t.user===ME&&t.country===k)); }
  if(!P.vy) r.forEach(t=>{ if(!t.year&&!(+t.lived>0)){ delete t.year; t.start=''; t.nd=1; } }); return r; }
function ovSave(quiet){ ovList().forEach(k=>{ const d=OVVD[k]||{}, r=ovPut(k,d); if(d.a) r.forEach(t=>{ if(livedKey(t)===k&&!(+t.lived>0)&&!t.nd) t.imp=1; }); S.trips.push(...r); }); save(); refresh(); finishOnb(quiet); }
// Same schema as before: lived trips {weeks:0, lived:months, year, start, current?, bornSpan:1}
// A home saved without details is marked nd, has no date and counts the 2 month minimum until its details are added.
function olRow(c,d){ const ny=new Date().getFullYear(), y=+d.y||0, typed=(+d.yrs||0)*12+(+d.mos||0), nd=!typed&&!(d.now&&y); return {id:d.id, c, y, mo:typed||(d.now&&y?Math.max(LIVED_MIN,(ny-y)*12):LIVED_MIN), now:!!d.now, out:+d.out||0, nd}; }
function olSave(){ const rows=[...OLIV].map(c=>olRow(c,OLVD[c]=OLVD[c]||{}));
  const keepIds=new Set(rows.map(r=>r.id).filter(Boolean));
  livedList().forEach(t=>{ if(!keepIds.has(t.id)){ if((t.places||[]).length){ delete t.lived; delete t.current; delete t.city; t.weeks=1; } else S.trips=S.trips.filter(x=>x!==t); } });
  // trips outside of living there: one count record per country, on top of trips already logged (never counted twice). Its time is 0 because the lived total includes visits.
  S.trips=S.trips.filter(t=>!(t.user===ME&&t.outL&&!(t.places||[]).length&&!rows.some(r=>r.c===livedKey(t))));
  const short=olPut(rows); save(); refresh(); if(short) toast('Under 2 months saved as a trip'); location.hash='#/start/visited'; }
function olPut(rows){ const ny=new Date().getFullYear(); let short=0; rows.forEach((r,i)=>{ let t=r.id&&S.trips.find(x=>x.id===r.id); if(!t){ t={id:'p'+Date.now().toString(36)+'o'+i, user:ME, places:[], weeks:0, bornSpan:1}; S.trips.push(t); }
    const okY=r.y>=1900&&r.y<=ny; t.country=pkCode(r.c); if(pkTerr(r.c)) t.terr=pkTerr(r.c); else delete t.terr; t.lived=r.mo; t.start=okY?r.y+'-01-01':r.nd?'':(t.start||''); if(okY) t.year=r.y; else delete t.year; if(r.nd) t.nd=1; else delete t.nd; delete t.current;
    if(r.mo<LIVED_MIN) short++; else { foldTrips(t); if(r.now) setCurrent(t); } if(OLVD[r.c]) OLVD[r.c].id=t.id; r.id=t.id; });
  rows.forEach((r,i)=>{ if(r.mo<LIVED_MIN) return; const l=olTrips(r.c), o=l.find(t=>t.outL), n=r.out-olTripN(l.filter(t=>t!==o));
    if(n<=0){ if(o&&!(o.places||[]).length) S.trips=S.trips.filter(t=>t!==o); return; }
    if(o){ o.n=n; return; } const lt=S.trips.find(t=>t.id===r.id);
    S.trips.push({id:'p'+Date.now().toString(36)+'x'+i, user:ME, country:pkCode(r.c), ...(pkTerr(r.c)?{terr:pkTerr(r.c)}:{}), places:[], weeks:0, n, start:lt.start, ...(lt.year?{year:lt.year}:{}), outL:1}); });
  lvNorm(); return short; }
// Dec 26: sign-up ends after the born step; adding countries comes after the tour ("Add past countries"), where you can add them all at once.
// Dec 30 (Jeff): onboarding ends with the visited countries. Something picked: a small celebration, then the map and the tour. The tour is queued here, so a refresh or Back out of the celebration still gets it.
function finishOnb(quiet){ ovHomeSave(); try{ delete sessionStorage[ODK]; }catch(e){} const any=onbPicked(); OVIS.clear(); OVTR.length=0; [OVHM,OVVD].forEach(o=>Object.keys(o).forEach(k=>delete o[k])); olMapOff(); localStorage.setItem('atlas.onb','1'); if(PICK) endPick(); if(!tourDone()) tourSet(0); if(any&&!quiet) location.replace('#/start/done'); else { location.hash='#/'; tourAfterOnb(); } }
const visN=()=>allCountries().filter(c=>counted(c)&&stats(ME,c)).length, onbPicked=()=>S.trips.some(t=>t.user===ME)&&visN()>0;
function showOnbDone(){ if(!onbPicked()) return location.replace('#/'); closeSheet(); const el=$('#celebrate'), c=user(ME).color, cols=[c,mix(c,.45),'#f6cf7c'], n=visN(), ks=[...onMapKeys()].filter(k=>counted(pkCode(k))), show=ks.slice(0,ks.length>12?11:12);
  let conf=''; for(let i=0;i<46;i++) conf+=`<i class="conf" style="left:${Math.random()*100}%;background:${cols[i%3]};animation-duration:${2.4+Math.random()*2.5}s;animation-delay:${Math.random()*1.2}s"></i>`;
  el.style.setProperty('--c1',mix(c,.45)); el.innerHTML=`<div class="bg"></div><div class="rays"></div>${conf}
    <div class="onbdn"><b>${n}</b><small>${n===1?'country':'countries'}</small></div>
    <h1 class="onbdh">Congrats, you have added all of your visited countries</h1>
    <div class="onbdf">${show.map(pkDot).join('')}${ks.length>show.length?`<em>+${ks.length-show.length}</em>`:''}</div>
    <button type="button" class="btn" id="onbDone">See my map</button>`;
  el.classList.remove('hidden'); $('#onbDone').onclick=()=>location.replace('#/'); }
function showStart(step){
  const first0=!S.trips.some(t=>t.user===ME&&!t.bornSpan&&!t.outL);
  DETK=''; if(step==='done') return localStorage.getItem('atlas.onb')?showOnbDone():location.replace('#/start');
  if(step==='ld'||step==='vd'){ let k=''; try{ k=decodeURIComponent(location.hash.split('/').slice(3).join('/')); }catch(e){} return step==='ld'?showLivedCard(k):showVisitedCard(k); }
  if(step==='lp'||step==='vp') return location.replace('#/'); // the old places step
  if(localStorage.getItem('atlas.onb')&&/^(color|avatar|born|lived|lv|visited|vi|vc)$/.test(step||'')) return location.replace('#/'); // Back into a finished onboarding
  if(step==='lv') return location.replace('#/start/lived'); if(step==='vc') return location.replace('#/start/visited'); // cards of the old flow, from a saved draft
  if(step==='color'||step==='avatar') return showOnbStyle(step);
  if(/^(born|lived|visited|vi)$/.test(step||'')&&!localStorage.getItem('atlas.onb')) olAt();
  if(step==='born') return showBorn();
  if(step==='lived') return showLivedMap();
  if(step==='visited') return showVisitedMap();
  if(step==='vi') return showVisitedReview();
  if(!step && first0 && !localStorage.getItem(ONBS) && !localStorage.getItem('atlas.onb')) return location.replace('#/start/color');
  if(!step && first0 && localStorage.getItem(ONBS) && !localStorage.getItem('atlas.onb')) return location.replace((olDraftGet()||{}).at||'#/start/born'); // came back mid-way: pick up the same step
  if(step==='details' && needBorn()) step='';
  if(step==='details') step='';
  olMapOff(); // leaving the lived step midway: its picks never carry over
  let kd=PICK?PKD:{}; if(!PICK){ const M=onMapKeys(); PICK=new Set(PKKEEP?PKKEEP.l.filter(k=>!M.has(k)):[]); if(PKKEEP) kd=PKKEEP.d; PKKEEP=null; } document.body.classList.add('picking'); pickLayer();
  const first=!S.trips.some(t=>t.user===ME&&!t.bornSpan);
  const ob=first&&localStorage.getItem(ONBS)&&!localStorage.getItem('atlas.onb'); openSheet(`<div class="pkstep">${ob?'Step 5 of 5':''}</div><h2>${first?'Add your past countries':'Add countries fast'}</h2>
   <div class="sub">${first?'Optional. ':''}Tap every country you've visited on the map, or search. You'll add the details after.</div>
   ${false?`<label class="pkborn" for="pkBorn"><span>Where were you born? <em>required</em></span><select id="pkBorn" class="bornsel"><option value="">Pick your birth country…</option>${countryOptions('').replace(/ selected/g,'')}</select></label><div class="pkbl"><span>How long did you live there? <em>optional</em></span><div class="pkblr"><b>From</b><select id="bfM" aria-label="From month">${moOpts('Month')}</select><select id="bfY" aria-label="From year">${yOpts('Year')}</select></div><div class="pkblr"><b>To</b><select id="btM" aria-label="To month">${moOpts('Month')}</select><select id="btY" aria-label="To year">${yOpts('Year',1)}</select></div></div>`:''}
   <div class="pksearch">${ico('globe',18,2.2)}<input id="pkQ" type="search" placeholder="Search a country…" autocomplete="off"></div><div id="pkRes"></div>
   <h3 class="lbl">Picked <em class="cnt" id="pkN">0</em></h3><div id="pkSel" class="pksel onbsel pkpills"></div>
   <button class="btn" id="pkGo"><span>Pick at least one</span></button>${first?'<button class="btn ghost" id="pkSkip">Skip for now</button>':''}`, innerWidth<900?'half pick':'full pick');
  $('#pkQ').oninput=e=>pkSearch(e.target.value);
  $('#pkQ').onkeydown=e=>{ if(e.key==='Enter'){ const b=$('#pkRes .pkres'); if(b) b.click(); } };
  $('#pkGo').onclick=()=>{ if(needBorn()) return bornNag(); if(PICK.size) pkSaveAll(); };
  const pb=$('#pkBorn'); if(pb) pb.onchange=()=>{ const me=ALLU.find(x=>x.id===ME); me.born=pb.value||undefined; save(); pb.classList.remove('bad'); drawPicked(); };
  const sk=$('#pkSkip'); if(sk) sk.onclick=()=>{ if(needBorn()) return bornNag(); const bt=bornLivedTrip(); if(bt){ S.trips.push(bt); save(); refresh(); } localStorage.setItem('atlas.onb','1'); endPick(); location.hash='#/'; tourAfterOnb(); };
  PKD=kd; olGold(); drawPicked(); if(first) onbLabels(true);
}
function pkSaveAll(){ const l=[...PICK]; if(!l.length) return; // each pick goes on the map without details, marked to finish, as in onboarding
  l.forEach(k=>{ const r=ovPut(k,{}); if(!pkTerr(k)) r.forEach(t=>{ if(t.nd) t.plus=1; }); S.trips.push(...r); });
  const bt=bornLivedTrip(); if(bt) S.trips.push(bt);
  save(); localStorage.setItem('atlas.onb','1'); endPick(); refresh(); location.hash='#/'; toast(`${pkCount(l)} added`); tourAfterOnb(); detNudgeQueue([...new Set(l.filter(k=>!pkTerr(k)))]); }

// ---------- first-run tour: after onboarding closes, a click-through of the main features, then a nudge to add past countries ----------
// Dec 29 (Jeff): flags, then (Jan 1) the shades last, then the detail bubbles. Where a new user is in it survives a refresh (this tab, this account only), same way as the onboarding draft.
const TOUR=[['#nav [data-r="home"]','globe','Your map','Every country you visit fills in with your color. Tap a country to see the places you\'ve visited and your country score.'],
  ['#nav [data-r="passport"]','book','Your Atlas','Collect badges for every city, UNESCO site, and natural site you visit, plus find ratings on each place to see what places your friends loved.'],
  ['#nav [data-r="add"] .plus','plane','Add a trip','Tap a plus to log a trip to any new place or country.'],
  ['#nav [data-r="leaderboard"]','trophy','Ranks','See how you stack up against friends in your travel group.'],
  ['#nav [data-r="profile"]','user','You','Your profile, avatar, color and invites live here.'],
  ['#layers','compass','What the map shows','Switch your map between countries, UNESCO sites, and US national parks.'],
  ['#legend','group','You and your friends',()=>S.users.length>1?'Choose whose travels the map shows. Tap All for the whole group, or tap one person to see only theirs.':'Choose whose travels the map shows. It\'s only you for now, and friends appear here once they join your group.'],
  ['#hflags','flag','Your flags','Each new country you visit adds a flag to your collection, growing from the right.'],
  ['#globe','globe','What the shades mean','Your country score sets the shade. The more of a country you explore, the deeper your color gets.',
    ()=>{ const h=user(ME).color; return `<div class="tourshade"><i style="background:linear-gradient(90deg,${mix(h,.78)},${mix(h,.4)} 50%,${h})"></i><span>Just started</span><span>Deeply explored</span></div>`; }]]; // same strengths as the map's own ramp(): .22, .6, 1
const TRK='atlas.tourAt', tourGet=()=>{ try{ const d=JSON.parse(sessionStorage.getItem(TRK)); return d&&d.w===olWho()?d.at:null; }catch(e){ return null; } }; // step number, 'add' (past trips prompt), 'tap' (edit your trips popup), or nothing
const tourSet=at=>{ try{ if(at===null) delete sessionStorage[TRK]; else sessionStorage[TRK]=JSON.stringify({w:olWho(),at}); }catch(e){} };
const tourOnMap=()=>/^(#\/?(unesco|parks)?\/?)?$/.test(location.hash||''), tourHome=()=>!location.hash.replace(/^#\/?/,'');
const tourDone=()=>!!(localStorage.getItem('atlas.tourSeen')||localStorage.getItem('atlas.tourOff'));
function tourClear(){ document.querySelectorAll('#tour,.tourring').forEach(x=>x.remove()); document.querySelectorAll('.tourhi').forEach(x=>x.classList.remove('tourhi')); document.body.classList.remove('touring'); }
function tourRect(el){ if(!el||!el.getClientRects().length) return null; let rs=[el.getBoundingClientRect()]; if(el.id==='legend') rs=[...el.querySelectorAll('.pchip')].map(x=>x.getBoundingClientRect()).filter(r=>r.right>0&&r.left<innerWidth);
  if(!rs.length) return null; const l=Math.max(10,Math.min(...rs.map(r=>r.left))), t=Math.min(...rs.map(r=>r.top)), r=Math.min(innerWidth-10,Math.max(...rs.map(x=>x.right))), b=Math.max(...rs.map(x=>x.bottom)); return r-l<2||b-t<2?null:{l,t,r,b}; }
function tourPlace(){ const d=$('#tour'), i=tourGet(); if(!d||!d.dataset.step||!TOUR[i]) return; const el=document.querySelector(TOUR[i][0]), q=tourRect(el), c=d.querySelector('.tourc'), ring=$('.tourring');
  d.style.cssText=''; c.style.maxHeight=''; if(!q) return;
  if(el.id==='globe'){ const k=c.getBoundingClientRect(), ph=innerWidth<900, lay=$('#layers'), a=lay&&lay.getClientRects().length?lay.getBoundingClientRect().bottom+12:q.t+10, nav=$('#nav').getBoundingClientRect().top, l=q.l+6, r=ph?q.r-6:k.left-24, b=ph?k.top-20:Math.min(q.b,nav)-14; if(ring) ring.style.cssText=`left:${l}px;top:${a}px;width:${r-l}px;height:${Math.max(0,b-a)}px`; return; }
  if(ring) ring.style.cssText=`left:${q.l}px;top:${q.t}px;width:${q.r-q.l}px;height:${q.b-q.t}px`;
  const g=20, k=c.getBoundingClientRect(); if(k.right<q.l-g||k.left>q.r+g||k.bottom<q.t-g||k.top>q.b+g) return; // the card never sits on what it points at
  const up=q.t-g, dn=innerHeight-q.b-g; if(up>dn){ d.style.alignItems='flex-end'; d.style.paddingBottom=(innerHeight-up)+'px'; } else { d.style.alignItems='flex-start'; d.style.paddingTop=(q.b+g)+'px'; } c.style.maxHeight=Math.max(up,dn)-10+'px'; }
addEventListener('resize',()=>tourPlace());
function atlasTour(i){ i=i||0; tourClear(); tourSet(i); document.body.classList.add('touring');
  const [sel,em,h,t,more]=TOUR[i], el=document.querySelector(sel), last=i===TOUR.length-1;
  const map=sel==='#globe'; // the map itself: nothing is dimmed, and the ring goes around the part the card leaves free
  if(el && el.getClientRects().length){ if(!map) el.classList.add('tourhi'); if(map||el.id==='legend'){ if(!map) el.scrollLeft=0; const r=document.createElement('div'); r.className='tourring'+(map?' tourmapring':''); document.body.appendChild(r); } }
  const d=document.createElement('div'); d.id='tour'; d.classList.toggle('tourmap',map); d.dataset.step=i+1; d.innerHTML=`<div class="tourc" role="dialog" aria-modal="true" aria-labelledby="tourH"><div class="toure">${ico(em,32)}</div><div class="tourn">${i+1} of ${TOUR.length}</div><h3 id="tourH">${h}</h3><p>${typeof t==='function'?t():t}</p>${more?more():''}<div class="tourdots">${TOUR.map((_,k)=>`<i class="${k===i?'on':''}"></i>`).join('')}</div><button type="button" class="btn" id="tourNext">${last?'Done':'Next'}</button><div class="tourrow"><button type="button" class="tourlk" id="tourSkip">Skip</button><button type="button" class="tourlk" id="tourOff">Don't show again</button></div></div>`;
  document.body.appendChild(d); tourPlace(); [120,500].forEach(ms=>setTimeout(tourPlace,ms)); // again once the header and map have settled
  $('#tourNext').onclick=()=>{ if(last) return tourGo(); tourBase(); atlasTour(i+1); }; $('#tourSkip').onclick=tourGo; $('#tourOff').onclick=()=>{ localStorage.setItem('atlas.tourOff','1'); tourGo(); }; }
function tourBase(){ if(PLAYER) setPlayer(null,true); if(!tourHome()) location.hash='#/'; } // a map layer or a friend's map tried out during the tour: back to your own world map
function tourGo(){ tourClear(); localStorage.setItem('atlas.tourSeen','1'); tourBase(); tourSet(S.trips.some(t=>t.user===ME)?'tap':'add'); setTimeout(tourSync,300); }
function tourAdd(){ const d=document.createElement('div'); d.id='tour'; d.innerHTML=`<div class="tourc" role="dialog" aria-modal="true" aria-labelledby="tourH"><div class="toure">${ico('globe',32)}</div><h3 id="tourH">Add your past trips?</h3><p>Add the countries you've already been to. It takes a minute, and details are optional.</p><button type="button" class="btn" id="tourAdd">Add past countries</button><div class="tourrow"><button type="button" class="tourlk" id="tourLater">Maybe later</button></div></div>`;
  document.body.appendChild(d); $('#tourAdd').onclick=()=>{ tourClear(); tourSet('tap'); location.hash='#/start'; }; $('#tourLater').onclick=()=>{ tourClear(); tourSet('tap'); tourSync(); }; }
// Right after the tour (Dec 30, Jeff): no country list, the bubbles on the map ask for what is missing.
function tourTap(){ sessionStorage.removeItem(DNK); tourSet(null); bubGo(); }
function tourSync(){ const at=tourGet(); if(at===null||$('#tour')) return; if(typeof at==='number'){ if(tourOnMap()&&TOUR[at]) atlasTour(at); return; } if(!tourHome()) return; at==='add'?tourAdd():tourTap(); }
addEventListener('hashchange',()=>{ const at=tourGet(); if(at===null) return; const d=$('#tour'); if(d&&(at==='tap'||at==='add')&&!tourHome()){ tourClear(); if(at==='tap') tourSet(null); } else if(d&&typeof at==='number'&&!tourOnMap()) tourClear(); // groups etc. opened mid-tour: the step comes back with the map
  setTimeout(tourSync,500); });
window.atlasTour=atlasTour;
// Dec 26: after a later country sweep, a pop-up on the world map asks for trip details and places in each new country.
const DNK='atlas.detNudge', detNudgeQueue=cs=>{ cs=[...new Set(cs)].filter(c=>counted(c)); if(!cs.length) return; sessionStorage.setItem(DNK, JSON.stringify(cs)); if(localStorage.getItem('atlas.tourSeen')||localStorage.getItem('atlas.tourOff')) setTimeout(detNudge,900); };
function detNudge(){ if(tourGet()!==null) return; let cs=[]; try{ cs=JSON.parse(sessionStorage.getItem(DNK))||[]; }catch(e){} if(!cs.length||$('#tour')||location.hash.replace(/^#\/?/,'')) return; sessionStorage.removeItem(DNK);
  const d=document.createElement('div'); d.id='tour'; d.className='detnudge'; d.innerHTML=`<div class="tourc" role="dialog" aria-modal="true" aria-labelledby="dnH"><div class="toure">${ico('bag',32)}</div><h3 id="dnH">Finish</h3><p>Tap a country to add how long you stayed, when you went, and the cities and sites you visited.</p><div class="dnlist">${cs.map(c=>`<a href="#/add/${c}" class="dnc">${pkDot(c)}<span>${esc(cname(c))}</span>›</a>`).join('')}</div><button type="button" class="btn ghost" id="dnLater">Later</button></div>`;
  document.body.appendChild(d); const x=()=>d.remove(); d.querySelectorAll('.dnc').forEach(a=>a.addEventListener('click',x)); $('#dnLater').onclick=x; d.onclick=e=>{ if(e.target===d) x(); }; }
// ---------- details to finalize (Dec 30, Jeff): records marked nd (picked, no details yet) or imp (from photos or Timeline, which never catch everything). Next on the country card or saving the edit form clears both marks. ----------
const detPend=t=>!!(t.nd||t.imp);
// The whole list, homes first, then biggest country first. Snoozed ones included: the bubbles skip them, a list or a count should not.
function detailsPending(){ const m=new Map(); S.trips.forEach(t=>{ if(t.user!==ME||!detPend(t)) return; const k=livedKey(t), kind=+t.lived>0?'lived':'visited'; if(!m.has(k)||kind==='lived') m.set(k,{k, code:pkCode(k), terr:pkTerr(k), name:pkName(k), kind}); });
  const area=x=>x.terr?0:countryArea(x.code); return [...m.values()].sort((a,b)=>(a.kind==='lived'?0:1)-(b.kind==='lived'?0:1)||area(b)-area(a)||a.name.localeCompare(b.name)); }
const openDetails=x=>{ location.hash=S.trips.some(t=>t.user===ME&&t.plus&&t.nd&&livedKey(t)===x.k)?'#/add/'+x.code:`#/start/${x.kind==='lived'?'ld':'vd'}/${encodeURIComponent(x.k)}`; };
window.ATLAS_DETAILS={list:detailsPending, open:openDetails};
const BSK='atlas.detSnooze', BSH=8*3600e3, bubSnz=()=>{ let o={}; try{ o=JSON.parse(localStorage.getItem(BSK))||{}; }catch(e){} const n=Date.now(); return Object.fromEntries(Object.entries(o).filter(([,t])=>t>n)); };
let BUBS=[], BUBT=null;
const bubOk=()=>!!G&&!!localStorage.getItem('atlas.onb')&&tourHome()&&!OPEN&&!TOPEN&&!H2H&&!SITES&&!PICK&&!PLAYER&&tourGet()===null&&!$('#tour')&&sheet.classList.contains('hidden')&&$('#celebrate').classList.contains('hidden')&&($('#menu')?$('#menu').classList.contains('hidden'):true);
const bubAt=k=>{ const x=onbLbl(k); return x&&x.at; };
function bubPt(at){ if(PROJ==='globe'){ const c=G.getCenter(), R=Math.PI/180; if(Math.sin(c.lat*R)*Math.sin(at.lat*R)+Math.cos(c.lat*R)*Math.cos(at.lat*R)*Math.cos((at.lng-c.lng)*R)<.2) return null; }
  const p=G.project([at.lng,at.lat]); return isFinite(p.x)&&isFinite(p.y)?p:null; }
// Dec 30 (Jeff): same rules as the country name labels. One fixed spot per country (labelPt), the tip always on it, so a bubble moves exactly with the map.
// Homes and bigger countries come first, never "whatever is nearest the middle". Without room for the words a country keeps its flag bubble on the same spot, so each one can always be tapped.
function bubEl(x){ const el=document.createElement('div'); el.className='detbub'; el.dataset.k=x.k; el.innerHTML=`<button type="button" class="dbo" data-tip="${esc(x.name)}" aria-label="Finish ${esc(x.name)}">${pkDot(x.k)}<span>Finish</span></button><button type="button" class="dbx" aria-label="Later for ${esc(x.name)}">✕</button><i></i>`;
  // inside the map's own layer, so a drag or pinch that starts on a bubble still moves the map; it only counts as a tap when the finger stayed put
  el.addEventListener('mouseenter',closePop); ['dblclick','mousemove'].forEach(t=>el.addEventListener(t,e=>e.stopPropagation()));
  el.addEventListener('click',e=>{ e.stopPropagation(); if(e.detail&&tapMoved()) return;
    if(e.target.closest('.dbx')){ localStorage.setItem(BSK,JSON.stringify({...bubSnz(),[x.k]:Date.now()+BSH})); toast(x.name+' saved for later'); bubLay(); } else if(e.target.closest('.dbo')) openDetails(x); }); return el; }
// where the finger went down and came up. Not the click's own spot: phones shift that towards a nearby button, which looked like a drag
const TAPAT={a:null,b:null}, tapMoved=()=>!!(TAPAT.a&&TAPAT.b&&Math.hypot(TAPAT.a[0]-TAPAT.b[0],TAPAT.a[1]-TAPAT.b[1])>8);
window.addEventListener('pointerdown',e=>{ TAPAT.a=[e.clientX,e.clientY]; TAPAT.b=null; },true); window.addEventListener('pointerup',e=>{ TAPAT.b=[e.clientX,e.clientY]; },true);
const BUBH=36, BUBS_W=34, BUBT_H=11; let BUBW=160; // pill height, flag bubble size, tip length, measured pill width
function bubLay(){ clearTimeout(BUBT); dockLay(); if(!dockPhone()&&bubOk()&&!$('#rateBadge')) rateBadge(); // desktop: the pill comes back once the tutorial is over
  let box=$('#detbubs'); const z=bubSnz(), left=bubOk()?detailsPending().filter(x=>!z[x.k]):[]; if(!left.length){ if(box) box.innerHTML=''; BUBS=[]; return; }
  if(!box){ box=document.createElement('div'); box.id='detbubs'; G.getCanvasContainer().appendChild(box); }
  const was=new Map(BUBS.map(b=>[b.k,b])); BUBS=left.map(x=>{ const o=was.get(x.k); return o||{k:x.k, at:bubAt(x.k), el:bubEl(x)}; }).filter(b=>b.at);
  const same=box.children.length===BUBS.length&&BUBS.every((b,i)=>box.children[i]===b.el); if(!same) box.replaceChildren(...BUBS.map(b=>b.el));
  if(BUBS.length){ const e=BUBS[0].el, sm=e.classList.contains('sm'); e.classList.remove('sm'); BUBW=e.offsetWidth||BUBW; e.classList.toggle('sm',sm); } bubMove(); }
const bubSoon=ms=>{ clearTimeout(BUBT); BUBT=setTimeout(bubLay,ms||80); };
function bubMove(){ if(!BUBS.length) return; const c=G.getContainer(), W=c.clientWidth, H=c.clientHeight, hit=(a,b)=>a.l<b.r&&a.r>b.l&&a.t<b.b&&a.b>b.t, box=(p,w,h,g)=>({l:p.x-w/2-g,r:p.x+w/2+g,t:p.y-BUBT_H-h-g,b:p.y+g}), pills=[];
  BUBS.forEach(b=>{ b.p=bubPt(b.at); b.s=b.p&&box(b.p,BUBS_W,BUBS_W,1); }); // off screen ones count too: panning never changes who has the words, only zooming does
  BUBS.forEach(b=>{ const p=b.p; b.on=!!p&&p.x>0&&p.y>0&&p.x<W&&p.y<H; if(!p){ b.el.style.visibility='hidden'; return; } let q, f=[.5,.12,.88].find(f=>{ q=box({x:p.x+BUBW*(.5-f),y:p.y},BUBW,BUBH,2); return !pills.some(o=>hit(o,q))&&!BUBS.some(o=>o!==b&&o.s&&hit(o.s,q)); }), big=!!f; if(big) pills.push(q); else { f=.5; q=b.s; } // the words sit over the spot, or to one side of it when that is where the room is
    const w=big?BUBW:BUBS_W, h=big?BUBH:BUBS_W; b.el.style.setProperty('--tx',(w*f-2).toFixed(1)+'px'); b.el.classList.toggle('sm',!big); b.el.style.visibility=q.r<0||q.l>W||q.b<0||q.t>H?'hidden':''; b.el.style.transform=`translate(${Math.round(p.x-w*f)}px,${Math.round(p.y-BUBT_H-h)}px)`; }); }
// After the tour and after each finished country: if nothing that is left is in view, the map glides to the next one
function bubGo(){ setTimeout(()=>{ bubLay(); if(!bubOk()||BUBS.some(b=>b.on)) return; const z=bubSnz(), all=detailsPending(), left=all.filter(x=>!z[x.k]); if(!left.length) return; const at=bubAt(left[0].k); if(at) G.easeTo({center:[at.lng,at.lat],duration:900}); },700); }
{ let was='', fin=''; addEventListener('hashchange',()=>{ const D=/^#\/start\/[lv]d\//, d=D.test(was), h=was=location.hash; if(d&&!D.test(h)){ const pd=new Set(detailsPending().map(x=>x.k)); Object.keys(DETD).forEach(k=>{ if(!pd.has(k)) delete DETD[k]; }); } if(d&&/^#\/country\//.test(h)) fin=h; bubLay(); if((d||fin)&&!h.replace(/^#\/?/,'')){ fin=''; bubGo(); } else bubSoon(500); }); }
addEventListener('resize',()=>bubSoon(250)); addEventListener('visibilitychange',()=>bubSoon(300)); new MutationObserver(()=>bubSoon()).observe(document.body,{attributes:true,attributeFilter:['class'],childList:true});
// ---------- phone map icons (Dec 30, Jeff): places to rate and countries to finish at the bottom left, friends under the gear. Each opens a small panel and closes again. Desktop keeps its pills. ----------
const dockPhone=()=>innerWidth<600, dockOk=()=>dockPhone()&&bubOk()&&!RO();
// The friends panel belongs to its button, not to the Countries map: it stays open wherever the button shows (UNESCO, US National Parks, one friend's map)
const grpOk=()=>{ const b=$('#gmPill'); return !!b&&!b.hidden&&sheet.classList.contains('hidden'); };
let DOCKP=''; // which panel is open: rate, det or grp
const dockClose=()=>{ DOCKP=''; const p=$('#mdPop'); if(p) p.remove(); document.body.classList.remove('mdopen'); document.querySelectorAll('#mdock .mdi,#gmPill').forEach(b=>b.setAttribute('aria-expanded','false')); };
function dockLay(){ let d=$('#mdock'); if(!dockPhone()){ if(d) d.remove(); if(DOCKP) dockClose(); return; } const ok=dockOk(), nr=ok?rateDue().length:0, nd=ok?detailsPending().length:0, sig=nr+'|'+nd;
  if(DOCKP==='grp'?!grpOk():DOCKP&&(!ok||(DOCKP==='rate'&&!nr)||(DOCKP==='det'&&!nd))) dockClose();
  if(!d){ if(!nr&&!nd) return; d=document.createElement('div'); d.id='mdock'; document.body.appendChild(d); }
  if(d.dataset.sig===sig) return; d.dataset.sig=sig; const n=x=>x>99?'99+':x;
  d.innerHTML=(nr?`<button type="button" class="mdi" id="mdRate" aria-expanded="false" aria-label="${pl(nr,'place')} to rate">${window.ATLAS_RI?ATLAS_RI('star',22):''}<em>${n(nr)}</em></button>`:'')+(nd?`<button type="button" class="mdi" id="mdDet" aria-expanded="false" aria-label="${pl(nd,'country','countries')} to finish">${ico('globe',21,2.2)}<em>${n(nd)}</em></button>`:'');
  const a=$('#mdRate'), b=$('#mdDet'); if(a) a.onclick=()=>dockOpen('rate'); if(b) b.onclick=()=>dockOpen('det'); if(DOCKP) dockOpen(DOCKP,1); bubSoon(); }
function dockOpen(k,again){ if(DOCKP===k&&!again) return dockClose(); dockClose(); let h='', t='';
  if(k==='rate'){ const L=rateDue(); if(!L.length) return; const cs=[...new Set(L.map(x=>x.c))].sort((a,b)=>cname(a).localeCompare(cname(b))); t=pl(L.length,'place')+' to rate';
    h=`<div class="mdl">${cs.map(c=>`<div class="mdc">${flagImg(c,16)}<b>${esc(cname(c))}</b></div>`+L.filter(x=>x.c===c).map(x=>`<button type="button" class="mdr" data-i="${L.indexOf(x)}"><img src="${esc(ratePic(x.c,x.n))}" alt="" loading="lazy"><span>${esc(ptxt(x.n))}</span><i>Rate ›</i></button>`).join('')).join('')}</div><button type="button" class="btn" id="mdAll">${L.length===1?'Rate it':'Rate all '+L.length}</button>`; }
  else if(k==='det'){ const L=detailsPending(); if(!L.length) return; t=pl(L.length,'country','countries')+' to finish'; h=`<div class="mdl">${L.map((x,i)=>`<button type="button" class="mdr" data-i="${i}">${pkDot(x.k)}<span>${esc(x.name)}<small>${x.kind==='lived'?'Lived':'Visited'}</small></span><i>Finish ›</i></button>`).join('')}</div>`; }
  else if(noGrp()){ t='Friend groups'; h=`<div class="sub gnone">${NOGRP}</div><a class="btn" href="#/groups">Create new group</a>`; }
  else { const g=curG(), ms=gMembers(g); t=g.name||'Friends'; h=`<div class="gavs">${ms.map(u=>`<span class="gm"><span class="av" style="background:${avBg(u)};box-shadow:0 0 0 2.5px ${u.color}">${avIn(u)}</span><small>${esc(u.id===ME?'Me':u.name)}</small></span>`).join('')}<a class="gm mkgadd" href="#/invite" aria-label="Invite to ${esc(t)}"><span class="av ginv">${ico('userplus',18,2.2)}</span><small>Invite</small></a></div><a class="btn ghost" href="#/groups">Friend groups</a>`; }
  const p=document.createElement('div'); p.id='mdPop'; p.className='mdp-'+k; p.setAttribute('role','dialog'); p.setAttribute('aria-label',t); p.innerHTML=`<div class="mdh"><b>${esc(t)}</b><button type="button" class="mdx" aria-label="Close">✕</button></div>${h}`; document.body.appendChild(p); DOCKP=k; document.body.classList.add('mdopen');
  const src=$(k==='rate'?'#mdRate':k==='det'?'#mdDet':'#gmPill'); if(src) src.setAttribute('aria-expanded','true'); if(k==='grp'&&src) p.style.top=Math.round(src.getBoundingClientRect().bottom+8)+'px';
  p.querySelector('.mdx').onclick=dockClose;
  if(k==='rate'){ const L=rateDue(); p.querySelectorAll('.mdr').forEach(b=>b.onclick=()=>{ const x=L[+b.dataset.i]; dockClose(); openRateList([x]); }); $('#mdAll').onclick=()=>{ dockClose(); openRateQueue(); }; }
  if(k==='det'){ const L=detailsPending(); p.querySelectorAll('.mdr').forEach(b=>b.onclick=()=>{ dockClose(); openDetails(L[+b.dataset.i]); }); } }
document.addEventListener('click',e=>{ if(!e.target.closest) return; if(dockPhone()&&e.target.closest('#gmPill')){ e.preventDefault(); dockOpen('grp'); return; } if(DOCKP&&!e.target.closest('#mdPop,#mdock')) dockClose(); },true);
document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&DOCKP) dockClose(); }); addEventListener('hashchange',()=>{ if(DOCKP) dockClose(); });
addEventListener('resize',()=>setTimeout(()=>{ rateBadge(); dockLay(); },260));
const tourAfterOnb=()=>{ if(!tourDone()){ tourSet(0); setTimeout(tourSync,700); } };
const yrOpts = sel => `<option value="">Year you first went</option>${Array.from({length:new Date().getFullYear()-1939},(_,i)=>new Date().getFullYear()-i).map(y=>`<option value="${y}"${y===+sel?' selected':''}>${y}</option>`).join('')}`;
const yrV = v => { const y=Math.round(+v||0); return y>=1900&&y<=new Date().getFullYear()?String(y):''; }; // typed year box: anything outside 1900..this year is ignored
const yrStart = (yr, d) => !yr ? d : String(d).slice(0,4)===String(yr) ? d : yr+'-01-01';
// ---------- trip / lived entry: Visited · Lived · Both (Dec 27, Jeff approved). Shared by the + menu, country panel, onboarding and edit. ----------
// Per country: one aggregate trip record {weeks: total trip time, n: number of trips, start/year: first trip} and one lived record
// {lived: months, current, start/year: moved there}. Trips before moving and after leaving count; time while living there is never a trip.
// Old per-trip records still read the same (stats sums weeks and counts n||1), and are collapsed into the aggregate only when edited.
const TLU = [['d','days'],['w','weeks'],['m','months']];
const tlW = (n,u) => u==='m' ? +((+n||0)*30.44/7).toFixed(4) : tripW(n,u);
const tlNU = w => { w=+w||0; const m=w*7/30.44; if(w>=8 && Math.abs(m-Math.round(m))<0.05) return {n:Math.round(m),u:'m'}; const r=tripNU(w); return r.n?r:{n:1,u:'w'}; };
const tlDur = w => { w=+w||0; if(w<=0) return {v:'0',l:''}; const d=w*7, m=d/30.44; if(m>=12){ const y=+(m/12).toFixed(m>=120?0:1); return {v:String(y),l:y===1?'year':'years'}; } if(m>=2){ const n=Math.round(m); return {v:String(n),l:'months'}; } if(d>=14){ const n=+w.toFixed(w<10?1:0); return {v:String(n),l:'weeks'}; } const n=Math.max(1,Math.round(d)); return {v:String(n),l:n===1?'day':'days'}; };
const TLD = () => ({m:'v', vy:'', vn:1, vt:1, vu:'w', ly:'', lyy:1, lmm:0, cur:false});
const tlYOf = t => +(t.year||String(t.start||'').slice(0,4))||'';
const tlLived = l => l.find(t=>+t.lived>0&&t.current)||l.find(t=>+t.lived>0&&!t.terr)||l.find(t=>+t.lived>0); // the lived record the editor shows
function tlState(code, uid=ME){ const mine=S.trips.filter(t=>t.user===uid&&t.country===code); if(!mine.length) return TLD();
  const trs=mine.filter(t=>!(+t.lived>0)), lr=tlLived(mine), w=trs.reduce((a,t)=>a+(+t.weeks||0),0), nu=tlNU(w||1), lm=lr?Math.round(+lr.lived):0, ys=trs.map(tlYOf).filter(Boolean);
  return {m: lr&&trs.length?'b':lr?'l':'v', vy: ys.length?Math.min(...ys):'', vn: trs.reduce((a,t)=>a+(+t.n||1),0)||1, vt:nu.n, vu:nu.u, ly: lr?tlYOf(lr):'', lyy: lr&&!lr.nd?Math.floor(lm/12):1, lmm: lr&&!lr.nd?lm%12:0, cur: !!(lr&&lr.current), home: lr&&lr.current?lm:0}; }
const tlYr = (cls, sel, ph) => `<select class="tly ${cls}" aria-label="${ph}"><option value="">${ph}</option>${Array.from({length:new Date().getFullYear()-1919},(_,i)=>new Date().getFullYear()-i).map(y=>`<option value="${y}"${y===+sel?' selected':''}>${y}</option>`).join('')}</select>`;
const tlvW = v => Math.max(1,String(v).length)+'ch'; // the box is as wide as its number, so number and word sit in the middle together
const tlHTML = P => `<div class="tle" data-m="${P.m}" data-home="${P.home||0}">
  <div class="tlask"><b>Which one fits you?</b><small>Only select the one that matches your time in the country.</small></div>
  <div class="tlpick" role="radiogroup" aria-label="Which one fits you?">${[['l','Lived','I have lived or been based in the country for 2+ months but have never visited outside of this. Also choose this if you have lived in a country for all or most of your life.'],['v','Visited','I have visited one or more times but have never lived in the country for 2+ months.'],['b','Both','I lived here for a time and also took separate trips before and/or after. Choose this if you\'re unsure of what counts.']].map(([k,t,d])=>`<button type="button" role="radio" data-m="${k}" class="${P.m===k?'on':''}" aria-checked="${P.m===k}" tabindex="${P.m===k?0:-1}"><i></i><span><b>${t}</b><small>${d}</small></span></button>`).join('')}</div>
  <div class="fcard tlsec tllv"><div class="tlh">${ico('house',17,2.2)} <b>Lived</b></div><div class="tlnote">Lived time counts separately from visits. Don't double count time visiting as time living.</div>
    <label class="tll1"><span class="lvo">First Year You Visited or Moved There</span><span class="lvb">Year you moved there</span></label>${tlYr('tlly',P.ly,'Select a year')}
    <label class="fcheck tlcurl"><input type="checkbox" class="tlcur"${P.cur?' checked':''}><span class="box">✓</span><span><b>Current home</b><small>You still live here</small></span></label>
    <div class="tlym"><label class="tll1"><span class="lvo">Total Time Spent</span><span class="lvb">Total time lived</span></label><div class="obnote lvo">Include all time living and visiting in your life.</div><div class="frow lvym"><input type="number" class="pkn tlyy" min="0" max="99" step="1" value="${P.lyy}" inputmode="numeric" aria-label="Years lived"><span>years</span><input type="number" class="pkn tlmm" min="0" max="11" step="1" value="${P.lmm}" inputmode="numeric" aria-label="Months lived"><span>months</span></div></div></div>
  <div class="fcard tlsec tlv"><div class="tlh">${ico('plane',17,2.2)} <b>Visits</b></div><div class="tlnote">Visits count separately from lived time. Count the ones before you moved there and after you moved away. Time while living there is not a visit.</div>
    <label class="tll1">Year of first visit</label>${tlYr('tlvy',P.vy,'Select a year')}
    <label class="tll1">Number of visits</label><div class="frow ftimes tlstep"><button type="button" class="ftb" data-d="-1" aria-label="One fewer visit">−</button><span class="tlmid"><input type="number" class="tlvn" min="1" max="200" step="1" value="${P.vn}" style="width:${tlvW(P.vn)}" inputmode="numeric" aria-label="Number of visits"><span class="ftl">${+P.vn===1?'visit':'visits'}</span></span><button type="button" class="ftb" data-d="1" aria-label="One more visit">+</button></div>
    <label class="tll1">Total time across all visits</label><div class="frow"><input type="number" class="pkn tlvt" min="1" step="1" value="${P.vt}" inputmode="numeric" aria-label="Total time across all visits"><select class="pku tlvu" aria-label="Unit">${TLU.map(([k,t])=>`<option value="${k}"${k===P.vu?' selected':''}>${t}</option>`).join('')}</select></div></div>
  <div class="tlerr" hidden></div></div>`;
// Months lived the form stands for. A current home runs from the year moved there to today, and never below what is already saved for it. Under LIVED_MIN is not lived.
const tlMo = (P, home=0) => { const now=new Date(); return P.cur ? Math.max((now.getFullYear()-P.ly)*12+now.getMonth()+1, home||0) : P.lyy*12+P.lmm; };
function teBind(root){ root.querySelectorAll('.tle').forEach(el=>{ const q=s=>el.querySelector(s);
  const opt=[...el.querySelectorAll('.tlpick button')]; opt.forEach((b,i)=>{ b.onclick=()=>{ el.dataset.m=b.dataset.m; opt.forEach(x=>{ x.classList.toggle('on',x===b); x.setAttribute('aria-checked',x===b); x.tabIndex=x===b?0:-1; }); q('.tlerr').hidden=true; };
    b.onkeydown=e=>{ const d={ArrowDown:1,ArrowRight:1,ArrowUp:-1,ArrowLeft:-1}[e.key]; if(!d) return; e.preventDefault(); const n=opt[(i+d+opt.length)%opt.length]; n.click(); n.focus(); }; });
  const n=q('.tlvn'), lab=()=>{ q('.ftl').textContent=+n.value===1?'visit':'visits'; tlvFit(n); }; lab();
  el.querySelectorAll('.ftb').forEach(b=>b.onclick=()=>{ n.value=Math.min(200,Math.max(1,Math.round(+n.value||1)+(+b.dataset.d))); lab(); });
  n.oninput=lab; const cur=q('.tlcur'), ym=()=>{ q('.tlym').hidden=cur.checked; }; cur.onchange=ym; ym(); }); }
function teRead(el, quiet){ const q=s=>el.querySelector(s), m=el.dataset.m, V=m!=='l', L=m!=='v', yr=v=>+yrV(v)||'';
  const P={m, vy:yr(q('.tlvy').value), vn:Math.max(1,Math.round(+q('.tlvn').value||1)), vt:Math.max(1,Math.round(+q('.tlvt').value||1)), vu:q('.tlvu').value, ly:yr(q('.tlly').value), cur:q('.tlcur').checked, lyy:Math.max(0,Math.round(+q('.tlyy').value||0)), lmm:Math.max(0,Math.min(11,Math.round(+q('.tlmm').value||0)))};
  const bad = V&&!P.vy ? ['.tlvy','Pick the year of your first visit'] : L&&!P.ly ? ['.tlly','Pick the year you moved there'] : L&&tlMo(P,+el.dataset.home)<LIVED_MIN ? [P.cur?'.tlly':'.tlyy','Lived means 2 months or more. Shorter stays are visits.'] : null;
  P.err = bad ? bad[1] : '';
  if(!quiet){ const e=q('.tlerr'); e.textContent=P.err; e.hidden=!bad; if(bad){ const x=q(bad[0]); x.closest('.tlsec').after(e); (x.closest('.adw')||x).scrollIntoView({block:'center',behavior:'smooth'}); } }
  return P; }
// a territory picked on its own: saved under the parent country with the territory's name, next to whatever the parent already has
function terrRecs(k, P){ const c=pkCode(k), n=pkTerr(k), l=tlRecs(c,P,[],ME,true,[]); if(P.cur) S.trips.forEach(t=>{ if(t.user===ME&&t.country===c&&t.current) delete t.current; });
  l.forEach((r,i)=>{ r.id+='_'+anorm(n).replace(/[^a-z]+/g,''); r.terr=n; r.places=+r.lived>0?[]:[n]; }); return l; }
// records for one country from the entry state; keeps ids/extra fields of the records it replaces, and every place ever saved there
function tlRecs(code, P, places, uid=ME, quick, from){ const all=from||S.trips.filter(t=>t.user===uid&&t.country===code), keep=quick?all.filter(t=>t.terr):[], old=all.filter(t=>!keep.includes(t)), id='c'+Date.now().toString(36)+(quick?code.toLowerCase():''), recs=[], now=new Date();
  const olr=tlLived(old), otr=old.filter(t=>!(+t.lived>0)), ow=otr.reduce((a,t)=>a+(+t.weeks||0),0), onu=tlNU(ow||1);
  if(P.m!=='v'){ const mo=P.cur ? Math.max(LIVED_MIN, tlMo(P, olr&&olr.current?Math.round(+olr.lived):0)) : (olr&&!olr.current&&Math.round(+olr.lived)===P.lyy*12+P.lmm ? +olr.lived : P.lyy*12+P.lmm);
    const r={...(olr||{}), id:(olr&&olr.id)||id+'l', user:uid, country:code, start:yrStart(String(P.ly), (olr&&olr.start)||''), year:+P.ly, weeks:0, lived:mo, places:[]}; delete r.n; delete r.nd; delete r.imp; delete r.plus; if(P.cur) r.current=1; else delete r.current; recs.push(r); }
  if(P.m!=='l'){ const o=otr[0]||{}, r={...o, id:o.id||id+'t', user:uid, country:code, start:yrStart(String(P.vy), o.start||''), year:+P.vy, weeks:(otr.length&&onu.n===P.vt&&onu.u===P.vu)?+ow.toFixed(4):tlW(P.vt,P.vu), n:P.vn, places:[]}; delete r.lived; delete r.current; delete r.city; delete r.bornSpan; delete r.still; delete r.nd; delete r.imp; delete r.plus; if(otr.some(t=>!t.terr)) delete r.terr; recs.push(r); }
  old.filter(t=>+t.lived>0&&t.terr&&t!==olr).forEach(t=>{ const r={...t,places:[]}; if(P.cur) delete r.current; recs.push(r); }); // lived territories of this country keep their own entry
  recs.sort((a,b)=>String(a.start).localeCompare(String(b.start)));
  const kept=keep.filter(t=>+t.lived>0||!places||hasPlace(code,new Set(places),t.terr)).map(t=>{ const r={...t}; if(P.cur) delete r.current; return r; }), kn=new Set(kept.filter(t=>!(+t.lived>0)).flatMap(t=>t.places||[])); // quick add / plus: territories already saved stay as they are
  recs[0].places=[...new Set(places || old.flatMap(t=>t.places||[]))].filter(n=>!kn.has(n)); recs.push(...kept);
  if(P.cur) S.trips.forEach(t=>{ if(t.user===uid&&t.country!==code&&t.current) delete t.current; });
  return recs; }
const tlSame = (a,b) => ['m','vy','vn','vt','vu','ly','cur'].every(k=>String(a[k])===String(b[k])) && (a.m==='v' || a.cur || (a.lyy===b.lyy&&a.lmm===b.lmm));
function startDetails(){
  const l=[...PICK], U=pkUnits;
  const opts=lv=>U(lv).map(([v,t])=>`<option value="${v}"${v===(lv?'y':'w')?' selected':''}>${t}</option>`).join('');
  openSheet(`<div class="pkstep">${!S.trips.some(t=>t.user===ME)&&localStorage.getItem(ONBS)?'Step 5 of 5':'Step 2 of 2'} · optional</div><h2>Any details?</h2><div class="sub">How long you stayed, or mark where you lived. Defaults are fine, edit later anytime.</div>
   <div class="pkdet">${l.map(c=>`<div class="card pkd" data-c="${c}"><div class="row">${flagImg(c,26)}<b>${esc(cname(c))}</b></div><div class="pkf"><input type="number" class="pkn" min="1" step="1" value="1" inputmode="numeric" aria-label="How long"><select class="pku" aria-label="Unit">${opts(false)}</select><label class="pkl"><input type="checkbox" class="pklv"> Lived here</label><input type="number" class="pkn pky" min="1900" max="${new Date().getFullYear()}" step="1" placeholder="Year first went" value="${''||''}" inputmode="numeric" aria-label="Year you first went"></div></div>`).join('')}</div>
   <button class="btn" id="pkSave">Save ${l.length} ${l.length===1?'country':'countries'}</button><button class="btn ghost" id="pkBack">‹ Back to picking</button>`, 'full pick pkdetails');
  body.querySelectorAll('.pklv').forEach(cb=>cb.onchange=()=>{ const d=cb.closest('.pkd'); d.querySelector('.pku').innerHTML=opts(cb.checked); d.querySelector('.pkn').value=1; });
  $('#pkBack').onclick=()=>location.hash='#/start';
  $('#pkSave').onclick=()=>{ const today=new Date().toISOString().slice(0,10); const ts=[...body.querySelectorAll('.pkd')].map((d,i)=>{ const lv=d.querySelector('.pklv').checked, v=Math.max(1,+d.querySelector('.pkn').value||1), u=d.querySelector('.pku').value, yr=yrV(d.querySelector('.pky').value);
      return {id:'p'+Date.now().toString(36)+i, user:ME, country:d.dataset.c, start:yrStart(yr,today), ...(yr?{year:+yr}:{}), places:[], ...(lv?{weeks:0, lived:Math.round(u==='y'?v*12:v)}:{weeks:tripW(v,u)})}; });
    S.trips.push(...residenceFix(ts)); save(); localStorage.setItem('atlas.onb','1'); endPick(); refresh(); location.hash='#/'; toast(`${ts.length} ${ts.length===1?'country':'countries'} added · open one to add places`); };
}

// ---------- edit one country ----------
// Same format, spacing and order as the onboarding details step: Lived here (months/years) + Trips (count + total weeks/months), then sites.
// No country picker, no Quick add. Records follow the onboarding shape (stats() counts N trips, sums weeks, sums lived months);
// if the time inputs are left as they were, existing trip records are kept untouched so scores stay identical.
function countryEdit(code){
  const mine = S.trips.filter(t=>t.user===ME && t.country===code).sort((a,b)=>String(a.start).localeCompare(String(b.start)));
  const T0 = tlState(code);
  openSheet(`<h2>${mine.length?'Edit visits &amp; lived time':'Add a country'}</h2><div class="sub">Add how long you've lived in or visited each country. Approximate times are fine.</div>
   <div class="tledit-wrap" data-c="${code}"><div class="row tlehd">${flagImg(code,26)}<b>${esc(cname(code))}</b></div>
     ${tlHTML(T0)}</div>
   <button class="btn" id="ceSave">Save</button><button class="btn ghost" id="ceBack">‹ Back to ${esc(cname(code))}</button>`, 'full');
  teBind(body);
  formMap(code);
  $('#ceBack').onclick = () => location.hash = '#/country/'+code;
  $('#ceSave').onclick = () => {
    const P = teRead(body.querySelector('.tle')); if(P.err){ toast(P.err); return; }
    const firstTime = !hasRec(ME, code) || (mine.length>0 && mine.every(t=>t.nd)), before = board(code)[0];
    let recs;
    if(mine.length && tlSame(P, T0)){ recs = mine.map(t=>({...t})); recs.forEach(t=>{ delete t.imp; }); } // untouched time: records kept as they were
    else { recs = tlRecs(code, P); const own=new Map(mine.map(t=>[t.id,t.places||[]])), all=mine.flatMap(t=>t.places||[]); recs.forEach(t=>{ t.places=[...(own.get(t.id)||[])]; }); // places stay on the entry they were saved on; those of an entry that is gone move to the first one
      const got=new Set(recs.flatMap(t=>t.places)); recs[0].places.push(...new Set(all.filter(n=>!got.has(n)))); }
    S.trips = S.trips.filter(t=>!(t.user===ME && t.country===code)).concat(recs);
    save(); refresh(); const after = board(code)[0];
    toast(...(after && after.uid===ME && (!before || before.uid!==ME) ? [`You are now the top explorer of ${cname(code)}${inGrp()}!`,'crown'] : ['Saved']));
    location.hash = (firstTime ? '#/new/' : '#/country/') + code;
    rateAfterSave(code, [...myPlaces(code)], recs[0]&&recs[0].start);
  };
}

// Ratings deck right after a trip is saved: trip places + parks/natural sites ticked on the country (assets/ratings.js).
// Single taps (city / UNESCO / park chips, badges): queue newly marked, not-yet-rated places and open the rating deck once tapping pauses.
// Single taps never pop the deck: newly marked places queue (localStorage); from the next calendar day a small "N places to rate" pill opens a batched deck.
const RQK='atlas.rateq', today=()=>{ const d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
const rqLoad=()=>{ try{ return (JSON.parse(localStorage.getItem(RQK))||[]).filter(x=>x&&x.n); /* places only: old country entries are ignored */ }catch(e){ return []; } }, rqSave=q=>localStorage.setItem(RQK,JSON.stringify(q));
function rqLive(){ if(!window.AtlasRate) return []; const sn=new Set(); return rqLoad().filter(x=>{ const id=x.c+'|'+canonOf(x.c,x.n); if(sn.has(id)) return false; sn.add(id); return true; }).filter(x=>!AtlasRate.get(x.c,x.n) && (x.k ? extraOf(x.c,x.k).has(x.n) : hasPlace(x.c, myPlaces(x.c, ME), x.n))); }
// 'Ask me to rate' setting: 'each' (default) opens one deck of every unrated place right after logging; 'daily' asks once at the start of the day for what was logged before today.
const RMK='atlas.rateMode', rateMode=()=>localStorage.getItem(RMK)==='daily'?'daily':'each';
const rqAdd=(code,n,k,tap)=>{ if(!window.AtlasRate || !n || AtlasRate.get(code,n)) return; const q=rqLoad(), o=q.find(x=>x.c===code&&canonOf(code,x.n)===canonOf(code,n)); if(!o) q.push({c:code,n,k:k||'',d:today()}); else if(tap&&o.q) delete o.q; else return; rqSave(q); };
// Dec 30 (Jeff): every place on my map without a rating belongs in the queue, however it got there (onboarding, a bubble card, a photo or Timeline import). Those join quietly (q:1): they raise the count, never a prompt.
function rqSync(){ if(!window.AtlasRate||(typeof RO==='function'&&RO())||!localStorage.getItem('atlas.onb')||ratePicking()) return; const q=rqLoad(), have=new Set(q.map(x=>x.c+'|'+canonOf(x.c,x.n))), add=rateBacklog().filter(x=>!have.has(x.c+'|'+canonOf(x.c,x.n))); if(add.length) rqSave([...q,...add.map(x=>({c:x.c,n:x.n,k:x.k,d:today(),q:1}))]); }
// Never prompt while the user is picking places/countries (onboarding picker, add/edit trip); 'Later' snoozes the prompt for 3 hours, then asks again.
const RSK='atlas.rateSnooze', rateSnoozed=()=>Date.now() < (+localStorage.getItem(RSK)||0), ratePicking=()=>!!document.getElementById('onb') || ['start','add','edit'].includes(location.hash.replace(/^#\/?/,'').split('/')[0]);
// Dec 30 (Jeff): the prompt only ever shows on the bare map. Over a country menu, a card, onboarding, the celebration or the tutorial it is skipped, and the count icon is what stays.
const rateBusy=()=>ratePicking()||tourGet()!==null||!sheet.classList.contains('hidden')||!!document.querySelector('#tour,#rateDeck,#mdPop,#celebrate:not(.hidden),#menu:not(.hidden),#cloudDlg,#globe .maplibregl-popup')||!tourHome();
let RATET=null; const rateSoon=ms=>{ clearTimeout(RATET); RATET=setTimeout(()=>{ if(document.querySelector('#celebrate:not(.hidden)')) return rateSoon(1000); /* wait for the new-country celebration, it covers the prompt */ if(rateBusy()||rateSnoozed()) return rateBadge(); ratePrompt(); }, ms); };
const ratePromptOff=()=>{ const p=document.getElementById('ratePrompt'); if(p && rateBusy()){ p.remove(); rateBadge(); } };
addEventListener('hashchange', ()=>{ ratePromptOff(); setTimeout(ratePromptOff,60); }); new MutationObserver(ratePromptOff).observe(sheet,{attributes:true,attributeFilter:['class']});
function ratePrompt(){ if(rateBusy()||rateSnoozed()) return rateBadge(); const due=rateAsk(); if(!due.length) return rateBadge(); let p=document.getElementById('ratePrompt'); if(!p){ p=document.createElement('div'); p.id='ratePrompt'; p.setAttribute('role','dialog'); document.body.appendChild(p); }
  const n=due.length, last=due[due.length-1]; p.innerHTML=`<b>Rate ${n===1?esc(ptxt(last.n)):n+' places'} now?</b><div class="rpb"><button type="button" class="rpl">Later</button><button type="button" class="rpy">${(window.ATLAS_RI?ATLAS_RI('star',15):'')} Rate now</button></div>`;
  const x=()=>{ p.remove(); rateBadge(); }; p.querySelector('.rpl').onclick=()=>{ localStorage.setItem(RSK, String(Date.now()+3*3600e3)); x(); rateSoon(3*3600e3+2000); }; /* Later: ask again in 3 hours */ p.querySelector('.rpy').onclick=()=>{ p.remove(); openRateQueue(1); }; clearTimeout(p._t); p._t=setTimeout(()=>{ if(p.isConnected) x(); },9000); }
function rateNew(code, n, k){ rqAdd(code,n,k,1); if(rateMode()==='each') rateSoon(5*60*1000); rateBadge(); } // Dec 26: ask 5 minutes after the last place marked (each new mark restarts the wait)
// Dec 31 (Jeff): one deck per country with all its place types. A country that is due brings every unrated place it has, so counts and decks always agree.
const rateWhole=(l,ok)=>{ const cs=new Set(l.filter(ok).map(x=>x.c)); return l.filter(x=>cs.has(x.c)); };
const rateIsDue=x=>rateMode()==='each'||x.d<today();
function rateDue(){ return rateWhole(rqLive(), rateIsDue); }
function rateAsk(){ rqSync(); return rateWhole(rqLive(), x=>!x.q&&rateIsDue(x)); } // what a prompt may ask about: only countries with a place marked by hand
function rateBadge(){ let b=document.getElementById('rateBadge'); rqSync(); dockLay(); if(dockPhone()){ if(b) b.remove(); return; } const due=(typeof RO==='function'&&RO())?[]:rateDue();
  if(!due.length || ratePicking() || tourGet()!==null || document.querySelector('#rateDeck,#onb,#celebrate:not(.hidden)')){ if(b) b.remove(); return; }
  if(!b){ b=document.createElement('button'); b.type='button'; b.id='rateBadge'; b.onclick=()=>openRateQueue(); document.body.appendChild(b); }
  b.innerHTML=`<span class="rbs">${(window.ATLAS_RI?ATLAS_RI('star',15):'')}</span>${due.length} place${due.length===1?'':'s'} to rate`; rateBadgeLay(); }
// Desktop: bottom left of the map. With a country open its score card sits in that corner, and in a big group the row of names reaches it: the pill then goes right above them.
function rateBadgeLay(){ const b=document.getElementById('rateBadge'); if(!b) return; const lg=document.getElementById('legend'), d=document.getElementById('dockLb');
  if(!rateBadgeLay.on&&lg){ rateBadgeLay.on=1; if(window.ResizeObserver) new ResizeObserver(rateBadgeLay).observe(lg); new MutationObserver(rateBadgeLay).observe(lg,{childList:true}); }
  b.style.bottom=''; const p=b.getBoundingClientRect(); if(!p.width) return;
  const tops=[...(lg?lg.children:[]),d].filter(e=>e&&e.offsetHeight&&getComputedStyle(e).visibility!=='hidden').map(e=>e.getBoundingClientRect()).filter(r=>r.left<p.right+8&&r.right>p.left).map(r=>r.top);
  if(tops.length) b.style.bottom=Math.round(innerHeight-Math.min(...tops)+10)+'px'; }
const rateSym = t => { const k=t==='City'?'City':t==='UNESCO'?'UNESCO':'National park', c=(TYPES[t]||TYPES['Parks & nature']).c; return 'data:image/svg+xml;utf8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill="${c}"/><g transform="translate(5.5 5.5) scale(.54)" color="#fff">${SYM[k]}</g></svg>`); };
// The place's own art: territory illustration, city badge, UNESCO / park badge. Never the parent country's banner.
// City badge lookup tolerant of display variants: "Washington, D.C." -> Washington, "New York City" -> New York, accents.
function cityFile(code, n){ const I=window.CITYIMG||{}; if(!n) return ''; if(I[code+'|'+n]) return I[code+'|'+n];
  const f=x=>String(x).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  const AL={'CHE|Old Bern':'Bern','IND|Pimpri':'Pimpri-Chinchwad','IND|New Delhi':'Delhi','SOM|Mogadishu Old Town':'Mogadishu','SOL|Berbera Old Town':'Berbera','SAH|Dakhla Old Town':'Dakhla','CYN|North Nicosia':'Nicosia'}; if(AL[code+'|'+n]) n=AL[code+'|'+n];
  const v=[n, n.split(',')[0], n.replace(/\s+(City|D\.?C\.?)$/i,''), n.split(',')[0].replace(/\s+City$/i,'')].map(f);
  if(!cityFile.ix||cityFile.src!==I){ cityFile.src=I; cityFile.ix={}; Object.keys(I).forEach(k=>{ const i=k.indexOf('|'); cityFile.ix[k.slice(0,i)+'|'+f(k.slice(i+1))]=I[k]; }); }
  for(const x of v){ const hit=cityFile.ix[code+'|'+x]; if(hit) return hit; } return ''; }
function rateArt(code, n){ if(isTerrPlace(code,n)) return terrArt(n);
  const ci=cityFile(code,n), t=typeOf(code,n); if(t==='City'&&ci) return 'assets/citybadges/'+ci;
  const R=siteRows(), off=Object.keys(aliasOf(code)).find(o=>aliasOf(code)[o]===n), r=R[n]||(off&&R[off]); if(r&&r.ico) return badgeSrc(r.ico);
  const pb=(window.PLACE_BADGES||{})[n]; if(pb) return badgeSrc(pb); if(ci) return 'assets/citybadges/'+ci;
  if(code==='USA'&&isNatPark(code,n)) return badgeSrc(npIcon(n));
  return rateSym(t); }
// Ratings only: a territory is pictured by its own flag. Everywhere else it keeps its illustration.
// Regions with their own flag but no country code, then the ones that officially fly the parent's
const RATEFLAG = {'Canary Islands':'ic','Ceuta':'es-ce','Melilla':'es-ml','Azores':'pt-20','Madeira':'pt-30','Sint Eustatius':'bq-se','Saba':'bq-sa','Akrotiri and Dhekelia':'gb','Clipperton Island':'fr','Jan Mayen':'no','Ashmore and Cartier Islands':'au','Coral Sea Islands':'au','Ross Dependency':'nz'};
const ratePic = (code,n) => terrFlagSrc(code,n) || (isTerrPlace(code,n)&&RATEFLAG[n]?`assets/flags-circle/${RATEFLAG[n]}.svg`:'') || rateArt(code,n);
// Card tag: same icon and color as the map legend
const ratePill = (grp,label) => { const t=grp==='City'||grp==='UNESCO'?grp:'Parks & nature', T=grp==='Territory'?TERRT:TYPES[t]; return `<span class="tsym" style="background:${T.c}">${symSvg(grp==='Territory'?'Territory':t,12)}</span>${esc(label)}`; };
const rateH = () => ({pill:ratePill, typeOf, cname, iso2, bannerUrl, ptxt, npIcon, avSrc, art:ratePic, sym:g=>g==='City'?rateSym('City'):g==='UNESCO'?rateSym('UNESCO'):g==='Nature'?rateSym('Parks & nature'):'', isTerr:isTerrPlace, terrFlag:terrFlagSrc, me:user(ME), countries:allCountries().filter(c=>stats(ME,c)).length, nplaces:S.trips.filter(t=>t.user===ME).reduce((a,t)=>a+(t.places||[]).length,0)});
// One deck with every place waiting to be rated, across all countries.
function openRateQueue(asked){ clearTimeout(RATET); const due=asked?rateAsk():rateDue(); if(!due.length) return rateBadge();
  const b=document.getElementById('rateBadge'); if(b) b.remove();
  const cs=[...new Set(due.map(x=>x.c))], groups=cs.map(c=>{ const g=due.filter(x=>x.c===c); return {code:c, places:g.filter(x=>!x.k).map(x=>x.n), extras:g.filter(x=>x.k).map(x=>[x.n,x.k])}; });
  AtlasRate.open({groups, mode:'place', onClose:()=>rateBadge(), h:rateH()}); }
function flushRate(){}
// Persistent 'To rate' backlog: every place I've logged that has no rating yet, rateable anytime.
function rateBacklog(){ if(!window.AtlasRate) return []; const out=[], seen=new Set(), add=(c,n,k)=>{ const id=c+'|'+canonOf(c,n); if(!n||seen.has(id)||AtlasRate.get(c,n)) return; seen.add(id); out.push({c,n,k:k||''}); };
  [...new Set(S.trips.filter(t=>t.user===ME).map(t=>t.country))].forEach(c=>{ myPlaces(c,ME).forEach(n=>add(c,n)); ['np','nat'].forEach(k=>extraOf(c,k).forEach(n=>add(c,n,k))); });
  return out; }
window.ATLAS_TORATE=()=>(typeof RO==='function'&&RO())?[]:rateBacklog();
function rateOne(c,n){ location.replace('#/torate'); const go=k=>{ if(!/^#\/torate/.test(location.hash)) return; const x=rateBacklog().find(x=>x.c===c&&canonOf(c,x.n)===canonOf(c,n)); if(x) openRateList([x]); else if(k) setTimeout(go,900,k-1); }; setTimeout(go,300,2); }
function openRateList(list){ if(!list.length) return; const cs=[...new Set(list.map(x=>x.c))], groups=cs.map(c=>{ const g=list.filter(x=>x.c===c); return {code:c, places:g.filter(x=>!x.k).map(x=>x.n), extras:g.filter(x=>x.k).map(x=>[x.n,x.k])}; });
  AtlasRate.open({groups, mode:'place', onClose:()=>{ rateBadge(); syncToRate(); if(/^#\/torate/.test(location.hash)) showToRate(); }, h:rateH()}); }
function syncToRate(){ const a=document.querySelector('#nav a[data-r="profile"]'); if(!a) return; const n=(typeof RO==='function'&&RO())?0:rateBacklog().length; let c=a.querySelector('.trchip'); if(!n){ if(c) c.remove(); return; } if(!c){ c=document.createElement('span'); c.className='trchip'; a.appendChild(c); } c.textContent=''; c.title=n+' to rate'; c.setAttribute('aria-label',n+' to rate'); }
// Rate screen: a switch under the category tabs flips between 'To rate' and 'My ratings' for that category (Dec 30, Jeff). RTWANT: the side picked, RTSIDE: the side shown.
let RTCAT='City', RTWANT='todo', RTSIDE=''; let RTEDIT=''; const RTCO={}, rtOpen=k=>k in RTCO?RTCO[k]:k[0]==='t'; // country groups: To rate starts expanded, My ratings folded
const RTCATS=[['City','Cities'],['UNESCO','UNESCO'],['Nature','Parks & nature'],['Territory','Territories']];
function rateMine(){ if(!window.AtlasRate) return []; const all=AtlasRate.all(), out=[];
  Object.keys(all).forEach(k=>{ const i=k.indexOf('|'), c=k.slice(0,i), n=k.slice(i+1); if(c&&n) out.push({c,n,v:all[k]}); }); return out; }
function showToRate(){ const R=window.AtlasRate, RH=rateH(), CC={}, cat=x=>CC[x.c+'|'+x.n]||(CC[x.c+'|'+x.n]=(R&&R.cat?R.cat(x.c,x.n,x.k,RH):'')||'Nature');
  const todoAll=rateBacklog(), doneAll=rateMine(), cats0=RTCATS.filter(([k])=>todoAll.concat(doneAll).some(x=>cat(x)===k));
  const cats=cats0.length?cats0:RTCATS.slice(0,1); if(!cats.some(([k])=>k===RTCAT)) RTCAT=cats[0][0]; // no All tab (Jeff 12-27)
  const f=l=>RTCAT==='all'?l:l.filter(x=>cat(x)===RTCAT), l=f(todoAll), d=f(doneAll), catN=(RTCATS.find(([k])=>k===RTCAT)||RTCATS[0])[1];
  const byC=(arr,row,sk)=>[...new Set(arr.map(x=>x.c))].sort((a,b)=>cname(a).localeCompare(cname(b))).map(c=>{ const op=rtOpen(sk+c); return `<button type="button" class="trh trhc${op?' open':''}" data-co="${sk+c}" aria-expanded="${op}">${flagImg(c,18)} <span>${esc(cname(c))}</span><em>${arr.filter(x=>x.c===c).length}</em><span class="bsecchev">›</span></button>${op?arr.filter(x=>x.c===c).sort((a,b)=>ptxt(a.n).localeCompare(ptxt(b.n))).map(row).join(''):''}`; }).join('');
  if(!RTSIDE) RTSIDE=RTWANT==='todo'&&!l.length&&d.length?'done':RTWANT; // nothing to rate here but there are ratings: open on those
  const todoRow=x=>`<button type="button" class="trrow" data-c="${x.c}" data-n="${esc(x.n)}" data-k="${x.k}"><img src="${esc(ratePic(x.c,x.n))}" alt="" loading="lazy"><span>${esc(ptxt(x.n))}</span><i>Rate ›</i></button>`;
  const V=['love','rec','neutral','no'], id=x=>x.c+'|'+x.n;
  const doneRow=x=>{ const ed=RTEDIT===id(x); return `<div class="rtdone${ed?' ed':''}"><button type="button" class="trrow rtr" data-id="${esc(id(x))}" aria-expanded="${ed}"><img src="${esc(ratePic(x.c,x.n))}" alt=""><span>${esc(ptxt(x.n))}</span><i class="rtv rtv-${x.v} rtpillv">${R.ICO[x.v]||''} ${R.LBL[x.v]||''}</i></button>${ed?`<div class="rtpick">${V.map(v=>`<button type="button" class="${v===x.v?'on':''}" data-id="${esc(id(x))}" data-v="${v}">${R.ICO[v]}<small>${R.LBL[v]}</small></button>`).join('')}</div>`:''}</div>`; };
  const sc=body&&body.scrollTop;
  openSheet(`<h2>Rate</h2><div class="sub"><b class="rttot">${pl(doneAll.length,'place')} rated</b> · ${todoAll.length?`${todoAll.length} to rate`:'nothing left to rate'}. Tap a past rating to change it.</div>
   <div class="seg rtcat">${cats.map(([k,t])=>`<button type="button" data-k="${k}" class="${RTCAT===k?'on':''}">${t} <em>${todoAll.concat(doneAll).filter(x=>cat(x)===k).length}</em></button>`).join('')}</div>
   <div class="rtstick"><div class="seg rtside" role="group" aria-label="${esc(catN)}">${[['todo','To rate',l.length],['done','My ratings',d.length]].map(([k,t,n])=>`<button type="button" data-s="${k}" class="${RTSIDE===k?'on':''}" aria-pressed="${RTSIDE===k}">${t} <em>${n}</em></button>`).join('')}</div></div>
   <div class="rtbody">${todoAll.length&&(RTSIDE==='todo'||!l.length)?`<button class="btn" id="trAll">${(window.ATLAS_RI?ATLAS_RI('star',15):'')} Rate all ${todoAll.length}</button>`:''}${RTSIDE==='todo'?(l.length?`<div class="trlist">${byC(l,todoRow,'t')}</div>`:`<div class="sub rtnone">${todoAll.length?'Nothing to rate in this category.':'Nothing left to rate. New places land here until you rate them.'}</div>`):(d.length?`<div class="trlist">${byC(d,doneRow,'d')}</div>`:`<div class="sub rtnone">No ratings in this category.</div>`)}</div>`,'full');
  if(sc) body.scrollTop=sc;
  { const hd=sheet.querySelector('.sheethead'), s=body.querySelector('.rtstick'); if(hd) s.style.top=(hd.offsetHeight+(parseFloat(getComputedStyle(hd).top)||0)-1)+'px'; }
  body.querySelectorAll('.rtcat button').forEach(b=>b.onclick=()=>{ RTCAT=b.dataset.k; RTEDIT=''; RTSIDE=''; showToRate(); });
  body.querySelectorAll('.rtside button').forEach(b=>b.onclick=()=>{ if(RTSIDE===b.dataset.s) return; const y=()=>body.querySelector('.rtside').getBoundingClientRect().top, y0=y(), top=sheet.scrollTop, kb=b.matches(':focus-visible'); RTWANT=RTSIDE=b.dataset.s; showToRate();
    // the switch stays exactly where it was tapped; from deep in a list the other side starts at its top
    const s=body.querySelector('.rtstick'), bd=body.querySelector('.rtbody'); sheet.scrollTop=0; const n0=y(); if(n0-y0>1){ bd.style.minHeight=Math.max(0,sheet.clientHeight-(y0-sheet.getBoundingClientRect().top)-s.offsetHeight)+'px'; sheet.scrollTop=n0-y0; } else sheet.scrollTop=top; if(kb) body.querySelector('.rtside .on').focus({preventScroll:true}); });
  const b=$('#trAll'); if(b) b.onclick=()=>openRateList(todoAll); // every tab opens the same full country decks
  body.querySelectorAll('.trhc').forEach(h=>h.onclick=()=>{ RTCO[h.dataset.co]=!rtOpen(h.dataset.co); showToRate(); });
  const goP=(c,n)=>{ location.hash='#/place/'+c+'/'+encodeURIComponent(n); }; // Dec 27: tap a place -> its description + rating pills
  body.querySelectorAll('.trrow:not(.rtr)').forEach(r=>r.onclick=()=>goP(r.dataset.c,r.dataset.n));
  body.querySelectorAll('.rtr').forEach(r=>r.onclick=()=>{ const k=r.dataset.id, i=k.indexOf('|'); goP(k.slice(0,i),k.slice(i+1)); });
  body.querySelectorAll('.rtpick button').forEach(p=>p.onclick=()=>{ const k=p.dataset.id, i=k.indexOf('|'); R.set(k.slice(0,i),k.slice(i+1),p.dataset.v); RTEDIT=''; toast('Rating updated'); showToRate(); syncToRate(); rateBadge(); }); }
addEventListener('hashchange',()=>setTimeout(syncToRate,300)); setTimeout(syncToRate,2600);
// Once a day: at the start of the day, open the deck for everything logged before today.
function rateDaily(){ if(rateMode()!=='daily' || rateBusy() || rateSnoozed()) return; const t=today(); if(localStorage.getItem('atlas.rateAsked')===t || !rateAsk().length) return; localStorage.setItem('atlas.rateAsked',t); openRateQueue(1); }
addEventListener('hashchange',()=>setTimeout(rateBadge,300)); setTimeout(rateBadge,2500); setTimeout(rateDaily,3000); setInterval(()=>{ rateBadge(); rateDaily(); },60000);
function rateAfterSave(code, places, start){ if(!window.AtlasRate) return; (places||[]).forEach(n=>rqAdd(code,n)); ['np','nat'].forEach(k=>extraOf(code,k).forEach(n=>rqAdd(code,n,k)));
  if(rateMode()==='each') rateSoon(600); else rateBadge(); }
// ---------- add trip ----------
let addMode = 'manual';
function countryOptions(sel){
  return FEATURES.map(f=>[codeOf(f),f.properties.NAME]).sort((a,b)=>a[1].localeCompare(b[1])).map(([c,n])=>`<option value="${c}" ${c===sel?'selected':''}>${esc(n)}</option>`).join('');
}
// plus form: every country and territory; the ones on your map say so and open instead of adding
const addOptions = sel => { const M=onMapKeys(); return pkChoices().map(([k,n])=>`<option value="${esc(k)}"${pkTerr(k)?` data-ico="${esc(pkCirc(k))}"`:''}${k===sel?' selected':''}>${esc(n)}${M.has(k)?' · On your map':''}</option>`).join(''); };
let EDIT = null;
function showAdd(pre){ formMap('');
  const html = `<h2>Add a trip</h2><div class="sub">Log it by hand, or let your photos or Google Timeline fill it in.</div>
   <div class="seg"><button data-m="manual" class="${addMode==='manual'?'on':''}">Manual</button><button data-m="scan" class="${addMode==='scan'?'on':''}">Scan photos</button><button data-m="tl" class="${addMode==='tl'?'on':''}">Google Timeline</button></div>
   ${addMode==='manual'?`<button class="qstart" onclick="location.hash='#/start'">${ico('globe',18,2.4)}<span><b>Quick add countries</b><small>Pick every country you've been to in a minute</small></span><em>›</em></button>`:''}
   <div id="addBody"></div>`;
  openSheet(html,'full');
  body.querySelectorAll('.seg button').forEach(b=>b.onclick=()=>{ addMode=b.dataset.m; showAdd(pre); });
  addMode==='manual' ? manualForm(pre, EDIT) : addMode==='tl' ? timelineForm() : scanForm();
}
function manualForm(pre, prefill){
  const code = pre || (prefill&&prefill.country) || '';
  const box = $('#addBody');
  box.innerHTML = `<div class="fcard"><label for="fCountry">Country</label><select id="fCountry"><option value="" disabled${code?'':' selected'}>Choose a country</option>${addOptions(code)}</select></div>
   <div id="fTL"></div>
   <button class="btn" id="fSave">Save trip</button><div id="fPreview" class="sub" style="margin-top:10px;text-align:center"></div>`;
  // Picking a country asks Visited / Lived / Both; a country already on your map opens instead, to add a trip or edit there.
  const tlDraw = () => { const v=$('#fCountry').value||'', c=pkTerr(v)?'':normCode(v); $('#fTL').innerHTML = v ? tlHTML(TLD()) : ''; teBind($('#fTL'));
    formMap(c&&BYCODE[c]?c:''); $('#fSave').disabled = !v;
    $('#fSave').textContent = 'Save'; };
  $('#fCountry').onchange = () => { const k=$('#fCountry').value; if(k&&onMapKeys().has(k)) return openOnMap(k); tlDraw(); }; tlDraw();
  $('#fSave').onclick = () => {
    if(!$('#fCountry').value){ toast('Choose a country first'); $('#fCountry').focus(); return; }
    const k=$('#fCountry').value; if(onMapKeys().has(k)) return openOnMap(k);
    const c=pkTerr(k)?pkCode(k):normCode(k), P=teRead($('#fTL .tle')); if(P.err){ toast(P.err); return; }
    if(pkTerr(k)){ const isNew=!stats(ME,c), l=terrRecs(k,P); S.trips.push(...l); EDIT=null; save(); refresh(); toast('Saved'); location.hash=(isNew?'#/new/':'#/country/')+c; rateAfterSave(c, l.flatMap(t=>t.places), l[0].start); return; }
    const before = board(c)[0], firstTime = !stats(ME, c), recs = tlRecs(c, P, null, ME, true); // places are added in the country panel, which opens next
    S.trips = S.trips.filter(t=>!(t.user===ME&&t.country===c)).concat(recs); EDIT=null; save(); refresh();
    const after = board(c)[0];
    toast(...(after && after.uid===ME && (!before || before.uid!==ME) ? [`You are now the top explorer of ${cname(c)}${inGrp()}!`,'crown'] : ['Saved']));
    location.hash = (firstTime ? '#/new/' : '#/country/')+c;
    rateAfterSave(c, recs.flatMap(t=>t.places||[]), recs[0].start);
  };
}
const fmtRange=(a,b)=>{ const o={day:'numeric',month:'short',year:'numeric'}, x=a.toLocaleDateString('en-GB',o), y=b.toLocaleDateString('en-GB',o); return x===y?x:x+' – '+y; };
// ---------- importers: where, when and which trips (shared by photos and Google Timeline; nothing here saves) ----------
// Where: detailed borders + territories; a point in no country takes the nearest coast or border within GEOKM, else it stays unmatched.
const GEOKM = 15; let GEOI = null;
function geoIndex(){ const out=[], own={}; Object.values(terrPicks()).forEach(e=>{ if(e.own) own[e.own]=e; });
  const put=(c,k,g)=>(g.type==='Polygon'?[g.coordinates]:g.coordinates).forEach(p=>{ const r=p[0]; if(!r||r.length<4) return; let x0=999,x1=-999,y0=99,y1=-99; r.forEach(([x,y])=>{ if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y; }); out.push({c,k,r,x0,x1,y0,y1,area:Math.abs(ringArea(r)),bands:null}); });
  TERRF.forEach(f=>{ const {code,tname}=f.properties; put(code, terrPickKey(code,tname)||pkKey(code,tname), f.geometry); });
  put('VAT','VAT',{type:'Polygon',coordinates:[[...Array(17)].map((_,i)=>[12.4534+.0048*Math.cos(i*Math.PI/8),41.9029+.0036*Math.sin(i*Math.PI/8)])]}); // the border file has only a sliver of the Vatican: a 400 m circle covers St Peter's and the museums
  FEATURES.forEach(f=>{ const o=codeOf(f), e=own[o], c=e?e.code:normCode(o); put(c, e?e.k:c, f.geometry); });
  return out; }
// waits for the detailed borders (loaded once, on the first import); offline or slow, the basic borders still work
async function geoLoad(){ if(DETAIL&&!DETAIL.done) await Promise.race([DETAIL(), new Promise(r=>setTimeout(r,20000))]); const det=!!(DETAIL&&DETAIL.done); if(!GEOI||GEOI.det!==det) { const rings=geoIndex(), bins={}; rings.forEach(g=>{ for(let y=Math.floor(g.y0/2);y<=Math.floor(g.y1/2);y++) for(let x=Math.floor(g.x0/2);x<=Math.floor(g.x1/2);x++) (bins[y+'|'+x]=bins[y+'|'+x]||[]).push(g); }); GEOI={det,rings,bins}; } }
const GEOB = 0.25; // edges are bucketed by latitude, so a lookup only touches the few near the point
function geoEdges(g, lat){ if(!g.bands){ g.bands=[]; for(let i=1;i<g.r.length;i++){ const a=g.r[i-1][1], b=g.r[i][1]; for(let j=Math.floor((Math.min(a,b)-g.y0)/GEOB), z=Math.floor((Math.max(a,b)-g.y0)/GEOB);j<=z;j++) (g.bands[j]=g.bands[j]||[]).push(i); } } return g.bands[Math.floor((lat-g.y0)/GEOB)]||[]; }
function geoFind(lat, lng){ const xs=[lng]; if(lng>175) xs.push(lng-360); if(lng<-175) xs.push(lng+360); let best=null;
  for(const x of xs) for(const g of GEOI.bins[Math.floor(lat/2)+'|'+Math.floor(x/2)]||[]){ if(lat<g.y0||lat>g.y1||x<g.x0||x>g.x1||(best&&best.area<=g.area)) continue; let q=false;
    for(const i of geoEdges(g,lat)){ const [xi,yi]=g.r[i],[xj,yj]=g.r[i-1]; if(((yi>lat)!==(yj>lat)) && x<(xj-xi)*(lat-yi)/(yj-yi)+xi) q=!q; } if(q) best=g; } // smallest shape wins: Vatican inside Italy, Lesotho inside South Africa
  if(best) return best;
  const ky=111.2, kx=ky*Math.max(.01,Math.cos(lat*Math.PI/180)), dy=GEOKM/ky, dx=GEOKM/kx; let bd=GEOKM;
  for(const g of GEOI.rings) for(const x of xs){ if(lat<g.y0-dy||lat>g.y1+dy||x<g.x0-dx||x>g.x1+dx) continue;
    for(let y=lat-dy;y<lat+dy+GEOB;y+=GEOB) for(const i of geoEdges(g,Math.min(y,lat+dy))){ const ax=(g.r[i-1][0]-x)*kx, ay=(g.r[i-1][1]-lat)*ky, ex=(g.r[i][0]-x)*kx-ax, ey=(g.r[i][1]-lat)*ky-ay, t=Math.max(0,Math.min(1,-(ax*ex+ay*ey)/(ex*ex+ey*ey||1))), d=Math.hypot(ax+t*ex,ay+t*ey); if(d<bd){ bd=d; best=g; } } }
  return best; }
// {c: parent country, k: pick key, 'USA' or 'USA~Puerto Rico'} or null; one lookup per ~100 m
const geoCache = () => { const m=new Map(); return (lat,lng) => { const k=lat.toFixed(3)+','+lng.toFixed(3); if(!m.has(k)){ const g=geoFind(lat,lng); m.set(k,g?{c:g.c,k:g.k}:null); } return m.get(k); }; };
// When: days are counted on the calendar of the place itself (whole days since 1970), never on the phone's clock or in UTC.
const DAY = 864e5, HR = 36e5;
const dayIso = n => new Date(n*DAY).toISOString().slice(0,10);
const dayDate = n => { const d=new Date(n*DAY); return new Date(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate(),12); }; // local noon: shows the same date in every time zone
const isoDayN = s => { const m=/^(\d{4})(?:-(\d\d))?(?:-(\d\d))?/.exec(String(s||'')); return m ? Math.floor(Date.UTC(+m[1],(+m[2]||1)-1,+m[3]||1)/DAY) : null; };
const lngOff = lng => Math.round(lng/15)*HR; // no offset in the file: the sun's time at that spot, within an hour or two of the real clock
const offMs = s => { const m=/([+-])(\d\d):?(\d\d)$/.exec(String(s||'').trim()); return m ? (m[1]==='-'?-1:1)*(+m[2]*60+ +m[3])*6e4 : null; };
// camera date 'YYYY:MM:DD HH:MM:SS' -> {t: real moment, day}; blank, impossible, camera-default or future dates -> null
function exifWhen(s, off, lng){ const m=/^(\d{4})[:\-\/](\d\d)[:\-\/](\d\d)[ T](\d\d):(\d\d)(?::(\d\d))?/.exec(String(s||'')); if(!m) return null; const [y,mo,d,h,mi,se]=m.slice(1).map(x=>+x||0), w=Date.UTC(y,mo-1,d,h,mi,se), D=new Date(w);
  if(y<1900||D.getUTCMonth()!==mo-1||D.getUTCDate()!==d||h>23||mi>59||w===0||(y===1904&&mo===1&&d===1)) return null;
  const o=offMs(off), t=w-(o==null?lngOff(lng):o); return t>Date.now()+DAY ? null : {t, day:Math.floor(w/DAY)}; }
// Which trips. ev: [{t,e: first and last moment, a,b: first and last local day, c, k}]
// Stay rule: a country is a short stop when it was seen for under 8 hours in total AND other countries were seen before and after it within 36 hours.
// Short stops are listed unticked. One trip per country: going back and forth over a border within 3 days stays one trip.
const STAY_H = 8, STOP_H = 36, GAP_D = 3;
function impTrips(ev){ ev.sort((a,b)=>a.t-b.t); const runs=[], trips=[], open={}, on=new Map();
  ev.forEach(p=>{ const l=runs[runs.length-1]; if(l && l.k===p.k && p.t-l.e<=GAP_D*DAY){ l.e=Math.max(l.e,p.e); l.a=Math.min(l.a,p.a); l.b=Math.max(l.b,p.b); l.pts.push(p); } else runs.push({c:p.c,k:p.k,t:p.t,e:p.e,a:p.a,b:p.b,pts:[p]}); });
  // a trip made only of short stops on different days (crossing a border again and again) says how many days, never "under 8 hours" next to a range of dates
  runs.forEach((r,i)=>{ const p=runs[i-1], n=runs[i+1], h=(r.e-r.t)/HR, stop=h<STAY_H && !!p && !!n && p.k!==r.k && n.k!==r.k && n.t-Math.min(p.e,r.t)<STOP_H*HR;
    for(let d=r.a;d<=r.b;d++){ if(!on.has(d)) on.set(d,new Set()); on.get(d).add(r.k); }
    const o=open[r.k]; if(o && r.t-o.e<=GAP_D*DAY){ o.e=Math.max(o.e,r.e); o.a=Math.min(o.a,r.a); o.b=Math.max(o.b,r.b); o.h+=h; o.r++; o.stop=o.stop&&stop; o.pts=o.pts.concat(r.pts); } else trips.push(open[r.k]={...r,h,stop,r:1}); });
  const now=Math.floor(Date.now()/DAY), lived=S.trips.filter(t=>t.user===ME&&+t.lived>0).map(t=>{ const yo=!/^\d{4}-\d\d-\d\d/.test(t.start||'')||/-01-01$/.test(t.start), s=isoDayN(t.start)??isoDayN(t.year), len=Math.round(+t.lived*30.44); let from=s, to=t.current?Infinity:s+len+(yo?365:0), any=false;
    if(s==null||(!t.current&&!t.year&&s+len>now+62)){ any=true; from=-Infinity; to=Infinity; } else if(t.current&&!t.year) from=Math.min(s,now-len); return {k:livedKey(t),cur:!!t.current,from,to,any}; }); // only a year saved: the move could be any day of it. No year saved: any time there may be home
  return trips.map(t=>{ let days=0; for(let d=t.a;d<=t.b;d++){ const s=on.get(d); if(!s||s.has(t.k)) days++; } // days spent only in other countries are not counted
    const mid=Math.round((t.a+t.b)/2), hit=lived.filter(l=>l.k===t.k && Math.min(t.b,l.to)-Math.max(t.a,l.from)+1>=(t.b-t.a+1)/2); let home=hit.some(l=>l.cur)?'now':hit.length?'lived':'';
    if(!home && !lived.some(l=>!l.any&&mid>=l.from&&mid<=l.to)){ let own=0,all=0,f=null,z=null; for(let d=mid-182;d<=mid+182;d++){ const s=on.get(d); if(!s) continue; all++; if(s.has(t.k)){ own++; if(f==null) f=d; z=d; } } if(own>=30 && z-f>=60 && own/all>.5) home='guess'; } // no home saved for then: the country most of that year was spent in
    const weeks=Math.max(0.1,days/7), dup=tripDup(t.k,t.a,t.b), short=t.stop&&t.h<STAY_H, long=weeks>26, seen=new Set(); if(short) t.pts.forEach(p=>{ for(let d=p.a;d<=p.b;d++) seen.add(d); });
    const why=dup===1?'already in your atlas':dup?'may already be in your atlas':home==='now'||home==='lived'?'you lived here':home?'looks like home':long?'long stay, likely home':short?(t.a===t.b?'short stop, under 8 hours':t.r===1?'short stop overnight':`short visits on ${seen.size} days`):'';
    return {c:t.c, k:t.k, terr:pkTerr(t.k), start:dayDate(t.a), end:dayDate(t.b), from:dayIso(t.a), to:dayIso(t.b), days, weeks, places:[], n:t.pts.length, photos:0, dup:!!dup, home, long, stay:!!home||long, short, why, tick:!why, pts:t.pts}; }); }
// Already logged? 1 = yes (dates overlap within 3 days, or logged by year or month only in the same one), 2 = maybe (one entry holding several trips since that year), 0 = no
function tripDup(k, a, b){ const c=pkCode(k), n=pkTerr(k); let r=0;
  [...S.trips,...ovTrips()].forEach(x=>{ if(x.user!==ME||+x.lived>0||normCode(x.country)!==c) return; const pl=x.places||[]; if(n ? x.terr!==n&&!pl.includes(n) : !!x.terr) return;
    const st=String(x.start||''), y=+st.slice(0,4)||+x.year, y0=+dayIso(a).slice(0,4), y1=+dayIso(b).slice(0,4); if(!y) return; const yo=!/^\d{4}-\d\d/.test(st)||/-01-01$/.test(st);
    const s=isoDayN(st), z=s==null?null:/^\d{4}-\d\d$/.test(st)?s+30:s+Math.max(0,Math.ceil((+x.weeks||0)*7)-1);
    if(yo ? y>=y0&&y<=y1 : s-3<=b&&z+3>=a) r=1; else if(+x.n>1&&y1>=y&&!r) r=2; });
  return r; }
const impFirst = trips => { const f={}; trips.forEach(t=>{ if(!f[t.k]||t.start<f[t.k]) f[t.k]=t.start; }); return f; };
// one ticked trip as a saved record; a territory is stored like the manual form does: parent country + terr
const impRec = (t, id, names) => ({id, user:ME, country:t.c, start:t.from, weeks:+t.weeks.toFixed(1), places:t.terr?[t.terr]:names||[], ...(t.terr?{terr:t.terr}:{})});
const impDone = (n, home, stay) => { save(); refresh(); toast([n||!stay?pl(n,'trip')+' added':'', stay?(home?pl(home,'place')+' from home marked explored':'Your places at home were already explored'):''].filter(Boolean).join(' · ')); location.hash = '#/profile'; };
// Long reads hand the screen back about every 30 ms. pace(text, 0..1) reports progress; pace.due() says when it is time to call it.
const impPace = say => { let t=performance.now(); const go=async(m,p)=>{ if(say) say(m,p); await new Promise(r=>{ const c=new MessageChannel(); c.port1.onmessage=()=>{ c.port1.close(); r(); }; c.port2.postMessage(0); }); t=performance.now(); }; go.due=()=>performance.now()-t>30; return go; };
// Android browsers open the system photo picker when a file input asks for images only. It stops at 100 photos and hides their location from the browser.
// One extra type that is not an image makes Chrome open the file chooser instead (SelectFileDialog.java). No file has this type. iPhone and desktop keep the plain list.
const ANDROID = /Android/i.test(navigator.userAgent);
// Android removes the location from photos it hands to a browser. The Atlas app reads the originals itself; it is a WebView ("; wv)") with the Capacitor bridge.
const INAPP = /;\s*wv\)/.test(navigator.userAgent) || !!window.Capacitor, ACHROME = ANDROID && !INAPP && /Chrome\/\d/.test(navigator.userAgent) && !/SamsungBrowser|EdgA|OPR\/|Firefox|DuckDuckGo|YaBrowser|UCBrowser/.test(navigator.userAgent);
const achNote = onb => ACHROME ? `<div class="achnote">${ico('warn',18,2.2)}<div><b>Chrome can't see where photos were taken</b><span>Android hides it. Scanning photos needs the Atlas app. Here, ${onb?'use Google Timeline or tap countries on the map.':'try one of these:'}</span>${onb?'':'<div class="achgo"><button type="button" data-ach="tl">Google Timeline</button><button type="button" data-ach="map">Tap the map</button></div>'}</div></div>` : '';
const PHACC = ANDROID ? 'image/*,image/heic,image/heif,application/x-atlas-photos' : 'image/*,.heic,.heif,image/heic,image/heif';
// The upload box itself shows what is happening, so it can never be off screen: reading, a problem, or done.
function impBox(inp){ const box=$(`label[for="${inp.id}"]`), idle=box.innerHTML, show=(cls,h)=>{ box.className='scanbox '+cls; box.innerHTML=h; inp.disabled=cls==='busy'; };
  box.setAttribute('aria-live','polite'); inp.addEventListener('cancel',()=>{ if(!inp.disabled&&!box.classList.contains('done')) show('',idle+'<div class="impmsg">No file was chosen. Tap to try again.</div>'); });
  // From the tap until the browser hands the files over, nothing else runs. If they never come, or the browser reloads the page meanwhile (low memory), say so.
  const PKK='atlas.picking', many=inp.multiple, what=many?'photos':'file', fewer=many?' Try again with fewer at a time.':' Tap to try again.'; let waiting=0, t1=0, t2=0;
  const got=()=>{ waiting=0; clearTimeout(t1); clearTimeout(t2); try{ sessionStorage.removeItem(PKK); }catch(e){} }, note=m=>show('',idle+`<div class="impmsg">${m}</div>`);
  const back=()=>{ if(!waiting||document.visibilityState!=='visible') return; clearTimeout(t1); clearTimeout(t2); if(!inp.isConnected) return;
    t1=setTimeout(()=>{ if(waiting) note(`Waiting for your browser to hand over the ${what}…`); },2500); t2=setTimeout(()=>{ if(waiting){ got(); note(`Your browser did not hand over the ${what}.${fewer}`); } },45000); };
  inp.addEventListener('click',()=>{ inp.value=''; waiting=1; try{ sessionStorage.setItem(PKK,JSON.stringify({i:inp.id,t:Date.now()})); }catch(e){} });
  inp.addEventListener('change',()=>{ got(); if(!inp.files.length) note(`Your browser handed over no ${what}.${fewer}`); }); inp.addEventListener('cancel',got); addEventListener('focus',back); document.addEventListener('visibilitychange',back);
  try{ const k=JSON.parse(sessionStorage.getItem(PKK)); if(k&&k.i===inp.id){ sessionStorage.removeItem(PKK); if(Date.now()-k.t<6e5&&performance.timeOrigin>k.t) note(`Your browser reloaded Atlas while you were choosing.${fewer}`); } }catch(e){}
  return { start(name,sub){ show('busy',`<b>Reading ${esc(name)}</b><div class="sub impsub">${esc(sub)}</div><div class="impbar"><i></i></div>`); box.scrollIntoView({block:'nearest'}); },
    say(m,p){ if(this.gone) throw new Error('left'); const t=box.querySelector('.impsub'), b=box.querySelector('.impbar i'); if(t&&t.textContent!==m) t.textContent=m; if(b) b.style.width=Math.round(p*100)+'%'; },
    fail(m,name,again){ show('bad',`<div class="impic">${ico('warn',32)}</div><b>${esc(m)}</b><div class="sub" style="margin-top:4px">${esc(name)} · Tap to choose again</div>${again?'<button type="button" class="impre">Try these again</button>':''}`); if(again) box.querySelector('.impre').onclick=e=>{ e.preventDefault(); e.stopPropagation(); again(); }; box.scrollIntoView({block:'nearest'}); },
    done(name,sub,out){ show('done',`<b>✓ ${esc(name)}</b><div class="sub">${esc(sub)} · Tap to choose again</div>`); out.scrollIntoView({block:'start'}); },
    get gone(){ return !box.getClientRects().length; } }; } // another tab or page, or the sheet was closed: stop reading
// Reads photos and returns the trips in them, same shape as tlRead: {trips, first, outside, total, noGps, noDate, air}
async function photoRead(files, say){ files=[...files]; const pace=impPace(say); await geoLoad(); let nth=0; const at=geoCache(), ev=[]; let noGps=0, outside=0, noDate=0, air=0, bad=0, hung=0; const cap=p=>{ let t; return Promise.race([p,new Promise((_,no)=>{ t=setTimeout(()=>no(new Error('hung')),PHWAIT); })]).finally(()=>clearTimeout(t)); }; const probe=async f=>{ if(!(await cap(f.slice(0,16).arrayBuffer())).byteLength) throw new Error('empty'); };
  for(const f of files){ nth++; if(pace.due()) await pace(`Photo ${nth} of ${files.length}`,nth/files.length); let d=null, x=null; try{ d = await cap(exifr.parse(f, {gps:true, reviveValues:false, pick:['DateTimeOriginal','CreateDate','OffsetTimeOriginal','OffsetTimeDigitized','GPSSpeed','GPSSpeedRef','latitude','longitude','GPSLatitude','GPSLongitude','GPSLatitudeRef','GPSLongitudeRef']})); if(!d||!Number.isFinite(d.latitude)) await probe(f); }catch(err){ x=err; if(err.message!=='hung') try{ await probe(f); x=null; }catch(e2){ x=e2; } }
    if(x){ bad++; hung=x.message==='hung'?hung+1:0; if(hung>2){ const e=new Error('stuck'); e.at=nth-hung; throw e; } continue; } hung=0; // the browser could not open this one, which is not the same as having no location
    const la=d&&d.latitude, ln=d&&d.longitude; if(!Number.isFinite(la)||!Number.isFinite(ln)||(la===0&&ln===0)||Math.abs(la)>90||Math.abs(ln)>180){ noGps++; continue; }
    if((+d.GPSSpeed||0)*({M:1.609,N:1.852}[String(d.GPSSpeedRef||'').trim()[0]]||1)>250){ air++; continue; } // out of a plane window
    const g=at(la,ln); if(!g){ outside++; continue; }
    const w=exifWhen(d.DateTimeOriginal,d.OffsetTimeOriginal,ln)||exifWhen(d.CreateDate,d.OffsetTimeDigitized||d.OffsetTimeOriginal,ln); if(!w){ noDate++; continue; }
    ev.push({lat:la,lng:ln,t:w.t,e:w.t,a:w.day,b:w.day,c:g.c,k:g.k}); }
  const trips=impTrips(ev); trips.forEach(t=>{ t.photos=t.n; }); await impPlaces(trips, pace);
  return {trips, first:impFirst(trips), outside, total:files.length, noGps, noDate, air, bad}; }
const PHWAIT = 12000;
const photoErr = (e,n,alt) => e&&e.message==='stuck' ? `Your browser stopped handing over photos after ${e.at} of ${n}. Try again with fewer at a time.` : `Those photos could not be read. Try again with fewer photos, or ${alt}.`;
const photoSkips = r => [r.noGps?r.noGps+' with no GPS':'', r.outside?r.outside+' outside any country':'', r.noDate?r.noDate+' with no date':'', r.air?r.air+' taken in flight':'', r.bad?r.bad+' could not be opened':''].filter(Boolean).join(', ');
function photoNone(r){ const all=`${r.total} photo(s)`; // nothing to list: say which of the reasons it was
  return r.bad===r.total ? `Your browser could not open ${r.total===1?'this photo':'any of these photos'}. Try again with fewer at a time, or choose photos saved on this device.`
    : r.noGps===r.total ? (ACHROME ? 'Chrome can\'t see where these photos were taken, because Android hides it. Use the Atlas app, Google Timeline, or add the trip manually.' : ANDROID ? 'No location in these photos. Try again and choose from Files, not Google Photos.' : 'No location in these photos. Try the originals from your camera roll.')
    : r.outside===r.total ? `Your ${all} have a location, but it is outside any country, for example out at sea. You can add the trip manually.`
    : r.noDate===r.total ? `Your ${all} have a location but no date taken, so we can't tell when the trip was. You can add it manually.`
    : r.air===r.total ? `Your ${all} were taken in flight, so there is no trip to add.`
    : `No trips found in ${all}: ${photoSkips(r)}. You can add the trip manually.`; }
function scanForm(){
  const box = $('#addBody');
  box.innerHTML = `${achNote()}<label class="scanbox" for="fFiles"><div class="impic">${ico('cam',32)}</div><b>Choose photos from a trip</b><div class="sub" style="margin-top:4px">${ico('lock',14,2.2)} Photos stay on your phone. Only GPS + date are read, right here; nothing is uploaded.</div></label>
   <input type="file" id="fFiles" accept="${PHACC}" multiple class="hidden"><div id="scanOut"></div>`;
  const st = impBox($('#fFiles'));
  box.querySelectorAll('[data-ach]').forEach(b=>b.onclick=()=>{ if(b.dataset.ach==='map') return void(location.hash='#/'); const t=document.querySelector('#sheetBody [data-m="tl"]'); if(t) t.click(); });
  $('#fFiles').onchange = e => go([...e.target.files]);
  const go = async files => {
    const out = $('#scanOut'); if(!files.length||!out) return; const nm=pl(files.length,'photo'); out.innerHTML=''; st.start(nm,'Starting…');
    let r; try{ r = await photoRead(files,(m,p)=>st.say(m,p)); }catch(err){ console.warn('photos',err); if(!st.gone) st.fail(photoErr(err,files.length,'add the trip manually'),nm,()=>go(files)); return; } if(st.gone) return;
    const trips = r.trips, sk = r.noGps+r.outside+r.noDate+r.air+r.bad;
    if(!trips.length){ st.fail(photoNone(r),nm,r.bad?()=>go(files):null); return; }
    out.innerHTML = tlReviewHTML(r, sk?`Skipped ${pl(sk,'photo')}: ${photoSkips(r)}.`:'') + `<button class="btn" id="scanSave">Add selected trips</button>`; tlBind(out); st.done(nm,'Found '+pl(trips.length,'trip'),out);
    $('#scanSave').onclick = () => impSave(out, r, 's');
  };
}

// ---------- Google Timeline import (100% in the browser: the file is read into memory, parsed, then dropped) ----------
// Formats: on-device export (semanticSegments, Android; or a top-level array with "geo:" strings, iOS),
// old Takeout Semantic History (timelineObjects/placeVisit) and Takeout Records.json (locations[]).
function tlLL(v){ if(!v) return null; if(typeof v==='object'){ if(v.latitudeE7!=null) return [v.latitudeE7/1e7, v.longitudeE7/1e7]; if(v.latLng) return tlLL(v.latLng); return null; }
  const m = String(v).replace(/^geo:/,'').match(/(-?\d+(?:\.\d+)?)°?\s*,\s*(-?\d+(?:\.\d+)?)/); return m ? [+m[1], +m[2]] : null; }
// file time -> {t, off}. Offset: the export's own minutes field, else the one written in the time, else null (the caller uses the place)
function tlWhen(v, min){ if(v==null||v==='') return null; const s=String(v).trim(), num=/^\d+$/.test(s), zone=/(Z|[+-]\d\d:?\d\d)$/i.test(s), t=num?+s:Date.parse(zone?s:s+'Z'); if(!(t>=946684800000 && t<=Date.now()+DAY)) return null;
  return {t, off: min!=null&&min!==''&&Number.isFinite(+min) ? +min*6e4 : num||/Z$/i.test(s) ? null : offMs(s)}; }
// -> [{lat,lng,t,e,a,b,path?}]: visits keep their end time; path points during a flight, or moving at plane speed, are left out
function tlPoints(j){ const out=[], fl=[], L=x=>Array.isArray(x)?x.filter(o=>o&&typeof o==='object'):[];
  const add=(ll,w,z,path)=>{ if(!ll||!w||!isFinite(ll[0])||!isFinite(ll[1])||Math.abs(ll[0])>90||Math.abs(ll[1])>180||(!ll[0]&&!ll[1])) return; const d=x=>Math.floor((x.t+(x.off==null?lngOff(ll[1]):x.off))/DAY); if(!z||z.t<w.t) z=w; const a=d(w); out.push({lat:ll[0],lng:ll[1],t:w.t,e:z.t,a,b:Math.max(a,d(z)),path:!!path}); };
  const act=(p,q,w,z,type)=>{ add(tlLL(p),w); add(tlLL(q),z||w); if(w&&z&&/fly/i.test(String(type||''))) fl.push([w.t,z.t]); };
  L(Array.isArray(j)?j:j&&j.semanticSegments).forEach(s=>{ const w=tlWhen(s.startTime,s.startTimeTimezoneUtcOffsetMinutes), z=tlWhen(s.endTime,s.endTimeTimezoneUtcOffsetMinutes), a=s.activity;
    if(s.visit && s.visit.topCandidate) add(tlLL(s.visit.topCandidate.placeLocation), w, z);
    if(a) act(a.start, a.end, w, z, a.topCandidate&&a.topCandidate.type);
    L(s.timelinePath).forEach(p=>add(tlLL(p.point), p.time ? tlWhen(p.time,s.startTimeTimezoneUtcOffsetMinutes) : w&&{t:w.t+(+p.durationMinutesOffsetFromStartTime||0)*6e4,off:w.off}, null, 1)); });
  L(j&&j.timelineObjects).forEach(o=>{ const v=o.placeVisit, a=o.activitySegment, ts=d=>d&&tlWhen(d.startTimestamp||d.startTimestampMs), te=d=>d&&tlWhen(d.endTimestamp||d.endTimestampMs);
    if(v) add(tlLL(v.location), ts(v.duration), te(v.duration));
    if(a) act(a.startLocation, a.endLocation, ts(a.duration), te(a.duration), a.activityType); });
  L(j&&j.locations).forEach(l=>add(tlLL(l), tlWhen(l.timestamp||l.timestampMs), null, 1));
  out.sort((a,b)=>a.t-b.t); fl.sort((a,b)=>a[0]-b[0]); let i=0, till=-1; const fast=(p,q)=>{ if(!p||!q) return false; const km=tlKm(p.lat,p.lng,q.lat,q.lng); return km>50 && km>250*Math.max(0,q.t-p.e)/HR; };
  return out.filter((p,n)=>{ while(i<fl.length&&fl[i][0]<=p.t) till=Math.max(till,fl[i++][1]); return !(p.path && (p.t<=till || (fast(out[n-1],p)&&fast(p,out[n+1])))); }); }
const tlKm = (a,b,c,d) => { const r=Math.PI/180, x=((d-b+540)%360-180)*r*Math.cos((a+c)/2*r), y=(c-a)*r; return Math.sqrt(x*x+y*y)*6371; };
// list by map cell (quarter degree by one degree, both over 25 km up to 74° latitude): calls f on everything that could be within 25 km, until f returns true
function tlGrid(list, la, ln){ const m=new Map(), y=v=>Math.floor(v*4)+400, x=v=>(Math.floor(v)+720)%360; list.forEach((o,i)=>{ const k=y(la(o))*360+x(ln(o)), c=m.get(k); if(c) c.push(i); else m.set(k,[i]); });
  return (lat,lng,f)=>{ if(Math.abs(lat)>74) return list.some(f); for(let a=-1;a<2;a++) for(let b=-1;b<2;b++){ const c=m.get((y(lat)+a)*360+(x(lng)+b+360)%360); if(c) for(const i of c) if(f(list[i],i)) return true; } return false; }; }
// Which listed places were visited, for both importers. Only names from pickList(country) can come out, each with its own type.
// Distances: a city 6 km (10 km if over 1M people; the biggest one wins) or 3 km from its centre, UNESCO 5 km, US national parks 25 km, everything else 3 km. Nothing close = no places.
const IMPL = {}; function impList(code){ const D=CITYDATA[code]||[], c=IMPL[code]; if(c&&c.D===D) return c; const G=pickList(code,new Set()), by=new Map(D.map(r=>[r[0],r])), ca=CITY_ALIAS[code]||{}, ali=aliasOf(code), us=new Map((window.US_NP_GEO||[]).map(r=>[r[0],r])), P=window.PLACE_GEO||{};
  D.forEach(r=>{ const n=ca[r[0]]; if(n&&!by.has(n)) by.set(n,r); });
  const cities=[...G.City,...G.more].map(([n])=>{ const r=by.get(n); if(r) return {n,k:'',g:'City',la:r[1],ln:r[2],pop:+r[3]||0}; const g=geoOf(code,n); return g&&{n,k:'',g:'City',la:g[0],ln:g[1],pop:Math.max(0,...D.filter(r=>tlKm(r[1],r[2],g[0],g[1])<=3).map(r=>+r[3]||0))}; }).filter(Boolean); // listed under another spelling (Cologne, Zurich): its own position, the size of the town there
  const sites=[]; ['UNESCO','Nature'].forEach(g=>G[g].forEach(([n,k])=>{ const w=WHCN[n], u=code==='USA'&&k==='np'&&us.get(n), at=[], add=(q,km)=>{ if(q&&Number.isFinite(+q[0])&&Number.isFinite(+q[1])) at.push([+q[0],+q[1],km]); };
    if(u) add([u[2],u[3]],25); else { if(w) add([w[2],w[3]],5); add(P[code+'|'+n],3); if(ali[n]) add(P[code+'|'+ali[n]],3); if(!at.length) add(geoOf(code,n),3); } if(at.length) sites.push({n,k,g,at}); }));
  return IMPL[code]={D, cities, sites, grid:tlGrid(cities,r=>r.la,r=>r.ln)}; }
async function impPlaces(trips, pace, from=0){
  await Promise.all([...new Set(trips.map(t=>t.c))].map(c=>Promise.resolve(loadCities(c)).catch(()=>{}))); whcOf('FRA');
  const all=trips.reduce((a,t)=>a+t.pts.length,0)||1; let did=0; const step=()=>pace('Finding places…',from+(1-from)*Math.min(1,did/all));
  for(const t of trips){ await step(); // 1 point per ~1 km cell per day is plenty for the places
    const seen=new Set(), pts=t.pts.filter(p=>{ const k=Math.round(p.lat*100)+','+Math.round(p.lng*100)+'|'+p.a; return seen.has(k)?false:!!seen.add(k); }), base=did, end=did+t.pts.length; t.n=pts.length; delete t.pts; did=end; if(t.terr) continue; // a territory is saved by its own name
    const L=impList(t.c), found=new Map(), ptsAt=tlGrid(pts,p=>p.lat,p=>p.lng), near=(la,ln,km)=>ptsAt(la,ln,p=>tlKm(p.lat,p.lng,la,ln)<=km); let q=0; did=base;
    for(const p of pts){ if(!(++q&255)&&pace.due()){ did=base+(end-base)*q/pts.length; await step(); } let best=null; L.grid(p.lat,p.lng,r=>{ if(tlKm(p.lat,p.lng,r.la,r.ln)<=(r.pop>1e6?10:6) && (!best||r.pop>best.pop)) best=r; }); if(best) found.set(best.n,best); }
    did=end; for(const r of L.cities){ if(pace.due()) await step(); if(!found.has(r.n) && near(r.la,r.ln,3)) found.set(r.n,r); }
    for(const r of L.sites){ if(pace.due()) await step(); if(!found.has(r.n) && r.at.some(x=>near(...x))) found.set(r.n,r); }
    (SITE_LINK[t.c]||[]).forEach(([a,w])=>{ if(found.has(a)&&found.has(w)) found.delete(w); }); // a park that is also a UNESCO site: one pill, and saving it counts for both
    t.places=[...found.values()].map(({n,k,g})=>({n,k,g})); }
}
async function tlTrips(raw, say){
  const pace=impPace(say); await pace('Finding countries…',.4); await geoLoad(); const at=geoCache(), ev=[]; let outside=0, did=0;
  for(const p of raw){ if(!(++did&255)&&pace.due()) await pace('Finding countries…',.4+.2*did/raw.length); const g=at(p.lat,p.lng); if(g) ev.push({...p,c:g.c,k:g.k}); else outside++; }
  const trips=impTrips(ev);
  await impPlaces(trips, pace, .6);
  return {trips, first:impFirst(trips), outside, total: raw.length};
}
const TL_PRIV = ico('lock',14,2.2)+' Your Timeline file is read on this device only. Nothing is uploaded or kept, just the trips you tick.';
const TL_HOW = `<details class="tlhow"><summary>How to export your Timeline</summary><ol><li><b>Android:</b> Settings › Location › Location services › Timeline › Export Timeline data</li><li><b>iPhone:</b> Google Maps › your picture › Your Timeline › ⋯ › Location &amp; privacy settings › Export Timeline data</li><li>Older Google Takeout exports (Semantic Location History or Records.json) work too.</li></ol></details>`;
const tlBoxHTML = id => `<label class="scanbox" for="${id}"><div class="impic">${ico('map',32)}</div><b>Choose Timeline.json</b><div class="sub" style="margin-top:4px">${TL_PRIV}</div></label>
   <input type="file" id="${id}" accept=".json,application/json" class="hidden">${TL_HOW}<div id="tlOut"></div>`;
// File -> {pts: 6 numbers per point} or {why}. Runs in a worker, so a big file never freezes the screen; it must only use what tlRead passes along.
async function tlLoad(file, say){ let s, j; if(!file.size) return {why:'empty'};
  try{ s = await new Promise((ok,no)=>{ const r=new FileReader(); r.onprogress=e=>say('Opening the file…',.3*e.loaded/file.size); r.onload=()=>ok(r.result); r.onerror=()=>no(r.error); r.readAsText(file); }); }catch(e){ return {why:file.size>5e8?'big':'open'}; }
  if(!s) return {why:file.size>5e8?'big':'open'};
  say('Reading locations…',.3); try{ j = JSON.parse(s); }catch(e){ return {why:'json'}; } s=null;
  try{ const l = tlPoints(j), o = new Float64Array(l.length*6); j=null; l.forEach((p,i)=>o.set([p.lat,p.lng,p.t,p.e,p.a,p.b],i*6)); return {pts:o}; }catch(e){ return {why:'bad'}; } }
function tlWork(file, say){ let w, url; const code=`const DAY=${DAY},HR=${HR},offMs=${offMs},lngOff=${lngOff},tlKm=${tlKm},tlLL=${tlLL},tlWhen=${tlWhen},tlPoints=${tlPoints},tlLoad=${tlLoad};onmessage=async e=>{const r=await tlLoad(e.data,(m,p)=>postMessage({m,p}));postMessage(r,r.pts?[r.pts.buffer]:[]);};`;
  try{ url=URL.createObjectURL(new Blob([code],{type:'text/javascript'})); w=new Worker(url); }catch(e){ return tlLoad(file, say); } // no workers here: read it on the page
  return new Promise((ok,no)=>{ const end=(f,v)=>{ w.terminate(); URL.revokeObjectURL(url); f(v); }; w.onmessage=e=>{ if(!e.data.m) return end(ok,e.data); try{ say(e.data.m,e.data.p); }catch(x){ end(no,x); } }; w.onerror=()=>end(ok,{why:file.size>1e8?'big':'bad'}); w.postMessage(file); }); }
const TL_ERR = {empty:'That file is empty. Export your Timeline again and pick the new file.', json:'That file is not valid JSON. Pick the Timeline.json you exported.', bad:'We could not read that file. Export your Timeline again and pick the new file.',
  open:'Your device could not open that file. If it is in Drive or another cloud app, save it to this device first, then pick it again.', big:'That file is too big to read on this device. Try a computer, or a newer export from your phone.'};
async function tlRead(file, say=()=>{}){
  try{ const r = await tlWork(file, say); if(r.why) return {err:TL_ERR[r.why]}; const o=r.pts, n=o.length/6, raw=[], pace=impPace(say); if(!n) return {err:'No locations found in that file. Make sure it is a Google Timeline export.'};
    for(let i=0;i<o.length;i+=6){ if(!(i%1536)&&pace.due()) await pace('Reading locations…',.3+.1*i/o.length); raw.push({lat:o[i],lng:o[i+1],t:o[i+2],e:o[i+3],a:o[i+4],b:o[i+5]}); }
    return await tlTrips(raw, say); }catch(e){ console.warn('timeline',e); return {err:TL_ERR.bad}; } }
// The review list, the same for photos and Timeline: r = {trips, first, ...}, foot = what was skipped
const PILLS = 8; // a long list opens with this many
const homeNote = t => t.places.length||t.terr ? 'No trip is added for time at home. Tick this to mark only these places as explored.' : 'No trip is added for time at home, and no places from Atlas were found here.';
function tlReviewHTML(r, foot){
  const fy = k => r.first[k].getFullYear(), cs = new Set(r.trips.map(t=>t.c));
  const pill = (p,j,cut) => { const T=TYPES[p.g==='City'||p.g==='UNESCO'?p.g:'Parks & nature']; return `<button type="button" class="pcard on" data-j="${j}"${cut&&j>=PILLS?' hidden':''} style="--c:${T.c};--l:${mix(T.c,.85)};--d:${dark(T.c)}"><span class="pchk">✓</span><span class="pnm">${esc(ptxt(p.n))}</span></button>`; };
  return `<h3>Found ${pl(r.trips.length,'trip')} in ${pl(cs.size,'country','countries')}</h3><div class="sub" style="margin-bottom:8px">Tick what to add. Please check the places too. Some may be wrong because they are based on your phone's location. Nothing is added until you confirm.</div>` + r.trips.map((t,i)=>{ const cut=t.places.length>PILLS+2; return `<div class="card tlr"><div class="row"><input type="checkbox" class="tlt" aria-label="Add ${esc(pkName(t.k))}" ${t.tick?'checked':''}${t.stay&&!t.places.length&&!t.terr?' disabled':''} data-i="${i}" style="width:20px;height:20px;flex:none">${pkFlag(t.k,30)}<div><b>${esc(pkName(t.k))}</b><div class="sub">${fmtRange(t.start,t.end)}${t.photos?' · '+pl(t.photos,'photo'):''}${t.start.getTime()===r.first[t.k].getTime()?` · first visit ${fy(t.k)}`:''}${t.why?' · '+t.why:''}</div></div></div>
    ${t.stay?`<div class="sub tlhome">${homeNote(t)}</div>`:r.note&&r.note(t)?`<div class="sub tlhome">${esc(r.note(t))}</div>`:''}${t.places.length?`<div class="pchips tlp">${t.places.map((p,j)=>pill(p,j,cut)).join('')}${cut?`<button type="button" class="tlall">Show all ${t.places.length}</button>`:''}</div>`:''}</div>`; }).join('')
    + (foot?`<div class="sub">${foot}</div>`:'');
}
function tlBind(out){ out.querySelectorAll('.tlp .pcard').forEach(b=>b.onclick=()=>b.classList.toggle('on'));
  out.querySelectorAll('.tlall').forEach(b=>b.onclick=()=>{ b.parentNode.querySelectorAll('.pcard[hidden]').forEach(x=>{ x.hidden=false; }); b.remove(); }); }
// Time at home: its places become explored, on the lived entry or trip already there, else on their own. Never a new trip, and nothing saved is replaced.
function impHome(t){ let n=0; const c=t.c;
  (t.terr?[{n:t.terr,k:''}]:t.places).forEach(p=>{ if(linkedOn(c,myPlaces(c),p.n)) return; n++;
    if(p.k){ const k=c+'|'+p.k; S.extra=S.extra||{}; S.extra[k]=[...new Set([...(S.extra[k]||[]),p.n])]; return; }
    if(tapPlace(c,p.n)) return; const r=S.trips.filter(x=>x.user===ME&&x.country===c&&!x.terr).sort((a,b)=>String(b.start).localeCompare(String(a.start)))[0]; if(r) r.places=[...new Set([...(r.places||[]),p.n])]; else plAdd(c,p.n); });
  return n; }
// "Add selected trips", the same for both importers
function impSave(out, r, tag){ const sel=tlPicked(out, r); if(!sel.length){ toast('Tick a trip first'); return; } const id='p'+Date.now()+tag, fin=new Set(S.trips.filter(x=>x.user===ME&&!detPend(x)).map(livedKey)); let n=0, home=0; // fin = countries with finished details: a new import there never asks again
  const geo=t=>t.places.forEach(p=>{ if(p.g!=='City') return; const k=t.c+'|'+p.n, x=impList(t.c).cities.find(q=>q.n===p.n); S.cgeo=S.cgeo||{}; if(x) S.cgeo[k]=[x.la,x.ln]; }); // as when a city is picked by hand
  sel.filter(t=>t.stay).forEach(t=>{ geo(t); home+=impHome(t); });
  sel.forEach((t,i)=>{ if(t.stay) return; geo(t); const ph=S.trips.find(x=>x.user===ME&&x.nd&&!(+x.lived>0)&&livedKey(x)===t.k); if(ph){ S.trips=S.trips.filter(x=>x!==ph); ph.places.forEach(n=>{ if(!t.places.some(p=>p.n===n)) t.places.push({n,k:''}); }); } /* the real trip replaces the undated pick */ const rec=impRec(t,id+i,t.places.filter(p=>!p.k).map(p=>p.n)); if(!fin.has(livedKey(rec))) rec.imp=1; S.trips.push(rec); n++;
    t.places.filter(p=>p.k).forEach(p=>{ S.extra=S.extra||{}; const k=t.c+'|'+p.k; S.extra[k]=[...new Set([...(S.extra[k]||[]),p.n])]; }); });
  impDone(n, home, sel.some(t=>t.stay)); }
function tlPicked(out, r){ return [...out.querySelectorAll('.tlr')].map((card,i)=>({card,t:r.trips[i]})).filter(x=>x.card.querySelector('.tlt').checked)
  .map(({card,t})=>({...t, places:[...card.querySelectorAll('.tlp .pcard.on')].map(b=>t.places[+b.dataset.j])})); }
function timelineForm(){
  const box = $('#addBody'); box.innerHTML = tlBoxHTML('fTl');
  const st = impBox($('#fTl'));
  $('#fTl').onchange = async e => { const f = e.target.files[0], out = $('#tlOut'); e.target.value=''; if(!f) return; const mb=f.size/1e6; out.innerHTML=''; st.start(f.name, mb<1?'Opening the file…':`Opening the file, ${Math.round(mb)} MB…`);
    const r = await tlRead(f, (m,p)=>st.say(m,p)); if(st.gone) return; if(r.err||!r.trips.length){ st.fail(r.err||'No trips found inside any country.',f.name); return; }
    try{ out.innerHTML = tlReviewHTML(r, r.outside?`Skipped ${pl(r.outside,'point')} outside any country.`:'') + `<button class="btn" id="tlSave">Add selected trips</button>`; }catch(x){ console.warn('timeline',x); out.innerHTML=''; st.fail(TL_ERR.bad,f.name); return; } tlBind(out); st.done(f.name,'Found '+pl(r.trips.length,'trip'),out);
    $('#tlSave').onclick = () => impSave(out, r, 'g');
  };
}

// ---------- menu ----------
let menuTab='games';
function seenBy(code, name){ return S.users.filter(u=>S.trips.some(t=>t.user===u.id&&t.country===code&&(t.places||[]).includes(name))); }
let badgeTab='np', badgeMore=0;
const bnorm = t => String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
function placeBadge(n,fb){ return (window.PLACE_BADGES||{})[n]||fb; }
function npIcon(n){ if((window.PLACE_BADGES||{})[n]) return PLACE_BADGES[n]; const s=n.toLowerCase();
  return /arch/.test(s)?'arch':/yellowstone/.test(s)?'geyser':/volcan|haleakal|lassen|crater/.test(s)?'volcano':/canyon|gorge|black canyon/.test(s)?'canyon':/cave|cavern/.test(s)?'cave':/glacier|fjord|arctic|kobuk|wrangell|denali|katmai|lake clark/.test(s)?'glacier':/sands|dunes|death valley|badlands|petrified|white|great basin/.test(s)?'desert':/saguaro|joshua|big bend|pinnacles/.test(s)?'cactus':/redwood|sequoia|kings|congaree/.test(s)?'tree':/everglades/.test(s)?'swamp':/islands|isle|biscayne|tortugas|samoa|virgin|acadia|voyageurs/.test(s)?'reef':/cuyahoga|new river|hot springs|indiana|shenandoah|smoky|mammoth/.test(s)?'forest':'mountain'; }
function badgeOwners(codes, name){ codes=codes.map(normCode); // small countries are stored as two letters in the UNESCO list
  // users with a trip to one of these countries naming this place
  const nn = bnorm(name), hit = p=>{ const q=bnorm(p); return q===nn || (q.length>=5 && (nn.includes(q) || q.includes(nn))); };
  return S.users.filter(u=>S.trips.some(t=>t.user===u.id && codes.includes(t.country) && (t.places||[]).some(hit)) || codes.some(c=>[...extraOf(c,'pl',u.id)].some(hit)));
}
const NP_WHC = {'Carlsbad Caverns':'Carlsbad Caverns National Park','Everglades':'Everglades National Park','Grand Canyon':'Grand Canyon National Park','Great Smoky Mountains':'Great Smoky Mountains National Park','Hawaiʻi Volcanoes':'Hawaii Volcanoes National Park','Mammoth Cave':'Mammoth Cave National Park','Mesa Verde':'Mesa Verde National Park','Olympic':'Olympic National Park','Redwood':'Redwood National and State Parks','Yellowstone':'Yellowstone National Park','Yosemite':'Yosemite National Park','Glacier':'Waterton Glacier International Peace Park','Glacier Bay':'Kluane / Wrangell-St. Elias / Glacier Bay / Tatshenshini-Alsek','Wrangell–St. Elias':'Kluane / Wrangell-St. Elias / Glacier Bay / Tatshenshini-Alsek'};
// One linked place per real place: a park that is also a UNESCO site (or a curated name and its official UNESCO name) shares one rating.
const CANON = {}; // code -> {name: canonicalName}
function canonMap(code){ if(CANON[code]) return CANON[code]; const m={}, link=(a,b)=>{ if(!a||!b||a===b) return; const ra=m[a]||a, rb=m[b]||b; if(ra===rb) return; Object.keys(m).forEach(k=>{ if(m[k]===rb) m[k]=ra; }); m[rb]=ra; m[a]=ra; m[b]=ra; };
  const ali=aliasOf(code); Object.keys(ali).forEach(off=>link(ali[off],off));
  const whc=whcOf(code), same=(a,b)=>{ const x=pnorm(a), y=pnorm(b); return x===y || (x.length>=5 && y.length>=5 && (x.includes(y)||y.includes(x))); };
  let pairs=[]; if(code==='USA') pairs=Object.entries(NP_WHC); else { const NP=(window.NAT_PARKS||{})[code]; if(NP) NP.list.forEach(p=>whc.filter(w=>same(p,w)).forEach(w=>pairs.push([p,w]))); }
  const cnt=k=>pairs.filter(x=>x[k]===undefined).length, bw={}, bp={}; pairs.forEach(([p,w])=>{ bw[w]=(bw[w]||0)+1; bp[p]=(bp[p]||0)+1; });
  pairs.filter(([p,w])=>bw[w]===1&&bp[p]===1).forEach(([p,w])=>link(p,w)); // one-to-one only: a UNESCO site spanning several parks stays separate
  (SITE_LINK[code]||[]).forEach(([a,w])=>link(a,w)); // one rating for both names
  return CANON[code]=m; }
// Dec 29 (Jeff): a place that is both a UNESCO site and a national park (or nature place) counts as both. [name in the parks list, official UNESCO name], one place each.
// A UNESCO site that spans several parks is never here: ticking it must not tick every park. Only the name that was tapped is saved; the other side is worked out, so the country score never counts it twice.
const SITE_LINK = {ARG:[['Iguazú','Iguazu National Park'],['Los Alerces','Los Alerces National Park'],['Los Glaciares','Los Glaciares National Park']],
  AUS:[['Kakadu','Kakadu National Park'],['Uluṟu-Kata Tjuṯa','Uluru-Kata Tjuta National Park']],
  BRA:[['Iguaçu','Iguaçu National Park'],['Lençóis Maranhenses','Lençóis Maranhenses National Park'],['Serra da Capivara','Serra da Capivara National Park'],['Cavernas do Peruaçu','Peruaçu River Canyon'],['Pantanal Matogrossense','Pantanal Conservation Area']],
  CAN:[['Gros Morne','Gros Morne National Park'],['Nahanni','Nahanni National Park'],['Wood Buffalo','Wood Buffalo National Park']], CHN:[['Wuyishan','Mount Wuyi']],
  ESP:[['Teide','Teide National Park'],['Doñana','Doñana National Park'],['Garajonay','Garajonay National Park']],
  FRA:[['La Réunion','Pitons, cirques and remparts of Reunion Island'],['Cévennes','The Causses and the Cévennes, Mediterranean agro-pastoral Cultural Landscape']],
  GBR:[['Lake District','The English Lake District']], HRV:[['Plitvice Lakes','Plitvice Lakes National Park']], MNE:[['Durmitor','Durmitor National Park']],
  IDN:[['Komodo','Komodo National Park'],['Lorentz','Lorentz National Park'],['Ujung Kulon','Ujung Kulon National Park']],
  IND:[['Great Himalayan','Great Himalayan National Park Conservation Area'],['Kaziranga','Kaziranga National Park'],['Keoladeo Ghana','Keoladeo National Park'],['Khangchendzonga','Khangchendzonga National Park'],['Manas','Manas Wildlife Sanctuary'],['Sundarbans','Sundarbans National Park']],
  ISL:[['Vatnajökull','Vatnajökull National Park - Dynamic Nature of Fire and Ice'],['Þingvellir','Þingvellir National Park']],
  ITA:[['Cinque Terre','Portovenere, Cinque Terre, and the Islands (Palmaria, Tino and Tinetto)'],['Cilento, Vallo di Diano e Alburni','Cilento and Vallo di Diano National Park with the Archeological Sites of Paestum and Velia, and the Certosa di Padula']],
  JPN:[['Ogasawara','Ogasawara Islands']], MEX:[['Palenque','Pre-Hispanic City and National Park of Palenque']], NZL:[['Tongariro','Tongariro National Park']],
  PER:[['Manu','Manú National Park'],['Huascarán','Huascarán National Park'],['Río Abiseo','Río Abiseo National Park']],
  TUR:[['Göreme','Göreme National Park and the Rock Sites of Cappadocia'],['Mount Nemrut','Nemrut Dağ'],['Boğazköy-Alacahöyük','Hattusha: the Hittite Capital'],['Ancient Troy','Archaeological Site of Troy']],
  ZAF:[['Mapungubwe','Mapungubwe Cultural Landscape']], CHL:[['Easter Island (Rapa Nui)','Rapa Nui National Park']], AND:[['Vall del Madriu-Perafita-Claror','Madriu-Perafita-Claror Valley']], LBY:[['Akakus Mountains (Tadrart Acacus)','Rock-Art Sites of Tadrart Acacus']], MUS:[['Le Morne Brabant','Le Morne Cultural Landscape']]};
const NP_MULTI = /Kluane|Waterton/; SITE_LINK.USA = Object.entries(NP_WHC).filter(([,w])=>!NP_MULTI.test(w));
// the same place's name in the other list ('' = none); a natural site listed under both groups keeps one name
const linkedName = (code, n) => { const l=(SITE_LINK[code]||[]).find(x=>x[0]===n||x[1]===n); return l ? (l[0]===n?l[1]:l[0]) : ''; };
const extraHas = (code, n, uid=ME) => extraOf(code,'np',uid).has(n) || extraOf(code,'nat',uid).has(n);
// ticked in the other list: true for a chip whose own name is not saved but whose twin is
function linkedOn(code, sel, n, uid=ME){ const o=linkedName(code,n); return extraHas(code,n,uid) || hasPlace(code,sel,n) || (!!o && (extraHas(code,o,uid) || hasPlace(code,sel,o))); }
// unticking removes the place under both names, wherever it was saved
function linkedOff(code, n, park){ const o=linkedName(code,n), a=aliasOf(code), rm=new Set([n,o,a[n],a[o]].filter(Boolean)), pm=new Set([...rm].filter(x=>!park||!isTerrPlace(code,x))); plOff(code,...pm); // park: a park can carry its territory's name (American Samoa); unticking it leaves the territory alone
  ['np','nat'].forEach(k=>{ const v=(S.extra||{})[code+'|'+k]; if(v&&v.some(x=>rm.has(x))) S.extra[code+'|'+k]=v.filter(x=>!rm.has(x)); });
  S.trips.forEach(t=>{ if(t.user===ME&&t.country===code&&(t.places||[]).some(x=>pm.has(x))) t.places=t.places.filter(x=>!pm.has(x)); }); }
// chips: the twin follows the chip just tapped; data-mir marks a tick that comes from the twin and is not saved itself
function mirrorChip(root, code, el){ const n=el.dataset.p||el.dataset.x, o=linkedName(code,n), on=el.classList.contains('on'); delete el.dataset.mir;
  root.querySelectorAll('.pcard').forEach(c=>{ if(c===el||c.closest('.pgrp[data-g="City"]')) return; const m=c.dataset.p||c.dataset.x; if(m!==n&&m!==o) return; if(on&&c.classList.contains('on')) return; c.classList.toggle('on',on); if(on) c.dataset.mir='1'; else delete c.dataset.mir; }); }
const canonOf = (code, n) => (canonMap(code)[n]) || n;
const canonGroup = (code, n) => { const m=canonMap(code), c=canonOf(code,n); return [c, ...Object.keys(m).filter(k=>m[k]===c&&k!==c)]; };
// Transboundary places: one real place across a border keeps ONE rating and counts as visited in every country it spans.
const XB_GROUPS=[[['ARG','Iguazú'],['ARG','Iguazu National Park'],['BRA','Iguaçu'],['BRA','Iguaçu National Park']]];
let XBM=null; function xbMap(){ if(XBM) return XBM; const m={}; (window.WHC||[]).forEach(r=>{ if(r[1]&&r[1].length>1) r[1].forEach(c=>m[normCode(c)+'|'+r[0]]='XB|'+r[0]); }); XB_GROUPS.forEach(g=>g.forEach(([c,n])=>m[c+'|'+n]='XB|'+g[0][1])); return XBM=m; }
const xbOf = (code, n) => { const m=xbMap(); return m[code+'|'+n] || m[code+'|'+canonOf(code,n)] || null; };
const xbMembers = k => Object.keys(xbMap()).filter(x=>XBM[x]===k).map(x=>{ const i=x.indexOf('|'); return [x.slice(0,i), x.slice(i+1)]; });
// A linked place is stored once under 'XB|name'. For lists and counts it goes under the country where I have it.
const xbHome = k => { const l=xbMembers(k); return l.find(([c,n])=>S.trips.some(t=>t.user===ME&&t.country===c&&(t.places||[]).includes(n))) || l.find(([c])=>S.trips.some(t=>t.user===ME&&t.country===c)) || l[0] || null; };
window.ATLAS_CANON = { of:canonOf, group:canonGroup, xb:xbOf, xbMembers, xbHome };
if(window.AtlasRate && AtlasRate.migrate) setTimeout(()=>{ AtlasRate.migrate(); }, 0);
// a park that is also a UNESCO site counts for both badges
function badgeEarned(uid){ const npSel = extraOf('USA','np',uid), np = new Set(), un = new Set();
  (window.US_NP_GEO||[]).forEach(r=>{ if(npSel.has(r[0]) || badgeOwners(['USA'],r[0]).some(u=>u.id===uid)) np.add(r[0]); });
  const ncSel = extraOf('WHC','nc',uid), xo = uid===ME ? S.extra||{} : (ALLU.find(u=>u.id===uid)||{}).extra||{};
  (window.WHC||[]).forEach(r=>{ if(r[1].length ? badgeOwners(r[1],r[0]).some(u=>u.id===uid) : ncSel.has(r[0])) un.add(r[0]); });
  Object.keys(SITE_LINK).forEach(c=>{ if(c!=='USA') SITE_LINK[c].forEach(([a,w])=>{ if(extraHas(c,a,uid) || extraHas(c,w,uid) || S.trips.some(t=>t.user===uid&&t.country===c&&(t.places||[]).includes(a)) || extraOf(c,'pl',uid).has(a)) un.add(w); }); }); // parks list ticks count as the UNESCO site too, in every country
  Object.keys(xo).forEach(k=>{ if(/^[A-Z]{3}\|nat$/.test(k)) { whcOf(k.slice(0,3)); (xo[k]||[]).forEach(n=>{ if(WHCN[n]) un.add(n); }); } });
  Object.entries(NP_WHC).forEach(([p,w])=>{ if(np.has(p)) un.add(w); });
  Object.entries(NP_WHC).forEach(([p,w])=>{ if(un.has(w) && !/Kluane|Waterton/.test(w)) np.add(p); });
  return {np, un}; }
let badgeCty = '', badgeSort = 'earned', badgeQ = '', badgeOpen = new Set();
// Country fit: every polygon ≥25% of the largest (cos-lat area), so NZ = North+South, Fiji = both main islands, USA = lower 48; unwraps across the antimeridian.
function mainBounds(g){ const ps=g.type==='Polygon'?[g.coordinates]:g.coordinates, A=r=>{ let s=0; for(let i=0,j=r.length-1;i<r.length;j=i++) s+=(r[j][0]-r[i][0])*(r[j][1]+r[i][1]); const lat=r.reduce((t,q)=>t+q[1],0)/r.length; return Math.abs(s/2)*Math.cos(lat*Math.PI/180); };
  const ar=ps.map(p=>A(p[0])), mx=Math.max(...ar), keep=ps.filter((p,i)=>ar[i]>=mx*.25), pts=keep.flatMap(p=>p[0]);
  let xs=pts.map(q=>q[0]); const ys=pts.map(q=>q[1]); if(Math.max(...xs)-Math.min(...xs)>180) xs=xs.map(x=>x<0?x+360:x);
  return [[Math.min(...xs),Math.min(...ys)],[Math.max(...xs),Math.max(...ys)]]; }
function badgeFocus(){ if(!G || !G.fitBounds) return; const pad = innerWidth>=900 ? {top:90,bottom:90,left:40,right:500} : {top:70,bottom:90,left:12,right:12};
  if(badgeTab==='np') return G.fitBounds([[-124.8,24.4],[-66.9,49.4]], {padding:pad, duration:900});
  const f = badgeCty && BYCODE[badgeCty];
  if(f){ return G.fitBounds(mainBounds(f.geometry), {padding:pad, duration:900, maxZoom:6}); }
  G.fitBounds([[-170,-50],[180,72]], {padding:pad, duration:900}); }
function toggleBadge(x){ if(RO()) return; const on = !x.me; setBadge(x, on); const sv=[[document.scrollingElement,document.scrollingElement.scrollTop],...[...document.querySelectorAll('#sheet,#sheet *,.sheet,.sheet *')].filter(e=>e.scrollTop>0).map(e=>[e.id||e.className,e.scrollTop])]; const rs=()=>{ document.scrollingElement.scrollTop=sv[0][1]; sv.slice(1).forEach(([k,t])=>{ const e=document.getElementById(k)||document.getElementsByClassName(k)[0]; if(e) e.scrollTop=t; }); }; showBadges(true); rs(); requestAnimationFrame(rs); setTimeout(rs,60); }
function setBadge(x, on){ if(RO()) return; x={...x, codes:(x.codes||[]).map(normCode)};
  if(x.cat && !x.codes.length){ S.extra=S.extra||{}; const set=extraOf('WHC','nc'); on?set.add(x.n):set.delete(x.n); S.extra['WHC|nc']=[...set]; save(); refresh(); return; }
  if(!x.cat){ S.extra=S.extra||{}; const set=extraOf('USA','np'); on?set.add(x.n):set.delete(x.n); S.extra['USA|np']=[...set]; }
  if(x.cat || !on){ const code = x.codes[0], nn=bnorm(x.n), names=[x.n, ...(x.cat?[]:[NP_WHC[x.n]||''])].filter(Boolean).map(bnorm);
    if(on && tapPlace(code,x.n)){} else if(on){ const ts=S.trips.filter(t=>t.user===ME&&t.country===code).sort((a,b)=>b.start.localeCompare(a.start)); if(ts.length) ts[0].places=[...(ts[0].places||[]),x.n]; else S.trips.push({id:'p'+Date.now(),user:ME,country:code,start:new Date().toISOString().slice(0,10),weeks:1,places:[x.n]}); }
    else S.trips.filter(t=>t.user===ME&&x.codes.includes(t.country)).forEach(t=>t.places=(t.places||[]).filter(p=>{ const q=bnorm(p); if(!x.cat&&isTerrPlace(t.country,p)) return true; return !names.some(n=>q===n||(q.length>=5&&(n.includes(q)||q.includes(n)))); }));
    if(!on && x.cat){ const p=Object.keys(NP_WHC).find(k=>NP_WHC[k]===x.n); if(p){ const set=extraOf('USA','np'); set.delete(p); S.extra['USA|np']=[...set]; } } }
  if(!on) x.codes.forEach(c=>linkedOff(normCode(c), x.n, !x.cat));
  save(); refresh(); if(on){ if(!x.cat) rateNew('USA', x.n, 'np'); else if(x.codes.length) rateNew(x.codes[0], x.n); } }
const ST_FULL = {AK:'Alaska',AZ:'Arizona',AR:'Arkansas',GA:'Georgia',CA:'California',CO:'Colorado',FL:'Florida',HI:'Hawaii',ID:'Idaho',IN:'Indiana',KY:'Kentucky',ME:'Maine',MI:'Michigan',MN:'Minnesota',MO:'Missouri',MT:'Montana',NV:'Nevada',NM:'New Mexico',NC:'North Carolina',ND:'North Dakota',OH:'Ohio',OR:'Oregon',SC:'South Carolina',SD:'South Dakota',TN:'Tennessee',TX:'Texas',UT:'Utah',VA:'Virginia',WA:'Washington',WV:'West Virginia',WY:'Wyoming'};
const stFull = s => (s||'').split(' · ').map(x=>ST_FULL[x]||x).join(' · ');
function showBadges(keep){
  const un = (window.WHC||[]).map(r=>({n:r[0], codes:r[1], lat:r[2], lon:r[3], cat:r[4], ico:placeBadge(r[0],r[5]), where:whereOf(r[1],r[6])}));
  const np = (window.US_NP_GEO||[]).map((r,i)=>({n:r[0], codes:['USA'], lat:r[2], lon:r[3], ico:npIcon(r[0]), where:stFull(NP_ST[i])}));
  const E = badgeEarned(ME);
  un.forEach(x=>{ x.who=badgeOwners(x.codes,x.n); x.me=E.un.has(x.n); }); np.forEach(x=>{ x.who=badgeOwners(x.codes,x.n); x.me=E.np.has(x.n); x.pk=1; });
  const catL = {C:'Cultural',N:'Natural',M:'Mixed'}, ro = RO();
  const tok = (x,i) => `<button type="button" class="badge${x.me?' on':''}${x.pk?' pk':''}" data-i="${i}"${ro?' disabled':''} title="${ro?'':x.me?'Tap to unmark':'Tap to mark visited'}"><img class="bico" src="${esc(badgeSrc(x.ico))}" alt="" loading="lazy" width="56" height="56"><b>${esc(x.n)}</b><small>${esc(x.where)}${x.cat?' · '+catL[x.cat]:''}</small>${(()=>{ const w=x.who.filter(u=>u.id!==ME); if(x.me||!w.length) return '<div class="bwho"></div>'; return `<div class="bwho stack">${w.slice(0,4).map(u=>`<span class="av" title="${esc(dn(u))}" style="background:${avBg(u)}">${avIn(u)}</span>`).join('')}${w.length>4?`<span class="av bmore2">+${w.length-4}</span>`:''}</div>`; })()}${x.me?'<span class="bchk">✓</span>':'<span class="bchk off" aria-hidden="true"></span>'}</button>`;
  const LIM = 120;
  let list = badgeTab==='np' ? np : un;
  if(badgeTab==='un' && badgeCty) list = list.filter(x=>x.codes.map(normCode).includes(badgeCty));
  const qn = bnorm(badgeQ||''); if(badgeTab==='np' && qn) list = list.filter(x=>bnorm(x.n).startsWith(qn) || bnorm(ptxt(x.n)).startsWith(qn));
  if(badgeTab==='un' && qn){ const cs=new Set(countryFind(badgeQ,[...new Set(un.flatMap(x=>x.codes.map(normCode)))],c=>[c,cname(c)])); list = list.filter(x=>bnorm(x.n).startsWith(qn) || x.codes.some(c=>cs.has(normCode(c)))); }
  const grp = true, ckey = x => x.codes.length ? cname(normCode(x.codes[0])) : (x.where||x.n).replace(/\s*\(.*$/,'');
  const visK = new Set(un.filter(x=>x.me).map(ckey));
  const srt = grp ? [...list].sort((a,b)=>ckey(a).localeCompare(ckey(b)) || (badgeSort==='az'?0:(b.me-a.me)) || a.n.localeCompare(b.n)) : badgeSort==='az' ? [...list].sort((a,b)=>a.n.localeCompare(b.n)) : badgeSort==='country' ? [...list].sort((a,b)=>(a.where||'').localeCompare(b.where||'')||a.n.localeCompare(b.n)) : [...list.filter(x=>x.me), ...list.filter(x=>!x.me)];
  const lkey = x => { const c=(x.n||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/^(The)\s+/i,'')[0]||'#'; return /[a-z]/i.test(c)?c.toUpperCase():'#'; }, byN=(a,b)=>a.n.localeCompare(b.n), show = [...list.filter(x=>x.me).sort(byN), ...list.filter(x=>!x.me).sort((a,b)=>lkey(a).localeCompare(lkey(b))||byN(a,b))], got = list.filter(x=>x.me).length;
  const ctys = [...new Set(un.flatMap(x=>x.codes.map(normCode)))].map(c=>[c, cname(c)]).sort((a,b)=>a[1].localeCompare(b[1]));
  const bsx=(k,t,n,inner,can)=>{ const c=can&&badgeOpen.has(k); return can?`<button type="button" class="bsec bsect${c?'':' open'}" data-x="${k}" aria-expanded="${!c}"><span>${t} <em>${n}</em></span><span class="bsecchev">›</span></button>${c?'':inner}`:`<h4 class="bsec">${t} <em>${n}</em></h4>${inner}`; };
  const npGot = np.filter(x=>x.me).length, unGot = un.filter(x=>x.me).length;
  openSheet(`<h2>Badge collection</h2><div class="sub">Collect a badge for every UNESCO World Heritage site and US National Park you visit.${ro?'':' Tap a badge to mark it visited.'} Parks that are also UNESCO sites count for both.</div>
   <h3 class="lbgh lbtop bsel"><button type="button" class="gpill" id="bTab" aria-haspopup="listbox" aria-expanded="false"><span>${badgeTab==='np'?ico('tree',16,2.2)+' US National Parks':ico('temple',16,2.2)+' UNESCO'}</span><em class="bsn">${badgeTab==='np'?npGot+' / '+np.length:unGot+' / '+un.length}</em><svg class="gcar" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg></button>${(()=>{ const k=badgeTab==='np'?'np':'un', all=S.users.map(u=>badgeEarned(u.id)[k].size), me=badgeTab==='np'?npGot:unGot, pc=Math.ceil(100*(1+all.filter(n=>n>me).length)/all.length); return (me&&pc<=25?`<span class="bcpct">${ico('crown',12,2.4)}Top ${pc}%</span>`:''); })()}</h3><div class="gsw" id="bTabSw" role="listbox" hidden>${[['un',ico('temple',16,2.2)+' UNESCO',unGot+' / '+un.length],['np',ico('tree',16,2.2)+' US National Parks',npGot+' / '+np.length]].map(([k,l,c])=>`<button type="button" role="option" data-b="${k}" class="${badgeTab===k?'on':''}"><span>${l}</span><em class="bsn">${c}</em>${badgeTab===k?'<b>✓</b>':''}</button>`).join('')}</div>
   
   <div class="pgroup"><div class="bbar${badgeTab==='np'?' np':''}"><i style="width:${list.length?got/list.length*100:0}%"></i></div><div class="bsearch"><span class="bsi">${ico('search',16,2.2)}</span><input id="bQ" type="search" placeholder="${badgeTab==='np'?'Search parks':'Search sites or countries'}" value="${esc(badgeQ)}" autocomplete="off" aria-label="${badgeTab==='np'?'Search US National Parks':'Search UNESCO sites or countries'}">${badgeCty&&badgeTab==='un'?`<button class="bcty" id="bCtyX">${flagImg(badgeCty,16)} ${esc(cname(badgeCty))} ✕</button>`:''}</div>${(()=>{ const auto = !!qn || !!badgeCty, nm = badgeTab==='np'?'parks':'sites', vis=show.filter(x=>x.me), unx=show.filter(x=>!x.me); if(!show.length) return `<div class="sub" style="padding:16px 0">No ${nm} match.</div>`; const azb=(arr,pre,def,ap,O)=>{ const KF=O?O.key:ckey, NF=O?O.name:(k=>k), cks=[...new Set(arr.map(KF))].sort((p,q)=>NF(p).localeCompare(NF(q))), L=[...new Set(cks.map(k=>lkey({n:NF(k)})))], seenL=new Set(); let h=L.length>1?`<div class="baz" data-p="${ap}">${L.map(l=>`<a data-l="${l}">${l}</a>`).join('')}</div>`:''; cks.forEach(k=>{ const g=arr.filter(x=>KF(x)===k).sort(byN), o=auto||(def?!badgeOpen.has(pre+k):badgeOpen.has(pre+k)), c=g[0].codes.length?normCode(g[0].codes[0]):'', l=lkey({n:NF(k)}), aid=seenL.has(l)?'':(seenL.add(l),` id="${ap}-${l}"`); h+=`<button type="button" class="bchead${o?' open':''}"${aid} data-k="${esc(pre+k)}">${O?O.icon(k):c?flagImg(c,20):`<span class="bnoflag">${symSvg('UNESCO',14)}</span>`}<b>${esc(NF(k))}</b><em>${g.length}</em><span class="bchev">›</span></button><div class="bgrid"${o?'':' hidden'}>${o?g.map(x=>tok(x,show.indexOf(x))).join(''):''}</div>`; }); return h; }; if(badgeTab==='np'){ const sk=x=>{ const st=NP_ST[np.indexOf(x)]||''; return st.split(' · ')[0]; }, sn=k=>ST_FULL[k]||k, sf=k=>{ const a=k==='American Samoa'?'as':k==='US Virgin Islands'?'vi':'us-'+k.toLowerCase(); return `<img class="bstf" src="https://flagcdn.com/w80/${a}.png" alt="" width="18" height="18" loading="lazy">`; }; const PO={key:sk,name:sn,icon:sf}; return bsx('~XE','Explored',vis.length,vis.length?azb(vis,'~SE',false,'bE',PO):`<div class="sub">No ${nm} explored yet.</div>`,vis.length>0)+bsx('~XU','To be explored',unx.length,unx.length?azb(unx,'~SU',false,'bL',PO):'',unx.length>0); }  return bsx('~XE','Explored',vis.length,vis.length?azb(vis,'~CE',false,'bE'):`<div class="sub">No ${nm} explored yet.</div>`,vis.length>0)+bsx('~XU','All unexplored',unx.length,unx.length?azb(unx,'~C',false,'bL'):'',unx.length>0); })()}</div>`, 'full');
  if(SITES!==(badgeTab==='np'?'parks':'unesco')){ SITEALL=true; setSites(badgeTab==='np'?'parks':'unesco'); } else setSites(SITES);
  if(!keep) badgeFocus();
  document.querySelectorAll('.bgrid .badge').forEach(b=>b.onclick=()=>toggleBadge(show[+b.dataset.i]));
  { const tp=$('#bTab'), tw=$('#bTabSw'); if(tp&&tw){ tp.onclick=e=>{ e.stopPropagation(); tw.hidden=!tw.hidden; tp.setAttribute('aria-expanded',!tw.hidden); if(!tw.hidden) setTimeout(()=>document.addEventListener('click',function c(ev){ if(!tw.contains(ev.target)){ tw.hidden=true; tp.setAttribute('aria-expanded',false); } document.removeEventListener('click',c); }),0); }; tw.querySelectorAll('button').forEach(b=>b.onclick=()=>{ tw.hidden=true; if(b.dataset.b!==badgeTab){ badgeTab=b.dataset.b; badgeMore=0; badgeQ=''; showBadges(); } }); } }
  const bq=$('#bQ'); let bqt; if(bq){ if(showBadges.qf){ bq.focus(); bq.setSelectionRange(bq.value.length,bq.value.length); showBadges.qf=false; } bq.oninput=()=>{ clearTimeout(bqt); bqt=setTimeout(()=>{ badgeQ=bq.value; badgeMore=0; showBadges.qf=true; showBadges(true); }, 220); }; }
  const bx=$('#bCtyX'); if(bx) bx.onclick=()=>{ badgeCty=''; badgeMore=0; showBadges(); };
  document.querySelectorAll('.bchead').forEach(b=>b.onclick=()=>{ const k=b.dataset.k; if(qn||badgeCty) return; badgeOpen.has(k)?badgeOpen.delete(k):badgeOpen.add(k); const st=$('#sheet')?$('#sheet').scrollTop:0; showBadges(true); if($('#sheet')) $('#sheet').scrollTop=st; });
  document.querySelectorAll('.bsect').forEach(b=>b.onclick=()=>{ const k=b.dataset.x; badgeOpen.has(k)?badgeOpen.delete(k):badgeOpen.add(k); const st=$('#sheet')?$('#sheet').scrollTop:0; showBadges(true); if($('#sheet')) $('#sheet').scrollTop=st; });
  document.querySelectorAll('.baz a').forEach(a=>a.onclick=()=>{ const z=a.parentNode, t=document.getElementById(z.dataset.p+'-'+a.dataset.l), sh=$('#sheet'); if(t&&sh){ sh.scrollTop += t.getBoundingClientRect().top - sh.getBoundingClientRect().top - (z?z.offsetHeight:0) - 8; } });
  const bs=$('#bSort'); if(bs) bs.onchange=()=>{ badgeSort=bs.value; badgeMore=0; showBadges(true); };
  const m=$('#bMore'); if(m) m.onclick=()=>{ const st=$('#sheet')?$('#sheet').scrollTop:0; badgeMore++; showBadges(true); if($('#sheet')) $('#sheet').scrollTop=st; };
}
// Email shown for a signed-in person is the one on their account, never a leftover local value
const acctEmail = () => window.ATLAS_REAL ? (window.ATLAS_EMAIL()||'') : (localStorage.getItem('pp_email')||'traveler@example.com');
const acctSay = (sel,r) => { const m=$(sel); if(!m) return; m.className='acmsg'+(r.err?' bad':r.ok?' good':''); m.innerHTML=[r.ok,r.err,r.info].filter(Boolean).map(x=>`<div>${esc(x)}</div>`).join(''); if(m.scrollIntoView) m.scrollIntoView({block:'nearest'}); };
function showEditProfile(){
  const u=user(ME), un=localStorage.getItem('pp_user')||'', em=acctEmail(), taken={}; ALLU.filter(x=>x.id!==ME).forEach(x=>taken[x.color.toLowerCase()]=x.name);
  openSheet(`<div class="pfx"><div class="pfhd"><h2>Profile</h2><a class="pfset" href="#/settings">${ico('gear',16,2.2)} Settings</a></div><div class="sub">How friends see you on Atlas.</div>
   <div class="pfav"><div class="av" style="background:${avBg(u)}">${avIn(u,0)}</div></div>
   <label for="pfName">Name</label><input class="pfin" id="pfName" value="${esc(u.name)}" autocomplete="name" maxlength="40">
   <label for="pfUser">Username</label><input class="pfin" id="pfUser" value="${esc(un)}" autocomplete="username">
   <label for="pfEmail">Email</label><input class="pfin" id="pfEmail" type="email" value="${esc(em)}" autocomplete="email">
   <label>Profile picture</label><div class="avpick"><button class="avo${avOf(u)?'':' on'}" data-a=""><span class="av" style="background:${u.color}">${esc(u.name[0])}</span></button>${AVATARS.map(k=>`<button class="avo${avOf(u)===k?' on':''}" data-a="${k}"><img src="${avSrc(k)}" style="background:#eef0f3" alt="${k}"></button>`).join('')}${AVICONS.map(k=>`<button class="avo${avOf(u)===k?' on':''}" data-a="${k}"><img src="${avSrc(k)}" style="background:#eef0f3" alt="${k}"></button>`).join('')}</div>
   <label>Your color</label><div class="swatches">${PALETTE.map(c=>{ const t=taken[c.toLowerCase()]; return `<button class="sw${u.color.toLowerCase()===c?' on':''}${t?' taken':''}" data-c="${c}" style="--c:${LT(c)}" ${t?`disabled title="Taken by ${esc(t)}" aria-label="${c}, taken by ${esc(t)}"`:`aria-label="${c}"`}>${t?`<span>${esc(t[0])}</span>`:''}</button>`; }).join('')}</div>
   <div class="acmsg" id="pfMsg" role="status"></div><button class="btn" id="pfSave">Save changes</button></div>`,'full');
  const keep=()=>{ const st=$('#sheet')?$('#sheet').scrollTop:0; showEditProfile(); if($('#sheet')) $('#sheet').scrollTop=st; };
  $('#pfSave').onclick=async()=>{ const nm=$('#pfName').value.trim(), em=$('#pfEmail').value.trim(), b=$('#pfSave'); if(b.disabled) return; if(nm) user(ME).name=nm; localStorage.setItem('pp_user',$('#pfUser').value.trim());
    if(!window.ATLAS_REAL) localStorage.setItem('pp_email',em); save(); refresh();
    if(window.ATLAS_REAL && em.toLowerCase()!==acctEmail().toLowerCase()){ b.disabled=true; acctSay('#pfMsg',{info:'Saving…'}); const r=await window.ATLAS_ACCOUNT({email:em}); if(b.isConnected){ b.disabled=false; if(!r.err) $('#pfEmail').value=acctEmail(); acctSay('#pfMsg',r); } return; }
    keep(); toast('Profile updated'); };
  document.querySelectorAll('.avo').forEach(b=>b.onclick=()=>{ b.dataset.a?localStorage.setItem('atlas.avatar',b.dataset.a):localStorage.removeItem('atlas.avatar'); preAv(); refresh(); keep(); });
  document.querySelectorAll('.sw:not([disabled])').forEach(b=>b.onclick=()=>{ user(ME).color=b.dataset.c; document.documentElement.style.setProperty('--jeff', LT(b.dataset.c)); save(); refresh(); keep(); });
}
function showSettings(){
  const me=user(ME), un=localStorage.getItem('pp_user')||'', em=acctEmail();
  openSheet(`<h2>Settings</h2>
   <h3 class="lbl">Ratings</h3><label for="setRate">Ask me to rate</label><select id="setRate"><option value="each"${rateMode()==='each'?' selected':''}>After each place I log</option><option value="daily"${rateMode()==='daily'?' selected':''}>Once a day</option></select>
   <h3 class="lbl">Notifications</h3><div class="ntogs">${window.ATLAS_REAL&&window.ATLAS_PUSH?ATLAS_PUSH.card():''}${[['group','Group messages','New messages in your group chats'],['friends','Friends logging travels','One summary a day of what friends added'],['rate','Places to rank and rate','A reminder at most once a week']].map(([k,l,d])=>`<label class="ntog"><span><b>${l}</b><small>${d}</small></span><input type="checkbox" data-n="${k}"${localStorage.getItem('pp_notif_'+k)==='0'?'':' checked'}><i aria-hidden="true"></i></label>`).join('')}</div>
   <h3 class="lbl">Account</h3><label for="setUser">Username</label><input id="setUser" value="${esc(un)}" autocomplete="username">
   <label for="setEmail">Email</label><input id="setEmail" type="email" value="${esc(em)}" autocomplete="email">
   <label for="setPw">Password</label><input id="setPw" type="password" placeholder="New password" autocomplete="new-password"><button type="button" class="linkbtn" id="setForgot" style="background:none;border:0;padding:4px 0;color:var(--jeff,inherit);text-decoration:underline;font:inherit;font-size:13px;cursor:pointer">Forgot password?</button>
   <div class="acmsg" id="setMsg" role="status"></div><button class="btn" id="setSave">Save changes</button>${window.ATLAS_REAL?'<button class="btn ghost" id="setOut">Sign out</button>':''}
   <h3 class="lbl">Privacy and data</h3><div class="mlist"><a class="mitem" href="#/privacy"><span class="mic">${ico('lock',18,2.2)}</span><span class="mtx2"><b>Privacy</b><small>What’s stored and who can see it</small></span>${ico('chev',16,2.4)}</a>${window.ATLAS_REAL?`<a class="mitem" href="#/deleteaccount"><span class="mic">${ico('trash',18,2.2)}</span><span class="mtx2"><b>Delete account</b><small>Remove your account and all your data</small></span>${ico('chev',16,2.4)}</a>`:''}</div>
   <button class="btn ghost" id="setBack">‹ Back to profile</button>`,'full');
  $('#setBack').onclick=()=>{ location.hash='#/editprofile'; };
  $('#setSave').onclick=async()=>{ const un2=$('#setUser').value.trim(), em2=$('#setEmail').value.trim(), pw=$('#setPw').value, b=$('#setSave'); if(b.disabled) return; localStorage.setItem('pp_user',un2);
    if(!window.ATLAS_REAL){ localStorage.setItem('pp_email',em2); $('#setPw').value=''; toast('Account updated'); return; }
    const ch={}; if(pw) ch.password=pw; if(em2.toLowerCase()!==acctEmail().toLowerCase()) ch.email=em2;
    if(!ch.password&&!('email' in ch)){ acctSay('#setMsg',{ok:'Changes saved.'}); return; }
    b.disabled=true; b.textContent='Saving…'; acctSay('#setMsg',{}); const r=await window.ATLAS_ACCOUNT(ch); if(!b.isConnected) return; b.disabled=false; b.textContent='Save changes';
    if(r.pwOk) $('#setPw').value=''; if(r.emOk) $('#setEmail').value=acctEmail(); acctSay('#setMsg',r); };
  $('#setForgot').onclick=()=>{ const e=$('#setEmail').value.trim(); window.ATLAS_RESET(e==='traveler@example.com'?'':e); };
  $('#setRate').onchange=e=>{ localStorage.setItem(RMK,e.target.value); toast(e.target.value==='daily'?'You will be asked once a day':'You will be asked after each place'); rateBadge(); };
  document.querySelectorAll('.ntog input').forEach(c=>c.onchange=()=>{ localStorage.setItem('pp_notif_'+c.dataset.n, c.checked?'1':'0'); toast(c.checked?'Notifications on':'Notifications off'); if(window.ATLAS_PUSH){ ATLAS_PUSH.count(); if(c.checked) ATLAS_PUSH.asked(); } }); if(window.ATLAS_PUSH) ATLAS_PUSH.draw();
  if($('#setOut')) $('#setOut').onclick=()=>window.ATLAS_SIGNOUT();
}
// Feedback: the database takes the message for the signed-in person only, with its own length and rate limits. A failed send keeps the text.
function showFeedback(){ if(!window.ATLAS_REAL){ location.replace('#/'); return; }
  openSheet(`<h2>Feedback</h2><div class="sub" style="margin-bottom:14px">Your message goes straight to the person who runs Atlas.</div><div id="fbBox"></div>`,'full'); feedbackForm(); }
function feedbackForm(){ const MAX=1000, b=$('#fbBox'); b.innerHTML=`<form class="fbf" novalidate><label for="fbMsg">What’s working, and what isn’t?</label><textarea id="fbMsg" rows="4" maxlength="${MAX}" placeholder="Tell us in a few words"></textarea>
   <div class="fbrow"><span class="fberr" id="fbErr" role="alert"></span><span class="fbn" id="fbN">0/${MAX}</span></div><button class="btn" id="fbSend" type="submit" disabled>Send feedback</button></form>`;
  const t=$('#fbMsg'), go=$('#fbSend'), er=$('#fbErr'); let busy=false;
  t.oninput=()=>{ er.textContent=''; $('#fbN').textContent=t.value.length+'/'+MAX; go.disabled=busy||!t.value.trim(); };
  b.querySelector('form').onsubmit=async e=>{ e.preventDefault(); const m=t.value.trim(); if(busy||!m) return; busy=true; go.disabled=true; go.textContent='Sending…'; er.textContent='';
    const bad=await window.ATLAS_FEEDBACK(m); if(!b.isConnected) return; busy=false;
    if(bad){ go.disabled=false; go.textContent='Send feedback'; er.textContent=bad; return; }
    b.innerHTML=`<div class="card fbok" role="status" tabindex="-1"><b>Thanks, we got it!</b><div class="sub">It helps make Atlas better.</div><button type="button" class="linkbtn" id="fbMore">Send another</button></div>`; b.firstChild.focus({preventScroll:true}); $('#fbMore').onclick=()=>{ feedbackForm(); $('#fbMsg').focus(); }; }; }
// Privacy: the same text as privacy.html, which also works signed out
async function showPrivacy(){ openSheet('<div class="sub">Loading…</div>','full'); let d=null; try{ const r=await fetch('privacy.html',{cache:'no-cache'}); if(r.ok) d=new DOMParser().parseFromString(await r.text(),'text/html'); }catch(e){}
  if(location.hash!=='#/privacy') return; const m=d&&d.getElementById('pv'); openSheet(m?'<style>'+d.getElementById('pvcss').textContent+'</style><div class="pv">'+m.innerHTML+'</div>':'<h2>Privacy</h2><div class="sub">Could not load this page. Check your connection, then try again.</div>','full'); }
function showDeleteAccount(){ if(!window.ATLAS_REAL){ location.replace('#/settings'); return; }
  openSheet(`<h2>Delete account</h2><p class="dela">This permanently deletes <b>${esc(window.ATLAS_EMAIL()||'your account')}</b> and everything saved in it. It can’t be undone.</p>
   <div class="card delc"><b>What gets deleted</b><ul><li>Your sign in and profile</li><li>Your trips, places, wish list, and ratings</li><li>Your place in any group, and the map your group sees</li><li>Your group chat messages and reactions</li><li>Any feedback you’ve sent</li></ul></div>
   <p class="dela">Your friends keep their own maps, and your group stays open for them.</p>
   <form id="delF" novalidate><label for="delT">Type DELETE to confirm</label><input id="delT" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" maxlength="12"><div class="fberr" id="delE" role="alert"></div>
   <button class="btn delb" id="delGo" type="submit" disabled>Delete my account</button><button class="btn ghost" id="delNo" type="button">Keep my account</button></form>`,'full');
  const t=$('#delT'), go=$('#delGo'), no=$('#delNo'), er=$('#delE'), ok=()=>t.value.trim().toUpperCase()==='DELETE'; let busy=false;
  t.oninput=()=>{ er.textContent=''; go.disabled=busy||!ok(); }; no.onclick=()=>goBack();
  $('#delF').onsubmit=async e=>{ e.preventDefault(); if(busy||!ok()) return; busy=true; go.disabled=no.disabled=t.disabled=true; go.textContent='Deleting…';
    const bad=await window.ATLAS_DELETE(); if(!bad) return; // done: the page is reloading, signed out
    busy=false; go.disabled=no.disabled=t.disabled=false; go.textContent='Delete my account'; er.textContent=bad; }; }
function openMenu(){ $('#menu').classList.remove('hidden'); $('#menuBg').classList.remove('hidden'); drawMenu(); window.CHAT_COUNT&&CHAT_COUNT(); if(window.ATLAS_PUSH) ATLAS_PUSH.count(); }
function closeMenu(){ $('#menu').classList.add('hidden'); $('#menuBg').classList.add('hidden'); }
function drawMenu(){
  const mb = $('#menuBody');
  const cur = (x=>x==='settings'?'editprofile':x==='chat'&&window.ATLAS_REAL?'chats':x)(location.hash.split('/')[1]||'');
  const it = (h,ic,l,sm) => `<a class="mitem${cur===h.split('/')[1]?' on':''}" href="${h}"><span class="mic">${ic}</span><span class="mtx2"><b>${l}</b>${sm?`<small>${sm}</small>`:''}</span>${ico('chev',16,2.4)}</a>`;
  const ch=window.CHAT_HREF&&window.CHAT_HREF();
  mb.innerHTML = `${ch?`<div class="mlist mfg">${it(ch,ico('chat',18,2.2),'Chat <i class="cun" data-cun="*" hidden></i>','Message your friend groups')}</div>`:''}${window.ATLAS_REAL&&window.ATLAS_PUSH?`<div class="mlist mfg">${it('#/whatsnew',ico('chat',18,2.2),'What’s new <i class="cun nunm" hidden></i>','Chats and friends’ travels')}</div>`:''}<h3 class="mlbl">You</h3><div class="mlist">${it('#/editprofile',ico('user',18,2.2),'Profile','Picture, name, settings')}${it('#/recap',ico('cal',18,2.2),'Year recap','Shareable card of your year')}${it('#/lived',ico('house',18,2.2),'Places I lived',pl(livedList().length,'place'))}${it('#/wishlist',ico('star',18,2.2),'Wish list',pl(WISH.filter(c=>BYCODE[c]).length+(()=>{ try{ return (JSON.parse(localStorage.getItem('atlas.wishp'))||[]).length; }catch(e){ return 0; } })(),'place'))}</div>
   <div class="mlist mfg">${it('#/groups',ico('user',18,2.2),'Friend groups',noGrp()?'Create or join one':pl(GRPS.length,'group'))}</div>${window.ATLAS_REAL?`<h3 class="mlbl">Feedback</h3><div class="mlist">${it('#/feedback',ico('chat',18,2.2),'Send feedback','Share ideas or problems')}</div>`:''}`;
}
$('#menuBtn').onclick = openMenu; $('#menuClose').onclick = closeMenu; $('#menuBg').onclick = closeMenu;
$('#menu').addEventListener('click', e=>{ if(e.target.closest('a')) closeMenu(); });

terrBase();
// ---------- boot ----------
document.documentElement.style.setProperty('--jeff', LT(user(ME).color));
fetch('assets/countries50m.json?v=3').then(r=>r.json()).then(d=>{
  const polys = g => g.type==='Polygon' ? [g.coordinates] : g.coordinates;
  d.features.forEach(f=>{ const g=f.geometry; if(!g) return; if(g.type==='Polygon') g.coordinates=g.coordinates.slice(0,1); else if(g.type==='MultiPolygon') g.coordinates=g.coordinates.map(p=>p.slice(0,1)); }); // drop interior rings: small lakes are holes; only the 29 major lakes draw as water
  { const A=d.features.find(f=>codeOf(f)==='ATA'); if(A&&A.geometry.type==='MultiPolygon') A.geometry.coordinates=A.geometry.coordinates.map(p=>{ const r=p[0]; if(!r.some(q=>q[1]<-89)) return p; // r122: clean strip: coast west->east, lon -180..180, closed along -85 with corner points only
    const k=r.findIndex(q=>q[0]===180&&q[1]>-89); const o=r.slice(k+1).concat(r.slice(0,k+1)).filter(q=>q[1]>-89&&Math.abs(q[0])<180); // no extra vertices on the -85 edge: collinear points there broke MapLibre's fill (white wedge)
    const y0=(o[0][1]+o[o.length-1][1])/2, L=-85, n=[[-180,y0],...o,[180,y0],[180,L],[-180,L],[-180,y0]]; return [n]; }); }
  FEATURES = d.features.slice(); if(!PLACES.ATA) PLACES.ATA={size:'large',city:[],site:[],nature:[]}; FEATURES.forEach(f=>BYCODE[codeOf(f)]=f);
  FEATURES = FEATURES.filter(f=>{ const s=TERR_OF[codeOf(f)]; if(!s||!BYCODE[s]) return true; const t=BYCODE[s]; TERRF.push({type:'Feature', properties:{code:s, tname:f.properties.NAME_LONG||f.properties.NAME, ta2:(f.properties.ISO_A2||'').toLowerCase()}, geometry:f.geometry, _src:codeOf(f)}); delete BYCODE[codeOf(f)]; return false; });
  const TSPLIT = [['FRA','French Guiana','gf',-55,-51,1,6],['FRA','Réunion','re',55,56,-22,-20],['FRA','Martinique','mq',-61.3,-60.7,14.3,15],['FRA','Guadeloupe','gp',-62,-61,15.8,16.6],['FRA','Mayotte','yt',44.9,45.4,-13.1,-12.6],['NOR','Svalbard','sj',10,34,74,81],['NOR','Jan Mayen','sj',-10,-7,70.5,71.5],['NLD','Caribbean Netherlands','bq',-69,-62.5,11.9,17.8]];
  TSPLIT.forEach(([o,n,a,x0,x1,y0,y1])=>{ const f=BYCODE[o]; if(!f) return; const ps=polys(f.geometry).filter(p=>p[0].every(([x,y])=>x>=x0&&x<=x1&&y>=y0&&y<=y1)); if(ps.length) TERRF.push({type:'Feature', properties:{code:o, tname:n, ta2:a}, geometry:{type:'MultiPolygon', coordinates:ps}}); }); // one feature per territory = one dot
  // Territories never inherit the parent's fill: cut split-off territory polygons out of the parent shape.
  { const tp=new Set(TERRF.flatMap(t=>t.geometry.type==='MultiPolygon'?t.geometry.coordinates:[t.geometry.coordinates])); TSPLIT.forEach(([o])=>{ const f=BYCODE[o]; if(f) f.geometry={type:'MultiPolygon',coordinates:polys(f.geometry).filter(p=>!tp.has(p))}; }); }
  // Morocco's shape in the source data also covers Western Sahara: cut it at 27.656°N (the recognised border) and give the southern part to W. Sahara.
  { const M=BYCODE.MAR, W=BYCODE.SAH, Y=27.656; if(M&&W){ const clip=(r,up)=>{ const o=[]; const inn=q=>up?q[1]>=Y:q[1]<=Y; for(let i=0;i<r.length;i++){ const a=r[i], b=r[(i+1)%r.length]; if(inn(a)) o.push(a); if(inn(a)!==inn(b)){ const t=(Y-a[1])/(b[1]-a[1]); o.push([a[0]+t*(b[0]-a[0]),Y]); } } if(o.length) o.push(o[0]); return o; };
    const mp=polys(M.geometry), n=mp.map(p=>[clip(p[0],true)]).filter(p=>p[0].length>3), sp=mp.map(p=>[clip(p[0],false)]).filter(p=>p[0].length>3);
    M.geometry={type:'MultiPolygon',coordinates:n}; W.geometry={type:'MultiPolygon',coordinates:polys(W.geometry).concat(sp)}; } }
  FEATURES.sort((a,b)=>(codeOf(a)==='SAH')-(codeOf(b)==='SAH'));
  // Detailed borders (Natural Earth 10m): loaded once, only when zoomed in, so fills follow the basemap coastline. Same territory/Morocco cuts as above.
  DETAIL = () => { if(DETAIL.busy) return DETAIL.p; DETAIL.busy=true; return DETAIL.p = fetch('assets/countries10m.json?v=2').then(r=>r.json()).then(D=>{
    const Y=27.656, clip=(r,up)=>{ const o=[]; const inn=q=>up?q[1]>=Y:q[1]<=Y; for(let i=0;i<r.length;i++){ const a=r[i], b=r[(i+1)%r.length]; if(inn(a)) o.push(a); if(inn(a)!==inn(b)){ const t=(Y-a[1])/(b[1]-a[1]); o.push([a[0]+t*(b[0]-a[0]),Y]); } } if(o.length) o.push(o[0]); return o; };
    const inBox=(p,[,,,x0,x1,y0,y1])=>p[0].every(([x,y])=>x>=x0&&x<=x1&&y>=y0&&y<=y1);
    FEATURES.forEach(f=>{ const c=codeOf(f); let ps=D[c]; if(!ps||!ps.length) return; const sp=TSPLIT.filter(t=>t[0]===c); if(sp.length) ps=ps.filter(p=>!sp.some(t=>inBox(p,t)));
      if(c==='MAR') ps=ps.map(p=>[clip(p[0],true)]).filter(p=>p[0].length>3);
      if(c==='SAH'&&D.MAR) ps=ps.concat(D.MAR.map(p=>[clip(p[0],false)]).filter(p=>p[0].length>3));
      f.geometry={type:'MultiPolygon', coordinates:ps}; });
    TERRF.forEach(t=>{ let ps=null; if(t._src) ps=D[t._src]; else { const sp=TSPLIT.find(x=>x[0]===t.properties.code&&x[1]===t.properties.tname); if(sp&&D[sp[0]]) ps=D[sp[0]].filter(p=>inBox(p,sp)); } if(ps&&ps.length) t.geometry={type:'MultiPolygon', coordinates:ps}; });
    DETAIL.done=true;
    if(G&&G.getSource){ if(G.getSource('countries')) G.getSource('countries').setData(countryFC()); if(G.getSource('terr')) G.getSource('terr').setData({type:'FeatureCollection', features:TERRF}); }
  }).catch(()=>{ DETAIL.busy=false; }); };
  let moved=false; S.trips.forEach(t=>{ const n=normCode(t.country); if(n!==t.country){ t.country=n; moved=true; } }); terrBase(); if(moved) save();
  WISH = [...new Set(WISH.map(normCode))];
  refresh(); initGlobe(); allCountries().forEach(c=>loadCities(c));
  setTimeout(()=>$('#loading').classList.add('hidden'), 600);
  addEventListener('hashchange', ()=>{ route(); viewBack(); dockLb(); }); if(!S.trips.some(t=>t.user===ME) && !localStorage.getItem('atlas.onb') && !location.hash.replace(/^#\/?/,'')) location.replace('#/start'); route(); setTimeout(tourSync,900); setTimeout(bubGo,1200); // refreshed mid-tour
}).catch(e=>{ window.__bootErr=String(e&&e.stack||e); $('#loading').innerHTML = '<div>Could not load map data. Check your connection.</div>'; });
window.__passport = { stats, board, summary, placesOf, get S(){ return S; } };
})();

// Hover (desktop) / tap (mobile) tooltip for header flags and country-panel flag and avatars
(function(){ const tip=document.createElement('div'); tip.id='atip'; tip.setAttribute('role','tooltip'); document.body.appendChild(tip); let tm=null;
  const Q=el=>el.classList.contains('tq'); // the ? buttons: a few lines of text, open until you tap elsewhere
  const show=el=>{ tip.textContent=el.dataset.tip; tip.classList.toggle('wide',Q(el)); tip.style.left='0px'; tip.style.display='block'; const r=el.getBoundingClientRect(), w=tip.offsetWidth; tip.style.left=Math.max(6,Math.min(innerWidth-w-6, r.left+r.width/2-w/2))+'px'; const h=tip.offsetHeight; tip.style.top=(Q(el)&&r.bottom+6+h>innerHeight-6?Math.max(6,r.top-h-6):r.bottom+6)+'px'; };
  const hide=()=>{ tip.style.display='none'; };
  document.addEventListener('mouseover',e=>{ const el=e.target.closest&&e.target.closest('[data-tip]'); el?show(el):hide(); });
  document.addEventListener('touchstart',e=>{ const el=e.target.closest&&e.target.closest('[data-tip]'); if(!el) return hide(); show(el); clearTimeout(tm); if(!Q(el)) tm=setTimeout(hide,1600); },{passive:true});
  document.addEventListener('focusin',e=>{ if(e.target.classList&&e.target.classList.contains('tq')) show(e.target); }); document.addEventListener('focusout',e=>{ if(e.target.classList&&e.target.classList.contains('tq')) hide(); });
  document.addEventListener('click',e=>{ const el=e.target.closest&&e.target.closest('.tq'); if(el) show(el); }); document.addEventListener('keydown',e=>{ if(e.key==='Escape') hide(); });
  addEventListener('scroll',hide,true); addEventListener('hashchange',hide); })();
// r117 mobile: stack map controls under the header and fold Map/Streets + Flat/Globe into a gear menu
(()=>{ const g=document.createElement('button'); g.id='mapGear'; g.type='button'; g.setAttribute('aria-label','Map settings');
  g.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/></svg>';
  document.body.appendChild(g);
  const B=document.body, close=()=>B.classList.remove('gearopen');
  g.onclick=e=>{ e.stopPropagation(); B.classList.toggle('gearopen'); lay(); };
  document.addEventListener('click',e=>{ if(B.classList.contains('gearopen') && !e.target.closest('#baseToggle') && !e.target.closest('#mapGear')) close(); });
  addEventListener('hashchange',close);
  function lay(){ const t=document.getElementById('top'), ls=document.getElementById('layers'); if(!t) return;
    const gl=document.getElementById('globe'), y0=Math.max(Math.round(t.getBoundingClientRect().bottom)+8, innerWidth<600&&gl&&!B.classList.contains('incountry')?Math.round(gl.getBoundingClientRect().top)+10:0), lv=ls && getComputedStyle(ls).display!=='none' && ls.offsetHeight;
    if(gl) B.style.setProperty('--mapb', Math.round(innerHeight-gl.getBoundingClientRect().bottom)+'px');
    B.style.setProperty('--ly1', y0+'px'); B.style.setProperty('--ly2', (lv ? y0+ls.offsetHeight+8 : y0)+'px'); requestAnimationFrame(gmPillLay); }
  // chat button: follows the gear and the friends button, beside them or stacked under them; opens the chat inbox
  const cb=document.createElement('button'); cb.id='mapChat'; cb.type='button'; cb.className='gmpill'; cb.hidden=true; cb.setAttribute('aria-label','Group chat');
  cb.innerHTML='<svg class="ico" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg><span>Chat</span><i class="cun" data-cun="*" hidden></i>';
  document.body.appendChild(cb); cb.onclick=()=>{ location.hash=window.CHAT_HREF()||'#/groups'; };
  function chatLay(){ const p=document.getElementById('gmPill'), lg=document.getElementById('legend'), gs=getComputedStyle(g); cb.hidden=!(window.CHAT_HREF&&window.CHAT_HREF())||gs.display==='none'||gs.visibility==='hidden'||(innerWidth<600&&B.classList.contains('gearopen'))||!lg||!lg.getClientRects().length||getComputedStyle(lg).visibility==='hidden'; if(cb.hidden) return;
    const a=g.getBoundingClientRect(), on=p&&!p.hidden&&p.getClientRects().length, r=on?p.getBoundingClientRect():a, ly=document.getElementById('layers'), lr=ly&&ly.getClientRects().length?ly.getBoundingClientRect():null, hit=lr&&lr.left<r.right+8+cb.offsetWidth&&lr.bottom>a.top&&lr.top<a.bottom, under=on&&r.top>=a.bottom;
    if(under||hit){ cb.style.left=Math.round(a.left)+'px'; cb.style.top=Math.round((under?r:a).bottom+8)+'px'; } else { cb.style.left=Math.round(r.right+8)+'px'; cb.style.top=Math.round(a.top+(a.height-cb.offsetHeight)/2)+'px'; } }
  function gmPillLay(){ grpLay(); chatLay(); }
  function grpLay(){ const p=document.getElementById('gmPill'); if(!p) return; const lg=document.getElementById('legend'), gs=getComputedStyle(g), show=p.dataset.on==='1' && gs.display!=='none' && gs.visibility!=='hidden' && lg && lg.getClientRects().length>0 && getComputedStyle(lg).visibility!=='hidden';
    p.hidden=!show||(innerWidth<600&&B.classList.contains('gearopen')); if(p.hidden) return; const r=g.getBoundingClientRect(), ly=document.getElementById('layers'), lr=ly&&ly.getClientRects().length?ly.getBoundingClientRect():null;
    if(lr && lr.left<r.right+8+p.offsetWidth && lr.bottom>r.top && lr.top<r.bottom){ p.style.left=Math.round(r.left)+'px'; p.style.top=Math.round(r.bottom+8)+'px'; } // no room beside the gear (phone layers row): stack under it
    else { p.style.left=Math.round(r.right+8)+'px'; p.style.top=Math.round(r.top+(r.height-p.offsetHeight)/2)+'px'; } }
  window.gmPillLay=gmPillLay; new MutationObserver(()=>gmPillLay()).observe(B,{attributes:true,attributeFilter:['class']}); addEventListener('hashchange',()=>setTimeout(gmPillLay,450));
  window.mapLay=lay; addEventListener('resize',lay); let wasMob=innerWidth<600; addEventListener('resize',()=>{ const m=innerWidth<600; if(m!==wasMob){ wasMob=m; try{ renderHdr(); }catch(e){} } }); addEventListener('hashchange',()=>{ lay(); setTimeout(lay,60); setTimeout(lay,400); });
  const t=document.getElementById('top'); if(t && window.ResizeObserver) new ResizeObserver(lay).observe(t); lay(); setTimeout(lay,800); setTimeout(lay,2500);
})();


// Dec 26: a map pop-out card never hides under the filter bar / top controls: after it opens, pan the map just enough to show its top.
(function popPatch(){ const P=window.maplibregl&&maplibregl.Popup; if(!P) return setTimeout(popPatch,150); if(P.prototype._fitP) return; P.prototype._fitP=1; const add=P.prototype.addTo;
  const fit=(pp,m)=>{ try{ const el=pp.getElement&&pp.getElement(); if(!el||!m||el.classList.contains('sxpop')&&popCty()) return; const r=el.getBoundingClientRect(), mr=m.getContainer().getBoundingClientRect(); let lim=mr.top+8;
    ['#cmapKey','#siteKey','#top','#fchips','#mtop','.mtop'].forEach(s=>document.querySelectorAll(s).forEach(o=>{ const b=o.getBoundingClientRect(); if(!b.width||!b.height||getComputedStyle(o).visibility==='hidden') return; if(b.right<r.left||b.left>r.right) return; if(b.top>r.top+20||b.bottom<r.top-400) return; if(b.bottom+8>lim) lim=b.bottom+8; }));
    const dy=lim-r.top; if(dy>0 && dy<r.height+400) m.panBy([0,-dy],{duration:250}); }catch(e){} };
  if(!P._clk){ P._clk=1; addEventListener('pointerdown',()=>{ P._t=Date.now(); },true); addEventListener('keydown',()=>{ P._t=Date.now(); },true); }
  // Dec 27b: desktop hover cards (.hpop) never move the map: near the top edge / under the top bar they flip below the cursor instead.
  const topLim=(r,m)=>{ let lim=m.getContainer().getBoundingClientRect().top+8; ['#cmapKey','#siteKey','#top','#fchips','#mtop','.mtop'].forEach(s=>document.querySelectorAll(s).forEach(o=>{ const b=o.getBoundingClientRect(); if(!b.width||!b.height||getComputedStyle(o).visibility==='hidden') return; if(b.right<r.left||b.left>r.right) return; if(b.top>r.top+20&&b.top>r.bottom) return; if(b.bottom+8>lim) lim=b.bottom+8; })); return lim; };
  const flip=(pp,m)=>{ try{ const el=pp.getElement&&pp.getElement(); if(!el) return; const a=pp.options.anchor; if(a==='top'){ /* flipped: go back above once there is room again */ const h=el.offsetHeight, ll=pp.getLngLat(), pt=m.project(ll), mr=m.getContainer().getBoundingClientRect(); const top=mr.top+pt.y-h-12; if(top>=topLim({left:mr.left+pt.x-el.offsetWidth/2,right:mr.left+pt.x+el.offsetWidth/2,top,bottom:top+h},m)){ pp.options.anchor=undefined; pp._update&&pp._update(); } return; }
    const r=el.getBoundingClientRect(); if(r.top<topLim(r,m)){ pp.options.anchor='top'; pp._update&&pp._update(); } }catch(e){} };
  P.prototype.addTo=function(m){ const out=add.apply(this,arguments), me=this; if(me.getElement&&me.getElement()&&me.getElement().classList.contains('hpop')){ flip(me,m); return out; } if(Date.now()-(P._t||0)>1500) return out; /* Dec 27: hover pop-ups never pan the map */ requestAnimationFrame(()=>requestAnimationFrame(()=>fit(me,m))); return out; }; })();

// Dec 27: on phones the docked country card (#dockLb) sits over the map; a tap that lands on it right over a place dot goes to the dot instead.
(function dockPass(){ if(!window.maplibregl || !window.PPMAP) return setTimeout(dockPass,300);
  const G=window.PPMAP, SL=10;
  const dotAt=(x,y)=>{ const d=document.getElementById('dockLb'); if(!d) return null; const pe=d.style.pointerEvents; d.style.pointerEvents='none'; let hit=null;
    try{ for(const m of document.querySelectorAll('.pmk')){ const r=m.getBoundingClientRect(); if(r.width && x>=r.left-SL+4 && x<=r.right+SL-4 && y>=r.top-SL+4 && y<=r.bottom+SL-4){ hit={el:m}; break; } }
      if(!hit && G.getLayer('sitept')){ const cr=G.getCanvas().getBoundingClientRect(), px=x-cr.left, py=y-cr.top; if(G.queryRenderedFeatures([[px-SL,py-SL],[px+SL,py+SL]],{layers:['sitept']}).length) hit={map:1}; } } finally { d.style.pointerEvents=pe; } return hit; };
  document.addEventListener('click',ev=>{ const d=ev.target.closest&&ev.target.closest('#dockLb'); if(!d || !matchMedia('(max-width:599px)').matches) return; if(ev.target.closest('a,button')) return;
    const h=dotAt(ev.clientX,ev.clientY); if(!h) return; ev.preventDefault(); ev.stopPropagation();
    if(h.el){ const r=h.el.getBoundingClientRect(); h.el.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,clientX:r.left+r.width/2,clientY:r.top+r.height/2})); }
    else G.fire(new maplibregl.MapMouseEvent('click', G, ev)); }, true);
})();
