// Dec 27: vibe tags per place (beach, desert, mountains, big city, historic, wild, lakes & rivers) for "For you" match-by-vibe.
(function(){
const KW={
 beach:/\b(beach|beaches|coast|coastal|island|islands|isla|ilha|bay|reef|lagoon|seaside|riviera|archipelago|atoll|coral|shore|cove|marine|keys|seashore|cays?)\b/,
 desert:/\b(desert|dunes?|sahara|canyon|canyonlands|arches|mesa|oasis|badlands|wadi|petra|death valley|joshua tree|saguaro|namib|gobi|atacama|petrified|white sands|wadi rum)\b/,
 mountains:/\b(mountains?|mount|mt|alps|alpine|peaks?|glaciers?|volcano(es)?|volcanic|himalaya[ns]?|andes|rocky|rockies|highlands?|sierra|massif|fjords?|summit|dolomites|fuji|everest|kilimanjaro|denali|yosemite|patagonia|ranges?)\b/,
 wild:/\b(forest|forests|jungle|rainforest|woods|redwoods?|sequoia|wildlife|safari|savann?ah?|game reserve|serengeti|everglades)\b/,
 water:/\b(lakes?|falls|waterfalls?|rivers?|wetlands?|delta|gorge|hot springs|geysers?)\b/,
 historic:/\b(historic|historical|old town|old city|medieval|ancient|cathedral|palace|forts?|fortress|archaeolog\w*|ruins|citadel|abbey|monaster\w*|temples?|pyramids?|castle|walled|roman|mosque|heritage)\b/
};
const KIND={reef:'beach',desert:'desert',canyon:'desert',mountain:'mountains',glacier:'mountains',volcano:'mountains',forest:'wild',waterfall:'water',castle:'historic',ruins:'historic',monument:'historic',church:'historic',temple:'historic',pyramid:'historic',mosque:'historic',town:'historic',rockart:'historic'};
const L=s=>new Set(s.split('|'));
const BEACH=L('Miami|Miami Beach|Honolulu|San Diego|Los Angeles|Santa Monica|Malibu|Cancún|Cancun|Tulum|Playa del Carmen|Puerto Vallarta|Cabo San Lucas|Rio de Janeiro|Salvador|Florianópolis|Fortaleza|Recife|Natal|Sydney|Gold Coast|Perth|Cairns|Byron Bay|Barcelona|Málaga|Malaga|Marbella|Valencia|Alicante|Palma|Ibiza|Nice|Cannes|Saint-Tropez|Lisbon|Faro|Lagos|Cascais|Tel Aviv|Dubrovnik|Split|Mykonos|Santorini|Heraklion|Rhodes|Antalya|Bodrum|Phuket|Pattaya|Krabi|Bali|Denpasar|Kuta|Da Nang|Nha Trang|Goa|Cape Town|Durban|Mombasa|Zanzibar|Havana|Varadero|San Juan|Punta Cana|Montego Bay|Nassau|Cartagena|Panama City|Tamarindo|Mar del Plata|Punta del Este|Viña del Mar|Lima|Acapulco|Mazatlán|Fort Lauderdale|Tampa|Clearwater|Key West|Virginia Beach|Myrtle Beach|Charleston|Savannah|Cebu|Boracay|Male|Colombo|Muscat|Sharm El Sheikh|Hurghada|Alexandria|Tangier|Agadir|Essaouira|Tunis|Sousse|Naples|Amalfi|Positano|Sorrento|Brighton|Biarritz|Auckland|Busan|Okinawa|Naha|Penang|Langkawi|Boracay|Waikiki|Kona|Lahaina|Santa Barbara|San Sebastián|Benidorm|Tenerife|Las Palmas|Funchal|Ayia Napa|Limassol|Paphos|Sliema|Valletta|Budva|Kotor|Sochi|Batumi|Odesa|Gdańsk|Kiel|Hvar');
const DESERT=L('Las Vegas|Phoenix|Scottsdale|Tucson|Palm Springs|Albuquerque|Santa Fe|Sedona|El Paso|Dubai|Abu Dhabi|Doha|Riyadh|Jeddah|Kuwait City|Muscat|Marrakech|Marrakesh|Ouarzazate|Merzouga|Cairo|Luxor|Aswan|Giza|Amman|Petra|Aqaba|Eilat|Jerusalem|Alice Springs|Windhoek|Swakopmund|Timbuktu|Nouakchott|Khartoum|Tamanrasset|San Pedro de Atacama|Calama|Arica|Hermosillo|Mexicali|Yazd|Kerman|Jaisalmer|Jodhpur|Bikaner|Ulaanbaatar|Dunhuang|Turpan|Kashgar|Khiva|Bukhara|Ashgabat|Mesa|Henderson|Reno|St. George|Moab');
const MOUNT=L('Denver|Boulder|Aspen|Vail|Salt Lake City|Park City|Jackson|Bozeman|Missoula|Flagstaff|Asheville|Boise|Anchorage|Juneau|Banff|Canmore|Whistler|Calgary|Vancouver|Innsbruck|Salzburg|Hallstatt|Zermatt|Interlaken|Lucerne|Davos|St. Moritz|Grindelwald|Lauterbrunnen|Chamonix|Annecy|Grenoble|Cortina d\'Ampezzo|Bolzano|Bled|Andorra la Vella|Cusco|Machu Picchu|La Paz|Quito|Bogotá|Medellín|Mendoza|Bariloche|El Calafate|Ushuaia|Puerto Natales|Kathmandu|Pokhara|Thimphu|Paro|Leh|Shimla|Manali|Darjeeling|Rishikesh|Lhasa|Queenstown|Wanaka|Chiang Mai|Sapa|Hakone|Takayama|Nagano|Sapporo|Arusha|Moshi|Addis Ababa|Tbilisi|Kazbegi|Yerevan|Almaty|Bishkek|Tromsø|Bergen|Reykjavik|Akureyri|Sintra|Granada|Cuenca|Kandy|Ella|Nuwara Eliya|Baguio|Cameron Highlands|Mexico City|Oaxaca|San Cristóbal de las Casas|Guatemala City|Antigua Guatemala|Sucre|Huaraz|Arequipa|Zakopane|Brașov|Sarajevo');
const BIGC=L('New York|New York City|Los Angeles|Chicago|Houston|San Francisco|Toronto|Montreal|Mexico City|São Paulo|Rio de Janeiro|Buenos Aires|Lima|Bogotá|Santiago|London|Paris|Berlin|Madrid|Barcelona|Rome|Milan|Istanbul|Moscow|Saint Petersburg|Amsterdam|Vienna|Prague|Budapest|Warsaw|Munich|Hamburg|Tokyo|Osaka|Seoul|Beijing|Shanghai|Hong Kong|Shenzhen|Guangzhou|Taipei|Singapore|Bangkok|Kuala Lumpur|Jakarta|Manila|Ho Chi Minh City|Hanoi|Mumbai|Delhi|New Delhi|Bangalore|Kolkata|Dubai|Cairo|Lagos|Johannesburg|Nairobi|Sydney|Melbourne|Tel Aviv|Riyadh|Tehran|Karachi|Dhaka|Philadelphia|Washington|Washington, D.C.|Boston|Miami|Atlanta|Dallas|Seattle|Las Vegas');
const C={};
function placeText(c,n,t){ const I=(window.MK&&window.MK.INFO)||null; let d='';
  if(I){ const s=I.s&&I.s[n]; if(s) d+=' '+s[1]; const p=I.n&&I.n[c+'|'+n]; if(p) d+=' '+p[1]; const q=I.p&&I.p[n]; if(q) d+=' '+q[1]; }
  return (n+' '+d).toLowerCase(); }
function vibes(c,n,t){ if(!n) return new Set(); const k=c+'|'+n+'|'+(t||''), I=(window.MK&&window.MK.INFO); if(C[k]&&(C[k].i||!I)) return C[k].v;
  const v=new Set(), txt=placeText(c,n,t), w=(window.WHC||[]).find(r=>r[0]===n);
  if(w&&KIND[w[5]]) v.add(KIND[w[5]]);
  if(t==='city'){
    if(BEACH.has(n)) v.add('beach'); if(DESERT.has(n)) v.add('desert'); if(MOUNT.has(n)) v.add('mountains');
    const R=(window.CITYRANK||{})[c]||[]; if(BIGC.has(n)||(R.indexOf(n)>-1&&R.indexOf(n)<1&&R.length>=10)) v.add('big city');
    const nl=n.toLowerCase(); if((window.WHC||[]).some(r=>r[4]!=='N'&&(r[1]||[]).includes(c)&&r[0].toLowerCase().includes(nl))) v.add('historic');
  } else {
    Object.keys(KW).forEach(x=>{ if(KW[x].test(txt)) v.add(x); });
    if(t==='site'&&w&&w[4]==='C'&&!v.size) v.add('historic');
    if(t==='nature'&&!v.size) v.add('wild');
  }
  C[k]={v,i:!!I}; return v; }
window.VIBES=vibes;
window.VIBE_LABEL={beach:'beach','desert':'desert',mountains:'mountains','big city':'big city',historic:'historic',wild:'wild nature',water:'lakes & rivers'};
})();
