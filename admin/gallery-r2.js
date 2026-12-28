/* JP Gallery Manager: Cloudflare storage for client galleries (pilot).
   Off until it is switched on in Settings, Cloudflare. Google Drive stays the default.
   To make Cloudflare the default for new client galleries later, set DEFAULT_ON to true.
   Galleries that already have photos elsewhere stay where they are until their own switch is turned on. */
(()=>{'use strict';
  const HOST='https://files.sakkhi.co.in',PILOT='jp_r2_pilot',DEFAULT_ON=false;
  const PREVIEW=2400,THUMB=1000,TRIES=3;
  const $=s=>document.querySelector(s),B=()=>window.__jpDriveV2Bridge,token=()=>String(localStorage.getItem('jp_tok')||'').trim();
  const say=m=>{const n=$('#toast');if(!n)return;n.textContent=m;n.style.display='block';clearTimeout(say.t);say.t=setTimeout(()=>n.style.display='none',6000)};
  const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join(''),sha=async b=>hex(await crypto.subtle.digest('SHA-256',await b.arrayBuffer()));
  const pilot=()=>DEFAULT_ON||localStorage.getItem(PILOT)==='1';
  const is=p=>String(p||'').startsWith(HOST+'/g/');
  const size=(p,w)=>is(p)&&w<=THUMB?p.replace('/previews/','/thumbnails/'):p;
  const wants=c=>!!c&&c.type==='client'&&(c.r2On??(DEFAULT_ON&&!(c.sets||[{photos:c.photos||[]}]).some(s=>(s.photos||[]).some(p=>!is(p)))));
  const newId=()=>hex(crypto.getRandomValues(new Uint8Array(12)));
  /* File names are kept as they are. Only characters a file name can never hold are swapped. */
  const clean=n=>{const s=String(n||'photo.jpg').replace(/[\/\\\x00-\x1f\x7f]/g,'_');if(s.length<=200)return s;const e=(s.match(/\.[^.]{1,10}$/)||[''])[0];return s.slice(0,200-e.length)+e};
  let opened=0;
  async function owner(force){
    if(!force&&Date.now()-opened<6*3600e3)return true;
    const r=await fetch(HOST+'/owner',{method:'POST',credentials:'include',headers:{Authorization:'Bearer '+token()}});
    if(!r.ok)throw Error((await r.json().catch(()=>({}))).error||'Cloudflare storage did not answer ('+r.status+').');
    opened=Date.now();return true}
  async function check(){try{const r=await fetch(HOST+'/health'),j=await r.json();if(!j.storage||!j.signing)return 'Reached, but setup is not finished.';await owner(true);return 'Connected'}catch(e){return e instanceof TypeError?'Not reachable yet. The Cloudflare setup has not been deployed.':e.message}}
  async function put(path,blob,type,sum){let last;
    for(let i=0;i<TRIES;i++){try{const r=await fetch(HOST+path,{method:'PUT',headers:{Authorization:'Bearer '+token(),'Content-Type':type,'X-Content-SHA256':sum},body:blob}),j=await r.json().catch(()=>({}));
        if(r.ok){if(j.size!==blob.size&&!j.existed)throw Error('The saved file is incomplete.');return j}
        last=Error(j.error||'Upload failed ('+r.status+')');if(r.status<500&&r.status!==422&&r.status!==429)throw Object.assign(last,{stop:true})}
      catch(e){last=e;if(e.stop)break}
      if(i<TRIES-1)await new Promise(ok=>setTimeout(ok,800*(i+1)))}
    throw last}
  function shrink(bmp,edge,q){const k=Math.min(1,edge/Math.max(bmp.width,bmp.height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(bmp.width*k));c.height=Math.max(1,Math.round(bmp.height*k));
    const g=c.getContext('2d');g.imageSmoothingQuality='high';g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(bmp,0,0,c.width,c.height);
    return new Promise((ok,no)=>c.toBlob(b=>b?ok({b,w:c.width,h:c.height}):no(Error('A preview could not be made.')),'image/jpeg',q))}
  async function one(gid,f){
    let bmp;try{bmp=await createImageBitmap(f)}catch{throw Error('this browser cannot open this photo type. Export it as JPG.')}
    const sum=await sha(f),pid=sum.slice(0,32),name=clean(f.name),base='/g/'+gid+'/';
    try{
      const pv=await shrink(bmp,PREVIEW,.88),tn=await shrink(bmp,THUMB,.8);
      /* The original goes first, so a photo is only added once its original is safe. */
      const o=base+'originals/'+pid+'/'+encodeURIComponent(name);
      await put(o,f,f.type,sum);
      await put(base+'previews/'+pid+'.jpg',pv.b,'image/jpeg',await sha(pv.b));
      await put(base+'thumbnails/'+pid+'.jpg',tn.b,'image/jpeg',await sha(tn.b));
      return{src:HOST+base+'previews/'+pid+'.jpg',hi:HOST+o,name:f.name,dims:[pv.w,pv.h]}
    }finally{bmp.close&&bmp.close()}}
  async function upload(files){
    const b=B(),cx=b&&b.ctx();if(!cx||cx.kind!=='client'){say('Open a client gallery first.');return}
    const c=cx.c,D=b.data(),arr=cx.arr,P=$('#prog'),bar=(t,s,p)=>{if($('#progtitle'))$('#progtitle').textContent=t;if($('#progsub'))$('#progsub').textContent=s;if($('#progbar'))$('#progbar').style.width=p+'%'};
    let ok=0,dup=0;const failed=[];P&&P.classList.add('on');
    try{await owner();c.r2=c.r2||{id:newId()};for(const k of ['hi','names','dims'])D[k]=D[k]||{};
      for(let i=0;i<files.length;i++){const f=files[i];bar('Uploading '+(i+1)+' of '+files.length+' to Cloudflare',f.name,Math.round(i/files.length*100));
        try{const r=await one(c.r2.id,f);if((c.sets||[]).some(s=>s.photos.includes(r.src))){dup++;continue}
          D.hi[r.src]=r.hi;D.names[r.src]=r.name;D.dims[r.src]=r.dims;arr.push(r.src);if(!c.cover)c.cover=r.src;ok++;b.mark()}
        catch(e){failed.push(f.name+': '+e.message)}}
      b.render();
      say(ok+' photo'+(ok===1?'':'s')+' saved to Cloudflare.'+(ok?' Publish to update the gallery.':'')+(dup?' '+dup+' already in this gallery.':'')+(failed.length?' '+failed.length+' failed. '+failed.slice(0,2).join(' | '):''));
    }catch(e){say(e instanceof TypeError?'Cloudflare storage could not be reached. Nothing was uploaded.':e.message)}
    finally{P&&P.classList.remove('on');if($('#files'))$('#files').value=''}}
  const panel=()=>`<div class="panel"><h2>Cloudflare storage${DEFAULT_ON?'':' (pilot)'}</h2><p class="muted" style="margin:0 0 12px">Stores client photographs privately in Cloudflare. ${DEFAULT_ON?'New client galleries use it. Galleries already on Google Drive stay there.':'Google Drive stays the default, and existing galleries are not changed.'}</p><div class="deploystate"><b id="r2state">Not checked</b><span class="muted">${DEFAULT_ON?'To change one gallery,':'After switching it on,'} choose Cloudflare inside a client gallery: Settings, General.</span></div><div class="actions"><button class="primary" id="r2check">Check connection</button>${DEFAULT_ON?'':`<button id="r2toggle">${pilot()?'Switch pilot off':'Switch pilot on'}</button>`}</div></div>`;
  document.addEventListener('click',async e=>{
    if(e.target.id==='r2check'){const s=$('#r2state');s.textContent='Checking…';s.textContent=await check()}
    if(e.target.id==='r2toggle'){localStorage.setItem(PILOT,pilot()?'0':'1');B()?.render()}});
  /* Deleting a gallery. The pop-up says exactly what is lost. The stored photos go only after the
     deletion is published, and the server checks again that no published page uses them. */
  const PURGE='jp_r2_purge',gone=new Map(),waiting=()=>{try{return JSON.parse(localStorage.getItem(PURGE)||'{}')}catch{return{}}},keepWaiting=w=>localStorage.setItem(PURGE,JSON.stringify(w));
  const n=(x,w='photo')=>x+' '+w+(x===1?'':'s');
  const stored=c=>{const all=[...new Set((c.sets||[{photos:c.photos||[]}]).flatMap(s=>s.photos||[]))];return{cloud:all.filter(is).length+Object.keys((c.r2||{}).map||{}).length,drive:all.filter(p=>/googleusercontent\.com|drive\.google\.com/.test(p)).length}};
  async function askDelete(c){const k=stored(c),name='“'+(c.name||'Untitled')+'”',has=!!(c.r2&&c.r2.id);
    const m=(has?(k.cloud?n(k.cloud)+' stored in Cloudflare':'Any photos this gallery stored in Cloudflare')+' will be permanently deleted. This cannot be undone.\n\n':'')+(k.drive?'Your '+n(k.drive)+' in Google Drive will stay safe.\n\n':'')+'The gallery link will stop working for your client. This happens when you press Publish changes.';
    const yes=await JPDialog.confirm(m,{title:'Delete '+name+'?',confirmText:has?'Delete permanently':'Delete gallery',danger:true,safe:true});
    if(yes&&has)gone.set(c.r2.id,c.name||'Untitled');return yes}
  const deleteNote=c=>c.r2&&c.r2.id?'Its photos in Cloudflare are permanently deleted too. Photos in Google Drive stay safe.':'Your photo files are not deleted.';
  /* Removing single photos, a selection or a folder: same promise, same order. */
  const PHOTOS='jp_r2_purge_photos',goneP=new Set(),drivePic=p=>/googleusercontent\.com|drive\.google\.com/.test(p),partsOf=p=>(String(p).match(/\/g\/([a-z0-9]+)\/previews\/([a-f0-9]{32})\.jpg$/)||[]).slice(1);
  const readP=()=>{try{return JSON.parse(localStorage.getItem(PHOTOS)||'{}')}catch{return{}}},keepP=w=>localStorage.setItem(PHOTOS,JSON.stringify(w));
  async function askRemove(list,where,folder){const all=[...new Set(list)],cloud=all.filter(is),drive=all.filter(drivePic).length,rest=all.length-cloud.length-drive;
    const m=(cloud.length?n(cloud.length)+' stored in Cloudflare will be permanently deleted. This cannot be undone.\n\n':'')+(drive?n(drive)+' in Google Drive will stay safe there.\n\n':'')+(rest?n(rest)+' saved with your website will not be deleted from its storage.\n\n':'')+'This happens when you press Publish changes.';
    const yes=await JPDialog.confirm(m,{title:folder?'Delete the folder “'+folder+'”?':'Remove '+(all.length===1?'this photo':n(all.length))+' from '+where+'?',confirmText:cloud.length?'Delete permanently':folder?'Delete folder':'Remove',danger:true,safe:true});
    if(yes)cloud.forEach(p=>goneP.add(p));return yes}
  const removeNote=p=>is(p)?'Removing this photo also deletes it permanently from Cloudflare.':drivePic(p)?'The photo stays safe in Google Drive.':'The image file stays in your repository storage.';
  async function del(path,body){const r=await fetch(HOST+'/g/'+path,{method:'DELETE',headers:{Authorization:'Bearer '+token(),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})}),j=await r.json().catch(()=>({}));if(!r.ok)throw Error(j.error||'Error '+r.status);return j}
  let purging=false;
  /* data: the content that is published now. Anything still used in it is left alone. */
  async function purge(data){const {hi,names,dims,focus,...shown}=data||{},used=JSON.stringify(shown),live=new Set((shown.clients||[]).map(c=>c.r2&&c.r2.id).filter(Boolean)),w=waiting(),wp=readP();
    for(const [id,name] of gone)if(!live.has(id)){w[id]=name;gone.delete(id)}
    for(const id in w)if(live.has(id))delete w[id];
    for(const p of goneP){const [g,id]=partsOf(p);if(!id)goneP.delete(p);else if(!used.includes(id)){wp[g]=[...new Set([...(wp[g]||[]),id])];goneP.delete(p)}}
    for(const g in wp){wp[g]=w[g]?[]:wp[g].filter(id=>!used.includes(id));if(!wp[g].length)delete wp[g]}
    keepWaiting(w);keepP(wp);const G=Object.keys(w),P=Object.keys(wp);if(purging||!G.length&&!P.length)return;purging=true;let photos=0,failed='';
    const why=e=>{failed=e instanceof TypeError?'Cloudflare could not be reached.':e.message};
    try{for(const id of G){try{let j;do{j=await del(id);photos+=j.photos}while(j.more);const now=waiting();delete now[id];keepWaiting(now)}catch(e){why(e)}}
      for(const g of P)for(let i=0;i<wp[g].length;i+=40){const ids=wp[g].slice(i,i+40);try{const j=await del(g+'/photos',{ids});photos+=j.deleted.length;const now=readP();now[g]=(now[g]||[]).filter(x=>!j.deleted.includes(x));if(!now[g].length)delete now[g];keepP(now);if(j.kept.length)failed='Some are still on the published website.'}catch(e){why(e)}}}
    finally{purging=false}
    const what=G.length?'Gallery deleted. ':'';
    if(failed)say((what||'Removed from the gallery. ')+'Some Cloudflare photos are not deleted yet. '+failed+' It will be tried again when you next open Gallery Manager.');
    else say(what+(photos?n(photos)+' permanently removed from Cloudflare.':'Nothing was left in Cloudflare.'))}
  /* Studio pages need the owner cookie before private photos can show. */
  function ready(){const D=B()?.data();if(D&&D.clients)purge(D);if(D&&(D.clients||[]).some(c=>c.r2)&&!opened)owner().then(()=>B().render()).catch(e=>say(e instanceof TypeError?'Cloudflare storage could not be reached.':e.message))}
  window.JPR2={HOST,is,size,pilot,panel,upload,ready,clean,wants,askDelete,deleteNote,askRemove,removeNote,purge,on:c=>wants(c)&&pilot()};
})();
