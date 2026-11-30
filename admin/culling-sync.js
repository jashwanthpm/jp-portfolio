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
const cleanDrop=document.getElementById('cleanDrop');
if(cleanDrop){
 cleanDrop.addEventListener('dragover',e=>{e.preventDefault();cleanDrop.style.borderColor='var(--a)'});
 cleanDrop.addEventListener('dragleave',()=>cleanDrop.style.borderColor='');
 cleanDrop.addEventListener('drop',e=>{e.preventDefault();cleanDrop.style.borderColor='';const f=e.dataTransfer.files?.[0];if(f)cleanPackage(f)});
}
const pluginFiles=['Info.lua','PluginInit.lua','Sync.lua','SyncEngine.lua'];
document.getElementById('downloadLightroomPlugin')?.addEventListener('click',async e=>{
 e.preventDefault();
 const btn=e.currentTarget,status=document.getElementById('pluginDownloadStatus');
 btn.textContent='Preparing plugin ZIP…';btn.style.pointerEvents='none';status.className='clean-progress';status.textContent='Fetching the current plugin source and packaging it…';
 try{
  if(typeof JSZip==='undefined')throw Error('ZIP builder did not load. Refresh the page and try again.');
  const zip=new JSZip(),folder=zip.folder('JP-Culling-Sync.lrplugin');
  for(const file of pluginFiles){
   const url='https://raw.githubusercontent.com/jashwanthpm/jp-portfolio/main/JP-Culling-Sync.lrplugin/'+file;
   const response=await fetch(url,{cache:'no-store'});
   if(!response.ok)throw Error('Could not fetch plugin source file '+file+' ('+response.status+').');
   const text=await response.text();
   if(!text.trim())throw Error('Plugin source file '+file+' is empty.');
   folder.file(file,text);
  }
  folder.file('README.txt','JP Culling Sync for Lightroom Classic\n\n1. Extract this ZIP.\n2. Keep the JP-Culling-Sync.lrplugin folder in a permanent location.\n3. In Lightroom Classic, choose File > Plug-in Manager > Add.\n4. Select the JP-Culling-Sync.lrplugin folder.\n5. Open the matching catalog, then use Library > Plug-in Extras > JP Culling Sync — Connect / Sync Now.\n6. Paste the connection code from your Culling Master session.\n\nThis plugin syncs photo previews, star ratings and reject flags. Keep your original catalog and photo files safe.\n');
  const blob=await zip.generateAsync({type:'blob',compression:'DEFLATE',compressionOptions:{level:6}});
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='JP-Culling-Sync.lrplugin.zip';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
  btn.textContent='Download JP Culling Sync plugin (.zip)';status.className='clean-progress ok';status.textContent='ZIP created from all 4 plugin source files. Extract it, then add the .lrplugin folder in Lightroom Plug-in Manager.';
 }catch(err){btn.textContent='Retry plugin download';status.className='clean-progress error';status.textContent=err.message}
 finally{btn.style.pointerEvents=''}
});
async function loadCleanSessions(){
 const el=document.getElementById('cleanSessions');el.innerHTML='<div class="clean-box">Loading catalog sessions…</div>';
 try{
  const j=await cleanCall('list'),ss=j.sessions||[];
  const sum=ss.reduce((a,s)=>{const x=s.counts||{};a.total+=x.total||0;a.selected+=x.selected||0;a.rejects+=x.rejects||0;(x.stars||[0,0,0,0,0,0]).forEach((n,i)=>a.stars[i]+=n);return a},{total:0,selected:0,rejects:0,stars:[0,0,0,0,0,0]});
  document.getElementById('cleanStats').innerHTML=cleanStatHTML(sum);
  if(!ss.length){el.innerHTML='<div class="clean-box">Drop your Lightroom .lrcat catalog above to begin.</div>';return}
  el.innerHTML=ss.map(s=>{
   const code=jpSyncCode(s.id),total=s.counts?.total||0;
   const online=!!s.last_seen_at&&(Date.now()-Date.parse(s.last_seen_at)<75000);
   const health=s.last_sync_error?'Sync issue: '+s.last_sync_error:(s.last_sync_at?'Last successful sync '+new Date(s.last_sync_at).toLocaleString():'Waiting for first sync');
   return '<div class="clean-session"><div><b>'+esc(s.name)+'</b><small><span class="connection-pill '+(online?'online':'offline')+'">'+(online?'● Lightroom connected':'○ Lightroom offline')+'</span>'+(s.last_seen_at?' · last seen '+new Date(s.last_seen_at).toLocaleTimeString():' · waiting for first connection')+'</small><small class="'+(s.last_sync_error?'connection-pill offline':'')+'">'+esc(health)+'</small><small>'+(total?total+' photos · '+(s.counts?.selected||0)+' selected · '+(s.counts?.rejects||0)+' rejected · '+(s.counts?.stars||[]).map((n,i)=>i+'★ '+n).join(' · '):'Waiting for Lightroom Classic to sync photos and ratings')+'</small><small>'+new Date(s.created_at).toLocaleString()+'</small></div><div class="clean-actions"><button data-copy-share="'+esc(s.share_token)+'">Copy link</button><button data-sync-code="'+esc(s.id)+'">'+(code?'Copy Lightroom code':'Create Lightroom code')+'</button><button class="primary" data-open-share="'+esc(s.share_token)+'">Open</button><button class="danger" data-delete-session="'+esc(s.id)+'">Delete</button></div></div>'
  }).join('');
  el.querySelectorAll('[data-copy-share]').forEach(b=>b.onclick=async()=>{const link=location.origin+location.pathname+'?share='+encodeURIComponent(b.dataset.copyShare);try{await navigator.clipboard.writeText(link);toast('Share link copied')}catch{prompt('Copy link:',link)}});
  el.querySelectorAll('[data-sync-code]').forEach(b=>b.onclick=async()=>{try{let code=jpSyncCode(b.dataset.syncCode);if(!code){const r=await jpSyncCall('rotate',{session_id:b.dataset.syncCode});localStorage.setItem(jpSyncKeyStorage(b.dataset.syncCode),r.sync_key);code=b.dataset.syncCode+'|'+r.sync_key;await loadCleanSessions()}await navigator.clipboard.writeText(code);toast('Lightroom connection code copied')}catch(e){prompt('Copy Lightroom connection code:',jpSyncCode(b.dataset.syncCode));if(!jpSyncCode(b.dataset.syncCode))toast(e.message)}});
  el.querySelectorAll('[data-open-share]').forEach(b=>b.onclick=()=>location.href=location.pathname+'?share='+encodeURIComponent(b.dataset.openShare));
  el.querySelectorAll('[data-delete-session]').forEach(b=>b.onclick=async()=>{const row=b.closest('.clean-session'),name=row?.querySelector('b')?.textContent||'this catalog';if(!confirm('Delete “'+name+'” and its cloud culling data? This removes the share link, uploaded .lrcat and synced previews from the cloud. Ratings already written to Lightroom remain in your local catalog.'))return;b.disabled=true;try{await cleanCall('delete',{session_id:b.dataset.deleteSession});localStorage.removeItem(jpSyncKeyStorage(b.dataset.deleteSession));toast('Catalog and sync files deleted');await loadCleanSessions();await loadCleanCatalogUploads()}catch(e){b.disabled=false;toast(e.message)}});
 }catch(e){el.innerHTML='<div class="clean-box">'+esc(e.message)+'</div>'}
}

