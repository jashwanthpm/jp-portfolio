/* Sakkhi gallery manager — Google Drive upload integration.
   OAuth access tokens are kept in memory only. Originals are private; only
   optimized preview files receive an anyone-with-the-link reader permission. */
(()=>{
  'use strict';
  let accessToken='',tokenClient=null,connecting=false,restoreAttempted=false;
  const SCOPE='https://www.googleapis.com/auth/drive.file';
  const bridge=()=>window.__galleryDriveBridge;
  const $=s=>document.querySelector(s);
  const toast=m=>{const t=$('#toast');if(t){t.textContent=m;t.style.display='block';clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.style.display='none',4500)}else alert(m)};
  const progress=(title,sub,pct)=>{const box=$('#prog');if(box)box.classList.add('on');if($('#progtitle'))$('#progtitle').textContent=title;if($('#progsub'))$('#progsub').textContent=sub||'';if($('#progbar'))$('#progbar').style.width=(pct||0)+'%'};
  const closeProgress=()=>{$('#prog')?.classList.remove('on')};
  function ensureGIS(){
    if(window.google?.accounts?.oauth2)return Promise.resolve();
    return new Promise((resolve,reject)=>{
      let sc=document.querySelector('script[data-sakkhi-gis]');
      if(!sc){sc=document.createElement('script');sc.src='https://accounts.google.com/gsi/client';sc.async=true;sc.dataset.sakkhiGis='1';document.head.appendChild(sc)}
      sc.addEventListener('load',()=>window.google?.accounts?.oauth2?resolve():reject(Error('Google sign-in failed to initialize')),{once:true});
      sc.addEventListener('error',()=>reject(Error('Could not load Google sign-in. Check your internet connection.')),{once:true});
    });
  }
  async function connect(){
    if(connecting)return;connecting=true;setStatus('Connecting to Google Drive…');
    const id=(localStorage.getItem('gm_drive_client_id')||'').trim();
    if(!id){connecting=false;toast('Enter your Google OAuth web client ID in Drive setup first.');return}
    try{
      await ensureGIS();
      tokenClient=google.accounts.oauth2.initTokenClient({client_id:id,scope:SCOPE,callback:r=>{
        connecting=false;
        if(r.error){setStatus('Connection failed — reconnect');toast('Google Drive connection failed: '+r.error);return}
        accessToken=r.access_token||'';
        if(accessToken)localStorage.setItem('gm_drive_authorized','1');
        setStatus(accessToken?'Connected — Drive uploads enabled':'Not connected');
        if(accessToken)toast('Google Drive connected. New uploads will go to Drive.');
      }});
      tokenClient.requestAccessToken({prompt:'consent'});
    }catch(e){connecting=false;setStatus('Connection failed — reconnect');toast(e.message||'Could not connect Google Drive')}
  }
  async function restoreConnection(){
    if(restoreAttempted)return;restoreAttempted=true;
    if(localStorage.getItem('gm_drive_authorized')!=='1'||!driveConfigured())return;
    setStatus('Restoring Google Drive connection…');
    try{
      await ensureGIS();
      const id=(localStorage.getItem('gm_drive_client_id')||'').trim();
      tokenClient=google.accounts.oauth2.initTokenClient({client_id:id,scope:SCOPE,callback:r=>{
        connecting=false;
        if(r.error||!r.access_token){accessToken='';setStatus('Reconnect required');updateDestinationBadge();return}
        accessToken=r.access_token;setStatus('Connected — Drive uploads enabled');
      }});
      connecting=true;tokenClient.requestAccessToken({prompt:'none'});
    }catch(e){connecting=false;accessToken='';setStatus('Reconnect required')}
  }
  function driveConfigured(){return !!(localStorage.getItem('gm_drive_client_id')||'').trim()}
  function updateDestinationBadge(){
    const view=$('#view');if(!view)return;
    let host=view.querySelector('.ctool')||view.querySelector('.ghead')||view.querySelector('.pagehead');
    if(!host)return;
    let badge=$('#sakkhiUploadDestination');
    if(!badge){badge=document.createElement('div');badge.id='sakkhiUploadDestination';badge.setAttribute('role','status');badge.style.cssText='margin-left:auto;display:inline-flex;align-items:center;gap:7px;padding:6px 11px;border-radius:20px;font-size:11.5px;font-weight:650;white-space:nowrap;border:1px solid;';}
    if(badge.parentElement!==host)host.appendChild(badge);
    const drive=!!accessToken,configured=driveConfigured();
    badge.textContent=drive?'↑ Upload destination: Google Drive':configured?'⚠ Google Drive selected — connect before upload':'↑ Upload destination: GitHub repository';
    badge.title=drive?'Image files upload to your Google Drive. Gallery metadata and Publish remain in GitHub.':configured?'Drive is configured. Connect Google Drive in Settings before uploading; images will not fall back to GitHub.':'Google Drive is not configured. Legacy image uploads go to the GitHub repository.';
    badge.style.borderColor=drive?'#2e8b57':configured?'#b38a45':'#625b52';
    badge.style.background=drive?'rgba(46,139,87,.12)':configured?'rgba(179,138,69,.13)':'rgba(128,128,128,.10)';
    badge.style.color=drive?'#23834b':configured?'#d6b56c':'inherit';
  }
  function setStatus(v){const n=$('#sakkhiDriveStatus');if(n){n.textContent='Drive status: '+v;n.dataset.state=/^Connected/i.test(v)?'connected':/^Connecting/i.test(v)?'connecting':/failed|expired/i.test(v)?'error':'disconnected';n.style.display='inline-flex';n.style.alignItems='center';n.style.gap='8px';n.style.padding='9px 13px';n.style.borderRadius='999px';n.style.fontWeight='700';n.style.fontSize='13px';n.style.border='1px solid '+(n.dataset.state==='connected'?'#2e8b57':n.dataset.state==='error'?'#c65b52':'#8a8a8a');n.style.background=n.dataset.state==='connected'?'rgba(46,139,87,.12)':n.dataset.state==='error'?'rgba(198,91,82,.12)':'rgba(128,128,128,.10)';n.style.color=n.dataset.state==='connected'?'#23834b':n.dataset.state==='error'?'#c65b52':'inherit';n.setAttribute('aria-live','polite')}updateDestinationBadge()}
  async function api(url,opts={}){
    const r=await fetch(url,{...opts,headers:{Authorization:'Bearer '+accessToken,...(opts.headers||{})}});
    if(!r.ok){
      let m='Drive API request failed ('+r.status+')';try{const j=await r.json();m=j.error?.message||m}catch{}
      if(r.status===401){accessToken='';setStatus('Authorization expired — reconnect');m='Google Drive authorization expired. Reconnect in Settings.'}
      throw Error(m);
    }
    return r;
  }
  const quote=s=>String(s).replace(/\\/g,'\\\\').replace(/'/g,"\\'");
  async function findFolder(name,parent){
    const q="name='"+quote(name)+"' and mimeType='application/vnd.google-apps.folder' and trashed=false"+(parent?" and '"+parent+"' in parents":" and 'root' in parents");
    const r=await api('https://www.googleapis.com/drive/v3/files?q='+encodeURIComponent(q)+'&pageSize=100&fields=files(id,name)');
    const j=await r.json();return j.files?.[0]?.id||'';
  }
  async function createFolder(name,parent){
    const meta={name,mimeType:'application/vnd.google-apps.folder'};if(parent)meta.parents=[parent];
    const r=await api('https://www.googleapis.com/drive/v3/files?fields=id,name',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(meta)});
    return (await r.json()).id;
  }
  async function getFolder(name,parent){return await findFolder(name,parent)||await createFolder(name,parent)}
  async function folders(){
    const b=bridge(),key=b.folderKey(),cache=JSON.parse(localStorage.getItem('gm_drive_folders')||'{}');
    let root=localStorage.getItem('gm_drive_root')||'';
    if(!root){root=await getFolder('Sakkhi Galleries','root');localStorage.setItem('gm_drive_root',root)}
    let row=cache[key]||{},gallery=row.gallery||await getFolder(b.galleryName()||'Gallery',root);
    let originals=row.originals||await getFolder('Originals',gallery),previews=row.previews||await getFolder('Gallery Previews',gallery);
    cache[key]={gallery,originals,previews};localStorage.setItem('gm_drive_folders',JSON.stringify(cache));
    const setName=b.setName();
    if(setName&&setName!=='Photos'&&setName!=='All photos'){
      originals=await getFolder(setName,originals);previews=await getFolder(setName,previews);
    }
    return{originals,previews};
  }
  async function uploadFile(file,parent,name,mime){
    const mediaType=mime||file.type||'application/octet-stream';
    const metadata={name:name,parents:[parent],mimeType:mediaType};
    const init=await api('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,mimeType',{method:'POST',headers:{'Content-Type':'application/json','X-Upload-Content-Type':mediaType,'X-Upload-Content-Length':String(file.size)},body:JSON.stringify(metadata)});
    const location=init.headers.get('Location');
    if(!location)throw Error('Drive did not return a resumable upload URL.');
    const response=await fetch(location,{method:'PUT',headers:{Authorization:'Bearer '+accessToken,'Content-Type':mediaType},body:file});
    if(!response.ok){let message='Drive file upload failed ('+response.status+')';try{const j=await response.json();message=j.error?.message||message}catch{}throw Error(message)}
    return response.json();
  }
  async function preview(file){
    try{
      const bmp=await createImageBitmap(file),scale=Math.min(1,2400/Math.max(bmp.width,bmp.height)),w=Math.max(1,Math.round(bmp.width*scale)),h=Math.max(1,Math.round(bmp.height*scale)),canvas=document.createElement('canvas');
      canvas.width=w;canvas.height=h;canvas.getContext('2d').drawImage(bmp,0,0,w,h);
      const blob=await new Promise(res=>canvas.toBlob(res,'image/jpeg',.86));
      if(blob)return{blob,name:file.name.replace(/\.[^.]+$/,'')+'-preview.jpg',w,h,mime:'image/jpeg'};
    }catch{}
    return{blob:file,name:file.name,w:0,h:0,mime:file.type||'application/octet-stream'};
  }
  async function publicPreview(id){
    await api('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(id)+'/permissions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:'anyone',role:'reader'})});
  }
  async function upload(files){
    const b=bridge();if(!b){toast('Gallery editor is still loading. Try again.');return}
    const chosen=[...files].filter(f=>f.type&&f.type.startsWith('image/'));
    if(!chosen.length){toast('Choose image files');return}
    const cx=b.ctx(),data=b.data();let complete=0;const errors=[];
    progress('Preparing Google Drive folders','',3);
    try{
      const dest=await folders();
      for(let i=0;i<chosen.length;i++){
        const f=chosen[i];progress('Uploading '+(i+1)+' of '+chosen.length+' to Drive',f.name,Math.round(i/chosen.length*100));
        try{
          // Keep the camera original private in Drive.
          const original=await uploadFile(f,dest.originals,f.name,f.type);
          const p=await preview(f),remote=await uploadFile(p.blob,dest.previews,p.name,p.mime);
          if(p.mime.startsWith('image/'))await publicPreview(remote.id);
          const url=b.driveSrc(remote.id),hi=b.driveDl(remote.id);
          data.hi=data.hi||{};data.hi[url]=hi;data.names=data.names||{};data.names[url]=f.name;
          if(p.w&&p.h){data.dims=data.dims||{};data.dims[url]=[p.w,p.h]}
          const originals=JSON.parse(localStorage.getItem('gm_drive_original_files')||'{}');originals[remote.id]=original.id;localStorage.setItem('gm_drive_original_files',JSON.stringify(originals));
          if(cx.kind==='client')cx.arr.push(url);
          else{const first=cx.arr[0];if(first&&typeof first==='object'){const k=['src','image','img','url','photo','path'].find(x=>first[x])||'src';cx.arr.push({[k]:url})}else cx.arr.push(url)}
          complete++;
        }catch(e){errors.push(f.name+': '+e.message)}
      }
      if(complete){b.mark();if(cx.kind==='client'&&!cx.c.cover)cx.c.cover=cx.arr[0]||'';b.render()}
      progress('Upload finished','',100);
      toast(complete+' preview(s) added to the gallery. Full-resolution originals are private in Drive. Publish to update the client link.'+(errors.length?' '+errors.length+' file(s) failed.':''));
    }catch(e){toast(e.message||'Drive upload failed')}
    finally{closeProgress();const input=$('#files');if(input)input.value=''}
  }
  function installSettings(){
    const view=$('#view');if(!view||!view.querySelector('.pagehead h1.big')||view.querySelector('.pagehead h1.big').textContent.trim()!=='Settings')return;
    if($('#sakkhiDriveSetup'))return;
    const page=view.querySelector('.page');if(!page)return;
    const panel=document.createElement('section');panel.className='panel';panel.id='sakkhiDriveSetup';
    panel.innerHTML='<h2>Upload directly to Google Drive</h2><p class="muted">Connect once in this browser. When connected, drag-and-drop and Upload photos save full-resolution files privately in Drive and add optimized previews to the gallery.</p><details open class="drive-setup-guide"><summary><b>Step-by-step: enable Google Drive API</b></summary><ol><li><a href="https://console.cloud.google.com/" target="_blank" rel="noopener">Open Google Cloud Console</a> and sign in to the Google account where you want the gallery files stored.</li><li>Create a project (or select an existing project) using the project selector at the top.</li><li>Open <b>APIs &amp; Services → Library</b>, search for <b>Google Drive API</b>, open it and click <b>Enable</b>.</li><li>Go to <b>Google Auth platform → Branding</b> (or OAuth consent screen). Set the app name and support email. If asked, configure the audience and add your Google account as a test user while the app is in Testing.</li><li>Open <b>Google Auth platform → Clients</b> (or APIs &amp; Services → Credentials), choose <b>Create client → Web application</b>.</li><li>Under <b>Authorized JavaScript origins</b>, add exactly <code>https://jp.sakkhi.co.in</code>. Do not add a path such as <code>/admin</code>.</li><li>Create the client and copy the <b>Client ID</b> ending in <code>.apps.googleusercontent.com</code>. Do not copy or enter a client secret.</li><li>Paste the Client ID below, save it, then click <b>Connect Google Drive</b> and approve the requested access.</li></ol><p class="muted"><b>Important — API key vs OAuth Client ID:</b> If you already created an API key for Google Drive API, keep it for your earlier use. It is not the sign-in credential for this upload connection. Do not paste the API key here. The Gallery Manager needs a separate OAuth Web application Client ID ending in <code>.apps.googleusercontent.com</code> so you can authorize uploads to your own Drive.</p><p class="muted">Google may show a warning if the OAuth app is not verified. Only continue if you created this app and trust the configuration. For personal testing, keep your account listed as a test user.</p><p><a href="https://console.cloud.google.com/apis/library/drive.googleapis.com" target="_blank" rel="noopener">Open Google Drive API page ↗</a> &nbsp;·&nbsp; <a href="https://console.cloud.google.com/auth/clients" target="_blank" rel="noopener">Open OAuth clients ↗</a></p></details><div class="field"><label>Google OAuth web client ID</label><input id="sakkhiDriveClientId" placeholder="xxxx.apps.googleusercontent.com"><small>Google Cloud Console: enable Google Drive API, configure OAuth consent, create a Web application OAuth client, and add <b>https://jp.sakkhi.co.in</b> as an authorized JavaScript origin. Client ID only—never enter a client secret.</small></div><div class="deploystate"><b id="sakkhiDriveStatus" data-state="disconnected">Drive status: Not connected</b><span class="muted">Your authorization is remembered in this browser. Gallery Manager attempts to restore Drive automatically after refresh; Google may occasionally require you to reconnect. Access tokens are kept only in memory. Folder structure: Sakkhi Galleries / Gallery name / Originals (private) and Gallery Previews (link-viewable). Anyone with a preview URL can view that preview; original files stay private.</span></div><div class="actions"><button class="primary" id="sakkhiDriveConnect">Connect Google Drive</button><button class="ghost" id="sakkhiDriveDisconnect">Disconnect</button></div>';
    page.appendChild(panel);
    const input=$('#sakkhiDriveClientId');input.value=localStorage.getItem('gm_drive_client_id')||'';
    input.addEventListener('change',()=>{localStorage.setItem('gm_drive_client_id',input.value.trim());updateDestinationBadge()});
    $('#sakkhiDriveConnect').onclick=connect;
    $('#sakkhiDriveDisconnect').onclick=()=>{accessToken='';tokenClient=null;localStorage.removeItem('gm_drive_authorized');setStatus('Disconnected');toast('Google Drive disconnected in this browser')};
    setStatus(accessToken?'Connected — Drive uploads enabled':localStorage.getItem('gm_drive_authorized')==='1'?'Restoring connection…':'Not connected');
  }
  const observer=new MutationObserver(()=>{installSettings();updateDestinationBadge()});
  const start=()=>{const view=$('#view');if(view)observer.observe(view,{childList:true,subtree:true});installSettings();updateDestinationBadge();restoreConnection();setInterval(updateDestinationBadge,900)};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
  // Existing gallery code calls the global upload() for both the file picker and drag/drop.
  const previous=window.upload,driveUpload=upload;
  if(typeof previous==='function')window.upload=function(files){if(accessToken){updateDestinationBadge();return driveUpload(files)}if(driveConfigured()){setStatus('Not connected — reconnect before uploading');toast('Google Drive is selected for image uploads. Connect Google Drive in Settings first. This upload was not sent to GitHub.');return}updateDestinationBadge();return previous(files)};
})();
