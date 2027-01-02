/* Atlas custom dropdown: enhances every native <select> in place. The native select stays in the DOM (hidden) so values, events and saving are unchanged. */
(function(){
  const ENH='adEnh', open={dd:null};
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const isCountry=s=>{ if(!window.atlasFlag||s.options.length<30) return false; let n=0; for(const o of s.options) if(o.value&&window.atlasFlag(o.value,20)) n++; return n>s.options.length*.6; };
  const flag=v=>{ try{ return v&&window.atlasFlag ? window.atlasFlag(v,20) : ''; }catch(e){ return ''; } };
  function label(s){ const o=s.options[s.selectedIndex]; const t=s._ad; if(!t) return; const c=o&&o.dataset.ico?o.dataset.ico:(t.country&&o?flag(o.value):''); t.btn.querySelector('.adv').innerHTML=(c?`<span class="adf">${c}</span>`:'')+`<span class="adt">${esc(o?o.text:'')}</span>`; }
  function close(focus){ const d=open.dd; if(!d) return; d.pop.remove(); d.btn.setAttribute('aria-expanded','false'); d.wrap.classList.remove('on'); open.dd=null; removeEventListener('resize',onRz); if(focus) d.btn.focus(); }
  const onRz=()=>open.dd&&place(open.dd);
  function place(d){ const r=d.btn.getBoundingClientRect(), p=d.pop, vw=innerWidth, vh=innerHeight, nav=(document.getElementById('nav')||{}).offsetHeight||0;
    p.classList.remove('sheet'); p.style.cssText=''; const w=Math.min(vw-16, Math.max(r.width, d.country?300:160)); const below=vh-nav-r.bottom-12, above=r.top-12, need=Math.min(260,p.scrollHeight||260), up=below<need&&above>below;
    p.style.left=Math.min(Math.max(8,r.left),vw-w-8)+'px'; p.style.width=w+'px'; p.style.maxHeight=Math.max(120,Math.min(380,(up?above:below)-6))+'px';
    if(d.few){ p.style.maxHeight='none'; const h=p.offsetHeight, b=r.bottom+6, t=b+h<=vh-8?b:r.top-6-h>=8?r.top-6-h:Math.max(8,vh-8-h); p.style.bottom='auto'; p.style.top=t+'px'; return; } // a short list always shows whole, no scrolling
    if(up){ p.style.top='auto'; p.style.bottom=(vh-r.top+6)+'px'; } else { p.style.bottom='auto'; p.style.top=(r.bottom+6)+'px'; } }
  function openDD(s){ const d=s._ad; if(open.dd===d) return close(); close(); if(s.disabled) return;
    const pop=document.createElement('div'); pop.className='adpop'; pop.setAttribute('role','presentation');
    pop.innerHTML=(d.country?`<div class="adsrch"><input type="search" placeholder="Search countries" aria-label="Search" autocomplete="off"></div>`:'')+`<div class="adlist" role="listbox"></div>`;
    const list=pop.querySelector('.adlist'), q=pop.querySelector('input');
    const opts=[...s.options].map((o,i)=>({i,v:o.value,t:o.text,dis:o.disabled,ic:o.dataset.ico||''}));
    let shown=[], act=-1;
    const render=()=>{ const f=(q&&q.value||'').trim().toLowerCase(); shown=f?window.atlasCountryFind(f,opts,o=>[o.v,o.t.replace(/ · On your map$/,'')]):opts; // only country lists have a search box
      list.innerHTML=shown.length?shown.map((o,k)=>`<div class="ado${o.i===s.selectedIndex?' sel':''}${o.dis?' dis':''}" role="option" data-k="${k}" aria-selected="${o.i===s.selectedIndex}">${o.ic?`<span class="adf">${o.ic}</span>`:d.country?`<span class="adf">${flag(o.v)}</span>`:''}<span class="adt">${esc(o.t)}</span>${o.i===s.selectedIndex?'<span class="adck">✓</span>':''}</div>`).join(''):'<div class="adno">No matches</div>';
      act=Math.max(0,shown.findIndex(o=>o.i===s.selectedIndex)); hl(true); };
    const hl=scroll=>{ list.querySelectorAll('.ado').forEach((e,k)=>e.classList.toggle('act',k===act)); const e=list.children[act]; if(scroll&&e&&e.scrollIntoView) e.scrollIntoView({block:'nearest'}); };
    const pick=k=>{ const o=shown[k]; if(!o||o.dis) return; const ch=s.selectedIndex!==o.i; s.selectedIndex=o.i; label(s); close(true); if(ch){ s.dispatchEvent(new Event('input',{bubbles:true})); s.dispatchEvent(new Event('change',{bubbles:true})); } };
    list.addEventListener('click',e=>{ const o=e.target.closest('.ado'); if(o) pick(+o.dataset.k); });
    list.addEventListener('mousemove',e=>{ const o=e.target.closest('.ado'); if(o&&+o.dataset.k!==act){ act=+o.dataset.k; hl(false); } });
    pop.addEventListener('keydown',e=>{ if(e.key==='ArrowDown'){ act=Math.min(shown.length-1,act+1); hl(true); e.preventDefault(); } else if(e.key==='ArrowUp'){ act=Math.max(0,act-1); hl(true); e.preventDefault(); } else if(e.key==='Home'&&!q){ act=0; hl(true); } else if(e.key==='End'&&!q){ act=shown.length-1; hl(true); } else if(e.key==='Enter'){ pick(act); e.preventDefault(); } else if(e.key==='Escape'){ close(true); e.preventDefault(); e.stopPropagation(); } else if(e.key==='Tab'){ close(false); }
      else if(!q&&e.key.length===1){ const k=shown.findIndex((o,j)=>j>act&&o.t.toLowerCase().startsWith(e.key.toLowerCase())); const k2=k>=0?k:shown.findIndex(o=>o.t.toLowerCase().startsWith(e.key.toLowerCase())); if(k2>=0){ act=k2; hl(true); } } });
    if(q) q.addEventListener('input',render);
    pop.tabIndex=-1;
    document.body.appendChild(pop); d.pop=pop; open.dd=d; d.btn.setAttribute('aria-expanded','true'); d.wrap.classList.add('on');
    render(); d.few=opts.length<=6; place(d); addEventListener('resize',onRz);
    setTimeout(()=>{ if(q&&innerWidth>560) q.focus(); else (q&&innerWidth<=560?pop:pop).focus({preventScroll:true}); },0);
  }
  function enhance(s){ if(s[ENH]||s.multiple||s.closest('.adpop')) return; s[ENH]=1;
    const wrap=document.createElement('span'); wrap.className='adw'; const btn=document.createElement('button'); btn.type='button'; btn.className='adbtn';
    btn.setAttribute('aria-haspopup','listbox'); btn.setAttribute('aria-expanded','false');
    const al=s.getAttribute('aria-label'); if(al) btn.setAttribute('aria-label',al);
    if(s.id){ const lb=document.querySelector(`label[for="${s.id}"]`); if(lb){ lb.id=lb.id||('l_'+s.id); btn.setAttribute('aria-labelledby',lb.id+' '+(btn.id='b_'+s.id)); lb.addEventListener('click',e=>{ e.preventDefault(); btn.focus(); }); } }
    btn.innerHTML='<span class="adv"></span><span class="adcar" aria-hidden="true"></span>';
    s.parentNode.insertBefore(wrap,s); wrap.appendChild(s); wrap.appendChild(btn); s.classList.add('adnat'); s.tabIndex=-1; s.setAttribute('aria-hidden','true');
    s._ad={s,wrap,btn,country:isCountry(s)}; label(s);
    btn.addEventListener('click',()=>openDD(s));
    btn.addEventListener('keydown',e=>{ if(['ArrowDown','ArrowUp','Enter',' '].includes(e.key)){ e.preventDefault(); if(open.dd!==s._ad) openDD(s); } });
    s.addEventListener('change',()=>label(s));
    new MutationObserver(()=>{ s._ad.country=isCountry(s); label(s); }).observe(s,{childList:true,subtree:true,attributes:true});
  }
  // programmatic value changes keep the label in sync
  for(const k of ['value','selectedIndex']){ const desc=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,k); Object.defineProperty(HTMLSelectElement.prototype,k,{configurable:true,enumerable:desc.enumerable,get:desc.get,set(v){ desc.set.call(this,v); if(this._ad) label(this); }}); }
  document.addEventListener('pointerdown',e=>{ const d=open.dd; if(d&&!d.pop.contains(e.target)&&!d.wrap.contains(e.target)) close(); },true);
  document.addEventListener('scroll',e=>{ const d=open.dd; if(d&&!d.pop.contains(e.target)) { close(); } },true);
  const scan=root=>{ if(root.tagName==='SELECT') enhance(root); else if(root.querySelectorAll) root.querySelectorAll('select').forEach(enhance); };
  const go=()=>{ scan(document.body); new MutationObserver(ms=>{ for(const m of ms) m.addedNodes.forEach(scan); if(open.dd&&!document.body.contains(open.dd.btn)) close(); }).observe(document.body,{childList:true,subtree:true}); };
  document.readyState==='loading'?document.addEventListener('DOMContentLoaded',go):go();
})();
