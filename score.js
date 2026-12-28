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
    CAN:'niagara|banff|canadian rocky|old quebec', TUR:'hagia sophia|historic areas of istanbul|cappadocia|goreme|ephesus|pamukkale|hierapolis',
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
  const CAL = {BEL:0.978,CHE:2.651,DNK:1.126,SWE:1.792,NOR:0.665,QAT:0.742,MYS:7.601,JPN:3.592,IND:1.641,ARE:0.861,ARG:0.334,URY:0.656,SGP:0.698,IDN:1.524,SLV:0.524,NGA:0.981,RWA:0.31,KEN:0.506,GTM:0.757,BRB:0.607,MNE:0.623,HRV:0.88,BIH:1,SVN:0.714,ITA:1.812,PRT:3.737,DEU:1.829,USA:0.882,CAN:1.445,FRA:0.736,NLD:1.028,GBR:0.72,MEX:0.64,BRA:0.733};
  const P = window.SCORE3P = Object.assign({b0:0.16, h:1.6, ltau:2.8, la:0.1, lk:2, home:20, q:3.5, dcap:4, born:1, cm:1, sm:1, gen1:1}, window.SCORE3P||{});
  function score(code, ctx){
    const [n,t1,t2,t3] = catalog(code, ctx), R = ranks(code), RI = {}; R.slice(0,n).forEach((c,i)=>RI[c]=i+1);
    const ic = rx(ICONS,code), mj = rx(MAJOR,code), gen1 = P.gen1 && !ICONS[code] && ctx.p.site && ctx.p.site[0];
    // Population-proportional cities: visited cities fill the cities category max (the full city mass) by population share,
    // largest city biggest, cascading down. All top-list cities ticked = exactly the category max.
    const POP = ctx.cityPop || {}, TOPN = R.slice(0,n), popOK = TOPN.length && TOPN.every(c=>POP[c]>0), popTot = popOK ? TOPN.reduce((a,c)=>a+POP[c],0) : 0;
    let cmass=0; for(let k=1;k<=n;k++) cmass+=cw(k);
    const cwt = (x, rankW) => popTot ? cmass*(POP[x]||0)/popTot : rankW;
    let cityGot = 0; const cnt = {1:0,2:0,3:0}, icons = [], PK = ctx.parkSet||new Set(); let pk = 0;
    ctx.all.forEach(x=>{
      const q = norm(x), isIcon = (ic && ic.test(q)) || x===gen1, curated = (ctx.p.city||[]).includes(x);
      if(PK.has(x) && !isIcon){ pk++; return; }              // national parks: own line, never crowded out by the major-site cap
      if(isIcon && !curated){ cnt[1]++; icons.push(x); return; }      // e.g. Versailles: the palace, not the commune
      if(RI[x]) { cityGot += cwt(x, cw(RI[x])); return; }
      if(ctx.isCity(x)) { cityGot += popTot ? cmass*(POP[x]||0)/popTot : cw(n); return; }  // outside the top list: its own population share (total capped at the max)             
      if(isIcon){ cnt[1]++; icons.push(x); }
      else if(ctx.majorSet.has(x) || (mj && mj.test(q))) cnt[2]++;
      else cnt[3]++;
    });
    cityGot = Math.min(cityGot, cmass);
    const v1=Math.min(cnt[1],t1), v2=Math.min(cnt[2],t2), v3=Math.min(cnt[3],t3);
    let cm=0; for(let k=1;k<=n;k++) cm+=cw(k);
    const mass = cm + TW[1]*t1 + TW[2]*t2 + TW[3]*t3, parkGot = TW[2]*pk, siteGot = TW[1]*v1+TW[2]*v2+TW[3]*v3+parkGot, got = cityGot+siteGot;
    // v3.3: small catalogs (e.g. Montenegro, Iceland) use a steeper curve so one trip is not half the country; full completion still = 104.
    const pe = 0.8 + 0.35*Math.max(0, Math.min(1, (60-mass)/32));
    const cal = (window.SCORE3CAL||CAL)[code]||1, got2 = cal*(P.cm*cityGot + P.sm*siteGot), B = Math.min(1, got2/mass), br = P.K*Math.pow(B,pe);
    // v3.2 time model: presence/time is only lightly scaled by breadth (g), so trips and living clearly count.
    // Trips: base for being there + days (diminishing) + repeat visits. Living: counts as presence and days, plus a
    // years term that grows past any trips-only total, so lived time always outweighs trips and never lowers the score.
    const tDays = ctx.weeks*7, lDays = ctx.livedMo*30.4, days = tDays + lDays, yrs = ctx.livedMo/12, g = 0.8 + 0.2*Math.min(1,3*B);
    const there = (ctx.trips>0 || ctx.livedMo>0) ? 1 : 0;
    const dDays = (there*P.base + P.dcap*(1-Math.exp(-days/30)))*g, dTrips = P.rep*(1-Math.exp(-Math.max(0,ctx.trips-1)/1.5))*g;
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
    const raw = P.cm*cityGot + P.sm*siteGot;  // split covB by raw share (CAL scales both sides, so parts sum to covB)
    const parts = {cities: raw? covB*P.cm*cityGot/raw : 0, sites: raw? covB*P.sm*(siteGot-parkGot)/raw : 0, parks: raw? covB*P.sm*parkGot/raw : 0, depth:dDays2, freq:0, born, lived, icon:0};
    return {B, parts, score: Math.min(100, 100*C+dDays2+born), tiers:{t1,t2,t3,v1,v2,v3,n,mass}, icons};
  }
  return {score, cw, CAT, ICONS};
})();
