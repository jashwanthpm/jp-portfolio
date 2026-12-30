/* Gallery manager: guest photo finder. Guests take a selfie and see only the photos they are in.
   The photos are read once, here in this browser. Nothing is sent to a paid service. */
const FFN='https://kcihpkcpmklzytbsekhy.supabase.co/functions/v1/jp-faces',FF={},ffLink=s=>'https://jp.sakkhi.co.in/find?k='+s.key;
let ffRun=null;
const ffAsk=async(slug,b)=>{let r;try{r=await fetch(FFN+(b?'':'?slug='+encodeURIComponent(slug)),{cache:'no-store',headers:{'x-gh-token':token,...(b?{'Content-Type':'application/json'}:{})},...(b?{method:'POST',body:JSON.stringify({slug,...b})}:{})})}catch{throw new Error('Check your internet and try again.')}
 const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||'Please try again.');return j};
const ffFolders=c=>(c.sets||[]).filter(s=>(s.photos||[]).length);
/* photos the finder can use: not a video, not in a folder that was left out */
const ffPhotos=(c,s)=>{const out=new Set((c.sets||[]).filter(x=>s.skip.includes(x.id)).flatMap(x=>x.photos||[]));return[...new Set((c.sets||[]).filter(x=>!s.skip.includes(x.id)).flatMap(x=>x.photos||[]))].filter(p=>!out.has(p)&&!(D.videos||{})[p]&&!/^https:\/\/files\.sakkhi\.co\.in/.test(p))};
const ffLoad=slug=>{const s=FF[slug]=FF[slug]||{};if(s.wait)return;s.wait=1;s.err='';ffAsk(slug).then(j=>{Object.assign(s,j,{ok:1,done:new Set(j.done),bad:new Set()})}).catch(e=>{s.err=e.message}).then(()=>{s.wait=0;ffShow(slug)})};
const ffShow=slug=>{if(view==='client'&&gTab==='settings'&&sSec==='finder'&&CUR()&&CUR().slug===slug)render()};
const ffSw=(id,on,t,d,off)=>`<label class="swrow"><span><b>${t}</b><small>${d}</small></span><span class="sw"><input type="checkbox" data-ff="${id}" ${on?'checked':''} ${off?'disabled':''}><i></i></span></label>`;
function ffHTML(c){
 const s=FF[c.slug],top=`<h2 class="sh">Guest photo finder</h2><p class="hp">A selfie shows each person the photos they are in.</p>`,card=x=>`<div class="scard">${x}</div>`;
 if(!s||!s.ok){if(!s||(!s.err&&!s.wait))ffLoad(c.slug);return top+card(s&&s.err?`<b>This did not load</b><small>${esc(s.err)}</small><div class="actions"><button data-act="ffload">Try again</button></div>`:'<small>Loading…</small>')}
 const P=ffPhotos(c,s),n=P.filter(p=>s.done.has(p)).length,left=P.length-n,run=ffRun&&ffRun.slug===c.slug,F=ffFolders(c),ready=n>0&&!run;
 if(!P.length&&!s.done.size)return top+card('<b>No photos yet</b><small>Add photos to this gallery first.</small>');
 return top+`<div class="ffc">`+card(ffSw('in',c.finder,'Find my photos button',c.finder?(dirty?'Press Publish changes to make it live.':'On in this gallery. No extra link to send.'):n?'Shows inside this client gallery.':'Prepare the photos first.',!n&&!c.finder))
  +(F.length>1?card(`<b>Folders</b><small>Turn off a folder you want to leave out of the search.</small>`+F.map(x=>ffSw('f:'+x.id,!s.skip.includes(x.id),esc(x.name),x.photos.length+(x.photos.length===1?' photo':' photos'))).join('')):'')
  +card(`<div class="ffh"><b>${run?'Preparing the photos':left?(n?`${left} photo${left>1?'s':''} left to prepare`:'Prepare the photos'):'Photos are ready'}</b><small id="ffn">${n} of ${P.length} done</small></div><div class="ffb"><i id="ffb" style="width:${P.length?n/P.length*100:0}%"></i></div><small id="fft">${run?esc(ffRun.say):s.stopped?esc(s.stopped):left?`Done once for each gallery, on your laptop. About ${Math.max(1,Math.ceil(left*1.4/60))} minute${Math.ceil(left*1.4/60)>1?'s':''}.`:s.faces+' faces found.'}</small>${run?'<div class="actions"><button data-act="ffstop">Stop</button></div>':left?`<div class="actions"><button class="primary" data-act="ffgo">${n||s.stopped?'Continue':'Prepare photos'}</button></div>`:''}`)
  +(n||s.on?card(ffSw('on',s.on,'Separate link for guests',s.on?'Opens the finder only, never the full gallery.':'For guests who should not see the full gallery.')+(s.on?ffSw('download',s.download,'Guests can download','Same size as your gallery download setting.')+`<div class="actions"><button class="primary" data-act="ffwa">Share on WhatsApp</button><button data-act="ffcopy">Copy link</button><button data-act="ffcard">QR card to print</button></div>`:'')):'')
  +(s.done.size||s.key?`<button class="ffdel" data-act="ffclear" ${ready||!run?'':'disabled'}>Delete face data for this gallery</button>`:'')+`</div>`;
}
const ffPic=async p=>{const go=async u=>{const i=new Image();i.crossOrigin='anonymous';i.src=u;await i.decode();return i};try{return await go(tsrc(p,1600))}catch{await new Promise(r=>setTimeout(r,900));return go(tsrc(p,1600))}};
const ffTick=(slug,n,t,say)=>{const c=CUR();if(!(view==='client'&&sSec==='finder'&&c&&c.slug===slug)||!$('#ffn'))return;$('#ffn').textContent=`${n} of ${t} done`;$('#ffb').style.width=(t?n/t*100:0)+'%';$('#fft').textContent=say};
async function ffPrepare(c){
 const slug=c.slug,s=FF[slug],R=ffRun={slug,say:'Getting ready…'},P=ffPhotos(c,s),Q=P.filter(p=>!s.done.has(p));let n=P.length-Q.length,lock=null,bad=0,fault='',t0=Date.now(),k=0;s.stopped='';render();
 try{
  try{lock=await navigator.wakeLock?.request('screen')}catch{}
  if(!window.JPFace)await new Promise((ok,no)=>{const x=document.createElement('script');x.src='/assets/face/face.js?v=2';x.onload=ok;x.onerror=()=>no(new Error('Check your internet and try again.'));document.head.appendChild(x)});
  await JPFace.load();
  const ahead=new Map(),want=i=>{if(i<Q.length&&!ahead.has(i))ahead.set(i,ffPic(Q[i]).catch(()=>null))};let batch=[];
  const save=async()=>{if(!batch.length)return;const b=batch;batch=[];for(let i=0;;i++){try{await ffAsk(slug,{action:'add',items:b});break}catch(e){if(i>1||/view this|Not allowed/.test(e.message))throw e;await new Promise(r=>setTimeout(r,1500*(i+1)))}}
   b.forEach(x=>{s.done.add(x.photo);s.faces+=x.faces.length});n+=b.length;R.say=(()=>{const m=(Q.length-k)*(Date.now()-t0)/k/60000;return'Keep this page open. '+(m<1?'Less than a minute left.':`About ${Math.ceil(m)} minutes left.`)})();ffTick(slug,n,P.length,R.say)};
  for(let i=0;i<Q.length&&!R.stop;i++){
   for(let a=0;a<4;a++)want(i+a);const im=await ahead.get(i);ahead.delete(i);k++;
   if(!im){bad++;if(bad>5&&bad===k)throw new Error('The photos are not loading. Check your internet and try again.');continue}
   const L=await JPFace.faces(im,{wide:true,max:1600});batch.push({photo:Q[i],faces:L.map(f=>Array.from(f.v,x=>Math.round(x*1e4)/1e4))});
   if(batch.length>=5)await save();await new Promise(r=>setTimeout(r));
  }
  await save();
 }catch(e){fault=e.message||'Please try again.'}
 try{lock&&lock.release()}catch{}
 ffRun=null;if(!s.key){try{const j=await ffAsk(slug);s.key=j.key}catch{}}
 s.stopped=fault||(R.stop?'Stopped. Your progress is saved.':bad?`${bad} photo${bad>1?'s':''} did not load. Press Continue to try again.`:'');
 if(!fault&&!R.stop&&!bad)toast('Photos are ready.');ffShow(slug);
}
const ffText=c=>`Were you at ${String(c.name||'the event').replace(/&amp;/g,'&').trim()}?\n\nTake a selfie and see the photos you are in:\n${ffLink(FF[c.slug])}`;
async function ffAct(a){
 const c=CUR(),s=FF[c.slug];if(a==='ffload'){delete FF[c.slug];render();return}if(!s||!s.ok)return;
 if(a==='ffgo'){if(ffRun){toast('Another gallery is being prepared. Wait for it to finish.');return}
  if(s.done.size||await JPDialog.confirm('It looks at every face in this gallery, also children. Ask the couple first, and tell them it can be deleted any time.',{title:'Have you asked the couple?',confirmText:'Yes, prepare photos',cancelText:'Not yet'}))ffPrepare(c)}
 else if(a==='ffstop'){if(ffRun){ffRun.stop=1;$('#fft').textContent='Stopping…'}}
 else if(a==='ffwa')window.open('https://wa.me/?text='+encodeURIComponent(ffText(c)),'_blank','noopener');
 else if(a==='ffcopy'){try{await navigator.clipboard.writeText(ffLink(s));toast('Link copied')}catch{JPDialog.prompt('Copy this link and send it.',{title:'Finder link',value:ffLink(s),confirmText:'Done'})}}
 else if(a==='ffopen')window.open(ffLink(s),'_blank','noopener');
 else if(a==='ffcard')ffCard(c);
 else if(a==='ffclear'){if(ffRun&&ffRun.slug===c.slug){toast('Stop preparing first.');return}
  if(await JPDialog.confirm('The Find my photos button and the guest link will stop working. Your photos are not touched.',{title:'Delete the face data?',confirmText:'Delete',danger:true}))try{await ffAsk(c.slug,{action:'clear'});delete FF[c.slug];if(c.finder){delete c.finder;mark()}toast('Face data deleted.');render()}catch(e){toast(e.message)}}
}
document.addEventListener('change',async e=>{const t=e.target,k=t.dataset&&t.dataset.ff;if(!k||!CUR())return;const c=CUR(),s=FF[c.slug],on=t.checked;if(k==='in'){if(on)c.finder=true;else delete c.finder;mark();render();toast(on?'Button is on. Publish to make it live.':'Button is off. Publish to apply.');return}t.disabled=true;
 const b=k==='on'?{on}:k==='download'?{download:on}:{skip:on?s.skip.filter(x=>x!==k.slice(2)):[...s.skip,k.slice(2)]};
 try{Object.assign(s,await ffAsk(c.slug,{action:'set',...b}));if(k==='on')toast(on?'Link is on.':'Link is off.')}catch(x){toast(x.message)}ffShow(c.slug)});
