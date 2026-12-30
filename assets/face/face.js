/* Guest photo finder: finds faces in a picture and turns each into 128 numbers, on this device only.
   JPFace.load(onStep) -> ready; JPFace.faces(image, {wide}) -> [{v:Float32Array(128), x,y,w,h, score}] biggest first. */
window.JPFace=(function(){
'use strict';
const HERE='/assets/face/',V='?v=1',SIZE=640;
let ready=null,find,match;
const script=u=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=u;s.onload=ok;s.onerror=()=>no(new Error('The photo finder did not load. Check your internet and try again.'));document.head.appendChild(s)});
async function bytes(u,step,from,share){
 const r=await fetch(u);if(!r.ok)throw new Error('The photo finder did not load. Check your internet and try again.');
 const all=Number(r.headers.get('content-length'))||0,parts=[];let n=0;
 if(!r.body)return new Uint8Array(await r.arrayBuffer());
 const rd=r.body.getReader();for(;;){const {done,value}=await rd.read();if(done)break;parts.push(value);n+=value.length;if(all&&step)step(from+share*Math.min(1,n/all))}
 const out=new Uint8Array(n);let at=0;parts.forEach(p=>{out.set(p,at);at+=p.length});return out;
}
function load(step){
 return ready||(ready=(async()=>{
  if(!window.ort)await script(HERE+'ort.wasm.min.js'+V);
  ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths={mjs:location.origin+HERE+'ort-wasm-simd-threaded.mjs',wasm:location.origin+HERE+'ort-wasm-simd-threaded.wasm'};ort.env.logLevel='error';
  const o={executionProviders:['wasm'],graphOptimizationLevel:'all',logSeverityLevel:3};
  const a=await bytes(HERE+'find.onnx'+V,step,.05,.05),b=await bytes(HERE+'match.onnx'+V,step,.1,.5);
  find=await ort.InferenceSession.create(a,o);step&&step(.85);match=await ort.InferenceSession.create(b,o);step&&step(1);
 })().catch(e=>{ready=null;throw e}));
}
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
/* one look at a part of the picture, enlarged or reduced to the size the detector expects */
async function look(src,sx,sy,sw,sh){
 const k=SIZE/Math.max(sw,sh),c=canvas(SIZE,SIZE),g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';g.drawImage(src,sx,sy,sw,sh,0,0,sw*k,sh*k);
 const d=g.getImageData(0,0,SIZE,SIZE).data,n=SIZE*SIZE,t=new Float32Array(n*3);for(let i=0;i<n;i++){t[i]=d[i*4+2];t[n+i]=d[i*4+1];t[2*n+i]=d[i*4]}
 const r=await find.run({[find.inputNames[0]]:new ort.Tensor('float32',t,[1,3,SIZE,SIZE])}),L=[];
 for(const s of[8,16,32]){
  const cls=r['cls_'+s].data,obj=r['obj_'+s].data,bb=r['bbox_'+s].data,kp=r['kps_'+s].data,cols=SIZE/s;
  for(let i=0;i<cls.length;i++){
   const score=Math.sqrt(Math.min(1,Math.max(0,cls[i]))*Math.min(1,Math.max(0,obj[i])));if(score<.7)continue;
   const cx=(i%cols+bb[i*4])*s,cy=(Math.floor(i/cols)+bb[i*4+1])*s,w=Math.exp(bb[i*4+2])*s,h=Math.exp(bb[i*4+3])*s,pts=[];
   for(let p=0;p<5;p++)pts.push([sx+(kp[i*10+p*2]+i%cols)*s/k,sy+(kp[i*10+p*2+1]+Math.floor(i/cols))*s/k]);
   L.push({x:sx+(cx-w/2)/k,y:sy+(cy-h/2)/k,w:w/k,h:h/k,score,pts});
  }
 }
 return L;
}
function best(L){ /* keep one box for each face */
 L.sort((a,b)=>b.score-a.score);const K=[];
 for(const f of L){if(K.every(o=>{const w=Math.min(f.x+f.w,o.x+o.w)-Math.max(f.x,o.x),h=Math.min(f.y+f.h,o.y+o.h)-Math.max(f.y,o.y);if(w<=0||h<=0)return true;const a=w*h;return a/(f.w*f.h+o.w*o.h-a)<.3&&a/Math.min(f.w*f.h,o.w*o.h)<.6}))K.push(f)}
 return K;
}
/* turn and scale the face so the eyes, nose and mouth sit where the matcher expects them */
const REF=[[38.2946,51.6963],[73.5318,51.5014],[56.0252,71.7366],[41.5493,92.3655],[70.7299,92.2041]];
function straight(src,pts){
 let mx=0,my=0,rx=0,ry=0;for(let i=0;i<5;i++){mx+=pts[i][0]/5;my+=pts[i][1]/5;rx+=REF[i][0]/5;ry+=REF[i][1]/5}
 let a=0,b=0,n=0;for(let i=0;i<5;i++){const x=pts[i][0]-mx,y=pts[i][1]-my,u=REF[i][0]-rx,v=REF[i][1]-ry;a+=x*u+y*v;b+=x*v-y*u;n+=x*x+y*y}
 a/=n;b/=n;const c=canvas(112,112),g=c.getContext('2d',{willReadFrequently:true}),s=Math.hypot(a,b);g.imageSmoothingQuality='high';
 if(s<.5){ /* big faces: shrink the area first, so detail is averaged and not skipped */
  const r=80/s,x0=Math.max(0,mx-r),y0=Math.max(0,my-r),W=Math.min(src.width-x0,2*r),H=Math.min(src.height-y0,2*r),q=Math.min(1,s*2),t=canvas(Math.max(1,Math.round(W*q)),Math.max(1,Math.round(H*q))),h=t.getContext('2d');h.imageSmoothingQuality='high';h.drawImage(src,x0,y0,W,H,0,0,t.width,t.height);
  g.setTransform(a,b,-b,a,rx-(a*mx-b*my),ry-(b*mx+a*my));g.drawImage(t,x0,y0,W,H);
 }else{g.setTransform(a,b,-b,a,rx-(a*mx-b*my),ry-(b*mx+a*my));g.drawImage(src,0,0)}
 return g.getImageData(0,0,112,112).data;
}
async function code(src,f){
 const d=straight(src,f.pts),n=112*112,t=new Float32Array(n*3);for(let i=0;i<n;i++){t[i]=d[i*4];t[n+i]=d[i*4+1];t[2*n+i]=d[i*4+2]}
 const r=await match.run({[match.inputNames[0]]:new ort.Tensor('float32',t,[1,3,112,112])}),v=Float32Array.from(r[match.outputNames[0]].data);
 let s=0;for(const x of v)s+=x*x;s=Math.sqrt(s)||1;return v.map(x=>x/s);
}
async function faces(img,o){
 await load();o=o||{};
 let W=img.naturalWidth||img.videoWidth||img.width,H=img.naturalHeight||img.videoHeight||img.height;const k=Math.min(1,(o.max||2000)/Math.max(W,H)),src=canvas(Math.round(W*k),Math.round(H*k)),g=src.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(img,0,0,src.width,src.height);W=src.width;H=src.height;
 let L=await look(src,0,0,W,H);
 /* group photos: look again at four overlapping parts, where small faces are bigger */
 if(o.wide&&Math.max(W,H)>1000){const w=Math.round(W*.58),h=Math.round(H*.58);for(const [x,y] of[[0,0],[W-w,0],[0,H-h],[W-w,H-h]])L=L.concat((await look(src,x,y,w,h)).filter(f=>f.w<w*.4))}
 L=best(L).filter(f=>Math.min(f.w,f.h)>=(o.min||34)).sort((a,b)=>b.w*b.h-a.w*a.h).slice(0,o.most||60);
 for(const f of L)f.v=await code(src,f);
 L.width=W;L.height=H;return L;
}
return{load,faces,like:(a,b)=>{let s=0;for(let i=0;i<128;i++)s+=a[i]*b[i];return s}};
})();
