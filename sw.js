const C='eva-v27';
self.addEventListener('install',e=>{self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;
  const u=new URL(e.request.url);
  // toujours la dernière version : on contourne aussi le cache de GitHub (10 min) pour les pages de l'appli
  const fresh=u.origin===location.origin?u.pathname+(u.search?u.search+'&':'?')+'_='+Date.now():e.request;
  e.respondWith(fetch(fresh,{cache:'no-store'}).then(r=>{const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp));return r}).catch(()=>caches.match(e.request)))});
