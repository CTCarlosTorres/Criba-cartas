// Motor propio: encuentra cartas, las endereza, lee el texto y lo coteja con el catálogo. No usa Claude.
window.Motor=(()=>{
const RUTA=new URL('.',document.currentScript.src).href;
let crear=null,cv=null,ocr=null,cat=null,idx=null,cargando=null;
const norm=s=>String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const script=u=>new Promise((r,j)=>{const s=document.createElement('script');s.src=u;s.onload=r;s.onerror=()=>j(new Error('No se pudo cargar '+u));document.head.append(s)});

// palabras impresas en casi todas las cartas: no sirven para reconocer ninguna
const COMUN=new Set('energia energias energie energy energiak debilidad debolezza weakness faiblesse schwache fraqueza resistencia resistenza resistance resistenz retirada ritirata retreat retraite ruckzug recuo costo costes carta cartas carte card cards pokemon ataque ataques attacco attack attaque angriff basico basica base basic fase stage niveau evoluciona evolves evolution evolucion entrenador allenatore trainer dresseur partidario aiuto supporter objeto item turno turn tour banca bench activo active rival opponent mano hand baraja mazzo deck guardia para con una los las del der die das les des the and tua tuo tus tuyos este esta questo questa questi this that puedes puoi you can may moneda coin puntos dano damage'.split(' '));
function indexar(){idx={pal:new Map(),lon:[],ef:[]};const df=new Map();cat.cards.forEach((c,i)=>{const w=new Map();for(const n of c[3])for(const p of norm(n).split(' '))if(p.length>2&&!COMUN.has(p))w.set(p,2);for(const a of c[4])for(const n of a[0])for(const p of norm(n).split(' '))if(p.length>2&&!COMUN.has(p)&&!w.has(p))w.set(p,1);for(const t of c[9]||[]){const e=new Set(norm(t).split(' ').filter(p=>p.length>3&&!COMUN.has(p)));idx.ef.push([i,e])}
for(const [p,k] of w){let l=idx.pal.get(p);if(!l)idx.pal.set(p,l=[]);l.push(i,k)}});
for(const p of idx.pal.keys())(idx.lon[p.length]=idx.lon[p.length]||[]).push(p)}
async function cargar(aviso=()=>{}){return cargando=cargando||(async()=>{aviso('Cargando el catálogo de cartas');if(!cat){cat=await(await fetch(RUTA+'datos/cartas.json')).json();indexar()}
aviso('Cargando el detector');await script(RUTA+'v/opencv.js');cv=window.cv;if(cv instanceof Promise)cv=await cv;else if(!cv.Mat)await new Promise(r=>cv.onRuntimeInitialized=r);
aviso('Cargando el lector de texto');await script(RUTA+'v/tesseract.min.js');const {gz}=await(await fetch(RUTA+'datos/letras.json')).json();const data=Uint8Array.from(atob(gz),c=>c.charCodeAt(0));
crear=()=>Tesseract.createWorker([{code:'spa',data:data.slice()}],1,{workerPath:RUTA+'v/worker.min.js',corePath:RUTA+'v/tesseract-core-simd-lstm.wasm.js',cacheMethod:'none'});ocr=await crear();libres.push(ocr)})().catch(e=>{cargando=null;throw e})}

// ---- Encontrar cartas ----
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function corte(a,b){const [vx,vy,x,y]=a,[wx,wy,u,v]=b,d=vx*wy-vy*wx;if(Math.abs(d)<1e-6)return null;const t=((u-x)*wy-(v-y)*wx)/d;return[x+vx*t,y+vy*t]}
function afinar(pts,q){// recta por el centro de cada lado: así las esquinas redondeadas no recortan la carta
const L=[];for(let i=0;i<4;i++){const A=q[i],B=q[(i+1)%4],l=dist(A,B),ux=(B[0]-A[0])/l,uy=(B[1]-A[1])/l,s=[];for(const p of pts){const t=((p[0]-A[0])*ux+(p[1]-A[1])*uy)/l,d=Math.abs((p[0]-A[0])*uy-(p[1]-A[1])*ux);if(t>.12&&t<.88&&d<l*.03)s.push(p[0],p[1])}
if(s.length<8)return q;const m=cv.matFromArray(s.length/2,1,cv.CV_32FC2,s),o=new cv.Mat();cv.fitLine(m,o,cv.DIST_HUBER,0,.01,.01);L.push([...o.data32F]);m.delete();o.delete()}
const r=[0,1,2,3].map(i=>corte(L[(i+3)%4],L[i]));return r.every((p,i)=>p&&dist(p,q[i])<dist(q[0],q[2])*.08)?r:q}
function ordenar(q){const c=[0,1].map(k=>q.reduce((a,p)=>a+p[k],0)/4);q=[...q].sort((a,b)=>Math.atan2(a[1]-c[1],a[0]-c[0])-Math.atan2(b[1]-c[1],b[0]-c[0]));let i=q.reduce((m,p,i)=>p[0]+p[1]<q[m][0]+q[m][1]?i:m,0);q=[0,1,2,3].map(k=>q[(k+i)%4]);if(dist(q[0],q[1])+dist(q[2],q[3])>dist(q[1],q[2])+dist(q[3],q[0]))q=[q[3],q[0],q[1],q[2]];return q}
function detectar(cn){const k=Math.min(1,1100/Math.max(cn.width,cn.height)),W=Math.round(cn.width*k),H=Math.round(cn.height*k),t=document.createElement('canvas');t.width=W;t.height=H;t.getContext('2d').drawImage(cn,0,0,W,H);
const src=cv.imread(t),rgb=new cv.Mat(),lab=new cv.Mat(),ch=new cv.MatVector(),out=[];cv.cvtColor(src,rgb,cv.COLOR_RGBA2RGB);cv.cvtColor(rgb,lab,cv.COLOR_RGB2Lab);cv.split(lab,ch);
const K=cv.Mat.ones(3,3,cv.CV_8U);
const mira=(bin,fuente)=>{const cs=new cv.MatVector(),h=new cv.Mat();cv.findContours(bin,cs,h,cv.RETR_LIST,cv.CHAIN_APPROX_NONE);for(let i=0;i<cs.size();i++){const c=cs.get(i);if(c.rows<120){c.delete();continue}const hu=new cv.Mat();cv.convexHull(c,hu);const ah=cv.contourArea(hu);if(ah>W*H*.012&&ah<W*H*.97){const per=cv.arcLength(hu,true);for(const e of [.02,.035,.05]){const a=new cv.Mat();cv.approxPolyDP(hu,a,e*per,true);if(a.rows===4){let q=[0,1,2,3].map(j=>[a.data32S[j*2],a.data32S[j*2+1]]);const P=[];for(let j=0;j<c.rows;j+=2)P.push([c.data32S[j*2],c.data32S[j*2+1]]);q=ordenar(afinar(P,ordenar(q)));const w=(dist(q[0],q[1])+dist(q[2],q[3]))/2,l=(dist(q[1],q[2])+dist(q[3],q[0]))/2,r=w/l,par=Math.min(dist(q[0],q[1])/dist(q[2],q[3]),dist(q[2],q[3])/dist(q[0],q[1]))*Math.min(dist(q[1],q[2])/dist(q[3],q[0]),dist(q[3],q[0])/dist(q[1],q[2]));
// cuánto del borde se apoya en puntos reales
const L=new Set(P.map(p=>(p[0]>>2)+','+(p[1]>>2)));let ok=0,n=0;for(let s=0;s<4;s++){const A=q[s],B=q[(s+1)%4];for(let u=.1;u<.91;u+=.04){n++;const x=(A[0]+(B[0]-A[0])*u)>>2,y=(A[1]+(B[1]-A[1])*u)>>2;let f=0;for(let dx=-1;dx<2&&!f;dx++)for(let dy=-1;dy<2;dy++)if(L.has((x+dx)+','+(y+dy))){f=1;break}ok+=f}}
const ap=ok/n;if(r>.58&&r<.86&&par>.6&&ap>.55)out.push({q,w,l,r,ap,area:w*l,s:ap*1.2+par*.4-Math.abs(r-.716)*5});a.delete();break}a.delete()}}hu.delete();c.delete()}cs.delete();h.delete()};
for(let c=0;c<3;c++){const g=ch.get(c),b=new cv.Mat(),e=new cv.Mat();cv.GaussianBlur(g,b,new cv.Size(5,5),0);for(const [lo,hi] of c?[[12,36],[30,90]]:[[20,60],[50,150]]){cv.Canny(b,e,lo,hi);cv.dilate(e,e,K);mira(e)}cv.threshold(b,e,0,255,cv.THRESH_BINARY+cv.THRESH_OTSU);mira(e);g.delete();b.delete();e.delete()}
{const h=new cv.Mat(),v=new cv.MatVector(),e=new cv.Mat();cv.cvtColor(rgb,h,cv.COLOR_RGB2HSV);cv.split(h,v);const s=v.get(1);cv.threshold(s,e,0,255,cv.THRESH_BINARY+cv.THRESH_OTSU);mira(e);s.delete();h.delete();v.delete();e.delete()}
let TL;{const m=new cv.Mat();cv.medianBlur(lab,m,9);TL=new Uint8Array(m.data);const D=m.data,mu=[0,0,0],bo=[];for(let y=0;y<H;y+=3)for(let x=0;x<W;x+=3)if(x<W*.05||x>W*.95||y<H*.05||y>H*.95)bo.push((y*W+x)*3);for(const c of [0,1,2]){const v=bo.map(i=>D[i+c]).sort((a,b)=>a-b);mu[c]=v[v.length>>1]}const sd=[0,1,2].map(c=>{const v=bo.map(i=>Math.abs(D[i+c]-mu[c])).sort((a,b)=>a-b);return Math.max(c?2.5:7,v[Math.floor(v.length*.7)]*1.5)});
for(const u of [2.2,3.5,5]){const e=cv.Mat.zeros(H,W,cv.CV_8U);for(let i=0;i<W*H;i++){const a=(D[i*3]-mu[0])/sd[0],b=(D[i*3+1]-mu[1])/sd[1],c=(D[i*3+2]-mu[2])/sd[2];if(a*a+b*b+c*c>u*u*1.5)e.data[i]=255}const K9=cv.Mat.ones(9,9,cv.CV_8U);cv.morphologyEx(e,e,cv.MORPH_CLOSE,K9);cv.morphologyEx(e,e,cv.MORPH_OPEN,K9);mira(e);K9.delete();e.delete()}
for(const c of [0,1,2]){const g=new cv.Mat(),v=new cv.MatVector();cv.split(m,v);v.get(c).copyTo(g);const K5=cv.Mat.ones(5,5,cv.CV_8U);cv.Canny(g,g,c?8:25,c?24:70);cv.dilate(g,g,K5);mira(g);g.delete();v.delete();K5.delete()}m.delete()}
[src,rgb,lab,ch,K].forEach(m=>m.delete());
// el borde de verdad cambia de color por dentro y por fuera; una sombra apenas
{const D=TL,at=(x,y)=>{x=Math.max(0,Math.min(W-1,Math.round(x)));y=Math.max(0,Math.min(H-1,Math.round(y)));const i=(y*W+x)*3;return[D[i],D[i+1],D[i+2]]};for(const o of out){const c=[0,1].map(k=>o.q.reduce((a,p)=>a+p[k],0)/4),v=[];for(let s=0;s<4;s++){const A=o.q[s],B=o.q[(s+1)%4];let t=0,n=0;for(let u=.12;u<.89;u+=.07){const x=A[0]+(B[0]-A[0])*u,y=A[1]+(B[1]-A[1])*u,l=Math.hypot(B[0]-A[0],B[1]-A[1]),nx=-(B[1]-A[1])/l,ny=(B[0]-A[0])/l,d=Math.max(4,o.w*.02),a=at(x+nx*d,y+ny*d),b=at(x-nx*d,y-ny*d);t+=Math.hypot(a[0]-b[0],2*(a[1]-b[1]),2*(a[2]-b[2]));n++}v.push(t/n)}o.co=Math.min(...v);o.s+=Math.min(1,o.co/28)*.8-.4}}
// agrupar las propuestas que se pisan
const cen=q=>[0,1].map(k=>q.reduce((a,p)=>a+p[k],0)/4),dentro=(p,q)=>q.every((a,i)=>{const b=q[(i+1)%4];return(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])>=0});
out.sort((a,b)=>b.s-a.s);const g=[];for(const o of out){const c=cen(o.q);const d=g.find(x=>dentro(c,x[0].q)&&dentro(cen(x[0].q),o.q));if(!d)g.push([o]);else if(d.length<4&&d.every(x=>x.q.some((p,i)=>dist(p,o.q[i])>o.w*.035)))d.push(o)}
// lo pequeño dentro de otra carta (dibujos, recuadros) no es una carta
const gr=g.filter(a=>!g.some(b=>b!==a&&b[0].area>a[0].area*1.6&&b[0].s>.5&&dentro(cen(a[0].q),b[0].q)&&!esMarco(b[0],g)));
function esMarco(b,g){return g.filter(a=>a[0]!==b&&a[0].area<b.area*.5&&a[0].area>b.area*.05&&dentro(cen(a[0].q),b.q)).length>=3}
const top=Math.max(0,...gr.map(x=>x[0].s));return hoja(gr.filter(x=>!esMarco(x[0],g)&&(gr.length<2||x[0].s>top-.6)&&x[0].w>W*.09).slice(0,20).map(x=>x.map(o=>({q:o.q.map(p=>[p[0]/W,p[1]/H]),s:o.s,r:o.r}))))}

// Página de álbum: ordena por filas y añade los huecos de la rejilla donde no se vio carta
function hoja(g){const C=g.map(x=>{const q=x[0].q;return{x,q,c:[0,1].map(k=>q.reduce((a,p)=>a+p[k],0)/4),w:(Math.abs(q[1][0]-q[0][0])+Math.abs(q[2][0]-q[3][0]))/2,h:(Math.abs(q[3][1]-q[0][1])+Math.abs(q[2][1]-q[1][1]))/2}});if(C.length<2)return C.map(o=>o.x);
const md=v=>[...v].sort((a,b)=>a-b)[v.length>>1],w=md(C.map(o=>o.w)),h=md(C.map(o=>o.h));
// inclinación de las filas, para no mezclar una con otra en fotos torcidas
const pen=md(C.map(o=>(o.q[1][1]-o.q[0][1])/((o.q[1][0]-o.q[0][0])||1))),pcol=md(C.map(o=>(o.q[3][0]-o.q[0][0])/((o.q[3][1]-o.q[0][1])||1)));
for(const o of C){o.v=o.c[1]-o.c[0]*pen;o.u=o.c[0]-o.c[1]*pcol}
const gru=(k,d)=>{const r=[];for(const o of [...C].sort((a,b)=>a[k]-b[k])){const l=r[r.length-1];if(l&&o[k]-l.reduce((s,z)=>s+z[k],0)/l.length<d)l.push(o);else r.push([o])}return r};
const F=gru('v',h*.5),K=gru('u',w*.5);F.forEach((l,i)=>l.forEach(o=>o.f=i));K.forEach((l,i)=>l.forEach(o=>o.k=i));
const out=C.map(o=>[o.f*100+o.k,o.x,o.f,o.k]);if(C.length>4&&C.length<F.length*K.length&&F.length<5&&K.length<6&&C.length>=F.length*K.length*.6)for(let f=0;f<F.length;f++)for(let k=0;k<K.length;k++)if(!C.some(o=>o.f===f&&o.k===k)){const a=F[f][0],b=K[k][0],me=C.filter(o=>o!==a);if(!a||!b)continue;const v=F[f].reduce((s,o)=>s+o.v,0)/F[f].length,u=K[k].reduce((s,o)=>s+o.u,0)/K[k].length,y=(v+u*pen)/(1-pcol*pen),x=u+y*pcol;const q=a.q.map(p=>[p[0]-a.c[0]+x,p[1]-a.c[1]+y]);if(q.every(p=>p[0]>-.02&&p[0]<1.02&&p[1]>-.02&&p[1]<1.02))out.push([f*100+k,[{q,s:.8,r:.716,hueco:true}],f,k])}
return out.sort((a,b)=>a[0]-b[0]).map(([,x,f,k])=>{x.sitio=F.length>1&&K.length>1?`Fila ${f+1}, hueco ${k+1}`:'';return x})}
function enderezar(cn,q){const W=Math.round(Math.min(1512,Math.max(756,dist([q[0][0]*cn.width,q[0][1]*cn.height],[q[1][0]*cn.width,q[1][1]*cn.height])))),H=Math.round(W*88/63);const s=cv.imread(cn),d=new cv.Mat(),A=cv.matFromArray(4,1,cv.CV_32FC2,q.flatMap(p=>[p[0]*cn.width,p[1]*cn.height])),B=cv.matFromArray(4,1,cv.CV_32FC2,[0,0,W,0,W,H,0,H]),M=cv.getPerspectiveTransform(A,B);cv.warpPerspective(s,d,M,new cv.Size(W,H),cv.INTER_CUBIC,cv.BORDER_REPLICATE);const o=document.createElement('canvas');cv.imshow(o,d);[s,d,A,B,M].forEach(m=>m.delete());return o}

// ---- Leer ----
function trozo(cn,x,y,w,h,k){k*=756/cn.width;const o=document.createElement('canvas');o.width=Math.round(cn.width*w*k);o.height=Math.round(cn.height*h*k);const c=o.getContext('2d');c.imageSmoothingQuality='high';c.drawImage(cn,cn.width*x,cn.height*y,cn.width*w,cn.height*h,0,0,o.width,o.height);return o}
function realce(cn,inv){const s=cv.imread(cn),g=new cv.Mat(),cl=new cv.CLAHE(2.5,new cv.Size(4,4)),o=document.createElement('canvas');cv.cvtColor(s,g,cv.COLOR_RGBA2GRAY);cl.apply(g,g);if(inv)cv.bitwise_not(g,g);cv.imshow(o,g);s.delete();g.delete();cl.delete();return o}
// Varios lectores a la vez cuando hay muchas cartas
let libres=[],espera=[],lectores=1;const toma=()=>libres.length?Promise.resolve(libres.pop()):new Promise(r=>espera.push(r)),suelta=w=>{const e=espera.shift();e?e(w):libres.push(w)};
async function refuerza(n){const nu=navigator.hardwareConcurrency||2,q=Math.min(n,nu>7?4:nu>3?3:1,(navigator.deviceMemory||4)>=4?4:2);while(lectores<q){lectores++;try{suelta(await crear())}catch{lectores--;break}}return lectores}
async function lee(cn,psm,wl=''){const w=await toma();const T0=performance.now();let r;try{await w.setParameters({tessedit_pageseg_mode:String(psm),tessedit_char_whitelist:wl,tessedit_do_invert:'0'});r=await w.recognize(cn,{},{text:true,blocks:true})}finally{window.__T?.push([cn.width+'x'+cn.height,psm,Math.round(performance.now()-T0)]);suelta(w)}const ws=[];for(const b of r.data.blocks||[])for(const p of b.paragraphs)for(const l of p.lines)for(const w of l.words)ws.push({t:w.text,c:w.confidence,b:w.bbox});return{t:r.data.text,ws}}
const NUM=/([A-Z]{0,4}\d{1,3})\s*[\/|]\s*([A-Z]{0,4}\d{2,3})/g;
const saca=(r,t)=>{for(const m of t.replace(/[Oo]/g,'0').replace(/[lI]/g,'1').matchAll(NUM))r.num.push([m[1],m[2]])};
const CODS=()=>cat.sets.filter(S=>+S[4]>=2023&&/^[A-Z0-9]{3}$/.test(S[5]));
function codigos(r){const e=((r.esq||'')+' '+r.pie).toUpperCase();r.cod=new Set(CODS().filter(S=>new RegExp('(^|[^A-Z0-9])'+S[5]+'\\s?(ES|EN|IT|FR|DE|PT|[EIFDP][A-Z5])?([^A-Z0-9]|$)').test(e)).map(S=>S[0]));r.sueltos=new Set([...e.matchAll(/(^|[^0-9])(\d{3})(?=[^0-9]|$)/g)].map(m=>m[2]));return r}
function banda(cn,q,x0,y0,x1,y1){const w=dist([q[0][0]*cn.width,q[0][1]*cn.height],[q[1][0]*cn.width,q[1][1]*cn.height]),W=Math.min(3400,Math.max(1500,w*3)),H=W*88/63,s=cv.imread(cn),d=new cv.Mat(),A=cv.matFromArray(4,1,cv.CV_32FC2,q.flatMap(p=>[p[0]*cn.width,p[1]*cn.height])),X=-x0*W,Y=-y0*H,B=cv.matFromArray(4,1,cv.CV_32FC2,[X,Y,X+W,Y,X+W,Y+H,X,Y+H]),M=cv.getPerspectiveTransform(A,B);cv.warpPerspective(s,d,M,new cv.Size(Math.round((x1-x0)*W),Math.round((y1-y0)*H)),cv.INTER_CUBIC,cv.BORDER_REPLICATE);const o=document.createElement('canvas');cv.imshow(o,d);[s,d,A,B,M].forEach(m=>m.delete());return o}
function suave(cn,inv){const s=cv.imread(cn),g=new cv.Mat(),o=document.createElement('canvas');cv.cvtColor(s,g,cv.COLOR_RGBA2GRAY);cv.medianBlur(g,g,5);cv.GaussianBlur(g,g,new cv.Size(5,5),0);cv.normalize(g,g,0,255,cv.NORM_MINMAX);if(inv)cv.bitwise_not(g,g);cv.imshow(o,g);s.delete();g.delete();return o}
const ZONAS=[// de la más útil a la menos: se para en cuanto está claro
async(cn,r)=>{const n=await lee(trozo(cn,.1,.02,.88,.115,2),6);r.pal.push(...n.ws);r.texto+=' '+n.t;r.psTxt+=' '+n.t;for(const m of n.t.matchAll(/\d{2,3}/g))r.ps.push(+m[0]);r.psw.push(...n.ws.filter(w=>w.c>72&&/^\d{3}$/.test(w.t)).map(w=>+w.t))},
async(cn,r)=>{if(r.foto){const b=banda(r.foto.cn,r.foto.q,.0,.9,.42,1.01);for(const f of [suave,z=>z,z=>suave(z,1)]){const z=await lee(f(b),11);saca(r,z.t);r.esq+=' '+z.t;if(r.num.length&&f!==suave)break}}},
async(cn,r)=>{const z=await lee(realce(trozo(cn,.52,.905,.46,.065,3.2)),6);saca(r,z.t);r.pie+=' '+z.t},
async(cn,r)=>{const b=await lee(trozo(cn,.04,.48,.92,.36,1.8),6);r.pal.push(...b.ws);r.texto+=' '+b.t;saca(r,b.t)},
async(cn,r)=>{for(const inv of [0,1]){const z=await lee(realce(trozo(cn,.03,.915,.34,.045,5),inv),6);saca(r,z.t);r.esq+=' '+z.t}
for(const [x,w,f] of [[.03,.45,z=>z],[.03,.45,realce],[.52,.46,z=>z]]){const z=await lee(f(trozo(cn,x,.905,w,.065,3.2)),6);saca(r,z.t);r.pie+=' '+z.t}},
async(cn,r)=>{const f=await lee(trozo(cn,0,0,1,1,1.2),11);r.pal.push(...f.ws);r.texto+=' '+f.t;saca(r,f.t)},
async(cn,r)=>{const h=await lee(trozo(cn,.55,.02,.4,.085,2.4),6);r.psTxt+=' '+h.t;for(const m of h.t.matchAll(/\d{2,3}/g))r.ps.push(+m[0]);r.psw.push(...h.ws.filter(w=>w.c>72&&/^\d{3}$/.test(w.t)).map(w=>+w.t))}];
const vacia=()=>({num:[],ps:[],pal:[],texto:'',pie:'',esq:'',psTxt:'',psw:[],z:0});
// está claro cuando número y nombre (o ataques, o PS) apuntan a la misma carta y ninguna otra se acerca
const claro=m=>{const A=m[0],B=m[1];return!!A&&A.n&&(A.nom>0||A.ata>(A.firme?1.5:4)||A.ps&&A.cod)&&(!B||B.s<A.s-4)};
// Con varios lectores se leen a la vez las zonas de cada tanda; con uno, de una en una para poder parar antes
const TANDAS=()=>lectores>1?[[0,1,2],[3,4],[5,6]]:[[0],[1],[2],[3],[4],[5],[6]];
async function tanda(cn,r,zs){await Promise.all(zs.map(z=>ZONAS[z](cn,r)));codigos(r)}
async function hasta(cn,r,fin){let m=[];for(const t of TANDAS()){if(t[0]<r.z)continue;if(t[0]>=fin)break;await tanda(cn,r,t);r.z=t[t.length-1]+1;if(r.z>1){m=cotejar(r);if(claro(m))return m}}return m.length?m:cotejar(r)}

// Sin bordes (funda rígida, brillos, fondo revuelto): lee la foto entera, sin necesitar el recorte
async function leerFoto(cn,r0){const r=vacia(),W=cn.width,H=cn.height,k=1600/Math.max(W,H);if(r0){r.num.push(...r0.num);r.ps.push(...r0.ps);r.psw.push(...r0.psw);r.psTxt=r0.psTxt;r.pal.push(...r0.pal.map(w=>({t:w.t,c:w.c})));r.texto=r0.texto;r.esq=r0.esq;r.pie=r0.pie}const pon=(z,x,y,e)=>{for(const w of z.ws)r.pal.push({...w,b:{x0:w.b.x0/e+x,y0:w.b.y0/e+y,x1:w.b.x1/e+x,y1:w.b.y1/e+y}});r.texto+=' '+z.t;saca(r,z.t);r.pie+=' '+z.t};
const parte=(x,y,w,h,e)=>{const o=document.createElement('canvas');o.width=Math.round(w*e);o.height=Math.round(h*e);const c=o.getContext('2d');c.imageSmoothingQuality='high';c.drawImage(cn,x,y,w,h,0,0,o.width,o.height);return o};
pon(await lee(parte(0,0,W,H,k),11),0,0,k);codigos(r);let m=cotejar(r);if(claro(m))return{r,m};
const e=Math.min(3,2600/W),T=[];for(const y of [.62,.05,.4,.75])for(const f of [z=>z,realce])T.push([y,f]);if(lectores>1)T.sort((a,b)=>(a[1]===realce)-(b[1]===realce));for(let k=0,n=lectores>1?4:1;k<T.length;k+=n){await Promise.all(T.slice(k,k+n).map(async([y,f])=>{const h=H*.3,y0=H*y>H-h?H-h:H*y;pon(await lee(f(parte(0,y0,W,h,e)),11),0,y0,e)}));codigos(r);m=cotejar(r);if(claro(m))return{r,m}}return{r,m}}
// coloca la carta a partir de dónde están el nombre y el número
function situar(cn,r,i){const c=cat.cards[i],S=cat.sets[c[0]],nom=new Set(c[3].flatMap(n=>norm(n).split(' ')).filter(w=>w.length>2)),a=r.pal.filter(w=>w.b&&nom.has(norm(w.t))).sort((p,q)=>q.b.y1-q.b.y0-(p.b.y1-p.b.y0))[0],z=x=>x.replace(/^0+/,''),b=r.pal.find(w=>w.b&&new RegExp('^\\D*0*'+z(c[1])+'\\s?/').test(w.t));if(!a||!b||+S[4]<2023)return null;
const A=[a.b.x0,(a.b.y0+a.b.y1)/2],B=[(b.b.x0+b.b.x1)/2,(b.b.y0+b.b.y1)/2],u=c[6]?[.075,.105]:[.23,.055],v=[.2,.945],R=88/63,d=[v[0]-u[0],(v[1]-u[1])*R],D=[B[0]-A[0],B[1]-A[1]],n=d[0]*d[0]+d[1]*d[1],p=(D[0]*d[0]+D[1]*d[1])/n,q=(D[1]*d[0]-D[0]*d[1])/n,f=(x,y)=>{const X=x-u[0],Y=(y-u[1])*R;return[(A[0]+p*X-q*Y)/cn.width,(A[1]+q*X+p*Y)/cn.height]};return[f(0,0),f(1,0),f(1,1),f(0,1)].map(o=>o.map(t=>Math.min(1,Math.max(0,t))))}

// ---- Cotejar con el catálogo ----
function ed(a,b,max){if(Math.abs(a.length-b.length)>max)return 9;let p=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){const c=[i];let m=i;for(let j=1;j<=b.length;j++){c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]!==b[j-1]));m=Math.min(m,c[j])}if(m>max)return 9;p=c}return p[b.length]}
function cotejar(r){const pts=new Map(),vis=new Set(),N=cat.cards.length,sal=(i,v,k)=>{let o=pts.get(i);if(!o)pts.set(i,o={s:0,nom:0,ata:0,np:0});o.s+=v;o[k]+=v;o.np++};
const pal=[...new Set(r.pal.filter(w=>w.c>25||(w.t.length>4&&idx.pal.has(norm(w.t)))).flatMap(w=>norm(w.t).split(' ')).filter(w=>w.length>2&&!/^\d+$/.test(w)))];
for(const w of pal){let hit=idx.pal.has(w)?[[w,0]]:[];if(!hit.length&&w.length>4){const mx=w.length>7?2:1;for(let l=w.length-mx;l<=w.length+mx;l++)for(const d of idx.lon[l]||[]){const e=ed(w,d,mx);if(e<=mx)hit.push([d,e])}hit.sort((a,b)=>a[1]-b[1]);hit=hit.filter(h=>h[1]===hit[0][1]).slice(0,4)}
for(const [d,e] of hit){if(vis.has(d))continue;vis.add(d);const l=idx.pal.get(d),v=Math.log(N/(l.length/2))*(1-e*.25);for(let i=0;i<l.length;i+=2)sal(l[i],v*(l[i+1]===2?1.3:1),l[i+1]===2?'nom':'ata')}}
if(pal.length>7){const P=new Set(pal),mem=new Map(),hay=w=>{if(P.has(w))return 1;if(w.length<5)return 0;let v=mem.get(w);if(v===undefined){v=pal.some(p=>Math.abs(p.length-w.length)<3&&p[0]===w[0]&&ed(p,w,w.length>7?2:1)<=2)?.8:0;mem.set(w,v)}return v};const me=new Map();for(const [i,e] of idx.ef){if(e.size<8)continue;let h=0;for(const w of e)h+=hay(w);const c=h/e.size;if(c>.4&&h>3&&c>(me.get(i)||0))me.set(i,c)}for(const [i,c] of me)sal(i,(c-.33)*24,'ata')}
const lim=s=>s.replace(/^0+(?=\d)/,'').toUpperCase(),nums=new Set(r.num.map(n=>lim(n[0])+'/'+lim(n[1]))),tot=new Set(r.num.map(n=>lim(n[1]))),pri=new Map();for(const n of r.num)pri.set(lim(n[0]),(pri.get(lim(n[0]))||0)+1);
let res=[];const lista=nums.size?cat.cards.map((_,i)=>i):[...pts.keys()];
for(const i of lista){const c=cat.cards[i],S=cat.sets[c[0]],p=pts.get(i)||{s:0,nom:0,ata:0,np:0},n=nums.has(lim(c[1])+'/'+S[3]),L=lim(c[1]),junt=!n&&tot.has(String(S[3]))&&L.length>1&&(pri.has(L)||r.sueltos.has(L)),cola=!n&&!junt&&L.length>1&&(p.nom>0||p.ata>9)&&r.num.some(q=>lim(q[1])===String(S[3])&&q[0].length>1&&L.endsWith(q[0])),ps=c[2]&&(r.ps.includes(c[2])||(r.psTxt||'').split(/[^\d]+/).some(t=>t.length>=String(c[2]).length&&t.length<6&&t.includes(String(c[2]))&&c[2]>99));const cob=Math.max(...c[3].map(v=>{const w=norm(v).split(' ').filter(x=>x.length>2&&!COMUN.has(x));return w.length?w.filter(x=>vis.has(x)).length/w.length:0}));
if(p.nom&&cob<(c[6]?1:.5)){p.s-=p.nom;p.nom=0}if(!n&&!junt&&!p.nom&&p.ata<9)continue;const cod=r.cod.has(S[0]),nc=cod&&r.sueltos.has(c[1]);let s=p.s+(junt?9+Math.min(3,pri.get(L)||0):0)+(cola?8:0)+(n?14:tot.has(String(S[3]))?3:0)+(ps?4:0)+(cod?5:0)+(nc&&!n?9:0);const ex=c[3].concat(c[4].flatMap(a=>a[0].slice(0,1))).length;s-=Math.min(3,ex*.1);res.push({i,s,n:n||nc||junt||cola,firme:n||nc,cod,ps,nom:p.nom,ata:p.ata,np:p.np})}
res.sort((a,b)=>b.s-a.s);return res.slice(0,6)}
const ficha=i=>{const c=cat.cards[i],S=cat.sets[c[0]];return{id:S[0]+'-'+c[1],nombre:c[3][0],nombres:c[3],coleccion:S[1],numero:c[1]+(S[3]?'/'+S[3]:''),anio:S[4],ps:c[2],ataques:c[4].map(a=>({nombre:a[0][0],nombres:a[0],dano:a[1]})),ilustrador:c[5],marca:c[8],codigo:S[5]}};

