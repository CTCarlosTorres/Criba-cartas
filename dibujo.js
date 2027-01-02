// Compara el dibujo de una carta con la huella de las oficiales. Corre aparte para no parar la página.
let ses,idi,I,N,D,norma;
onmessage=async({data:m})=>{try{if(m.ini){importScripts(m.v+'ort.min.js');ort.env.wasm.numThreads=self.crossOriginIsolated&&m.h||1;ort.env.wasm.wasmPaths={mjs:m.v+'ort-motor.js',wasm:m.v+'ort-motor.wasm'};ort.env.logLevel='error';
const[a,b]=await Promise.all([fetch(m.v+'dibujo.onnx'),fetch(m.bin)].map(p=>p.then(r=>{if(!r.ok)throw Error('red');return r.arrayBuffer()})));
I=new Int8Array(b);D=m.d;N=I.length/D;norma=new Float32Array(N);for(let i=0,k=0;i<N;i++){let s=0;for(let j=0;j<D;j++,k++)s+=I[k]*I[k];norma[i]=1/Math.sqrt(s)}
ses=await ort.InferenceSession.create(new Uint8Array(a),{executionProviders:['wasm'],graphOptimizationLevel:'all'});idi=fetch(m.v+'idioma.onnx').then(r=>r.ok?r.arrayBuffer():0).then(x=>x&&ort.InferenceSession.create(new Uint8Array(x),{executionProviders:['wasm']})).catch(()=>0);postMessage({id:m.id,ok:1});return}
// ¿el texto está en letra latina (negativo) o asiática (positivo)?
if(m.idi){const S=await idi;let t=0,z=0;if(S)for(const x of m.idi){const y=(await S.run({x:new ort.Tensor('float32',x,[1,1,360,448])})).y.data;t+=y[0]/m.idi.length;z+=y[1]/m.idi.length}postMessage({id:m.id,s:S?[t,z]:null});return}
const o=await ses.run({image:new ort.Tensor('float32',m.px,[1,3,308,224])}),v=o.embedding.data;let n=0;for(const x of v)n+=x*x;n=1/Math.sqrt(n);
const s=new Float32Array(N);for(let i=0,k=0;i<N;i++){let t=0;for(let j=0;j<D;j++,k++)t+=I[k]*v[j];s[i]=t*n*norma[i]}
const top=[];for(let i=0;i<N;i++){if(top.length<40||s[i]>top[39][1]){let j=top.length;while(j&&top[j-1][1]<s[i])j--;top.splice(j,0,[i,s[i]]);if(top.length>40)top.pop()}}
postMessage({id:m.id,top})}catch(e){postMessage({id:m.id,err:String(e?.message||e)})}};
