/* Camera and file details beside an open photo in the gallery manager.
   They sit at the start of the original file, so only that small part is read; nothing is saved. */
window.PhotoInfo=(()=>{
 const seen=new Map();let run=0,stop=null;
 const esc=s=>String(s??'').replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));
 const gid=u=>(String(u).match(/\/d\/([\w-]+)/)||String(u).match(/[?&]id=([\w-]+)/)||[])[1];
 /* =d is the untouched original; other sizes lose the camera details */
 const source=(p,hi)=>{const u=hi||p;return /(googleusercontent|drive\.google)\.com/.test(u)?'https://lh3.googleusercontent.com/d/'+gid(u)+'=d':u};
 const SONY={'ILCE-7M3':'A7 III','ILCE-7M4':'A7 IV','ILCE-7M5':'A7 V','ILCE-7C':'A7C','ILCE-7CM2':'A7C II','ILCE-7CR':'A7CR','ILCE-7RM3':'A7R III','ILCE-7RM4':'A7R IV','ILCE-7RM4A':'A7R IV','ILCE-7RM5':'A7R V','ILCE-7SM3':'A7S III','ILCE-9M2':'A9 II','ILCE-9M3':'A9 III','ILCE-1':'A1','ILCE-1M2':'A1 II','ILCE-6400':'A6400','ILCE-6600':'A6600','ILCE-6700':'A6700','ILME-FX3':'FX3','ILME-FX30':'FX30','ZV-E10':'ZV-E10'};
 const camera=(make,model)=>{make=(make||'').trim();model=(model||'').trim();if(!model)return make;if(SONY[model])return 'Sony '+SONY[model];if(/^sony/i.test(make))return 'Sony '+model;
  const brand=make.replace(/\b(corporation|corp\.?|co\.,? ?ltd\.?|inc\.?)\b/gi,'').trim().split(/\s+/)[0]||'',b=brand.length>3&&brand===brand.toUpperCase()?brand[0]+brand.slice(1).toLowerCase():brand;
  return b&&!model.toLowerCase().startsWith(b.toLowerCase())?b+' '+model:b?b+model.slice(b.length):model};
 /* walk the JPEG parts; returns null while more of the file is needed */
 function parse(b){
  if(b.length<4)return null;if(b[0]!==0xFF||b[1]!==0xD8)return {};
  let i=2,t=null,w=0,h=0;const d=new DataView(b.buffer,b.byteOffset,b.length);
  while(i+4<=b.length){
   if(b[i]!==0xFF){i++;continue}const m=b[i+1];if(m===0xFF){i++;continue}if(m===1||m>=0xD0&&m<=0xD8){i+=2;continue}if(m===0xDA||m===0xD9)return {t,w,h};
   const n=d.getUint16(i+2);if(i+2+n>b.length)return null;
   if(m===0xE1&&!t&&n>16&&String.fromCharCode(...b.subarray(i+4,i+8))==='Exif')try{t=tiff(b,i+10,i+2+n)}catch{}
   if(m>=0xC0&&m<=0xCF&&![0xC4,0xC8,0xCC].includes(m)){h=d.getUint16(i+5);w=d.getUint16(i+7);return {t,w,h}}
   i+=2+n}
  return null}
 function tiff(b,s,end){
  const d=new DataView(b.buffer,b.byteOffset+s,end-s),le=d.getUint16(0)===0x4949,o={},S={1:1,2:1,3:2,4:4,5:8,7:1,9:4,10:8};
  const read=p=>{const n=d.getUint16(p,le);for(let k=0;k<n;k++){const e=p+2+k*12,tag=d.getUint16(e,le),ty=d.getUint16(e+2,le),c=d.getUint32(e+4,le),z=S[ty];if(!z||c>4096)continue;const at=z*c<=4?e+8:d.getUint32(e+8,le);if(at+z*c>d.byteLength)continue;
    if(ty===2){let x='';for(let j=0;j<c;j++){const q=d.getUint8(at+j);if(!q)break;x+=String.fromCharCode(q)}o[tag]=x.trim();continue}
    const one=j=>{const a=at+j*z;if(ty===3)return d.getUint16(a,le);if(ty===4)return d.getUint32(a,le);if(ty===9)return d.getInt32(a,le);if(ty===5)return d.getUint32(a,le)/d.getUint32(a+4,le);if(ty===10)return d.getInt32(a,le)/d.getInt32(a+4,le);return d.getUint8(a)};
    o[tag]=c===1?one(0):Array.from({length:Math.min(c,8)},(_,j)=>one(j))}};
  read(d.getUint32(4,le));if(o[0x8769])read(o[0x8769]);return o}
 async function load(u,signal){
  const r=await fetch(u,{signal});if(!r.ok||!r.body)throw Error('http '+r.status);
  const size=+r.headers.get('content-length')||0,rd=r.body.getReader();let buf=new Uint8Array(0),got=null,next=0;
  for(;;){const {done,value}=await rd.read();if(value){const n=new Uint8Array(buf.length+value.length);n.set(buf);n.set(value,buf.length);buf=n}
   if(buf.length>=next||done){got=parse(buf);next=buf.length+32768}
   if(got||done||buf.length>3e6)break}
  rd.cancel().catch(()=>{});return {size,...(got||{})}}
 const num=(x,n=1)=>+(+x).toFixed(n),ok=x=>typeof x==='number'&&isFinite(x);
 const shutter=s=>s>=.4?num(s)+' s':'1/'+Math.round(1/s)+' s';
 const when=s=>{const m=String(s||'').match(/^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d)/);if(!m||!+m[1])return '';return new Date(+m[1],m[2]-1,+m[3],+m[4],+m[5]).toLocaleString('en-IN',{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit',hour12:true})};
 const mb=n=>n>=1048576?num(n/1048576)+' MB':Math.max(1,Math.round(n/1024))+' KB';
 function rows(x){const t=x.t||{},q=(a,b)=>b?[a,b]:null,iso=Array.isArray(t[0x8827])?t[0x8827][0]:t[0x8827],f=t[0x829D],s=t[0x829A],fl=t[0x920A],f35=t[0xA405],ev=t[0x9204],flash=t[0x9209];
  const w=x.w||t[0xA002],h=x.h||t[0xA003];
  return {main:[q('Aperture',ok(f)&&f>0&&'f/'+num(f)),q('Shutter',ok(s)&&s>0&&shutter(s)),q('ISO',ok(iso)&&iso>0&&String(iso)),q('Focal length',ok(fl)&&fl>0&&num(fl)+' mm')].filter(Boolean),
   cam:[q('Camera',camera(t[0x10F],t[0x110])),q('Lens',t[0xA434]),q('Taken',when(t[0x9003]||t[0x9004])),q('Exposure',ok(ev)&&(Math.abs(ev)<.05?'0 EV':(ev>0?'+':'−')+num(Math.abs(ev))+' EV')),q('Mode',{1:'Manual',2:'Program',3:'Aperture priority',4:'Shutter priority'}[t[0x8822]]),q('Metering',{1:'Average',2:'Centre weighted',3:'Spot',4:'Multi spot',5:'Multi',6:'Partial'}[t[0x9207]]),q('White balance',{0:'Auto',1:'Manual'}[t[0xA403]]),q('Flash',ok(flash)&&(flash&1?'Fired':'Off')),q('In 35 mm',ok(f35)&&f35>0&&ok(fl)&&Math.abs(f35-fl)>1&&f35+' mm')].filter(Boolean),
   file:[q('Size',w&&h&&w+' × '+h),q('File size',x.size>0&&mb(x.size)),q('Edited in',(t[0x131]||'').replace(/^Adobe Photoshop Lightroom/,'Lightroom').replace(/\s*\((Macintosh|Windows)\)$/,''))].filter(Boolean)}}
 const dl=L=>'<dl>'+L.map(([a,b])=>`<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('')+'</dl>';
 function paint(el,x){const r=rows(x),any=r.main.length||r.cam.length;
  el.innerHTML='<h3>Camera</h3>'+(any?(r.main.length?'<div class="pi4">'+r.main.map(([a,b])=>`<div><b>${esc(b)}</b><span>${a}</span></div>`).join('')+'</div>':'')+dl(r.cam):'<p>This copy has no camera details saved in it.</p>')+(r.file.length?'<h3>File</h3>'+dl(r.file):'')}
 /* el: the box to fill, p: the photo, hi: its original when there is one */
 async function show(el,p,hi){const me=++run;if(stop)stop.abort();stop=null;if(!el)return;if(seen.has(p))return paint(el,seen.get(p));
  el.innerHTML='<h3>Camera</h3><p>Reading the details…</p>';const ac=stop=new AbortController();
  await new Promise(r=>setTimeout(r,120));if(me!==run)return;
  try{let x;try{x=await load(source(p,hi),ac.signal)}catch(e){if(ac.signal.aborted||!hi)throw e;x=await load(source(p),ac.signal)}seen.set(p,x);if(me===run&&el.isConnected)paint(el,x)}
  catch{if(me===run&&el.isConnected){el.innerHTML='<h3>Camera</h3><p>The details did not load.</p><button type="button">Try again</button>';el.querySelector('button').onclick=()=>show(el,p,hi)}}}
 const hide=()=>{run++;if(stop)stop.abort();stop=null};
 return{show,hide,parse,rows}})();
