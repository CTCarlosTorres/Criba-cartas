// Guarda en el móvil las imágenes de las cartas y los datos con huella (?v=): no cambian nunca con la misma dirección
const C='criba-img-1',D='criba-datos-1',MAX=1500;
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(clients.claim()));
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET')return;
// página aislada: así el navegador deja usar varios núcleos a la vez para reconocer los dibujos
if(r.mode==='navigate'&&u.origin===location.origin)return e.respondWith(fetch(r).then(p=>{if(!p.ok||p.type==='opaqueredirect')return p;const h=new Headers(p.headers);h.set('Cross-Origin-Embedder-Policy','credentialless');h.set('Cross-Origin-Opener-Policy','same-origin');return new Response(p.body,{status:p.status,statusText:p.statusText,headers:h})}));
if(u.hostname==='assets.tcgdex.net'&&r.destination==='image')e.respondWith(img(r,e));
else if(u.origin===location.origin&&/\/datos\/[^/]+$/.test(u.pathname)&&u.searchParams.has('v'))e.respondWith(dato(r,u))});
async function img(r,e){const c=await caches.open(C).catch(()=>null),h=c&&await c.match(r.url);if(h)return h;
let p;try{p=await fetch(r.url,{mode:'cors',credentials:'omit'})}catch{return fetch(r)}
if(p.ok&&c){const k=p.clone();e.waitUntil(c.put(r.url,k).then(()=>Math.random()<.02&&poda(c)).catch(()=>{}))}return p}
async function poda(c){const k=await c.keys();for(const x of k.slice(0,Math.max(0,k.length-MAX)))await c.delete(x)}
async function dato(r,u){const c=await caches.open(D).catch(()=>null),h=c&&await c.match(r.url);if(h)return h;const p=await fetch(r);if(p.ok&&c){const q=p.clone();(async()=>{for(const x of await c.keys())if(new URL(x.url).pathname===u.pathname)await c.delete(x);await c.put(r.url,q)})().catch(()=>{})}return p}
