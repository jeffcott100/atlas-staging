// ===== v13 (Dec 31 2026, Jeff: UK about 27, France about 22, places still matter most). Length of stay (up to 2 points, months count, was full after one month) and repeat trips (fq, up to 1.3) are kept small on purpose.
//  Edinburgh, Cardiff, and Belfast weigh nc of a capital; Palace of Westminster is on the famous list; Venice is a city and its World Heritage site counts it.
// ===== v12 (Dec 31 2026, Jeff: US, France, Malaysia lower, Croatia slightly higher, retune everything). Still one equation. Changes: small towns count less next to the main ones (a, tc); sites weigh a little more against cities (ec, ms, es, qs);
//  days add up to 2 points, was 4 (dcap); a World Heritage old town also counts the town it is in (ot); bigger countries bend more, full from 35 listed cities (big, bn).
// ===== v11 (Dec 31 2026, Jeff: big countries a little lower). One added rule for everyone: the coverage curve bends more the longer a country's city list is (20 or fewer: no change, P.big; since v12 full from 35). A full visit still scores 100.
// ===== v10 (Dec 31 2026, Jeff: one equation for every player, no per country tweaks). v9's per country ADJ is gone. Three plain rules were added:
//  1. a town that is itself a World Heritage site counts as a town AND a site; 2. a capital counts as much as the largest city; 3. a city-state is one city, its districts are part of it.
// ===== v9 (Dec 31 2026): one general rule. How much of a country is covered = cities + UNESCO + nature, each section weighing as much as that country has of it. v8 and older notes below are history.
// ===== v8 (Dec 30 2026, Jeff): three capped sections. Cities = population share. UNESCO and parks & nature = share of that country's own list (1 of 3 is worth far more than 1 of 75).
// Caps per country: cities CC of the country, the rest split between UNESCO and nature by the square root of each list's length. Older notes below describe the earlier site tiers.
// ===== Atlas country score (v7: living bonus scaled by coverage, not country size; born flat +1; per-country calibration). Ported from Jeff's approved model. =====
// B = share of a country's total importance you have captured (cities by rank + sites by tier).
// score = 104*B^0.8 + time (presence+days <=20, repeat trips <=5) + living (<=30, grows with years), lightly scaled by B + icon bonus; cap 100.
window.SCORE3 = (function(){
  const TW = {1:1.8, 2:1.2, 3:0.4};                       // site tiers: world icon / major / minor
  const cw = k => 2/Math.pow(k, 1.1);                     // v6 (Dec 27): steeper, was 2/k^0.85. City weight by rank in country top-100 (neighborhoods stripped)
  // Hand-tuned catalog: [cities in top list, world icons, major sites, minor sites]
  const CAT = {FRA:[100,5,30,120], USA:[100,12,60,250], PER:[40,2,8,30], COL:[50,2,12,30], MAR:[30,3,6,20], ZAF:[40,3,12,40],
    KEN:[30,2,12,20], EGY:[30,4,6,20], ITA:[100,6,16,60], JPN:[100,6,30,120], MEX:[80,4,20,80], IND:[100,6,35,150]};
  // World icons (tier 1), matched on normalized place names (also catches official UNESCO names)
  const ICONS = {
    FRA:'eiffel|louvre|mont saint michel|versailles|banks of the seine|notre dame de paris',
    USA:'statue of liberty|grand canyon|yellowstone|golden gate|times square|yosemite|niagara|las vegas strip|hollywood|white house|independence hall|mount rushmore',
    ITA:'colosseum|historic centre of rome|pompeii|venice|leaning tower|piazza del duomo pisa|pisa square|historic centre of florence|vatican|amalfi',
    JPN:'mount fuji|fujisan|kyoto temples|ancient kyoto|hiroshima peace|itsukushima|himeji|nara',
    MEX:'chichen itza|teotihuacan|tulum|palenque', IND:'taj mahal|red fort|amber fort|hampi|varanasi|golden temple',
    PER:'machu picchu|nazca|nasca', COL:'cartagena|coffee triangle|coffee cultural landscape|eje cafetero', MAR:'fes medina|medina of fez|jemaa|medina of marrakesh|ait benhaddou|ksar of ait|sahara|merzouga|chefchaouen',
    ZAF:'table mountain|robben island|kruger|cape of good hope', KEN:'maasai mara|masai mara|amboseli',
    EGY:'giza pyramids|pyramid fields|memphis and its necropolis|abu simbel|nubian monuments|valley of the kings|ancient thebes|karnak',
    ESP:'alhambra|sagrada familia|works of antoni gaudi|prado', GBR:'stonehenge|big ben|tower of london|westminster palace|palace of westminster|buckingham',
    GRC:'acropolis|santorini|meteora|delphi', CHN:'great wall|forbidden city|imperial palaces|terracotta|mausoleum of the first qin',
    AUS:'sydney opera house|great barrier reef|uluru', BRA:'christ the redeemer|iguacu|sugarloaf|carioca landscapes', ARG:'iguazu|perito moreno|los glaciares',
    CAN:'banff|canadian rocky|old quebec', TUR:'hagia sophia|historic areas of istanbul|cappadocia|goreme|ephesus|pamukkale|hierapolis',
    DEU:'neuschwanstein|brandenburg gate|cologne cathedral', NLD:'canal ring|kinderdijk|anne frank', CHE:'matterhorn|jungfrau',
    AUT:'schonbrunn|hallstatt', CZE:'prague center|historic centre of prague|charles bridge', HRV:'dubrovnik|plitvice',
    PRT:'belem|sintra', THA:'grand palace|ayutthaya|wat arun', VNM:'ha long|hoi an', IDN:'borobudur|komodo',
    NZL:'milford|fiordland|hobbiton|te wahipounamu', KOR:'gyeongbokgung|changdeokgung|jeju', ISL:'ingvellir|thingvellir|blue lagoon|gullfoss|vatnajokull',
    NOR:'geirangerfjord|preikestolen|lofoten', IRL:'cliffs of moher|skellig|bru na boinne', MNE:'kotor', CRI:'arenal|monteverde|manuel antonio', BEL:'grand place|bruges'};
  // Famous non-UNESCO places that rate as major (tier 2) rather than minor
  const MAJOR = {FRA:'sacre coeur|arc de triomphe|musee d orsay|loire|calanques|chamonix|provence|cote d azur', USA:'central park|empire state|smithsonian|disney|french quarter|space needle',
    COL:'tayrona|ciudad perdida|lost city|cano cristales|salt cathedral|zipaquira|guatape|piedra del penol|san agustin|villa de leyva|cocora|comuna 13|monserrate|mompox|santa cruz de mompox|providencia|chiribiquete',
    KEN:'lamu|mount kenya|mt kenya|diani|tsavo|lake nakuru|hell s gate|samburu|nairobi national park|giraffe centre|sheldrick|fort jesus|watamu|ol pejeta|lake naivasha|lake turkana',
    ITA:'trevi|uffizi|lake como|cinque terre|dolomites', JPN:'shibuya|senso ji|fushimi inari|arashiyama|dotonbori', GBR:'british museum|edinburgh castle|lake district'};
  const norm = t => String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
  const RX = {}; const rx = (o,c) => { const k=o===ICONS?'i'+c:'m'+c; if(!(k in RX)) RX[k] = o[c] ? new RegExp('\\b('+o[c]+')') : null; return RX[k]; };
  const ranks = code => (window.CITYRANK||{})[code] || [];
  function catalog(code, ctx){  // [n cities, t1, t2, t3]
    const CN = (window.CITYN||{})[code];
    if(CAT[code]) return CN ? [CN].concat(CAT[code].slice(1)) : CAT[code];  // city count follows the population-bucket rule
    const n = (window.CITYN||{})[code] || Math.min(10, ranks(code).length || (ctx.p.city||[]).length || 10);
    const t1 = ICONS[code] ? Math.min(3, ICONS[code].split('|').length) : 1;
    const t2 = Math.max(6, ctx.siteList.length - t1);
    return [n, t1, t2, 3*t2];
  }
  // ctx: {p, siteList, all:Set, majorSet:Set(names counted as major), weeks = total trip time (weeks), livedMo = lived time (months), trips = trip count}. Dec 27: trips before moving and after leaving count alongside lived time (no "former home blocks trips")
  // v9 (Dec 31, Jeff: targets are a general range, one rule for everybody). No city population file is read any more, so a score no longer moves when those files finish loading.
  // CAPITAL: facts, not tuning. Capitals that are not the largest city in our population lists (or are spelled differently there). Everywhere else the largest city is the capital.
  const CAPITAL = {ARE:'abu dhabi',AUS:'canberra',BDI:'gitega',BEN:'porto novo',BHR:'manama',BLZ:'belmopan',BOL:'sucre',BRA:'brasilia',CAN:'ottawa',CHE:'bern',CHN:'beijing',CIV:'yamoussoukro',CMR:'yaounde',FJI:'suva',FSM:'palikir',GHA:'accra',GMB:'banjul',GNQ:'ciudad de la paz',IND:'delhi',KAZ:'astana',KWT:'kuwait city',LCA:'castries',LIE:'vaduz',MAR:'rabat',MLT:'valletta',MMR:'nay pyi taw',NGA:'abuja',NLD:'amsterdam',NRU:'yaren',NZL:'wellington',PAK:'islamabad',PHL:'manila',PLW:'ngerulmud',PSX:'ramallah',SAU:'riyadh',SMR:'san marino',SWZ:'mbabane',SYR:'damascus',TTO:'port of spain',TUR:'ankara',TZA:'dodoma',USA:'washington',VNM:'hanoi',ZAF:'pretoria|cape town'};
  const NATIONCAP = {GBR:'edinburgh|cardiff|belfast'};  // facts: the UK is made of four countries, these are the capitals of the other three
  const CITYSTATE = new Set(['SGP','MCO','VAT','HKG','MAC','GIB']);  // the city is the country
  const P = window.SCORE3P = Object.assign({a:0.46, tc:0.52, ec:0.44, ms:1.17, es:0.41, qs:0.99, h:0.756, big:0.165, bn:15, ltau:2.8, la:0.1, lk:2, dcap:2, dtau:110, born:1, ot:1, wi:1.8, wm:1.25, ws:0.4, fq:1.3, ft:3.5, nc:0.72}, window.SCORE3P||{});
  const cwt = k => 1/Math.pow(k, P.a + P.tc*Math.min(1, (k-1)/4));                     // city weight by population rank: the largest city 1, the second about 0.7, the fifth about 0.2, and so on
  const OLDTOWN = /\b(old town|old city|historic cent(re|er)|historic town|historic city|medina(?! azahara)|venice and its lagoon)\b/;
  const CR = {}; const cityRanks = code => { const R=ranks(code), c=CR[code]; if(c&&c.R===R) return c.m; const m=new Map(); R.forEach((x,i)=>{ const k=norm(x); if(!m.has(k)) m.set(k,i+1); }); CR[code]={R,m}; return m; };
  function score(code, ctx){
    const RL = ranks(code).length, n0 = catalog(code, ctx)[0], n = CITYSTATE.has(code) ? 1 : RL ? Math.min(n0, RL) : n0, RK = cityRanks(code), rk = x => RK.get(norm(x))||0;
    const ic = rx(ICONS,code), mj = rx(MAJOR,code);
    let cmass = 0; for(let k=1;k<=n;k++) cmass += cwt(k);
    const caps = (CAPITAL[code]||'').split('|').filter(Boolean), isCap = x => caps.includes(norm(x)), nats = P.nc ? (NATIONCAP[code]||'').split('|').filter(Boolean) : [], isNat = x => nats.includes(norm(x));
    if(n>1) caps.forEach(q=>{ const r=RK.get(q)||0; cmass += 1-(r && r<=n ? cwt(r) : 0); }); // the capital weighs 1, like the largest city, in what there is and in what you have
    nats.forEach(q=>{ const r=RK.get(q)||0; cmass += Math.max(0, P.nc-(r && r<=n ? cwt(r) : 0)); });
    // Sections. A place on both lists counts once, as UNESCO. Inside a section: world icon 2, famous 1.5, anything else 1.
    const U = new Set(ctx.secU||[]), N = new Set([...(ctx.secN||[])].filter(x=>!U.has(x))), PK = ctx.parkSet||new Set(), link = ctx.link||{};
    const isIcon = x => (ic && ic.test(norm(x))), wt = x => isIcon(x) ? P.wi : (mj && mj.test(norm(x))) ? P.wm : 1;
    Object.keys(link).forEach(x=>{ if(U.has(link[x])) N.delete(x); });
    const sum = L => { let t=0; L.forEach(x=>{ t+=wt(x); }); return t; }, wU = sum(U), wN = sum(N);
    let cityGot = 0, gU = 0, gN = 0; const cnt = {1:0,2:0,3:0}, towns = [], old = [], icons = [], done = new Set();
    ctx.all.forEach(x0=>{
      const x = link[x0]&&U.has(link[x0]) ? link[x0] : x0; if(done.has(x)) return; done.add(x);
      const listed = U.has(x)||N.has(x)||PK.has(x), curated = (ctx.p.city||[]).includes(x), r = rk(x);
      if(curated || (!listed && (r || ctx.isCity(x)))){ towns.push(norm(x)); cityGot += isCap(x) ? 1 : Math.max(isNat(x) ? P.nc : 0, cwt(r ? Math.min(r,n) : n)); if(U.has(x)){ gU += wt(x); if(isIcon(x)) icons.push(x); cnt[wt(x)>=P.wi?1:2]++; } return; } // a town outside the list counts like the smallest listed city
      const w = ctx.small&&ctx.small.has(x) ? P.ws : listed || ctx.majorSet.has(x) ? wt(x) : P.ws; if(isIcon(x)) icons.push(x); cnt[w>=P.wi?1:w>=1?2:3]++;
      if(U.has(x) && OLDTOWN.test(norm(x))) old.push(norm(x));
      if(N.has(x) || !wU || (!U.has(x) && (PK.has(x) || (ctx.small&&ctx.small.has(x))))) gN += w; else gU += w; // a landmark on neither list fills the UNESCO section (nature if there is none), inside its cap
    });
    // An old town is in a town: seeing a World Heritage old town or historic centre (Venice too: the site is the city) also counts the town, unless that town is already on your list.
    if(P.ot && n>1) old.forEach(x=>{ if(towns.some(t=>(' '+x+' ').includes(' '+t+' '))) return; let r=0; RK.forEach((k,t)=>{ if((!r||k<r) && (' '+x+' ').includes(' '+t+' ')) r=k; }); cityGot += P.ot*cwt(r ? Math.min(r,n) : n); });
    // How much there is to do: cities grow with population (the city list length follows it), UNESCO and nature with the length of their lists.
    // Each section's cap is its part of that whole, so one site is worth a lot where there is little else, and less where many cities or other places compete with it.
    const mC = Math.pow(n, P.ec), mU = wU ? P.ms*Math.pow(U.size, P.es) : 0, mN = wN ? P.ms*Math.pow(N.size, P.es) : 0, mass = mC+mU+mN;
    const capC = mC/mass, capU = mU/mass, capN = mN/mass, popShare = Math.min(1, cityGot/cmass);
    const sec = v => Math.pow(Math.min(1, v), P.qs), sC = capC*popShare, sU = wU ? capU*sec(gU/wU) : 0, sN = wN ? capN*sec(gN/wN) : 0, B = Math.min(1, sC+sU+sN);
    // Coverage: a gentle curve from 0 (nothing) to 1 (everything). It is the same for every country with up to 20 listed cities, and bends a little more for bigger ones, up to 35.
    const H = Math.pow(B, P.h*(1+P.big*Math.min(1, Math.max(0, (n-20)/P.bn))));
    // Time: days add up to dcap points. Living there (from 2 months) multiplies with how much of the country was covered. Birth country adds a flat +1.
    const days = ctx.weeks*7 + ctx.livedMo*30.4, lvYrs = ctx.livedMo>=2 ? ctx.livedMo/12 : 0;
    const L = P.la*(1-Math.exp(-lvYrs/P.ltau))*Math.pow(Math.max(H, popShare), P.lk), C = 1-(1-H)*(1-L);
    const covB = 100*H, lived = 100*C - covB, born = ctx.home ? P.born : 0, depth = P.dcap*(1-Math.exp(-days/P.dtau)), freq = P.fq*(1-Math.exp(-Math.max(0,(ctx.trips||1)-1)/P.ft));
    const parts = {cities: B ? covB*sC/B : 0, sites: B ? covB*sU/B : 0, parks: B ? covB*sN/B : 0, depth, freq, born, lived, icon:0}; // coverage split by section
    return {B, parts, score: Math.min(100, 100*C+depth+freq+born), tiers:{v1:cnt[1],v2:cnt[2],v3:cnt[3],n,mass:1}, caps:{cities:capC, sites:capU, parks:capN}, icons};
  }
  return {score, cw, CAT, ICONS};
})();