async function loadCleanCatalogUploads(){
 const el=document.getElementById('cleanCatalogFiles');if(!el)return;
 el.innerHTML='<div class="clean-box">Loading…</div>';
 try{const j=await catalogApi('list'),uploads=j.uploads||[];
  if(!uploads.length){el.innerHTML='<div class="clean-box">No separately uploaded catalog files.</div>';return}
  el.innerHTML=uploads.map(u=>'<div class="clean-session"><div><b>'+esc(u.file_name)+'</b><small>'+fmtSize(u.file_size)+' · uploaded '+new Date(u.created_at).toLocaleString()+'</small></div><div class="clean-actions"><button data-delete-upload="'+esc(u.storage_path)+'">Delete file</button></div></div>').join('');
  el.querySelectorAll('[data-delete-upload]').forEach(b=>b.onclick=async()=>{if(!confirm('Delete this uploaded .lrcat file from cloud storage? Any existing culling session and synced previews will remain until you delete that session separately.'))return;b.disabled=true;try{await catalogApi('delete',{path:b.dataset.deleteUpload});toast('Uploaded catalog file deleted');await loadCleanCatalogUploads()}catch(e){b.disabled=false;toast(e.message)}});
 }catch(e){el.innerHTML='<div class="clean-box">'+esc(e.message)+'</div>'}
}
setInterval(()=>{if(!document.hidden&&token&&!document.getElementById('cleanAdmin').hidden&&!new URLSearchParams(location.search).has('share')){loadCleanSessions();loadCleanCatalogUploads()}},15000);
if(token&&!document.getElementById('cleanAdmin').hidden){loadCleanSessions();loadCleanCatalogUploads()}