// ---- Medir ----
function medir(cn,anchoPx){const s=cv.imread(cn),g=new cv.Mat(),l=new cv.Mat(),m=new cv.Mat(),d=new cv.Mat();cv.cvtColor(s,g,cv.COLOR_RGBA2GRAY);cv.Laplacian(g,l,cv.CV_64F);cv.meanStdDev(l,m,d);const nit=d.data64F[0]**2;let br=0;for(let i=0;i<g.data.length;i+=7)if(g.data[i]>250)br++;const brillo=br/(g.data.length/7);[s,g,l,m,d].forEach(x=>x.delete());return{nitidez:nit,brillo,ancho:Math.round(anchoPx),centrado:centrado(cn)}}
function centrado(cn){const W=cn.width,H=cn.height,D=cn.getContext('2d').getImageData(0,0,W,H).data,px=(x,y)=>{const i=(y*W+x)*4;return[D[i],D[i+1],D[i+2]]},df=(a,b)=>Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])+Math.abs(a[2]-b[2]);
const lado=(n,f)=>{const v=[];for(let k=.25;k<.76;k+=.02){const B=[0,0,0];for(let j=8;j<16;j++){const p=f(j,k);B[0]+=p[0]/8;B[1]+=p[1]/8;B[2]+=p[2]/8}let j=16;while(j<n*.12&&!(df(f(j,k),B)>90&&df(f(j+2,k),B)>90))j++;if(j<n*.12)v.push(j)}if(v.length<16)return null;v.sort((a,b)=>a-b);const q=v[v.length>>1];return v[Math.floor(v.length*.75)]-v[Math.floor(v.length*.25)]<=5?q:null};
const i=lado(W,(j,k)=>px(j,Math.round(H*k))),d=lado(W,(j,k)=>px(W-1-j,Math.round(H*k))),a=lado(H,(j,k)=>px(Math.round(W*k),j)),b=lado(H,(j,k)=>px(Math.round(W*k),H-1-j));if(!i||!d||!a||!b)return null;return{lr:Math.round(i/(i+d)*100),tb:Math.round(a/(a+b)*100)}}