/* the card for tables and the entrance: A5, 300 dots per inch */
async function ffCard(c){
 if(!window.qrcode)try{await new Promise((ok,no)=>{const x=document.createElement('script');x.src='/assets/vendor/qrcode.js?v=1';x.onload=ok;x.onerror=no;document.head.appendChild(x)})}catch{toast('Check your internet and try again.');return}
 try{await Promise.all([document.fonts.load("500 170px 'Cormorant Garamond'"),document.fonts.load('400 60px Inter')])}catch{}
 const W=1748,H=2480,cv=document.createElement('canvas'),g=cv.getContext('2d'),name=String(c.name||'').replace(/&amp;/g,'&').trim(),mid=(t,y,f,col)=>{g.font=f;g.fillStyle=col;let z=t;while(g.measureText(z).width>W-240&&z.length>4)z=z.slice(0,-2);g.fillText(z===t?t:z.trim()+'…',W/2,y)};
 cv.width=W;cv.height=H;g.fillStyle='#f4eee3';g.fillRect(0,0,W,H);g.textAlign='center';mid(name,250,"400 58px Inter,sans-serif",'#6a5d4a');mid('Find your photos',440,"500 184px 'Cormorant Garamond',Georgia,serif",'#221c14');
 const q=qrcode(0,'M');q.addData(ffLink(FF[c.slug]));q.make();const m=q.getModuleCount(),u=Math.floor(860/m),S=u*m,x0=(W-S)/2,y0=640;g.fillStyle='#fffaf1';g.fillRect(x0-70,y0-70,S+140,S+140);g.strokeStyle='#b9a98d';g.lineWidth=4;g.strokeRect(x0-70,y0-70,S+140,S+140);g.fillStyle='#17120b';for(let r=0;r<m;r++)for(let k=0;k<m;k++)if(q.isDark(r,k))g.fillRect(x0+k*u,y0+r*u,u,u);
 const y=y0+S+260;mid('Scan, take a selfie,',y,'400 68px Inter,sans-serif','#221c14');mid('and see your photos.',y+100,'400 68px Inter,sans-serif','#221c14');mid('Photographs by Jashwanth JP',H-140,'400 52px Inter,sans-serif','#6a5d4a');
 const url=cv.toDataURL('image/png'),d=$('#dlg'),close=()=>{d.classList.remove('on');d.onclick=null};
 d.innerHTML=`<div class="dbox ffq" role="dialog" aria-modal="true" aria-label="QR card"><h2>QR card</h2><img src="${url}" alt="Card with the QR code"><div class="actions"><a class="btn2 primary" id="ffdl" download="${esc(name.replace(/[^\p{L}\p{N} -]/gu,'').trim()||'gallery')} photo finder card.png" href="${url}">Download</a><button id="ffpr">Print</button><button id="ffx">Close</button></div></div>`;
 d.classList.add('on');d.onclick=e=>{if(e.target===d)close()};$('#ffx').onclick=close;$('#ffx').focus();
 $('#ffpr').onclick=()=>{const f=document.createElement('iframe');f.style.cssText='position:fixed;width:0;height:0;border:0';f.srcdoc=`<style>@page{size:A5;margin:0}body{margin:0}img{display:block;width:100%}</style><img src="${url}">`;f.onload=()=>{f.contentWindow.focus();f.contentWindow.print();setTimeout(()=>f.remove(),60000)};document.body.appendChild(f)};
}
document.head.insertAdjacentHTML('beforeend','<style>.ffh{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:2px 16px}.ffh b{font-size:14px;font-weight:500}.ffh small{margin:0}.ffb{height:6px;margin:12px 0 10px;border-radius:6px;background:var(--line);overflow:hidden}.ffb i{display:block;height:100%;background:var(--gold);transition:width .3s}.ffc .scard .actions{margin-top:14px;flex-wrap:wrap}.ffc .scard>small{margin-top:0}.ffc .sw input:disabled+i{opacity:.45}.ffdel{min-height:40px;padding:0;border:0;background:none;color:var(--red);font-size:13px}.ffq{width:min(380px,92vw)}.ffq img{display:block;width:auto;max-width:100%;max-height:56vh;margin:14px auto 16px;border-radius:6px}.ffq .actions{margin:0;justify-content:center}</style>');
