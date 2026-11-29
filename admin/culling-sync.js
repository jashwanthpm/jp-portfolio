const JP_SYNC_API='https://kcihpkcpmklzytbsekhy.supabase.co/functions/v1/jp-culling-sync';
async function jpSyncCall(action,data={}){const r=await fetch(JP_SYNC_API,{method:'POST',headers:{'Content-Type':'application/json','x-gh-token':token},body:JSON.stringify({action,...data})});const j=await r.json().catch(()=>({error:'Invalid sync response'}));if(!r.ok)throw Error(j.error||'Lightroom sync request failed');return j}
function jpSyncKeyStorage(id){return 'jp_culling_sync_'+id}
function jpSyncCode(id){const k=localStorage.getItem(jpSyncKeyStorage(id));return k?id+'|'+k:''}
async function cleanPackage(file){
 const btn=document.getElementById('cleanChoose'),p=document.getElementById('cleanProgress');
 btn.disabled=true;p.className='clean-progress';
 try{
  if(!/\.lrcat$/i.test(file.name))throw Error('Choose your actual Lightroom .lrcat catalog file.');
  if(file.size<1||file.size>100*1024*1024)throw Error('Catalog must be under 100 MB.');
  p.textContent='Preparing private catalog upload…';
  const signed=await catalogApi('sign-upload',{file_name:file.name,file_size:file.size});
  const up=await fetch(cleanStorageUrl(signed.signedUrl),{method:'PUT',headers:{'Content-Type':'application/octet-stream','x-upsert':'false'},body:file});
  if(!up.ok)throw Error('Catalog upload failed ('+up.status+').');
  p.textContent='Saving catalog record…';
  const completed=await catalogApi('complete',{path:signed.path,file_name:file.name,file_size:file.size,content_type:'application/octet-stream'});
  if(!completed.upload?.id)throw Error('Catalog record was not returned.');
  p.textContent='Creating share and Lightroom connection…';
  const created=await jpSyncCall('create',{catalog_upload_id:completed.upload.id,name:file.name.replace(/\.lrcat$/i,'')});
  localStorage.setItem(jpSyncKeyStorage(created.session_id),created.sync_key);
  const link=location.origin+location.pathname+'?share='+encodeURIComponent(created.share_token);
  p.className='clean-progress ok';
  p.textContent='Catalog uploaded · Connect Lightroom Classic to load photos and existing ratings.';
  try{await navigator.clipboard.writeText(link);toast('Share link copied. Lightroom connection code is below.')}catch{prompt('Copy culling share link:',link)}
  await loadCleanSessions();
 }catch(e){p.className='clean-progress error';p.textContent=e.message;toast(e.message)}
 finally{btn.disabled=false}
}
document.getElementById('cleanChoose').onclick=()=>document.getElementById('cleanPackage').click();
document.getElementById('cleanPackage').accept='.lrcat,application/octet-stream';
document.getElementById('cleanPackage').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)cleanPackage(f)};
async function loadCleanSessions(){
 const el=document.getElementById('cleanSessions');el.innerHTML='<div class="clean-box">Loading catalog sessions…</div>';
 try{
  const j=await cleanCall('list'),ss=j.sessions||[];
  const sum=ss.reduce((a,s)=>{const x=s.counts||{};a.total+=x.total||0;a.selected+=x.selected||0;a.rejects+=x.rejects||0;(x.stars||[0,0,0,0,0,0]).forEach((n,i)=>a.stars[i]+=n);return a},{total:0,selected:0,rejects:0,stars:[0,0,0,0,0,0]});
  document.getElementById('cleanStats').innerHTML=cleanStatHTML(sum);
  if(!ss.length){el.innerHTML='<div class="clean-box">Drop your Lightroom .lrcat catalog above to begin.</div>';return}
  el.innerHTML=ss.map(s=>{
   const code=jpSyncCode(s.id),total=s.counts?.total||0;
   return '<div class="clean-session"><div><b>'+esc(s.name)+'</b><small>'+(total?total+' photos · '+(s.counts?.selected||0)+' selected · '+(s.counts?.rejects||0)+' rejected · '+(s.counts?.stars||[]).map((n,i)=>i+'★ '+n).join(' · '):'Waiting for Lightroom Classic to sync photos and ratings')+'</small><small>'+new Date(s.created_at).toLocaleString()+'</small></div><div class="clean-actions"><button data-copy-share="'+esc(s.share_token)+'">Copy link</button><button data-sync-code="'+esc(s.id)+'">'+(code?'Copy Lightroom code':'Create Lightroom code')+'</button><button class="primary" data-open-share="'+esc(s.share_token)+'">Open</button></div></div>'
  }).join('');
  el.querySelectorAll('[data-copy-share]').forEach(b=>b.onclick=async()=>{const link=location.origin+location.pathname+'?share='+encodeURIComponent(b.dataset.copyShare);try{await navigator.clipboard.writeText(link);toast('Share link copied')}catch{prompt('Copy link:',link)}});
  el.querySelectorAll('[data-sync-code]').forEach(b=>b.onclick=async()=>{try{let code=jpSyncCode(b.dataset.syncCode);if(!code){const r=await jpSyncCall('rotate',{session_id:b.dataset.syncCode});localStorage.setItem(jpSyncKeyStorage(b.dataset.syncCode),r.sync_key);code=b.dataset.syncCode+'|'+r.sync_key;await loadCleanSessions()}await navigator.clipboard.writeText(code);toast('Lightroom connection code copied')}catch(e){prompt('Copy Lightroom connection code:',jpSyncCode(b.dataset.syncCode));if(!jpSyncCode(b.dataset.syncCode))toast(e.message)}});
  el.querySelectorAll('[data-open-share]').forEach(b=>b.onclick=()=>location.href=location.pathname+'?share='+encodeURIComponent(b.dataset.openShare));
 }catch(e){el.innerHTML='<div class="clean-box">'+esc(e.message)+'</div>'}
}

setInterval(()=>{if(!document.hidden&&token&&!document.getElementById('cleanAdmin').hidden&&!new URLSearchParams(location.search).has('share'))loadCleanSessions()},30000);

if(token&&!document.getElementById('cleanAdmin').hidden)loadCleanSessions();