// ---- Lista de pruebas de un experto: 'ok' cuadra, 'mal' no cuadra, 'nose' no se ve, 'foto' necesita otra foto ----
function lista(F,A,r,med,fiable){const P=[],add=(n,e,d,fuerte)=>P.push({n,e,d,fuerte:!!fuerte}),todo=norm(r.texto+' '+(r.pie||'')),pie=(r.pie||'')+' '+r.texto;
if(!fiable){add('Está en el catálogo','nose','No la he identificado con seguridad.')}else{
add('Número',A.n?'ok':'nose',A.n?`${F.numero} existe en ${F.coleccion}.`:`Debería poner ${F.numero}.`);
add('Nombre',A.nom?'ok':'nose',A.nom?`${F.nombre}, como en el catálogo.`:`Debería poner ${F.nombre}.`);
if(F.ps){const alto=r.ps.filter(p=>p>=30&&p<=999&&p%10===0);add('PS',A.ps?'ok':'nose',A.ps?`Pone ${F.ps}, como la oficial.`:`Comprueba que ponga ${F.ps}${alto.length?` (he leído ${alto[0]})`:''}.`)}
const da=F.ataques.filter(a=>a.dano);if(da.length){const v=da.filter(a=>new RegExp('(^|[^0-9])'+String(a.dano).replace(/\D/g,'')+'([^0-9]|$)').test(r.texto)).length;add('Ataques y daño',A.ata>0&&v===da.length?'ok':'nose',A.ata>0&&v===da.length?'Nombres y cifras como en la oficial.':`Deberían ser: ${da.map(a=>a.nombre+' '+a.dano).join(', ')}.`)}
if(F.ilustrador){const w=norm(F.ilustrador).split(' ').filter(x=>x.length>2),ps=todo.split(' ');const h=w.some(x=>ps.some(p=>p===x||(x.length>4&&ed(p,x,x.length>6?2:1)<=2&&p.length>3)));add('Ilustrador',h?'ok':'nose',h?`Aparece ${F.ilustrador}.`:`Abajo debería poner ${F.ilustrador}.`)}
const an=+F.anio;if(an>=2023&&F.codigo){const h=A.cod||new RegExp('\\b'+F.codigo+'\\s?(ES|EN|IT|FR|DE|PT)?\\b','i').test(pie);add('Código de abajo a la izquierda',h?'ok':'nose',h?`Se lee ${F.codigo}.`:`Debería verse un recuadro negro con ${F.codigo} y el idioma.`)}
if(F.marca)add('Letra de regulación',new RegExp('(^|[^A-Za-z])'+F.marca+'([^A-Za-z]|$)').test(r.pie||'')?'ok':'nose',`Abajo a la izquierda debería llevar la letra ${F.marca}.`);
const ys=[...pie.matchAll(/(19[89]\d|20[0-3]\d)/g)].map(m=>+m[1]).filter(y=>y>=1995&&y<=2030);add('Año del copyright',ys.some(y=>Math.abs(y-an)<=1)?'ok':'nose',ys.some(y=>Math.abs(y-an)<=1)?`Cuadra con ${F.anio}.`:`Debería rondar ${F.anio}.`)}
add('Centrado',med.centrado?'ok':'nose',med.centrado?`${med.centrado.lr}/${100-med.centrado.lr} de lado y ${med.centrado.tb}/${100-med.centrado.tb} de alto. Afecta a la nota, no a si es auténtica.`:'No hay un borde liso que medir.');
add('Dorso','foto','Foto del dorso con buena luz: azul intenso, letras nítidas y bordes iguales.');
add('Brillo','foto','Dos fotos inclinándola: el dibujo del brillo debe moverse y ser el de esa edición, no un arcoíris liso.');
add('A contraluz','foto','Con una linterna detrás. Muchas falsas dejan pasar mucha luz, pero las buenas y algunas japonesas engañan.');
add('Puntos de impresión','foto','Foto muy de cerca, mejor con lupa: los colores se forman con puntitos regulares y el negro es sólido.');return P}

