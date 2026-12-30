/* Saving photos on phones.
   iPhone: the share sheet, so photos land in Photos. Android: straight into Downloads.
   Inside Instagram, Facebook and similar apps web downloads are blocked, so the photo can be held to save, or the gallery opened in the real browser. */
(function(){
const U=navigator.userAgent,ios=/iPhone|iPad|iPod/.test(U)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1),android=/Android/.test(U);
const inApp=/Instagram|FBAN|FBAV|FB_IAB|IABMV|Line\/|Snapchat|LinkedInApp|Twitter|Pinterest|; wv\)/i.test(U);
const MB=1048576,LIM={n:20,b:100*MB},wait=ms=>new Promise(r=>setTimeout(r,ms)),X=t=>String(t??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const file=(b,n)=>new File([b],n,{type:b.type&&b.type!=='application/octet-stream'?b.type:/\.png$/i.test(n)?'image/png':/\.zip$/i.test(n)?'application/zip':'image/jpeg'});
const canShare=f=>{try{return !!(navigator.canShare&&navigator.share&&navigator.canShare({files:f}))}catch{return false}};
const drop=(b,n)=>{const a=document.createElement('a'),u=URL.createObjectURL(b);a.href=u;a.download=n;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),120000)};
const page=()=>location.href.split('#')[0],app=/Instagram/.test(U)?'Instagram':/FBAN|FBAV|FB_IAB/.test(U)?'Facebook':'this app';
const openUrl=()=>ios?page().replace(/^https:/,'x-safari-https:'):'intent://'+page().replace(/^https?:\/\//,'')+'#Intent;scheme=https;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;end';
function css(){if(document.getElementById('spcss'))return;const s=document.createElement('style');s.id='spcss';s.textContent=`#sps{position:fixed;inset:0;z-index:100000;display:flex;align-items:flex-end;justify-content:center;background:#000b;font:400 15px/1.45 Inter,system-ui,sans-serif}#sps>div{box-sizing:border-box;width:100%;max-width:480px;max-height:92dvh;overflow:auto;padding:22px 20px calc(20px + env(safe-area-inset-bottom));border-radius:20px 20px 0 0;background:#171512;color:#efe9df;text-align:center;animation:spu .28s cubic-bezier(.2,.8,.2,1)}@keyframes spu{from{transform:translateY(40px);opacity:0}}#sps h3{margin:0 0 6px;font:500 25px/1.15 Cormorant Garamond,Georgia,serif;color:#efe9df}#sps p{margin:0 0 16px;color:#b9afa1}#sps p b{color:#efe9df;font-weight:500}#sps img{display:block;max-width:100%;max-height:46dvh;margin:0 auto 16px;border-radius:6px;-webkit-touch-callout:default!important;-webkit-user-select:auto!important;user-select:auto!important;pointer-events:auto!important}#sps .bar{height:3px;margin:6px 0 18px;border-radius:3px;background:#ffffff1c;overflow:hidden}#sps .bar i{display:block;height:100%;width:0;background:#c9a46a;transition:width .3s}#sps button,#sps a{box-sizing:border-box;display:flex;align-items:center;justify-content:center;width:100%;min-height:50px;margin-top:10px;padding:10px 16px;border:1px solid #ffffff2b;border-radius:12px;background:none;color:#efe9df;font:500 15px Inter,system-ui,sans-serif;letter-spacing:0;text-transform:none;text-decoration:none;cursor:pointer}#sps .go{background:#c9a46a;border-color:#c9a46a;color:#17120b}#sps small{display:block;margin-top:12px;color:#9d9387;font-size:13px}@media(min-width:700px){#sps{align-items:center}#sps>div{border-radius:20px}}@media(prefers-reduced-motion:reduce){#sps>div{animation:none}}`;document.head.appendChild(s)}
let dead=()=>{};
function sheet(){css();dead();const o=document.createElement('div');o.id='sps';o.setAttribute('role','dialog');o.setAttribute('aria-modal','true');o.setAttribute('aria-label','Save photos');o.innerHTML='<div></div>';document.body.appendChild(o);
 const S={on:true,urls:[],set(h){if(S.on)o.firstChild.innerHTML=h},q:s=>o.querySelector(s),close(){if(!S.on)return;S.on=false;o.remove();S.urls.forEach(u=>URL.revokeObjectURL(u))}};
 o.addEventListener('click',e=>{e.stopPropagation();if(e.target.closest('[data-c]'))S.close();if(e.target.closest('[data-copy]'))navigator.clipboard?.writeText(page()).then(()=>{e.target.textContent='Link copied'}).catch(()=>{prompt('Copy this link',page())})});
 dead=()=>S.close();return S}
function toast(t){css();const d=document.createElement('div');d.textContent=t;d.setAttribute('role','status');d.style.cssText='position:fixed;left:50%;bottom:calc(90px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:100001;padding:11px 20px;border-radius:30px;background:#171512;border:1px solid #c9a46a;color:#efe9df;font:500 14px Inter,system-ui,sans-serif;white-space:nowrap';document.body.appendChild(d);setTimeout(()=>d.remove(),2800)}
const outside=`<a href="" data-out>Open in ${ios?'Safari':'Chrome'}</a><button data-copy>Copy gallery link</button><small>If nothing opens, tap the ••• menu at the top and choose “Open in ${ios?'external browser':'Chrome'}”.</small>`;
const link=S=>{const a=S.q('[data-out]');if(a)a.href=openUrl()};
/* true: saved, false: closed the share sheet, null: this browser refused */
const share=async f=>{try{await navigator.share({files:f});return true}catch(e){return e&&e.name==='AbortError'?false:null}};

/* one photo. load() gives {blob,name}; src is an address the picture can be shown from */
async function one(load,src){const S=sheet();S.set('<h3>Preparing your photo</h3><p>This takes a few seconds.</p><div class="bar"><i style="width:65%"></i></div><button data-c>Cancel</button>');
 let r;try{r=await load()}catch{if(!S.on)return;S.set('<h3>The photo did not load</h3><p>Please check your internet and try again.</p><button class="go" data-r>Try again</button><button data-c>Close</button>');S.q('[data-r]').onclick=()=>{S.close();one(load,src)};return}
 if(!S.on)return;const f=file(r.blob,r.name);
 if(!ios&&!inApp){drop(r.blob,r.name);S.close();toast('Saved to your Downloads');return}
 const u=src||URL.createObjectURL(r.blob);if(!src)S.urls.push(u);
 const view=ok=>{S.set(ok?`<h3>Your photo is ready</h3><img src="${X(u)}" alt="">${inApp&&ios?'<p>Tap the button, or press and hold the photo and choose <b>Save to Photos</b>.</p>':'<p>Tap the button, then choose <b>Save Image</b>.</p>'}<button class="go" data-s>Save photo</button><button data-c>Close</button>`
   :ios?`<h3>Your photo is ready</h3><img src="${X(u)}" alt=""><p>Press and hold the photo, then choose <b>Save to Photos</b>.</p>${inApp?outside:''}<button data-c>Close</button>`
   :`<h3>Open in Chrome to save</h3><p>${app[0].toUpperCase()+app.slice(1)} does not allow downloads. Open this gallery in Chrome and save your photos there.</p>${outside}<button data-c>Close</button>`);link(S);
  const b=S.q('[data-s]');if(b)b.onclick=async()=>{const k=await share([f]);if(k){S.close();toast('Done')}else if(k===null)view(false)}};
 view(canShare([f]))}

async function jszip(){if(!window.JSZip)await new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';s.onload=ok;s.onerror=()=>no(Error('zip'));document.head.appendChild(s)})}
/* many photos, in small groups so the phone never runs out of memory. items: [load, load, ...] */
async function many(items,zip){const T=items.length;if(!T)return;if(T===1)return one(items[0]);const S=sheet();
 if(inApp){S.set(`<h3>Open in ${ios?'Safari':'Chrome'} to download</h3><p>${app[0].toUpperCase()+app.slice(1)} does not allow large downloads. Open this gallery in ${ios?'Safari':'Chrome'}, then tap Download again.</p>${outside}<button data-c>Close</button>`);link(S);const a=S.q('[data-out]');a.className='go';return}
 let lock=null;try{lock=await navigator.wakeLock?.request('screen')}catch{}
 let at=0,part=0,carry=null;const missed=[];
 while((at<T||carry)&&S.on){const got=[];let size=0;const from=at-(carry?1:0);
  if(carry){got.push(carry);size=carry.blob.size;carry=null}
  while(at<T&&got.length<LIM.n&&S.on){S.set(`<h3>Preparing photos</h3><p>${at+1} of ${T}. Please keep this page open.</p><div class="bar"><i style="width:${Math.round(at/T*100)}%"></i></div><button data-c>Stop</button>`);
   let r=null;try{r=await items[at]()}catch{missed.push(at)}at++;if(!r)continue;
   if(got.length&&size+r.blob.size>LIM.b){carry=r;break}got.push(r);size+=r.blob.size}
  if(!S.on)break;if(!got.length)continue;part++;
  const used=new Set();got.forEach(r=>{const d=r.name.lastIndexOf('.'),b=d>0?r.name.slice(0,d):r.name,e=d>0?r.name.slice(d):'';let n=r.name;for(let i=1;used.has(n.toLowerCase());i++)n=b+' ('+i+')'+e;used.add(n.toLowerCase());r.name=n});
  const files=got.map(r=>file(r.blob,r.name)),upto=at-(carry?1:0),all=from===0&&upto>=T,shareable=ios&&canShare(files);let z=null;
  const makeZip=async()=>{await jszip();const j=new JSZip();got.forEach(r=>j.file(r.name,r.blob));return j.generateAsync({type:'blob',compression:'STORE'})};
  if(!shareable)try{z=await makeZip()}catch{S.set('<h3>The download could not be prepared</h3><p>Please check your internet and try again.</p><button data-c>Close</button>');try{lock&&lock.release()}catch{}return}
  if(!S.on)break;
  await new Promise(next=>{const poll=setInterval(()=>{if(!S.on)done()},300),done=()=>{clearInterval(poll);next()};
   S.set(`<h3>${all?'Your photos are ready':`Photos ${from+1} to ${upto} are ready`}</h3><p>${shareable?`Tap the button, then choose <b>Save ${got.length} Images</b>.`:'Tap the button to save them as a ZIP file in your Downloads.'}${all?'':` ${T-upto>0?T-upto+' more to go after this.':'This is the last group.'}`}</p><div class="bar"><i style="width:${Math.round(upto/T*100)}%"></i></div><button class="go" data-s>Save ${got.length} photo${got.length>1?'s':''}</button>${upto<T?'<button data-n>Skip this group</button>':''}<button data-c>Stop</button>`);
   const n=S.q('[data-n]');if(n)n.onclick=done;
   S.q('[data-s]').onclick=async()=>{if(shareable){const k=await share(files);if(k)return done();if(k===false)return;try{z=await makeZip()}catch{return}}drop(z,zip+(all?'':'-part-'+String(part).padStart(2,'0'))+'.zip');await wait(900);done()}});
 }
 try{lock&&lock.release()}catch{}
 if(!S.on)return;if(!part&&missed.length===T){S.set('<h3>The photos did not load</h3><p>Please check your internet and try again.</p><button data-c>Close</button>');return}if(!missed.length&&at<T)return;
 if(missed.length){S.set(`<h3>${missed.length} photo${missed.length>1?'s':''} did not load</h3><p>The rest are done. Try the missing one${missed.length>1?'s':''} again.</p><button class="go" data-r>Try again</button><button data-c>Close</button>`);S.q('[data-r]').onclick=()=>{S.close();many(missed.map(i=>items[i]),zip+'-missing')}}
 else{S.close();toast('All photos are done')}}
/* one video. It can be very large, so the browser downloads it itself instead of loading it into the page. */
function video(url){const S=sheet();if(inApp){S.set(`<h3>Open in ${ios?'Safari':'Chrome'} to save</h3><p>${app[0].toUpperCase()+app.slice(1)} does not allow video downloads. Open this gallery in ${ios?'Safari':'Chrome'}, then tap Download again.</p>${outside}<button data-c>Close</button>`);link(S);S.q('[data-out]').className='go';return}
 S.set(`<h3>Save this video</h3><p>${ios?'It downloads to the <b>Files</b> app. To move it to Photos, open it there, tap Share, then <b>Save Video</b>.':'It downloads to your <b>Downloads</b>. Large videos can take a few minutes.'}</p><a class="go" data-d target="_blank" rel="noopener">Download video</a><button data-c>Close</button>`);const a=S.q('[data-d]');a.href=url;a.addEventListener('click',()=>setTimeout(()=>S.close(),600))}
/* several videos: a list, each with its own download. list: [{name,url}] */
function videos(list){if(!list.length)return;const S=sheet();S.set(`<h3>${list.length===1?'Your video':'Your videos'}</h3><p>Videos are large, so each one downloads by itself.</p>${list.map((x,i)=>`<button data-v="${i}" style="overflow-wrap:anywhere">${X(x.name)}</button>`).join('')}<button data-c style="border-color:transparent">Close</button>`);
 S.q('div').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;const u=list[+b.dataset.v].url;if(ios||android)video(u);else window.open(u,'_blank','noopener')})}
window.JPSave={video,videos,phone:ios||android,ios,inApp,one,many};
})();
