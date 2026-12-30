// Several devices, one account. Three versions of the saved data go in: base (what this screen last had in common with the server), local, remote. One comes out.
// Rules: a change made on one side only is kept. Lists of places keep what either side added and drop what either side removed.
// The same detail changed on both sides: the newer edit wins (lw = the local one is newer). Edited on one side, deleted on the other: the edited one stays.
(function(root){
const canon=v=>Array.isArray(v)?'['+v.map(x=>canon(x===undefined?null:x)).join()+']':v&&typeof v==='object'?'{'+Object.keys(v).filter(k=>v[k]!==undefined).sort().map(k=>JSON.stringify(k)+':'+canon(v[k])).join()+'}':v===undefined?'~':JSON.stringify(v);
const eq=(a,b)=>a===b||canon(a)===canon(b), isO=v=>!!v&&typeof v==='object'&&!Array.isArray(v), arr=v=>Array.isArray(v)?v:[], strs=a=>a.every(x=>typeof x==='string');
const ident=x=>isO(x)?(x.id!=null?'#'+x.id:x.c&&x.n?x.c+'|'+x.n:null):null;
const set3=(b,l,r)=>{ const B=new Set(b), L=new Set(l), R=new Set(r); return [...new Set([...r.filter(x=>L.has(x)||!B.has(x)),...l.filter(x=>!B.has(x))])]; };
function m3(b,l,r,lw){ if(eq(l,r)||eq(r,b)) return l; if(eq(l,b)) return r; if(l===undefined) return r; if(r===undefined) return l;
  if(isO(l)&&isO(r)){ const B=isO(b)?b:{}, o={}; new Set([...Object.keys(r),...Object.keys(l)]).forEach(k=>{ const v=m3(B[k],l[k],r[k],lw); if(v!==undefined) o[k]=v; }); return o; }
  if(Array.isArray(l)&&Array.isArray(r)){ const B=arr(b); if(strs(l)&&strs(r)) return set3(B,l,r);
    if([...l,...r,...B].every(x=>ident(x)!==null)){ const m=a=>new Map(a.map(x=>[ident(x),x])), bm=m(B), lm=m(l), rm=m(r); return [...new Set([...rm.keys(),...lm.keys()])].map(k=>m3(bm.get(k),lm.get(k),rm.get(k),lw)).filter(x=>x!==undefined); } }
  return lw?l:r; }
// One trip or home changed on both sides. Fields that only make sense together move together.
const UNITS=[['start','end','year','ord','nd','imp'],['lived','current','still','bornSpan','outL','city']];
function trip3(b,l,r,lw){ if(eq(l,r)||eq(r,b)) return l; if(eq(l,b)) return r; const B=b||{}, o={...m3(B,l,r,lw)}, sub=(t,u)=>Object.fromEntries(u.filter(k=>t[k]!==undefined).map(k=>[k,t[k]]));
  UNITS.forEach(u=>{ const x=sub(B,u), y=sub(l,u), z=sub(r,u), v=eq(y,x)?z:eq(z,x)?y:lw?y:z; u.forEach(k=>delete o[k]); Object.assign(o,v); }); o.places=set3(arr(B.places),arr(l.places),arr(r.places)); o.id=(lw?l:r).id; return o; }
const kind=t=>t.user+'|'+t.country+'|'+(t.terr||'')+'|'+(+t.lived>0?'L':t.outL?'O':'V'), fresh=t=>/^c/.test(String(t.id))||!!t.nd; // c...: saved by the country card, which replaces the country's records with new ones
function trips3(b,l,r,lw){ const idm=a=>new Map(a.map(t=>[String(t.id),t])), bm=idm(b), lm=idm(l), rm=idm(r), by=a=>{ const m=new Map(); a.forEach(t=>{ const k=kind(t); m.has(k)?m.get(k).push(t):m.set(k,[t]); }); return m; }, bk=by(b), lk=by(l), rk=by(r), done=new Set(), out=[], sig=a=>canon([...a].sort((x,y)=>String(x.id)<String(y.id)?-1:1));
  new Set([...rk.keys(),...lk.keys()]).forEach(k=>{ const x=bk.get(k)||[], y=lk.get(k)||[], z=rk.get(k)||[]; if(!y.length||!z.length||sig(x)===sig(y)||sig(x)===sig(z)||sig(y)===sig(z)) return;
    const nw=(a,m)=>a.filter(t=>!bm.has(String(t.id))), yn=nw(y), zn=nw(z); if(!yn.some(t=>fresh(t)&&!rm.has(String(t.id)))&&!zn.some(t=>fresh(t)&&!lm.has(String(t.id)))) return; // same records on both sides: matched by id below
    [...y,...z].forEach(t=>done.add(String(t.id)));
    if(y.length===1&&z.length===1&&x.length<2&&(fresh(y[0])||bm.has(String(y[0].id)))&&(fresh(z[0])||bm.has(String(z[0].id)))){ const Y=y[0], Z=z[0]; out.push(!!Y.nd!==!!Z.nd&&!x.length ? {...(Y.nd?Z:Y),places:[...new Set([...arr(Y.places),...arr(Z.places)])]} : trip3(x[0],Y,Z,lw)); return; } // the same card saved on both sides
    const real=a=>a.some(t=>!t.nd), W=(real(y)===real(z)?lw:real(y))?y:z, O=W===y?z:y, pl=a=>[...new Set(a.flatMap(t=>arr(t.places)))], P=new Set(set3(pl(x),pl(y),pl(z))), own=O.filter(t=>!bm.has(String(t.id))&&!fresh(t)&&!W.some(w=>w.id===t.id)); // a separate trip added by hand always stays
    const keep=[...W,...own].map(t=>({...t,places:arr(t.places).filter(p=>P.has(p))})), got=new Set(pl(keep)), miss=[...P].filter(p=>!got.has(p)); if(miss.length) keep[0].places=[...keep[0].places,...miss]; out.push(...keep); });
  new Set([...rm.keys(),...lm.keys()]).forEach(id=>{ if(done.has(id)) return; const x=bm.get(id), y=lm.get(id), z=rm.get(id); if(y&&z) return void out.push(trip3(x,y,z,lw)); const t=y||z, gone=x&&eq(x,t); if(gone) return;
    if(x&&(y?r:l).some(q=>kind(q)===kind(t)&&!bm.has(String(q.id)))&&!done.has(id)) { const q=out.find(q=>kind(q)===kind(t)); if(q){ q.places=[...new Set([...arr(q.places),...arr(t.places)])]; return; } } out.push(t); });
  const cur=out.filter(t=>+t.lived>0&&t.current); if(cur.length>1){ const w=(lw?l:r).filter(t=>t.current).map(kind), k=cur.find(t=>w.includes(kind(t)))||cur[0]; out.forEach((t,i)=>{ if(t!==k&&t.current){ out[i]={...t}; delete out[i].current; } }); } // one current home
  return out; }
function passport(b,l,r,lw){ const o=m3({...b,trips:0},{...l,trips:0},{...r,trips:0},lw); o.trips=trips3(arr(b.trips),arr(l.trips),arr(r.trips),lw); return o; }
const parse=s=>{ try{ return JSON.parse(s); }catch(e){ return undefined; } };
function value(k,b,l,r,lw){ if(l===r||r===b) return l; if(l===b) return r; if(l===undefined) return r; if(r===undefined) return l; const L=parse(l), R=parse(r), B=parse(b); if(!L||!R||typeof L!=='object'||typeof R!=='object') return lw?l:r;
  if(k==='passport.v2') return JSON.stringify(passport(isO(B)?B:{},L,R,lw)); return JSON.stringify(m3(B===null?undefined:B,L,R,lw)); }
// b, l, r: {storage key: string}
function state(b,l,r,lw){ b=b||{}; const o={}; new Set([...Object.keys(r),...Object.keys(l)]).forEach(k=>{ const v=value(k,b[k],l[k],r[k],lw); if(v!==undefined) o[k]=v; }); return o; }
const sameV=(a,b)=>a===b||(a!==undefined&&b!==undefined&&(x=>x&&typeof x==='object')(parse(a))&&eq(parse(a),parse(b))), same=(a,b)=>{ if(!a||!b) return false; const k=new Set([...Object.keys(a),...Object.keys(b)]); return [...k].every(x=>sameV(a[x],b[x])); };
const X={state,value,same}; root.ATLAS_MERGE=X; if(typeof module!=='undefined') module.exports=X;
})(typeof window!=='undefined'?window:globalThis);
