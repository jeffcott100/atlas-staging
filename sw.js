// Notifications only: nothing is cached and no page request goes through here.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
const HERE=self.registration.scope, windows=()=>self.clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>l.filter(c=>c.url.startsWith(HERE)));
self.addEventListener('push',e=>{ let d={}; try{ d=e.data.json(); }catch(x){} e.waitUntil((async()=>{
  const chat=/^chat-(.+)$/.exec(d.tag||''), open=await windows();
  if(chat) for(const c of open) if(c.visibilityState==='visible'){ // that chat is already on screen here
    const on=await new Promise(r=>{ const m=new MessageChannel(); m.port1.onmessage=x=>r(x.data); c.postMessage({atlas:'chat?'},[m.port2]); setTimeout(r,700,null); }); if(on===chat[1]) return; }
  await self.registration.showNotification(d.t||'Atlas',{body:d.b||'Something new is waiting',tag:d.tag||'atlas',renotify:false,icon:'assets/img/icon-192.png',badge:'assets/img/badge-96.png',data:{u:d.u||'#/'}}); })()); });
self.addEventListener('notificationclick',e=>{ e.notification.close(); const u=(e.notification.data||{}).u||'#/'; e.waitUntil((async()=>{
  const l=await windows(), c=l.find(x=>x.focused)||l.find(x=>x.visibilityState==='visible')||l[0];
  if(c){ try{ const f=await c.focus(); const ok=await new Promise(r=>{ const m=new MessageChannel(); m.port1.onmessage=()=>r(1); (f||c).postMessage({atlas:'go',u},[m.port2]); setTimeout(r,1500,0); }); if(ok) return; }catch(x){} }
  await self.clients.openWindow(HERE+u); })()); });
