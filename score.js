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
    ESP:'alhambra|sagrada familia|works of antoni gaudi|prado', GBR:'stonehenge|big ben|tower of london|westminster palace|buckingham',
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
  // v6 (Dec 27): cw steepened to 2/k^1.1; CAL re-solved for all 34 of Jeff's countries (15 new anchors, rest held at their v5.1 score).
  // v5.1: CAL re-solved under v5 so Jeff's anchors hold (FRA=15 per Jeff, Paris week lower, GBR 23, MEX 14, JPN 15, IDN 17); un-anchored countries keep their live v3.6 score. Was: v3.6 per-country breadth calibration (re-anchored for population-bucket city counts) (Jeff's Dec 2026 anchors): >1 = each place is a bigger share of that country
  // v8 (Dec 30): re-solved on Jeff's 34 countries so each total stayed where he set it (Italy excepted: one site had carried it to 15). Everywhere else uses cal0, the middle of these.
  // Dec 31 (Jeff): 16 countries re-solved on his re-entered trips to his new targets (BRB 65, SGP 62, SLV 50, HRV 32, ARE 30, MNE 27, RWA 26, QAT 24, DEU/NLD/GTM 23, NOR 22, SVN 21, FRA 20, ARG 12, MYS 1.9); every other value unchanged.
  const CAL = {URY:0.228,USA:0.185,GBR:0.231,ARE:0.265,CHE:0.522,SWE:0.351,SVN:0.779,SGP:0.418,RWA:0.207,QAT:0.366,PRT:0.696,NOR:0.336,NGA:0.448,NLD:0.633,MNE:0.249,MEX:0.266,KEN:0.252,JPN:0.502,ITA:1.5,IDN:0.681,IND:0.397,GTM:0.226,DEU:0.289,FRA:0.178,SLV:0.205,DNK:0.24,HRV:0.542,CAN:0.251,BRA:0.248,BIH:0.738,BEL:0.26,BRB:0.208,ARG:0.191,MYS:0.452};
  const P = window.SCORE3P = Object.assign({b0:0.16, h:1.6, ltau:2.8, la:0.1, lk:2, home:20, q:3.5, dcap:4, born:1, cm:1, sm:1, gen1:1, CC:0.5, wi:3, wm:1.5, ws:0.4, cal0:0.27}, window.SCORE3P||{});
  function score(code, ctx){
    const [n] = catalog(code, ctx), R = ranks(code), RI = {}; R.slice(0,n).forEach((c,i)=>RI[c]=i+1);
    const ic = rx(ICONS,code), mj = rx(MAJOR,code), gen1 = P.gen1 && !ICONS[code] && ctx.p.site && ctx.p.site[0];
    // Population-proportional cities: visited cities fill the cities category max (the full city mass) by population share,
    // largest city biggest, cascading down. All top-list cities ticked = exactly the category max.
    const POP = ctx.cityPop || {}, TOPN = R.slice(0,n), popOK = TOPN.length && TOPN.every(c=>POP[c]>0), popTot = popOK ? TOPN.reduce((a,c)=>a+POP[c],0) : 0;
    let cmass=0; for(let k=1;k<=n;k++) cmass+=cw(k);
    const cwt = (x, rankW) => popTot ? cmass*(POP[x]||0)/popTot : rankW;
    // v8 sections. A place on both lists counts once, as UNESCO. Weights inside a section: world icon 3, famous 1.5, anything else 1.
    const U = new Set(ctx.secU||[]), N = new Set([...(ctx.secN||[])].filter(x=>!U.has(x))), PK = ctx.parkSet||new Set(), link = ctx.link||{};
    const isIcon = x => (ic && ic.test(norm(x))) || x===gen1, wt = x => isIcon(x) ? P.wi : (mj && mj.test(norm(x))) ? P.wm : 1;
    Object.keys(link).forEach(x=>{ if(U.has(link[x])) N.delete(x); });
    const sum = L => { let t=0; L.forEach(x=>{ t+=wt(x); }); return t; }, wU = sum(U), wN = sum(N);
    let cityGot = 0, gU = 0, gN = 0; const cnt = {1:0,2:0,3:0}, icons = [], done = new Set();
    ctx.all.forEach(x0=>{
      const x = link[x0]&&U.has(link[x0]) ? link[x0] : x0; if(done.has(x)) return; done.add(x);
      const listed = U.has(x)||N.has(x)||PK.has(x), curated = (ctx.p.city||[]).includes(x);
      if(curated || (!listed && (RI[x] || ctx.isCity(x)))){ cityGot += RI[x] ? cwt(x, cw(RI[x])) : popTot ? cmass*(POP[x]||0)/popTot : cw(n); return; } // outside the top list: its own population share
      const w = ctx.small&&ctx.small.has(x) ? P.ws : listed || ctx.majorSet.has(x) ? wt(x) : P.ws; if(isIcon(x)) icons.push(x); cnt[w>=P.wi?1:w>=1?2:3]++;
      if(N.has(x) || (!U.has(x) && (PK.has(x) || (ctx.small&&ctx.small.has(x))))) gN += w; else gU += w; // a landmark on neither list fills the UNESCO section, inside its cap
    });
    cityGot = Math.min(cityGot, cmass);
    const v1=cnt[1], v2=cnt[2], v3=cnt[3], rU = Math.sqrt(U.size), rN = Math.sqrt(N.size), rest = rU+rN ? 1-P.CC : 0;
    const capU = rest ? rest*rU/(rU+rN) : 0, capN = rest ? rest*rN/(rU+rN) : 0, capC = 1-capU-capN;
    const sC = capC*(cmass ? cityGot/cmass : 0), sU = wU ? capU*Math.min(1, gU/wU) : 0, sN = wN ? capN*Math.min(1, gN/wN) : 0, S0 = sC+sU+sN, mass = 1;
    // calibration bends the curve between 0 and 1 and never moves the ends, so the section caps hold and seeing everything is always full marks
    const cal = (window.SCORE3CAL||CAL)[code]||P.cal0, B = Math.min(1, cal*S0/(1+(cal-1)*S0));
    // v3.2 time model: presence/time is only lightly scaled by breadth (g), so trips and living clearly count.
    // Trips: base for being there + days (diminishing) + repeat visits. Living: counts as presence and days, plus a
    // years term that grows past any trips-only total, so lived time always outweighs trips and never lowers the score.
    const tDays = ctx.weeks*7, lDays = ctx.livedMo*30.4, days = tDays + lDays, yrs = ctx.livedMo/12;
    // Home country counts the same as abroad: years lived add up to 30 either way.
    // v4 (proposal): living is a bonus multiplied by how much of the country you have explored.
    // E = the larger of breadth B and the raw population share of the cities you have been to, so a lifetime in
    // Singapore (one city = the country) earns nearly all of it and a decade in Miami only a sliver.
    const popShare = cmass ? Math.min(1, cityGot/cmass) : 0, E = Math.max(B, popShare);
    // v5 (proposal): the score is how much of the country you have covered.
    // Breadth coverage H = Hill curve of B (half the country at B=b0). Living fills a "home area" of fixed size:
    // L = (1-e^(-years/ltau)) * min(1, home/mass)^q, so a micro-state fills up while one city in a huge country barely moves.
    // Total coverage C = 1-(1-H)(1-L). Time adds at most dcap; birth country adds a flat +1.
    const X = Math.pow(B/P.b0, P.h), H = X/(1+X);
    // v7 (Dec 28, Jeff): living bonus scales by COVERAGE, not country size. E = share of the country you have covered
    // (max of breadth B and the population share of cities you have been to, same population buckets as the cities line).
    // Lived only counts from 2 months (continuous home base). L = la*(1-e^(-years/ltau))*E^lk, la=0.1, lk=2 refit to Jeff anchors (USA~60, GBR 23, MEX 14, FRA 15). Born stays a flat +1.
    const lvYrs = ctx.livedMo>=2 ? yrs : 0;
    const L = P.la*(1-Math.exp(-lvYrs/P.ltau))*Math.pow(E, P.lk), C = 1-(1-H)*(1-L);
    const covB = 100*H, lived = 100*C - covB, born = ctx.home ? P.born : 0;
    const dDays2 = P.dcap*(1-Math.exp(-days/30));
    const parts = {cities: S0 ? covB*sC/S0 : 0, sites: S0 ? covB*sU/S0 : 0, parks: S0 ? covB*sN/S0 : 0, depth:dDays2, freq:0, born, lived, icon:0}; // covB split by section
    return {B, parts, score: Math.min(100, 100*C+dDays2+born), tiers:{v1,v2,v3,n,mass}, caps:{cities:capC, sites:capU, parks:capN}, icons};
  }
  return {score, cw, CAT, ICONS};
})();