// ---- Decidir ----
// Primera pasada: decir qué carta es cuanto antes
const suma=(a,b)=>{const r=vacia();for(const k of ['num','ps','pal','psw'])r[k]=[...a[k],...b[k]];for(const k of ['texto','pie','esq','psTxt'])r[k]=a[k]+' '+b[k];r.z=a.z;r.foto=a.foto;return codigos(r)};
async function identificar(cn,grupo,av=()=>{}){const G=(grupo||[]).slice(0,2);if(!G[0])return null;let o=G[0],q=o.q,c=enderezar(cn,q),r=vacia();r.foto={cn,q};
const pal=x=>x.pal.filter(w=>w.c>70&&w.t.length>3&&idx.pal.has(norm(w.t))).length,dice=m=>{const A=m[0],F=A&&ficha(A.i),B=A&&m.find(x=>ficha(x.i).nombre!==F.nombre);if(A?.nom>7&&(!B||B.s<A.s-2))av(F.nombre)};
let m=await hasta(c,r,3);dice(m);
// casi sin texto: puede estar del revés
if(!claro(m)&&!m[0]?.n&&pal(r)<4){const q2=[q[2],q[3],q[0],q[1]],c2=enderezar(cn,q2),r2=vacia();r2.foto={cn,q:q2};const m2=await hasta(c2,r2,3);if((m2[0]?.s||0)>(m[0]?.s||0)+3&&(m2[0].nom||m2[0].n)||pal(r2)>pal(r)+2){r=r2;m=m2;q=q2;c=c2;dice(m)}}
if(!claro(m))m=await hasta(c,r,7);dice(m);
// el otro recorte es la misma carta: se lee aparte y, si por sí solo no basta, se suman las pistas de los dos
if(!claro(m)&&G[1]&&!(m[0]?.n&&m[0].nom)){const giro=q!==o.q,p=G[1].q,q2=giro?[p[2],p[3],p[0],p[1]]:p,c2=enderezar(cn,q2),r2=vacia();r2.foto={cn,q:q2};const m2=await hasta(c2,r2,5);
if(claro(m2)){r=r2;m=m2;q=q2;c=c2;o=G[1]}else{const ju=suma(r,r2),mj=cotejar(ju),mejor2=(m2[0]?.s||0)>(m[0]?.s||0)+1&&(m2[0].nom>0||!m[0]?.nom);if(claro(mj)){r=ju;m=mj}if(mejor2){if(r!==ju){r=r2;m=m2}q=q2;c=c2;o=G[1];r.foto=r2.foto}dice(m)}}
return{pt:(m[0]?.s||0)*.7+o.s*8+(claro(m)?20:0),s:o.s,q,cv:c,r,m}}
async function sinBordes(cn,r0){const{r,m}=await leerFoto(cn,r0);if(!m[0])return null;const ok=claro(m)||m[0].n&&m[0].nom||m[0].nom>7&&m[0].ata>3;if(!ok)return null;const q=situar(cn,r,m[0].i);return{pt:0,s:1,q,cv:q?enderezar(cn,q):null,r,m,entera:true}}
// Lee una zona más, por si falta texto para saber el idioma
async function otraZona(z){if(!z.cv||z.r.z===undefined||z.r.z>=ZONAS.length)return false;await ZONAS[z.r.z++](z.cv,z.r);return true}
async function analizar(cn,mejor){if(mejor.cv&&mejor.r.z<ZONAS.length){while(mejor.r.z<ZONAS.length)await ZONAS[mejor.r.z++](mejor.cv,mejor.r);codigos(mejor.r);mejor.m=cotejar(mejor.r)}return decidir(cn,mejor)}
function decidir(cn,mejor){
const {r,m,q}=mejor,A=m[0]||null,med=mejor.cv?medir(mejor.cv,dist([q[0][0]*cn.width,q[0][1]*cn.height],[q[1][0]*cn.width,q[1][1]*cn.height])):{nitidez:999,brillo:0,ancho:999,centrado:null};
if(A&&!A.n&&A.cod&&(A.nom||A.ata>14)){const c0=cat.cards[A.i];if(cat.cards.filter(c=>c[0]===c0[0]&&c[3][0]===c0[3][0]).length===1)A.n=A.firme=true}
const empate=A?m.filter(x=>x.s>A.s-1.5):[],leg=r.pal.filter(w=>w.c>65&&w.t.replace(/[^a-z]/gi,'').length>3).length,sen=[],falta=[];
const maxPs=380,psMal=r.psw.filter(p=>p>maxPs&&p<=999);const F=A&&ficha(A.i),rival=A&&m.find(x=>cat.cards[x.i][3][0]!==cat.cards[A.i][3][0]),fiable=!!A&&(A.n?(A.nom>0||A.ps||A.ata>0):A.nom>0&&(!rival||rival.s<A.s-1.5)&&(cat.cards[A.i][6]?A.ata>3||A.nom>7:A.nom>7||A.ata>6));
if(psMal.length&&!r.ps.some(p=>p<=maxPs&&p%10===0&&p>=30))sen.push(`Pone ${psMal[0]} PS. Ninguna carta oficial pasa de ${maxPs}.`);
if(/(attack|defen[cs]e|ataque|defensa)\s*[:.]?\s*\d{4,}/i.test(r.texto))sen.push('Lleva cifras de «Attack» o «Defense». Las cartas oficiales no las tienen.');
if(r.pal.some(w=>w.c>(psMal.length||r.pal.some(v=>v.c>80&&/^[3-9]\d{2}$/.test(v.t)&&+v.t>maxPs)?55:75)&&/^\d{3}Kk?$/.test(w.t))||(r.texto.match(/\b\d{3}\s?K\b/g)||[]).length>1)sen.push('Hay daños con «K», como 500K. No existen en cartas oficiales.');
if(A&&A.nom>0&&!A.n&&!A.ata&&leg>=8&&!cat.cards[A.i][6])sen.push('El nombre existe, pero ni los ataques ni el número coinciden con ninguna carta oficial.');
if(med.ancho<330)falta.push('La carta sale pequeña. Haz la foto más de cerca.');if(med.nitidez<90)falta.push('La foto está algo borrosa.');if(med.brillo>.05)falta.push('Hay reflejos. Sácala de la funda o cambia la luz.');
const pruebas=lista(F,A,r,med,fiable);for(const p of pruebas)if(p.e==='mal'&&p.fuerte)sen.push(p.d);
let color='amarillo',motivo;if(sen.length>1||(sen.length&&!A?.n&&/Attack|«K»/.test(sen[0]))){color='rojo';motivo=sen.length>1?'Hay varios datos que ninguna carta oficial tiene.':'Lleva algo que ninguna carta oficial tiene.'}else if(sen.length)motivo='Hay un dato que no cuadra. Puede ser un error de lectura.';else if(fiable&&empate.length===1&&A.n){color='verde';motivo='Lo que he podido leer coincide con la oficial. Una copia buena también lo tendría bien: mira el dorso y el brillo.'}else if(fiable)motivo=empate.length>1?'La reconozco, pero no sé cuál de las ediciones es.':'La reconozco, pero no he podido leer el número.';else motivo='No consigo identificarla con seguridad.';
if(color==='rojo'&&!A?.n)return{q,color,motivo,fiable:false,ficha:null,opciones:[],senales:sen,pruebas:lista(null,null,r,med,false),falta,medidas:med,ayuda:true,lectura:{num:r.num,ps:r.ps,texto:r.texto},encuadre:mejor.s};
return{q,color,motivo,fiable,ficha:fiable?F:null,opciones:(empate.length>1?empate:m.slice(0,3)).map(x=>ficha(x.i)),senales:sen,pruebas,falta,medidas:med,ayuda:color!=='verde',lectura:{num:r.num,ps:r.ps,texto:r.texto},encuadre:mejor.s}}
// el dorso oficial es casi todo azul
function esDorso(cn,q){const c=enderezar(cn,q),w=c.width,h=c.height,D=c.getContext('2d').getImageData(0,0,w,h).data;let a=0,n=0,ro=0;for(let y=Math.round(h*.06);y<h*.94;y+=6)for(let x=Math.round(w*.06);x<w*.94;x+=6){const i=(y*w+x)*4;n++;if(D[i+2]>D[i]+25&&D[i+2]>D[i+1]+5)a++;if(y>h*.36&&y<h*.52&&x>w*.3&&x<w*.7&&D[i]>D[i+2]+50&&D[i]>D[i+1]+50)ro++}return a/n>.5&&ro/n>.01}
function buscar(txt){const q=norm(txt).split(' ').filter(p=>p.length>1);if(!cat||!q.length)return[];const o=[];cat.cards.forEach((c,i)=>{const n=c[3].map(norm),S=cat.sets[c[0]],nw=n.find(x=>x&&x.split(' ').every(w=>q.includes(w)));if(!nw)return;o.push([nw.length+(q.includes(norm(c[1]))||q.includes(c[1].replace(/^0+/,''))?6:0)+(norm(S[1]).split(' ').filter(w=>w.length>3&&q.includes(w)).length*3),i])});return o.sort((a,b)=>b[0]-a[0]).slice(0,5).map(x=>ficha(x[1]))}
return{_foto:leerFoto,esDorso,buscar,catalogo:async()=>{if(!cat){cat=await(await fetch(RUTA+'datos/cartas.json')).json();indexar()}},cargar,refuerza,otraZona,detectar,enderezar,identificar,sinBordes,decidir,analizar,ficha,listo:()=>!!ocr}
})();
