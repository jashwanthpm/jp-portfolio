(function(){const p=location.pathname;if(/\.html$/.test(p)){const n=p.replace(/\/index\.html$/,'/').replace(/\.html$/,'');history.replaceState(null,'',(n||'/')+location.search+location.hash)}})();
const jpDialogReady=window.JPDialog?Promise.resolve():new Promise(resolve=>{const s=document.createElement('script');s.src='/assets/dialog.js';s.onload=resolve;s.onerror=resolve;document.head.appendChild(s)});
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const shuf=a=>{a=[...a];for(let i=a.length;i>1;){const j=Math.random()*i--|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const NAV=[['/','Home','home'],['/portfolio','Portfolio','portfolio'],['/clients','Galleries','clients'],['/about','About','about'],['/contact','Contact','contact']];
const NV=()=>NAV.filter(n=>n[2]=='home'||!((C.vis||{})['nav_'+n[2]]===false));
const P=document.body.dataset.p;let C={},LB=[],LI=0;
const waNumber=()=>String(C.phone||'').replace(/\D/g,'');
const waHref=(message='')=>{const n=waNumber();return n?`https://wa.me/${n}${message?'?text='+encodeURIComponent(message):''}`:''};
const galleryShareText=(c,url)=>{const d='Hi! Sharing the gallery "{gallery}" with you ✨\n\nHave a look at the pictures here:\n{url}\n\nHope you love them!';return String(c.shareMessage||d).replaceAll('{gallery}',c.name||'your gallery').replaceAll('{url}',url)};
const DFL={story:"I didn't pick up a camera to make perfect pictures. I picked it up to keep real moments from slipping away.\n\nOn a wedding day I stay close but quiet, watching for the glances, the nervous laughs, the blessings of elders and the tears nobody planned. Those are the frames families return to years later.\n\nMy style is natural, candid and unhurried. I work with the light and the moment as they are, and I edit honestly, so your gallery feels like your day, nothing more and nothing less.",services:[{"t": "Weddings", "d": "Full-day coverage of rituals, family and the small in-between moments."}, {"t": "Pre-wedding & engagement", "d": "Relaxed, story-led shoots in places that mean something to you."}, {"t": "Haldi, Mehendi & Sangeet", "d": "Colour, music and energy, captured as it happens."}, {"t": "Portraits", "d": "Honest portraits for brides, grooms, families and brands."}],note:"Tell me about your day: date, venue and what matters most. I reply personally."};
const wk=()=>(C.portfolio||[]).length?C.portfolio.map(s=>({src:s})):pics();
const ME=[['.hero h1','b:name'],['.logo','lg:logoText'],['#portrait','b:portrait'],['#mq','r'],['#igsec','i'],['#feat','pf'],['#gal','c'],['#apics','a']];
const pos=s=>(C.focus||{})[s]||'50% 50%';
const imgp=(s,h=0)=>s?`<img src="${s}" alt="" style="object-position:${pos(s)}">`:`<span class="ph" style="--h:${h}"></span>`;
const th=s=>/^\/images\/[^/]/.test(s||'')?s.replace('/images/','/images/t/'):s;
window.__jpStageReady=function(im){const stage=im.closest('.photo-stage');if(!stage)return;const photo=stage.querySelector('img.photo-main'),logo=stage.querySelector('img.wmk');if(photo&&logo&&photo.complete&&photo.naturalWidth>0&&logo.complete&&logo.naturalWidth>0)stage.classList.add('ready');else if(photo&&!logo&&photo.complete&&photo.naturalWidth>0)stage.classList.add('ready')};
const thimg=(s,x='')=>{const t=th(s);return `<img class="photo-main" src="${hx(t)}" data-full="${hx(s)}" alt="" decoding="async" onload="window.__jpStageReady(this)" onerror="if(this.dataset.fallback!=='1'){this.dataset.fallback='1';this.src=this.dataset.full}else{this.onerror=null;this.classList.add('img-error')}"${x}>`};
const imgt=(s,h=0)=>s?`<img src="${th(s)}"${th(s)!=s?` onerror="this.onerror=null;this.src='${s}'"`:''} alt="" decoding="async" style="object-position:${pos(s)}">`:`<span class="ph" style="--h:${h}"></span>`;
const RC={};
const getR=s=>{const d=(C.dims||{})[s],lh=/googleusercontent\.com\/d\//.test(s);if(d&&!lh)return Promise.resolve(d[0]/d[1]);return RC[s]||(RC[s]=new Promise(res=>{const a=new Image();a.onload=()=>res(a.naturalWidth/a.naturalHeight||.8);a.onerror=()=>{const b=new Image();b.onload=()=>res(b.naturalWidth/b.naturalHeight||.8);b.onerror=()=>res(.8);b.src=s};a.src=lh?s.replace(/=w\d+$/,'=w240'):th(s)}))};
function lprog(el){let bar=$('#lp');if(!bar){document.body.insertAdjacentHTML('beforeend','<div id="lp"><i></i><span></span></div>');bar=$('#lp')}
 const imgs=$$('img',el),t=Math.min(12,imgs.length);let n=0;const upd=()=>{bar.firstChild.style.width=(t?n/t*100:100)+'%';bar.lastChild.textContent='';bar.classList.toggle('done',n>=t)};
 imgs.forEach((im,k)=>{const d=()=>{im.classList.add('l');if(im._c)return;im._c=1;if(k<12){n++;upd()}};im.complete&&im.naturalWidth?d():(im.addEventListener('load',d),im.addEventListener('error',d))});upd()}
const LAY=l=>{l=l||{};return{s:l.style||'masonry',g:(l.gap===undefined||l.gap==='')?14:+l.gap,c:+l.cols||3,m:+l.mcols||2,r:+l.round||0}};
async function mason(el,all,lay){const gen=el._g=(el._g||0)+1;el._items=all;el._lay=lay;const L=LAY(lay);let items=all;
 await Promise.all(items.map(async p=>{if(p.r==null)p.r=p.src?await getR(p.src):.8}));if(el._g!=gen)return;
 if(L.s=='portrait'){const f=items.filter(p=>p.r<=.92);if(f.length)items=f}
 const n=L.s=='pair'?2:(innerWidth<700?L.m:L.c);el.className='mas '+({grid:'gridl',rows:'rowsl',pair:'rowsl',stack:'stackl',strip:'stripl',story:'storyl',portrait:'portl'}[L.s]||'');el.style.setProperty('--g',L.g+'px');el.style.setProperty('--rd',L.r+'px');el.style.setProperty('--n',n);
 const tile=(p,i,sq)=>`<figure class="t" ${p.src?`data-s="${p.src}"`:''} style="aspect-ratio:${sq||p.r};--d:${Math.min(i,10)}">${p.src?`<span class="photo-stage">${thimg(p.src,i<8?'':' loading="lazy"')}${wmTag(p.r)}</span>`:`<span class="ph"></span>`}${window.__fav&&p.src?`<button class="fv${FAV.has(p.src)?' on':''}" data-fv="${p.src}" aria-label="Favorite">${HRT}</button>`:''}${window.__dlon&&p.src?`<a class="dli" href="${dlSrc(p.src)}" download="${dlName(p.src)}" title="Download" aria-label="Download">${DLI}</a>`:''}</figure>`;let html;
 if(L.s=='grid')html=items.map((p,i)=>tile(p,i,1)).join('');
 else if(L.s=='portrait')html=items.map((p,i)=>tile(p,i,'2/3')).join('');
 else if(L.s=='story'){const m=innerWidth<700;html=items.map((p,i)=>tile(p,i).replace('style="','style="--w:'+(p.r>1?(m?92:68):(m?68:42))+'%;')).join('')}
 else if(L.s=='stack')html=items.map((p,i)=>tile(p,i)).join('');
 else if(L.s=='strip'){const row=items.map((p,i)=>tile(p,i)).join('');html=`<div class="film-track" style="--film-duration:${Math.max(24,items.length*6)}s">${row}${row}</div>`}
 else if(L.s=='rows'||L.s=='pair'){const W=el.clientWidth||1000,avg=items.reduce((s,p)=>s+p.r,0)/(items.length||1)||1,th=W/(n*avg),rows=[];let cur=[],sum=0;
  items.forEach((p,i)=>{cur.push([p,i]);sum+=p.r;if(sum*th+L.g*(cur.length-1)>=W){rows.push({a:cur,s:sum,last:0});cur=[];sum=0}});if(cur.length)rows.push({a:cur,s:sum,last:1});
  html=rows.map(r=>{const w=Math.round(r.s*th+L.g*(r.a.length-1)),full=!r.last||w>=W*.7;return `<div class="fr2"${full?'':` style="max-width:${w}px"`}>${r.a.map(([p,i])=>tile(p,i).replace('style="','style="flex:'+p.r+' 1 0;')).join('')}</div>`}).join('')}
 else{const H=Array(n).fill(0),cols=Array.from({length:n},()=>[]);items.forEach((p,i)=>{const k=H.indexOf(Math.min(...H));cols[k].push([p,i]);H[k]+=1/p.r});html=cols.map(c=>`<div class="mc">${c.map(([p,i])=>tile(p,i)).join('')}</div>`).join('')}
 el.innerHTML=html;el._n=n;bind(el,items);lprog(el);
 if(!window.__mr){window.__mr=1;let tt;addEventListener('resize',()=>{clearTimeout(tt);tt=setTimeout(()=>{const m=$('.mas');if(m&&m._items){const l=LAY(m._lay),k=innerWidth<700?l.m:l.c;if(l.s=='rows'||l.s=='pair'||l.s=='story'||k!=m._n)mason(m,m._items,m._lay)}},150)})}}
const DLI='<svg class="dlsv" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg>';
const LOCK='<svg class="lk" viewBox="0 0 24 24" role="img" aria-label="PIN protected"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
const dlSrc=p=>{const u=(C.hi||{})[p]||p;return /lh3\.googleusercontent\.com\/d\//.test(u)?u.replace(/=w\d+$/,'=s0'):u};
const SBURL='https://kcihpkcpmklzytbsekhy.supabase.co',SBKEY='sb_publishable_nM8A5AzPXGZn_7phEIEy5Q_WommbEkU';
const gid=u=>(String(u).match(/[?&]id=([\w-]+)/)||String(u).match(/\/d\/([\w-]+)/)||[])[1];
const dlFetch=u=>/drive\.google\.com\/uc/.test(u)&&(C.cloudSettings||{}).driveKey?`https://www.googleapis.com/drive/v3/files/${gid(u)}?alt=media&key=${C.cloudSettings.driveKey}`:u;
const FN=SBURL+'/functions/v1/gallery',FAV=new Set();
const visitorId=()=>{const c=window.__dlc||{};if(!c.slug)return null;try{let id=localStorage.getItem('vid_'+c.slug);if(!id){id=crypto.randomUUID();localStorage.setItem('vid_'+c.slug,id)}return id}catch{return crypto.randomUUID()}};
const gcall=async(action,x={})=>{const c=window.__dlc||{};if(c.type!=='client')return {ok:false,error:'Gallery is not ready'};let em='',nm='',ph='';try{em=localStorage.getItem('em_'+c.slug)||'';nm=localStorage.getItem('nm_'+c.slug)||'';ph=localStorage.getItem('ph_'+c.slug)||''}catch{}
 const r=await fetch(FN,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,slug:c.slug,name:c.name,email:em||null,visitor_id:visitorId(),visitor_name:nm,phone:ph,...x})});
 const j=await r.json().catch(()=>({error:'The server returned an unreadable response'}));
 if(!r.ok||j.error||j.ok===false)return {ok:false,error:j.error||('Could not save your selection (HTTP '+r.status+')')};
 return j};
const FL={active:'My Favorites',lists:{'My Favorites':[]}},hx=t=>String(t??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const thumb=f=>/googleusercontent\.com\/d\//.test(f)?f.replace(/=w\d+$/,'=w400'):(typeof th==='function'?th(f):f);
function loadLocalFL(slug){try{const j=JSON.parse(localStorage.getItem('fl2_'+slug)||'null');if(j&&j.lists){FL.active=j.active;FL.lists=j.lists}}catch{}if(!FL.lists[FL.active])FL.lists[FL.active]=[];favSync(false)}
function saveFL(){try{localStorage.setItem('fl2_'+window.__dlc.slug,JSON.stringify(FL))}catch{}}
const favTotal=()=>new Set(Object.values(FL.lists).flat()).size;
function favHeader(){const b=document.getElementById('cgf');if(b){const sp=b.querySelector('span');sp.textContent=favTotal();sp.classList.toggle('z',!favTotal())}}
function lbFav(){const b=document.querySelector('#lb .lbh');if(b){b.hidden=!window.__fav;b.classList.toggle('on',typeof LB!=='undefined'&&FAV.has(LB[LI]))}const d=document.querySelector('#lb .lbd');if(d&&typeof LB!=='undefined'&&LB[LI]){d.href=dlSrc(LB[LI]);d.setAttribute('download',dlName(LB[LI]))}}
function favSync(ui=true){FAV.clear();(FL.lists[FL.active]||[]).forEach(f=>FAV.add(f));if(ui){document.querySelectorAll('.fv').forEach(b=>b.classList.toggle('on',FAV.has(b.dataset.fv)));lbFav();favHeader()}}
async function loadFavs(){const r=await gcall('myfavs');if(r.items&&r.items.length){r.items.forEach(({file,list})=>{const L=FL.lists[list]=FL.lists[list]||[];if(!L.includes(file))L.push(file)});saveFL();favSync()}}
function sModal(html,mount){const g=document.createElement('div');g.className='sm';g.innerHTML='<div class="sb">'+html+'</div>';document.body.appendChild(g);g.onclick=e=>{if(e.target===g||e.target.closest('[data-x]'))g.remove()};if(mount)mount(g);return g}
function sAsk(title,val,ok){sModal(`<h3>${title}</h3><input value="${hx(val)}" maxlength="60" aria-label="${title}"><div class="sa"><button data-x>Cancel</button><button class="btn f" data-ok>Save</button></div>`,g=>{const i=g.querySelector('input');i.focus();i.select();const go=()=>{const v=i.value.trim();if(v){g.remove();ok(v)}};g.querySelector('[data-ok]').onclick=go;i.onkeydown=e=>{if(e.key==='Enter')go()}})}
const favPending=new Set();
async function toggleFav(f){
 const c=window.__dlc||{};if(!f||favPending.has(f))return;
 const list=FL.active,L=FL.lists[list]=FL.lists[list]||[],i=L.indexOf(f),adding=i<0;
 if(adding&&c.favLimit>0&&favTotal()>=c.favLimit){sModal(`<h3>Favorite limit reached</h3><p>You can choose up to ${c.favLimit} favorites. Remove one to pick another.</p><div class="sa"><button class="btn f" data-x>OK</button></div>`);return}
 // Update the heart immediately, before any async gate or network request.
 favPending.add(f);
 if(adding)L.push(f);else L.splice(i,1);
 saveFL();favSync();if(document.getElementById('fdr'))favDrawer(true);
 try{
   if(!(await needEmail(true)))throw Error('__cancelled__');
   const saved=await gcall(adding?'fav':'unfav',{file:f,list,name:dlName(f)});
   if(!saved.ok)throw Error(saved.error||'Please try again.');
 }catch(e){
   const current=FL.lists[list]=FL.lists[list]||[],at=current.indexOf(f);
   if(adding&&at>=0)current.splice(at,1);else if(!adding&&at<0)current.push(f);
   saveFL();favSync();if(document.getElementById('fdr'))favDrawer(true);
   if(e.message!=='__cancelled__')sModal(`<h3>Could not save favorite</h3><p>${hx(e.message||'Please check your connection and try again.')}</p><div class="sa"><button class="btn f" data-x>OK</button></div>`);
 }finally{favPending.delete(f)}
}
function favDrawer(re){let d=document.getElementById('fdr');if(d&&!re){d.remove();return}if(!d){d=document.createElement('aside');d.id='fdr';document.body.appendChild(d);
 d.onclick=async e=>{const c=window.__dlc,t=e.target.closest('button');if(!t)return;
  if(t.classList.contains('fx'))d.remove();
  else if(t.dataset.l){FL.active=t.dataset.l;saveFL();favSync();favDrawer(true)}
  else if(t.dataset.a==='new')sAsk('New favorite list','',n=>{if(!FL.lists[n]){FL.lists[n]=[];FL.active=n;saveFL();favSync();favDrawer(true)}});
  else if(t.dataset.a==='ren')sAsk('Rename list',FL.active,n=>{if(n===FL.active||FL.lists[n])return;const o=FL.active;FL.lists[n]=FL.lists[o];delete FL.lists[o];FL.active=n;saveFL();gcall('rename',{old:o,list:n});favSync();favDrawer(true)});
  else if(t.dataset.a==='del')sModal(`<h3>Delete “${hx(FL.active)}”?</h3><p>The photos stay in the gallery.</p><div class="sa"><button data-x>Cancel</button><button class="btn f" data-ok>Delete</button></div>`,g=>g.querySelector('[data-ok]').onclick=()=>{g.remove();const o=FL.active;delete FL.lists[o];gcall('dellist',{list:o});FL.active=Object.keys(FL.lists)[0]||'My Favorites';FL.lists[FL.active]=FL.lists[FL.active]||[];saveFL();favSync();favDrawer(true)});
  else if(t.dataset.a==='dl'){window.__zset=FL.active;zipAll(c,t,FL.lists[FL.active],c.slug+'-'+FL.active.toLowerCase().replace(/[^a-z0-9]+/g,'-'),'original')}
  else if(t.dataset.r){const file=t.dataset.r,list=FL.active,L=FL.lists[list],i=L.indexOf(file);if(i>=0&&!favPending.has(file)){favPending.add(file);try{const saved=await gcall('unfav',{file,list});if(!saved.ok)throw Error(saved.error||'Please try again.');L.splice(i,1);saveFL();favSync();favDrawer(true)}catch(err){sModal(`<h3>Could not remove favorite</h3><p>${hx(err.message||'Please try again.')}</p><div class="sa"><button class="btn f" data-x>OK</button></div>`)}finally{favPending.delete(file)}}}}}
 const L=FL.lists,names=Object.keys(L),files=L[FL.active]||[];
 d.innerHTML=`<div class="fh"><b>Favorites</b><button class="fx" aria-label="Close">✕</button></div><div class="fl">${names.map(n=>`<button data-l="${hx(n)}" class="${n===FL.active?'on':''}">${hx(n)} <i>${L[n].length}</i></button>`).join('')}<button data-a="new">＋ New list</button></div><div class="fb"><button data-a="ren">Rename</button><button data-a="del">Delete</button><button data-a="dl" ${window.__dlon&&files.length?'':'disabled'}>Download list</button></div><div class="fg">${files.map(f=>`<div class="fi"><img src="${hx(thumb(f))}" onerror="this.onerror=null;this.src='${hx(f)}'" alt=""><button data-r="${hx(f)}" aria-label="Remove">✕</button></div>`).join('')||'<p>Tap the heart on any photo to add it to this list.</p>'}</div>`}
async function singleDl(){
 const c=window.__dlc||{},p=LB[LI];if(!p)return;
 sModal('<div class="dl-head"><h3>Download photo</h3><p>Choose the image quality you need.</p></div><div class="dl-section"><label class="rd"><input type="radio" name="single-res" value="original" checked><span><b>Full resolution</b><small>Original file · best quality</small></span></label><label class="rd"><input type="radio" name="single-res" value="web"><span><b>Web size</b><small>Smaller file · quicker to share</small></span></label></div><div class="sa"><button data-x>Cancel</button><button class="btn f" data-go>Download photo</button></div>',g=>{
  g.querySelector('[data-go]').onclick=async()=>{
   const res=g.querySelector('[name="single-res"]:checked').value,btn=g.querySelector('[data-go]'),name=dlName(p);
   const saveHandlePromise=null;
   btn.disabled=true;btn.textContent='Preparing…';
   if(!(await needEmail())||!(await needDlPin())){g.remove();return}
   try{
    const url=dlFetch(res==='web'?p:dlSrc(p));let blob;
    if(wmDl()){blob=await downloadSourceBlob(url,c.slug);blob=await wmBake(blob)}
    else{let response=null;for(let attempt=0;attempt<3;attempt++){try{response=await fetch(url);if(response.ok)break}catch{}if(attempt<2)await new Promise(ok=>setTimeout(ok,400*(attempt+1)))}
     if(!response||!response.ok)throw new Error('Photo could not be fetched'+(response?' (HTTP '+response.status+')':''));
     blob=await response.blob()}
    await saveDownloadedBlob(blob,name,saveHandlePromise);g.remove();sToast('Download started');
   }catch(err){
    if(err&&err.name==='AbortError'){g.remove();return}
    if(!wmDl()){nativePhotoDownload(url);g.remove();sToast('Starting original photo download…');return}
    btn.disabled=false;btn.textContent='Try again';let note=g.querySelector('.dl-error');if(!note){note=document.createElement('p');note.className='dl-error';g.querySelector('.dl-head').after(note)}note.textContent=(err&&err.message)?err.message:'Could not prepare this photo. Please try again.'
   }
  };
 });
}
function dlModal(){const c=window.__dlc,sets=(c.sets||[]).filter(x=>x.photos&&x.photos.length),cur=sets.length>1?(sets.find(x=>x.name===window.__set)||sets[0]):null,allPhotos=[...new Set((c.photos&&c.photos.length?c.photos:sets.flatMap(x=>x.photos||[])))];
 sModal(`<div class="dl-head"><h3>Download photos</h3><p>Choose the quality and which photos to include.</p></div><div class="dl-section"><div class="dl-label">Image quality</div><label class="rd"><input type="radio" name="r" value="original" checked><span><b>Full resolution</b><small>Original files · best quality</small></span></label><label class="rd"><input type="radio" name="r" value="web"><span><b>Web size</b><small>Smaller files · easier to share</small></span></label></div>${cur?`<div class="dl-section"><div class="dl-label">Photos to download</div><label class="rd"><input type="radio" name="s" value="cur" ${window.__set==='Whole gallery'?'':'checked'}><span><b>Current collection</b><small>${hx(cur.name)} · ${cur.photos.length} photos</small></span></label><label class="rd"><input type="radio" name="s" value="all" ${window.__set==='Whole gallery'?'checked':''}><span><b>Entire gallery</b><small>All collections · ${allPhotos.length} photos</small></span></label></div>`:''}<div class="dl-note">Large galleries are delivered in smaller ZIP parts so the download is more reliable.</div><div class="sa"><button data-x>Cancel</button><button class="btn f" data-go>Download</button></div>`,g=>g.querySelector('[data-go]').onclick=()=>{const res=g.querySelector('[name=r]:checked').value,sc=g.querySelector('[name=s]:checked'),all=!cur||(sc&&sc.value==='all');g.remove();window.__zset=all?'Entire gallery':cur.name;
  zipAll(c,document.getElementById('cgd')||{},all?allPhotos:cur.photos,c.slug+(all?'-all': '-'+cur.name.toLowerCase().replace(/[^a-z0-9]+/g,'-')),res)})}
const HRT='<svg viewBox="0 0 24 24"><path d="M12 20.4s-7.6-4.7-9.3-9.6C1.6 7.5 3.4 4.4 6.7 4.4c2 0 3.9 1.2 5.3 3.1 1.4-1.9 3.3-3.1 5.3-3.1 3.3 0 5.1 3.1 4 6.4-1.7 4.9-9.3 9.6-9.3 9.6z"/></svg>';
function cgLetters(n){let i=0;return String(n).split(' ').map(w=>`<span class="cw">${[...w].map(ch=>`<span class="cl" style="--i:${i++}">${hx(ch)}</span>`).join('')}</span>`).join(' ')}
const CGI={heart:HRT,dl:'<svg viewBox="0 0 24 24"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg>',share:'<svg viewBox="0 0 24 24"><path d="M21 11 14 4v4C7 9 4 13 3 19c3-3 6-4 11-4v4z"/></svg>',play:'<svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z"/></svg>'};
function sToast(m){let t=document.getElementById('stoast');if(!t){document.body.insertAdjacentHTML('beforeend','<div id="stoast" style="position:fixed;bottom:28px;left:50%;transform:translateX(-50%);background:#171513;border:1px solid #c9a46a;color:#efe9df;border-radius:30px;padding:10px 20px;z-index:300;font:14px system-ui;display:none"></div>');t=document.getElementById('stoast')}t.textContent=m;t.style.display='block';clearTimeout(sToast.t);sToast.t=setTimeout(()=>t.style.display='none',2200)}
function cgBar(c){
 ['gsets','cga','cgbar','cgnext'].forEach(i=>{const e=document.getElementById(i);if(e)e.remove()});
 const g=document.getElementById('grid');if(!g)return;
 const sets=(c.sets||[]).filter(x=>x.photos&&x.photos.length),multi=sets.length>1;let si=0;
 const listOf=()=>multi?sets[si].photos:(c.photos||[]);
 const q=id=>document.getElementById(id);
 const nextBox=()=>{const n=q('cgnext');if(!n)return;if(!multi||si>=sets.length-1){n.innerHTML='';n.style.display='none';return}n.style.display='flex';
  n.innerHTML=`<button data-n="1"><small>Next collection</small><b>${hx(sets[si+1].name)}</b><svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button>`};
 const draw=()=>{window.__set=multi?sets[si].name:'Whole gallery';const l=listOf();mason(g,l.length?l.map(src=>({src,client:c.name})):demo(9),c.lay);nextBox()};
 const setTab=i=>{if(i<0||i>=sets.length)return;si=i;LB=[];LI=0;const lb=q('lb');if(lb&&lb.classList.contains('o')){lb.classList.remove('o');if(window.__lbHistory){window.__lbHistory=false;try{history.back()}catch{}}}document.querySelectorAll('#cgt button').forEach((x,k)=>x.classList.toggle('on',k===si));draw();const first=g.querySelector('.t[data-s]');if(first)first.scrollIntoView({behavior:'smooth',block:'start'});else g.scrollIntoView({behavior:'smooth',block:'start'})};
 g.insertAdjacentHTML('beforebegin',`<div id="cgbar"><div class="cgn"><b class="cgclientname">${hx(c.name)}</b><small id="cgcompanyname" class="cgcompanyname"></small><small class="cgdate">${hx(c.date||'')}</small></div><div id="cgt">${multi?sets.map((x,i)=>`<button data-i="${i}" class="${i===0?'on':''}">${hx(x.name)}</button>`).join(''):''}</div><div class="cgi">${window.__fav?`<button id="cgf" aria-label="Favorites">${CGI.heart}<span class="z">0</span></button>`:''}${window.__dlon?`<button id="cgd" aria-label="Download">${CGI.dl}</button>`:''}<button id="cgs" aria-label="Share">${CGI.share}</button><button id="cgp" aria-label="Slideshow">${CGI.play}</button></div></div>`);
 const brand=C.galleryBrand||{},companyEl=q('cgcompanyname'),brandHref=brand.link&&/^https?:\/\//i.test(brand.link)?brand.link:'';if(companyEl){if(brand.companyName){companyEl.textContent=brand.companyName;if(brandHref){const a=document.createElement('a');a.href=brandHref;a.target='_blank';a.rel='noopener noreferrer';a.textContent=brand.companyName;companyEl.replaceChildren(a)}}else companyEl.remove()}
 g.insertAdjacentHTML('afterend','<div id="cgnext"></div>');
 q('cgt').onclick=e=>{const b=e.target.closest('button');if(b)setTab(+b.dataset.i)};
 q('cgnext').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.n==='top')setTab(0);else setTab(si+1)};
 if(q('cgf'))q('cgf').onclick=async()=>{let em='';try{em=localStorage.getItem('em_'+c.slug)||''}catch{}if(!em){if(!(await needEmail(true)))return;await loadFavs()}favDrawer()};
 if(q('cgd'))q('cgd').onclick=dlModal;
 q('cgs').onclick=()=>{const url=location.href.split('#')[0],message=galleryShareText(c,url);if(navigator.share)navigator.share({title:c.name,text:message}).catch(()=>{});else window.open('https://wa.me/?text='+encodeURIComponent(message),'_blank','noopener')};
 let ss=null;q('cgp').onclick=()=>{if(ss){clearInterval(ss);ss=null;return}LB=listOf().filter(Boolean);if(!LB.length)return;LI=0;show();ss=setInterval(()=>{if(!document.getElementById('lb').classList.contains('o')){clearInterval(ss);ss=null;return}LI=(LI+1)%LB.length;show()},3500)};
 draw();
}
function clientMode(c){
 if(c.type!=='client')return;document.body.classList.add('cg');
 if(!document.getElementById('cgcss2'))document.head.insertAdjacentHTML('beforeend','<style id="cgcss2">body.cg .pg,body.cg .pg.has-cover{padding-top:0!important}body.cg #gcov{margin:0!important}body.cg #gcov .gdn{display:none!important}body.cg #gcov .gct{display:flex;flex-direction:column;align-items:center}body.cg #gcov h1{order:1;margin:0}body.cg #gcov .eb{order:2;margin:18px 0 0;opacity:0;animation:cgf 1s ease forwards 1.15s}body.cg #gcov .gvg{order:3;margin-top:30px;padding:11px 22px;font-size:10.5px;letter-spacing:.3em;opacity:0;animation:cgf 1s ease forwards 1.55s}.cw{display:inline-block;white-space:nowrap}.cl{display:inline-block;opacity:0;transform:translateY(.5em);filter:blur(8px);animation:cgl 1s cubic-bezier(.2,.7,.2,1) forwards;animation-delay:calc(var(--i)*55ms + .3s)}@keyframes cgl{to{opacity:1;transform:none;filter:none}}@keyframes cgf{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}@media(prefers-reduced-motion:reduce){.cl,body.cg #gcov .eb,body.cg #gcov .gvg{animation:none!important;opacity:1!important;transform:none!important;filter:none!important}}#cgbar{margin-top:0!important}#cgnext{display:flex;justify-content:center;padding:46px 0 80px}#cgnext button{display:flex;align-items:center;gap:14px;background:none;border:1px solid #ffffff2e;border-radius:40px;color:#efe9df;padding:12px 14px 12px 24px;cursor:pointer;font:inherit;text-align:left;transition:.25s}#cgnext button:hover{border-color:#c9a46a;background:#c9a46a14}#cgnext small{display:block;color:#9d9387;font-size:11px;letter-spacing:.14em;text-transform:uppercase}#cgnext b{display:block;font:500 20px Georgia,serif}#cgnext svg{width:38px;height:38px;padding:9px;border-radius:50%;background:#c9a46a;stroke:#17120b;fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}.fv svg,#lb #lbtools svg,.cgi svg{stroke:currentColor;fill:none;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}.fv svg{width:19px;height:19px;stroke:#fff}.fv.on svg,#lb #lbtools .lbh.on svg,#cgf.on svg{fill:#ff6b81;stroke:#ff6b81}body.cg #lb>.dl{display:none!important}body.cg #lb small{bottom:auto;top:24px;left:26px}#lb #lbtools{position:absolute;top:18px;right:18px;bottom:auto;left:auto;transform:none;display:flex;gap:14px;padding:0;background:transparent;border:0;border-radius:0;backdrop-filter:none;z-index:5}#lb #lbtools>*{position:static;width:44px;height:44px;padding:0!important;border-radius:0!important;background:transparent!important;border:0!important;color:#fff!important;display:grid;place-items:center;opacity:1;font-size:0;cursor:pointer;transition:.2s;text-decoration:none}#lb #lbtools>*:hover{background:transparent!important;color:#fff!important}#lb #lbtools svg{width:25px;height:25px;stroke:#fff!important}#lb #lbtools .lbd{background:transparent!important;color:#fff!important;padding:0!important;border-radius:0!important;font-size:0!important}#lb #lbtools .lbd:hover{background:transparent!important;color:#fff!important}#lb #lbtools .lbd svg{stroke:#fff!important}#lb #lbtools .lbh.on svg{fill:none!important;stroke:#fff!important}</style>');
 if(!document.getElementById('cgbrandcss'))document.head.insertAdjacentHTML('beforeend','<style id="cgbrandcss">body.cg #gcov .gbrand{display:flex;align-items:center;justify-content:center;gap:10px;margin:0 0 20px;color:#fff;font:500 11px/1.4 system-ui,sans-serif;letter-spacing:.22em;text-transform:uppercase;text-shadow:0 1px 8px #0008}body.cg #gcov .gbrand img{width:auto;max-width:54px;max-height:28px;object-fit:contain}body.cg .cgbrandline{display:flex;align-items:center;gap:7px;margin-top:6px;color:var(--mute);font:500 10px/1.3 system-ui,sans-serif;letter-spacing:.16em;text-transform:uppercase}body.cg .cgbrandline img{width:auto;max-width:30px;max-height:16px;object-fit:contain}body.cg .cgdate{display:block;font-size:10px;opacity:.6;margin-top:3px}#lb img{touch-action:pan-y}</style>');
 if(!document.getElementById('cgcss'))document.head.insertAdjacentHTML('beforeend','<style id="cgcss">body.cg #hd nav,body.cg #hd #mb,body.cg #ft,body.cg #gbar,body.cg #gs,body.cg #gallery-nav{display:none!important}body.cg #hd{position:absolute!important;background:none!important;border:0!important}body.cg #gcov{height:calc(100svh - 76px)!important;min-height:460px}body.cg .gdn{display:none}.gvg{display:none}body.cg .gvg{display:inline-block;margin-top:34px;background:none;border:1px solid #efe9dd;color:#efe9dd;letter-spacing:.32em;font-size:12px;text-transform:uppercase;padding:16px 30px;cursor:pointer;transition:.25s}body.cg .gvg:hover{background:#efe9dd;color:#17120b}body.cg .pg .wrap{max-width:none!important;width:100%!important;padding-left:4px!important;padding-right:4px!important}body.cg .mas{--g:5px!important}#cgbar{position:sticky;top:0;z-index:50;display:flex;align-items:center;gap:26px;padding:14px 18px;margin:0 -4px 6px;background:#0d0c0bf2;backdrop-filter:blur(12px);border-bottom:1px solid #ffffff14}#cgbar .cgn b{display:block;font:500 26px/1.05 Georgia,serif}#cgbar .cgn small{display:block;letter-spacing:.26em;font-size:10px;color:#9d9387;text-transform:uppercase;margin-top:3px}#cgt{display:flex;gap:24px;overflow:auto;flex:1;scrollbar-width:none}#cgt button{background:none;border:0;border-bottom:1px solid transparent;color:#9d9387;font:inherit;font-size:17px;padding:6px 0;cursor:pointer;white-space:nowrap}#cgt button:hover{color:#efe9df}#cgt .on{color:#efe9df;border-color:#c9a46a}.cgi{display:flex;gap:4px;margin-left:auto}.cgi button{position:relative;background:none;border:0;color:#efe9df;width:46px;height:46px;border-radius:50%;cursor:pointer;display:grid;place-items:center;transition:.2s}.cgi button:hover{background:#ffffff14;color:#c9a46a}.cgi svg{width:24px;height:24px;stroke:currentColor;fill:none;stroke-width:1.4;stroke-linecap:round;stroke-linejoin:round}.cgi span{position:absolute;top:3px;right:1px;font-size:10px;background:#c9a46a;color:#17120b;border-radius:9px;padding:0 5px;min-width:16px;text-align:center}.cgi span.z{display:none}@media(max-width:700px){#cgbar{padding:10px 12px;gap:10px;flex-wrap:wrap}#cgbar .cgn b{font-size:19px}#cgt{order:3;flex-basis:100%}.cgi button{width:40px;height:40px}}body.cg #dlall,body.cg #dlp{display:none!important}#cga{margin-left:auto;display:flex;gap:10px;align-items:center}#cga button{background:none;border:1px solid #ffffff40;color:inherit;border-radius:30px;padding:9px 18px;cursor:pointer;font:inherit;transition:.2s}#cga button:hover{border-color:#c9a46a;color:#c9a46a}#cgf span{margin-left:2px}#lb .dl{padding:13px 26px!important;font-size:15px!important;border-radius:40px!important;background:#c9a46a!important;color:#17120b!important;font-weight:600}#lb .dl svg{stroke:#17120b}.lbh{position:absolute;top:16px;right:84px;z-index:3;width:48px;height:48px;border-radius:50%;background:#0009;color:#fff;border:1px solid #ffffff44;font-size:21px;cursor:pointer}.lbh.on{color:#ff6b81}.sm{position:fixed;inset:0;z-index:200;background:#090909b8;backdrop-filter:blur(5px);display:grid;place-items:center;padding:16px;box-sizing:border-box}.sb{width:min(360px,100%);max-height:min(82vh,620px);overflow:auto;background:#171715;border:1px solid #ffffff18;border-radius:14px;padding:20px;color:#f1f0ec;font:13px/1.45 Inter,system-ui,sans-serif;box-shadow:0 20px 70px #0008}.sb h3{font:500 21px/1.2 Inter,system-ui,sans-serif;letter-spacing:-.035em;margin:0 0 5px}.sb p{color:#aaa9a2;margin:0 0 14px;font-size:12px}.sb input[type=text],.sb input[type=password],.sb input:not([type]){width:100%;box-sizing:border-box;padding:10px 12px;border-radius:8px;border:1px solid #ffffff20;background:#10100f;color:inherit}.sb .dl-pin-input{text-align:left;letter-spacing:.12em}.sa{display:flex;gap:8px;justify-content:flex-end;margin-top:16px}.sa button{background:transparent;border:1px solid #ffffff24;color:inherit;border-radius:8px;padding:9px 15px;cursor:pointer;font:500 12px Inter,system-ui,sans-serif}.sa .btn.f{background:#e0bd80;border-color:#e0bd80;color:#211b12;font-weight:600}.lb2{margin:12px 0 6px;color:#aaa9a2;font-size:11px}.rd{display:flex;gap:9px;align-items:center;padding:9px 10px;border:1px solid #ffffff18;border-radius:9px;margin-bottom:6px;cursor:pointer;transition:border-color .15s,background .15s}.rd:has(input:checked){border-color:#c9a46a88;background:#c9a46a0b}.rd input{accent-color:#d7b77e;margin:0 1px 0 0;flex:0 0 auto}.rd b{display:block;font-size:12px;font-weight:550}.rd small{display:block;color:#aaa9a2;font-size:11px;margin-top:1px}.dl-head{margin-bottom:15px}.dl-section+.dl-section{margin-top:14px}.dl-label{font-size:10px;text-transform:uppercase;letter-spacing:.12em;color:#aaa9a2;margin:0 0 7px}.dl-note{font-size:10px;line-height:1.4;color:#88877f;margin-top:12px}.sb .sa{margin-top:15px}.sb .sa .btn.f{min-width:100px}@media(max-width:480px){.sb{padding:18px;border-radius:12px}.sb h3{font-size:20px}}#fdr{position:fixed;top:0;right:0;bottom:0;width:min(380px,100vw);z-index:150;background:#171513;border-left:1px solid #302a25;color:#efe9df;font:14px system-ui;overflow:auto;padding:20px;box-shadow:-14px 0 40px #000a}#fdr .fh{display:flex;justify-content:space-between;align-items:center;margin-bottom:14px}#fdr .fh b{font:400 28px Georgia,serif}#fdr button{background:none;border:1px solid #302a25;color:inherit;border-radius:30px;padding:7px 14px;cursor:pointer;font:inherit}#fdr button:disabled{opacity:.4}#fdr .fl,#fdr .fb{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}#fdr .fl .on{background:#c9a46a;color:#17120b;border-color:#c9a46a}#fdr i{font-style:normal;opacity:.7}#fdr .fg{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}#fdr .fi{position:relative;aspect-ratio:1}#fdr .fi img{width:100%;height:100%;object-fit:cover;border-radius:6px}#fdr .fi button{position:absolute;top:4px;right:4px;width:26px;height:26px;padding:0;background:#000b;border:0}#cgbar .cgn b{font-size:22px;font-weight:400;letter-spacing:-.01em}#cgbar .cgn small{font-size:9px;letter-spacing:.18em}#cgt{gap:18px}#cgt button{font-size:15px;font-weight:400;padding:5px 0}#cgnext{padding:24px 0 34px}#cgnext button{border-radius:14px;padding:10px 14px 10px 18px;gap:12px}#cgnext small{font-size:9px;letter-spacing:.12em}#cgnext b{font:500 16px/1.25 Inter,system-ui,sans-serif;letter-spacing:0}#cgnext svg{width:32px;height:32px;padding:8px}#cgclosing{display:flex;justify-content:center;align-items:center;gap:8px;padding:0 16px 42px;color:#82786e;font:10px Inter,system-ui,sans-serif;letter-spacing:.08em}#cgclosing b{font-weight:500;color:#b5a99a;letter-spacing:.04em}#lb #lbtools{top:18px;right:18px;bottom:auto;left:auto;transform:none;gap:4px;padding:5px;border-radius:32px;background:#171513c9;border:1px solid #ffffff24}#lb #lbtools>*{width:42px;height:42px;border-radius:50%}#lb #lbtools svg{width:21px;height:21px}#fdr{padding:18px}#fdr .fh b{font:400 23px/1.2 Georgia,serif;letter-spacing:-.01em}#fdr .fl button{font-size:12px;padding:7px 11px}#fdr .fb button{font-size:12px;padding:7px 12px}#fdr .fg{gap:5px}@media(max-width:700px){#cgbar{padding:8px 10px;gap:8px}#cgbar .cgn b{font-size:17px;line-height:1.15}#cgbar .cgn small{font-size:8px;letter-spacing:.12em}#cgt{gap:14px}#cgt button{font-size:13px;padding:4px 0}#cgbar .cgi button{width:34px;height:34px}#cgbar .cgi svg{width:19px;height:19px}#cgnext{padding:18px 0 26px}#cgnext b{font-size:14px}#cgclosing{padding-bottom:30px;font-size:9px}#lb #lbtools{top:10px;right:10px;gap:2px;padding:4px}#lb #lbtools>*{width:38px;height:38px}#lb #lbtools svg{width:19px;height:19px}#fdr .fh b{font-size:21px}}</style>');
if(!document.getElementById('cgcss3'))document.head.insertAdjacentHTML('beforeend','<style id="cgcss3">#cgnext{justify-content:flex-start;padding:20px 0 34px}#cgnext button{border:0;border-radius:0;padding:8px 0;gap:9px}#cgnext small{font-size:9px;letter-spacing:.08em;text-transform:none}#cgnext b{font:400 15px system-ui,sans-serif}#cgnext svg{width:22px;height:22px;padding:3px;background:transparent;stroke:#fff}#cgclosing b{font-weight:400}#lb #lbtools{top:16px;right:16px;gap:12px}#lb #lbtools>*{width:38px;height:38px}#lb #lbtools svg{width:21px;height:21px}@media(max-width:700px){#cgnext{padding:12px 0 22px}#cgnext b{font-size:13px}#cgnext small{font-size:8px}#cgclosing{font-size:9px}#lb #lbtools{top:8px;right:8px;gap:8px}#lb #lbtools>*{width:34px;height:34px}#lb #lbtools svg{width:19px;height:19px}#lb .x{top:8px;left:8px}}body.cg #lb{touch-action:none}body.cg #lb img{touch-action:none}.t{background:#141311}.t img.img-error{visibility:hidden}/* gallery toolbar: icons only, no capsule */#lb #lbtools{background:transparent!important;border:0!important;border-radius:0!important;box-shadow:none!important;backdrop-filter:none!important;padding:0!important;gap:18px!important}#lb #lbtools>*{background:transparent!important;border:0!important;border-radius:0!important;box-shadow:none!important}#lb .x{display:none!important}/* next collection aligned to the right with breathing room */#cgnext{display:flex!important;justify-content:flex-end!important;align-items:center!important;width:100%;box-sizing:border-box;padding:26px 28px 36px!important;margin:0!important;min-height:84px}#cgnext button{margin:0!important;background:transparent!important;border:0!important;border-radius:0!important;padding:8px 0 8px 12px!important}#cgnext svg{background:transparent!important;border-radius:0!important;stroke:#fff!important}/* keep the gallery credit separated from the final image */#cgclosing{position:relative!important;clear:both!important;display:flex!important;width:100%!important;box-sizing:border-box!important;margin:26px 0 0!important;padding:22px 16px 42px!important;gap:8px!important}@media(max-width:700px){#lb #lbtools{top:12px!important;right:14px!important;gap:12px!important}#lb #lbtools>*{width:36px!important;height:36px!important}#lb #lbtools svg{width:20px!important;height:20px!important}#cgnext{padding:20px 16px 28px!important;min-height:68px!important}#cgnext b{font-size:14px!important}#cgclosing{margin-top:22px!important;padding:18px 12px 30px!important}}</style>');
 if(!document.getElementById('cgcss6'))document.head.insertAdjacentHTML('beforeend','<style id="cgcss6">#cgbar .cgn{display:flex!important;flex-direction:column!important;align-items:flex-start!important;gap:5px!important}#cgbar .cgclientname{font-size:13px!important;font-weight:400!important;letter-spacing:.04em!important;line-height:1.25!important}#cgbar .cgcompanyname{font-size:10px!important;letter-spacing:.15em!important;text-transform:uppercase!important;line-height:1.35!important;color:var(--muted,#888)!important}#cgbar .cgcompanyname a{color:inherit!important;text-decoration:none!important}body.cg #gcov + #gbrand{display:flex!important;justify-content:center!important;box-sizing:border-box!important;width:100%!important;margin:0!important;padding:28px 16px 18px!important;background:var(--bg,#0b0b0b)!important}body.cg #gbrand .gbrandlink{display:flex!important;flex-direction:column!important;align-items:center!important;gap:9px!important;color:inherit!important;text-decoration:none!important}body.cg #gbrand .gbrandlogo{display:block!important;width:auto!important;max-width:220px!important;height:auto!important;max-height:82px!important;object-fit:contain!important}body.cg #gbrand .gbrandname{font:400 11px/1.4 system-ui,sans-serif!important;letter-spacing:.2em!important;text-transform:uppercase!important;color:var(--text,#eee)!important;text-align:center!important}@media(max-width:700px){#cgbar .cgclientname{font-size:12px!important}body.cg #gcov + #gbrand{padding:22px 12px 14px!important}body.cg #gbrand .gbrandlogo{max-width:170px!important;max-height:66px!important}}</style>');
if(!document.getElementById('cgcss5'))document.head.insertAdjacentHTML('beforeend','<style id="cgcss5">.cgfname{position:absolute;left:0;right:0;bottom:0;padding:7px 9px;background:linear-gradient(transparent,#000b);color:#fff;font:11px/1.35 system-ui,sans-serif;overflow-wrap:anywhere;text-shadow:0 1px 2px #000;pointer-events:none}body.cg .t{position:relative}@media(max-width:700px){#lb .p,#lb .n{display:none!important}}</style>');
 if(!document.getElementById('cgcss4'))document.head.insertAdjacentHTML('beforeend','<style id="cgcss4">#lb #lbtools{background:transparent!important;border:0!important;border-radius:0!important;outline:0!important;box-shadow:none!important;backdrop-filter:none!important;padding:0!important;gap:14px!important}#lb #lbtools>*{background:transparent!important;border:0!important;border-radius:0!important;outline:0!important;box-shadow:none!important}#lb .x,#lb button.x{display:none!important;width:0!important;height:0!important;visibility:hidden!important;pointer-events:none!important}#cgnext{display:flex!important;justify-content:flex-end!important;align-items:center!important;width:100%!important;box-sizing:border-box!important;padding:24px 28px 34px!important;margin:0!important}#cgnext button{margin:0!important;padding:8px 0 8px 12px!important;border:0!important;border-radius:0!important;background:transparent!important}#cgnext svg{background:transparent!important;border:0!important;border-radius:0!important;padding:0!important;stroke:#fff!important}@media(max-width:700px){#lb #lbtools{top:12px!important;right:14px!important;gap:12px!important}#lb #lbtools>*{width:36px!important;height:36px!important}#lb #lbtools svg{width:20px!important;height:20px!important}#cgnext{padding:20px 16px 28px!important}} </style>');
 const lg=document.querySelector('#hd .logo');if(lg)lg.href=c.homeUrl||'/';
 cgBar(c);
 const lb=document.getElementById('lb');if(lb&&!lb.querySelector('#lbtools'))lb.insertAdjacentHTML('beforeend',`<div id="lbtools">${window.__fav?`<button class="lbh" aria-label="Favorite">${HRT}</button>`:''}${window.__dlon?`<a class="dl lbd" aria-label="Download original" title="Download" href="#">${CGI.dl}</a>`:''}</div>`);
 favHeader();lbFav();let em='';try{em=localStorage.getItem('em_'+c.slug)||''}catch{}if(window.__fav)loadFavs()}
function needEmail(force){const c=window.__dlc||{},slug=c.slug||'gallery',askName=!!force||(c.askName??!!c.emailGate),askEmail=!!force||(c.askEmail??!!c.emailGate),askPhone=!!c.askPhone;
 const cv0=c.cover||(c.photos||[])[0],bgs=cv0?'linear-gradient(#0e0d0cdb,#0e0d0cdb),url('+cv0+') center/cover':'#0e0d0ccc';
 if(!askName&&!askEmail&&!askPhone)return Promise.resolve(true);
 const stored=k=>{try{return localStorage.getItem(k+'_'+slug)||''}catch{return ''}};
 if((!askName||stored('nm'))&&(!askEmail||stored('em'))&&(!askPhone||stored('ph')))return Promise.resolve(true);
 return new Promise(ok=>{const fields=(askName?'<input name="visitor_name" type="text" required placeholder="Your name" aria-label="Name" autocomplete="name" style="display:block;width:100%;box-sizing:border-box;padding:12px 16px;border-radius:30px;border:1px solid #302a25;background:#100e0d;color:inherit;text-align:center;margin-bottom:10px">':'')+(askEmail?'<input name="email" type="email" required placeholder="Email address" aria-label="Email" autocomplete="email" style="display:block;width:100%;box-sizing:border-box;padding:12px 16px;border-radius:30px;border:1px solid #302a25;background:#100e0d;color:inherit;text-align:center;margin-bottom:10px">':'')+(askPhone?'<input name="phone" type="tel" required placeholder="Phone number" aria-label="Phone" autocomplete="tel" style="display:block;width:100%;box-sizing:border-box;padding:12px 16px;border-radius:30px;border:1px solid #302a25;background:#100e0d;color:inherit;text-align:center;margin-bottom:10px">':'');
 const html='<div id="emg" style="position:fixed;inset:0;z-index:99;display:grid;place-items:center;background:'+bgs+'"><form style="width:min(380px,90vw);background:#171513;border:1px solid #302a25;border-radius:16px;padding:26px;text-align:center;color:#efe9df;font:14px system-ui"><h3 style="font:400 30px Georgia,serif;margin:0 0 6px">Your details</h3><p style="color:#9d9387;margin:0 0 14px">A few details help keep your gallery activity together.</p>'+fields+'<button class="btn f" style="width:100%;margin-top:4px">Continue</button><button type="button" id="emx" style="background:none;border:0;color:#9d9387;margin-top:10px;cursor:pointer">Cancel</button></form></div>';
 document.body.insertAdjacentHTML('beforeend',html);
 const g=document.getElementById('emg'),f=g.querySelector('form'),get=k=>(f.querySelector('[name="'+k+'"]')||{}).value?.trim()||'';
 const first=f.querySelector('input');if(first)first.focus();document.getElementById('emx').onclick=()=>{g.remove();ok(false)};
 f.onsubmit=e=>{e.preventDefault();const nm=get('visitor_name'),em=get('email'),ph=get('phone');try{if(askName)localStorage.setItem('nm_'+slug,nm);if(askEmail)localStorage.setItem('em_'+slug,em);if(askPhone)localStorage.setItem('ph_'+slug,ph);localStorage.setItem('reg_'+slug,'1')}catch{}
 gcall('email',{email:em||null,visitor_name:nm,phone:ph});if(window.__fav&&em)loadFavs();g.remove();ok(true)}})}
const dlName=p=>{const c=window.__dlc||{},known=(c.names||{})[p];if(known)return String(known).split(/[\\/]/).pop();let f=String(p||'').split('?')[0].split('/').pop().replace(/=w\d+$/,'');try{f=decodeURIComponent(f)}catch{}return f||'photo.jpg'};
async function sha(s){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}
function gate(c,ok){document.body.insertAdjacentHTML('beforeend',`<div id="gate"><i class="gbg"></i><form><span class="eb">Private gallery</span><h2>${c.name}</h2><p>Enter the PIN you were given to open this gallery.</p><input type="password" id="pin" autocomplete="off" placeholder="PIN" aria-label="PIN"><button class="btn f">Open gallery</button><small id="pe"></small></form></div>`);
 const f=$('#gate form'),cands=[c.cover,...(c.photos||[])].filter(Boolean).slice(0,4);let bg=cands[0];if(bg){const im=new Image();im.onerror=()=>{cands.shift();if(cands.length){bg=cands[0];im.src=bg}};im.onload=()=>{const g=$('#gate .gbg');if(g){g.style.backgroundImage=`url('${bg}')`;g.style.backgroundPosition=pos(bg);g.classList.add('on')}};im.src=bg}
 setTimeout(()=>$('#pin').focus(),50);
 f.onsubmit=async e=>{e.preventDefault();const v=$('#pin').value.trim(),h=await sha((c.pinSalt||'')+v);
  if(h==c.pinHash){try{sessionStorage.setItem('pin_'+c.slug,c.pinHash)}catch{}$('#gate').remove();ok()}
  else{$('#pe').textContent='That PIN is not correct.';f.classList.add('shake');setTimeout(()=>f.classList.remove('shake'),500);$('#pin').value=''}}}

/* ===== gallery pro: watermark, download PIN, cover styles, typography, colours ===== */
const wmAssetUrl=p=>{if(!p)return '';let s=String(p).trim();if(/^https?:\/\//i.test(s)){try{const u=new URL(s);if(u.hostname==='raw.githubusercontent.com'){const m=u.pathname.match(/^\/jashwanthpm\/jp-portfolio\/[^/]+\/(.+)$/);if(m)s=m[1];else return s}else if(u.origin===location.origin)return u.href;else return s}catch(e){return s}}const clean=s.replace(/^\/+/, '');return location.origin+'/'+clean.split('/').filter(Boolean).map(encodeURIComponent).join('/')};
const WMC=()=>{const w=(C.cloudSettings||{}).watermark;if(!w||!w.src)return null;const src=wmAssetUrl(w.src)+(w.version?'?v='+encodeURIComponent(w.version):'');if(w.land)return src===w.src?w:{...w,src};const o={x:w.x??92,y:w.y??92,size:w.size??22};return {...w,src,land:o,port:{...o,size:Math.min(70,Math.round(o.size*1.3))}}};
const wmFor=(w,r)=>(!r||r>=1)?w.land:w.port;
const wmShow=()=>{const c=window.__dlc;return !!(c&&c.wmOn&&WMC())};
const wmDl=()=>{const c=window.__dlc;return !!(c&&c.wmDl&&WMC())};
function wmTag(r){if(!wmShow())return '';const w=WMC(),k=wmFor(w,r),o=(w.opacity??80)/100;
 return `<img class="wmk" src="${hx(w.src)}" alt="" draggable="false" decoding="async" onload="window.__jpStageReady(this)" style="left:${k.x}%;top:${k.y}%;width:${k.size}%;opacity:${o}">`}
function wmLb(){const l=document.getElementById('lb'),w=WMC();let o=document.getElementById('lbwm');if(!l||!wmShow()){if(o)o.remove();return}
 if(!o){l.insertAdjacentHTML('beforeend','<div id="lbwm"><span></span></div>');o=document.getElementById('lbwm')}
 const im=l.querySelector('img'),place=()=>{const r=im.getBoundingClientRect(),k=wmFor(w,(im.naturalWidth/im.naturalHeight)||1);Object.assign(o.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});const m=o.firstChild;m.style.cssText=`position:absolute;left:${k.x}%;top:${k.y}%;width:${k.size}%;aspect-ratio:${w.ar||1};transform:translate(-50%,-50%);opacity:${(w.opacity??80)/100};background:url('${w.src}') center/contain no-repeat`};
 im.onload=place;place()}
addEventListener('resize',()=>{if(document.getElementById('lbwm'))wmLb()});
const loadImgEl=src=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=src});
const isIOSBrowser=()=>/iPhone|iPad|iPod/i.test(navigator.userAgent)||(/Macintosh/i.test(navigator.userAgent)&&navigator.maxTouchPoints>1);
async function downloadSourceBlob(source,slug){
 const response=await fetch(FN,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'photo',slug,source})});
 if(!response.ok){let message='Photo server could not retrieve the original image (HTTP '+response.status+').';try{const j=await response.json();if(j.error)message=j.error}catch{}throw Error(message)}
 const blob=await response.blob();if(!blob.size)throw Error('The original photo download was empty.');return blob;
}
const WMLOGOS=new Map();
async function wmLogoBlob(src){
 if(!WMLOGOS.has(src))WMLOGOS.set(src,fetch(src).then(r=>{if(!r.ok)throw Error('Watermark image could not be loaded (HTTP '+r.status+').');return r.blob()}).then(b=>{if(!b.size)throw Error('The watermark image is empty.');return b}).catch(e=>{WMLOGOS.delete(src);throw e}));
 return WMLOGOS.get(src);
}
async function wmBake(blob){
 const w=WMC();if(!w)return blob;
 if(!blob||!blob.size)throw Error('The original photo download was empty.');
 let bm=null,source=null,sourceUrl='',logoUrl='';
 try{
  // Decode the downloaded photo from a local blob URL for consistent browser support.
  sourceUrl=URL.createObjectURL(blob);
  source=await loadImgEl(sourceUrl);
  const iw=source.naturalWidth,ih=source.naturalHeight;
  if(!iw||!ih)throw Error('The downloaded photo could not be decoded.');
  // Fetch the logo as a blob too, avoiding image/CORS caching edge cases.
  const logoBlob=await wmLogoBlob(w.src);
  logoUrl=URL.createObjectURL(logoBlob);
  const mk=await loadImgEl(logoUrl);
  if(!mk.naturalWidth||!mk.naturalHeight)throw Error('The watermark image could not be decoded.');
  const k=wmFor(w,iw/ih);
  if(!k)throw Error('Watermark position settings are missing.');
  const max=isIOSBrowser()?2048:4096;
  const mime=['image/jpeg','image/png','image/webp'].includes(blob.type)?blob.type:'image/jpeg';
  let lastError=null;
  // Retry with smaller canvases if the browser cannot allocate/export the first one.
  for(const limit of [max,2048,1280,960]){
   const sc=Math.min(1,limit/Math.max(iw,ih)),W=Math.max(1,Math.round(iw*sc)),H=Math.max(1,Math.round(ih*sc));
   const cv=document.createElement('canvas');cv.width=W;cv.height=H;
   const g=cv.getContext('2d',{alpha:false});
   if(!g){lastError=Error('This browser could not create the watermark canvas.');continue}
   g.fillStyle='#fff';g.fillRect(0,0,W,H);g.drawImage(source,0,0,W,H);
   const ww=W*k.size/100,wh=ww*mk.naturalHeight/mk.naturalWidth;
   g.globalAlpha=Math.max(0,Math.min(1,(w.opacity??80)/100));
   g.drawImage(mk,W*k.x/100-ww/2,H*k.y/100-wh/2,ww,wh);g.globalAlpha=1;
   try{
    let out=null;
    if(typeof cv.toBlob==='function')out=await new Promise((ok,no)=>{try{cv.toBlob(b=>b?ok(b):no(Error('Canvas export returned no image.')),mime,.92)}catch(e){no(e)}});
    if(!out&&typeof cv.toDataURL==='function'){
     const data=cv.toDataURL(mime,.9),parts=data.split(','),raw=atob(parts[1]),bytes=new Uint8Array(raw.length);
     for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
     out=new Blob([bytes],{type:mime});
    }
    if(out&&out.size)return out;
    throw Error('The watermarked photo could not be exported.');
   }catch(e){lastError=e;cv.width=1;cv.height=1}
  }
  throw Error((lastError&&lastError.message)||'The browser could not prepare this photo with the watermark.');
 }finally{
  if(sourceUrl)URL.revokeObjectURL(sourceUrl);
  if(logoUrl)URL.revokeObjectURL(logoUrl);
  if(bm&&typeof bm.close==='function')bm.close();
 }
}
function lbName(){let n=document.getElementById('lbname');const c=window.__dlc;if(!c||!c.showFileNames){if(n)n.remove();return}
 if(!n){document.getElementById('lb').insertAdjacentHTML('beforeend','<div id="lbname"></div>');n=document.getElementById('lbname')}
 const p=LB[LI];let f=(C.names||{})[p];if(!f){f=String(p||'').split('?')[0].split('/').pop();try{f=decodeURIComponent(f)}catch{}}n.textContent=f}
function needDlPin(){const c=window.__dlc||{};if(!c.dlPinHash)return Promise.resolve(true);try{if(sessionStorage.getItem('dlpin_'+c.slug)===c.dlPinHash)return Promise.resolve(true)}catch{}
 return new Promise(ok=>sModal(`<h3>Download PIN</h3><p>Enter the PIN to download these photos.</p><input class="dl-pin-input" type="password" inputmode="numeric" autocomplete="off" aria-label="Download PIN"><small class="pe" style="display:block;min-height:18px;margin-top:8px;color:#ff8f80"></small><div class="sa"><button data-x>Cancel</button><button class="btn f" data-ok>Download</button></div>`,g=>{
  const i=g.querySelector('input'),e=g.querySelector('.pe');i.focus();g.querySelector('[data-x]').addEventListener('click',()=>ok(false));
  const go=async()=>{const h=await sha((c.dlPinSalt||'')+i.value.trim());if(h===c.dlPinHash){try{sessionStorage.setItem('dlpin_'+c.slug,h)}catch{}g.remove();ok(true)}else{e.textContent='That PIN is not correct.';i.value='';i.focus()}};
  g.querySelector('[data-ok]').onclick=go;i.onkeydown=ev=>{if(ev.key==='Enter')go()}}))}
const FONTS={elegant:['Cormorant Garamond','serif'],classic:['Playfair Display','serif'],modern:['Montserrat','sans-serif'],minimal:['Jost','sans-serif'],editorial:['DM Serif Display','serif'],script:['Pinyon Script','cursive']};
const SCHEMES={dark:{bg:'#0d0c0b',fg:'#efe9df',acc:'#c9a46a'},light:{bg:'#faf8f5',fg:'#1b1a18',acc:'#a8793f'},sand:{bg:'#efe6d9',fg:'#33281e',acc:'#9b5a34'},midnight:{bg:'#0b1220',fg:'#e8eef9',acc:'#8fb3ff'},forest:{bg:'#0f1a14',fg:'#e6efe4',acc:'#9cc59a'},rose:{bg:'#1a1113',fg:'#f6e9ec',acc:'#e59ab0'}};
const lum=h=>{h=String(h||'#000').replace('#','');if(h.length===3)h=h.replace(/./g,'$&$&');const n=parseInt(h,16)||0,f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(n>>16&255)+.7152*f(n>>8&255)+.0722*f(n&255)};
function coverCss(){if(document.getElementById('cvcss'))return;document.head.insertAdjacentHTML('beforeend','<style id="cvcss">.wmk{position:absolute;transform:translate(-50%,-50%);height:auto;max-width:none;pointer-events:none;user-select:none;z-index:2}#lbwm{position:fixed;pointer-events:none;z-index:3;overflow:hidden}#lbname{position:absolute;left:50%;bottom:20px;transform:translateX(-50%);max-width:80vw;color:#e8e1d6;font:12.5px/1.4 system-ui,sans-serif;letter-spacing:.02em;text-shadow:0 1px 6px #000a;pointer-events:none;text-align:center;overflow-wrap:anywhere;z-index:4}.wmk{background-repeat:no-repeat}#gcov.cv-left .gct{position:absolute!important;left:5vw;bottom:8vh;display:flex;flex-direction:column;align-items:flex-start!important;text-align:left}#gcov.cv-left h1{font-size:clamp(34px,5.5vw,76px)}#gcov.cv-left .gvg{position:absolute!important;right:5vw;bottom:8vh;margin:0!important}#gcov.cv-left .gdn{display:none!important}#gcov.cv-novel,#gcov.cv-vintage{background:var(--cvbg)}#gcov.cv-novel .gcb{inset:0 0 0 46%!important}#gcov.cv-novel .gct{position:absolute!important;left:0;top:0;bottom:0;width:46%;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:0 5%}#gcov.cv-novel h1,#gcov.cv-vintage h1,#gcov.cv-novel .eb,#gcov.cv-vintage .eb{color:var(--cvfg)!important;text-shadow:none!important}#gcov.cv-novel .gvg,#gcov.cv-vintage .gvg{border-color:var(--cvfg)!important;color:var(--cvfg)!important}#gcov.cv-novel .gdn,#gcov.cv-vintage .gdn{display:none!important}#gcov.cv-vintage{display:flex!important;flex-direction:column;padding:5vh 5vw 3vh;gap:3vh}#gcov.cv-vintage .gcb{position:relative!important;inset:auto!important;flex:1;min-height:0}#gcov.cv-vintage .gct{position:relative!important;inset:auto!important;flex:none;display:flex;flex-direction:column;align-items:center}#gcov.cv-frame:after{content:"";position:absolute;inset:4.5vh 3.5vw;border:1px solid #fff;z-index:3;pointer-events:none}#gcov.cv-stripe .gct,#gcov.cv-divider .gct{display:flex;flex-direction:column;align-items:center}#gcov.cv-stripe .gct:before,#gcov.cv-stripe .gct:after{content:"";order:0;width:min(72vw,680px);height:1px;background:#fff;margin:20px 0}#gcov.cv-stripe .gct:after{order:5}#gcov.cv-divider .gct:before,#gcov.cv-divider .gct:after{content:"";order:0;width:1px;height:11vh;background:#fff;margin:20px 0}#gcov.cv-divider .gct:after{order:5}body.cg:has(#gcov.cv-novel) #hd .logo,body.cg:has(#gcov.cv-vintage) #hd .logo{color:var(--cvfg,#fff)}</style>')}
function applyDesign(c){coverCss();const d=c.dz||{},f=FONTS[d.font];
 if(f&&!document.getElementById('gf-'+d.font)){const l=document.createElement('link');l.id='gf-'+d.font;l.rel='stylesheet';l.href='https://fonts.googleapis.com/css2?family='+f[0].replace(/ /g,'+')+':ital,wght@0,400;0,500;0,600;1,400&display=swap';document.head.appendChild(l)}
 const sz={s:'clamp(34px,6vw,80px)',m:'clamp(44px,8vw,112px)',l:'clamp(54px,10.5vw,150px)'}[d.tsize],sch=d.scheme&&d.scheme!=='dark'&&c.type==='client'?(d.scheme==='custom'?{bg:d.bg||'#0d0c0b',fg:d.fg||'#efe9df',acc:d.acc||'#c9a46a'}:SCHEMES[d.scheme]):null,base=sch||SCHEMES.dark;
 let css=`#gcov{--cvbg:${base.bg};--cvfg:${base.fg}}`;
 if(f)css+=`#gcov h1,#cgbar .cgclientname,#cgbar .cgn b{font-family:'${f[0]}',${f[1]}!important}`;
 if(d.tcase==='upper')css+='#gcov h1{text-transform:uppercase!important;letter-spacing:.08em!important}';
 if(sz)css+=`#gcov h1{font-size:${sz}!important}`;
 if(sch){const {bg,fg,acc}=sch,on=lum(acc)>.5?'#17120b':'#fff';
  css+=`body.cg{background:${bg}!important;color:${fg}!important}body.cg #cgbar{background:${bg}f2!important;border-color:${fg}22!important}body.cg #cgbar .cgn small,body.cg #cgbar .cgcompanyname,body.cg #cgt button{color:${fg}99!important}body.cg #cgbar .cgclientname,body.cg #cgt button:hover,body.cg #cgt .on{color:${fg}!important}body.cg #cgt .on{border-color:${acc}!important}body.cg .cgi button{color:${fg}!important}body.cg .cgi button:hover{color:${acc}!important;background:${fg}14!important}body.cg .cgi span{background:${acc}!important;color:${on}!important}body.cg #cgnext b{color:${fg}!important}body.cg #cgnext small{color:${fg}99!important}body.cg #cgnext svg{stroke:${fg}!important}body.cg .t{background:${fg}12!important}body.cg #fdr,body.cg .sb{background:${bg}!important;color:${fg}!important;border-color:${fg}22!important}body.cg .btn.f,body.cg .sa .btn.f{background:${acc}!important;border-color:${acc}!important;color:${on}!important}body.cg #cgclosing{color:${fg}99!important}`}
 let st=document.getElementById('dzcss');if(!st){st=document.createElement('style');st.id='dzcss';document.head.appendChild(st)}st.textContent=css}

async function saveDownloadedBlob(blob,name,saveHandlePromise){
 if(saveHandlePromise){
  const handle=await saveHandlePromise,writer=await handle.createWritable();
  await writer.write(blob);await writer.close();return;
 }
 const href=URL.createObjectURL(blob),t=document.createElement('a');
 t.href=href;t.download=name;t.style.display='none';document.body.appendChild(t);
 t.click();t.remove();setTimeout(()=>URL.revokeObjectURL(href),60000);
}
function nativePhotoDownload(url){
 let frame=document.getElementById('jp-gallery-download-frame');
 if(!frame){frame=document.createElement('iframe');frame.id='jp-gallery-download-frame';frame.title='Photo download';frame.setAttribute('aria-hidden','true');frame.style.cssText='position:fixed;width:1px;height:1px;left:-10px;bottom:-10px;opacity:0;pointer-events:none;border:0';document.body.appendChild(frame)}
 frame.src='about:blank';
 setTimeout(()=>{frame.src=url},40);
}
async function dlBlob(a,saveHandlePromise){
 a.classList.add('busy');const wm=wmDl(),name=a.getAttribute('download')||'photo.jpg';
 try{
  let b;
  if(wm){b=await downloadSourceBlob(dlFetch(a.href),(window.__dlc||{}).slug);b=await wmBake(b)}
  else{const r=await fetch(dlFetch(a.href));if(!r.ok)throw Error('Photo could not be fetched (HTTP '+r.status+').');b=await r.blob()}
  await saveDownloadedBlob(b,name,saveHandlePromise);sToast('Download started');
 }catch(err){
  console.error('Gallery photo download failed:',err);
  if(err&&err.name==='AbortError')return;
  // When watermarking is OFF, preserve the original direct-file download path.
  // Cross-origin hosts often reject fetch(), but the browser can still download the URL itself.
  if(!wm){nativePhotoDownload(a.href);sToast('Starting original photo download…');}
  else{sModal('<h3>Download unavailable</h3><p>'+hx(err&&err.message?err.message:'The photo could not be prepared with the watermark. Please try again.')+'</p><div class="sa"><button class="btn f" data-x>OK</button></div>')}
 }finally{a.classList.remove('busy')}
}
document.addEventListener('click',e=>{
 const a=e.target.closest&&e.target.closest('a.dl,a.dli');if(!a||!a.href||PV)return;
 e.preventDefault();e.stopPropagation();if(a.dataset.busy==='1')return;a.dataset.busy='1';
 // Use the browser's native download handling without opening a competing Save dialog.
 let saveHandlePromise=null;
 (async()=>{
  try{
   if(!(await needEmail())||!(await needDlPin()))return;
   const f=(a.closest&&a.closest('.t')&&a.closest('.t').dataset.s)||(typeof LB!=='undefined'?LB[LI]:'');
   gcall('download',{file:f,res:'original',set:window.__set||''});
   sToast(saveHandlePromise?'Choose where to save the photo':'Preparing download…');
   await dlBlob(a,saveHandlePromise);
  }finally{a.dataset.busy='0'}
 })().catch(err=>{a.dataset.busy='0';if(err&&err.name!=='AbortError')sModal('<h3>Download unavailable</h3><p>'+hx(err.message||'Please try again.')+'</p><div class="sa"><button class="btn f" data-x>OK</button></div>')});
},true);
async function gcover(c){const old=$('#gcov');if(old)old.remove();const pg=$('.pg');if(pg)pg.classList.remove('has-cover');
 const im=c.cover||(c.photos||[])[0];if(!im||c.showCover===false||!pg)return;pg.classList.add('has-cover');
 pg.insertAdjacentHTML('beforebegin',`<section id="gcov" class="gc-${c.coverSize||'full'} cv-${(c.dz||{}).cover||'center'}"><i class="gcb"></i><div class="gct">${c.date?`<span class="eb">${c.date}</span>`:''}<h1>${c.type==='client'?cgLetters(c.name):c.name}</h1><button class="gdn" aria-label="View pictures"><span></span></button>${c.type==='client'?'<button class="gvg" type="button">View gallery</button>':''}</div></section>`);
 const gb=document.createElement('div'),brand=C.galleryBrand||{},brandHref=brand.link&&/^https?:\/\//i.test(brand.link)?brand.link:'';gb.id='gbrand';gb.className='gbrand';if(c.type==='client'){const wrap=document.createElement(brandHref?'a':'div');wrap.className='gbrandlink';if(brandHref){wrap.href=brandHref;wrap.target='_blank';wrap.rel='noopener noreferrer'}if(brand.logo){const im=document.createElement('img');im.className='gbrandlogo';im.src=brand.logo;im.alt=brand.companyName||'';wrap.append(im)}if(brand.companyName){const sp=document.createElement('span');sp.className='gbrandname';sp.textContent=brand.companyName;wrap.append(sp)}if(brand.companyName||brand.logo){gb.append(wrap);document.getElementById('gcov').append(gb)}}
 const b=$('#gcov .gcb'),t=new Image();t.onload=()=>b.classList.add('on');t.src=im;b.style.backgroundImage=`url('${im}')`;b.style.backgroundPosition=pos(im);
 const scrollGallery=()=>pg.scrollIntoView({behavior:'smooth'}),down=$('#gcov .gdn'),view=$('#gcov .gvg');if(down)down.onclick=scrollGallery;if(view)view.onclick=scrollGallery}
function zipProgress(total){
 let root=document.getElementById('jp-zip-progress');
 if(!root){
  root=document.createElement('div');root.id='jp-zip-progress';
  root.style.cssText='position:fixed;right:18px;bottom:18px;z-index:9999;width:min(340px,calc(100vw - 28px));pointer-events:none';
  root.innerHTML='<section role="status" aria-live="polite" style="pointer-events:auto;box-sizing:border-box;background:#171513;color:#efe9df;border:1px solid #ffffff20;border-radius:14px;padding:16px 17px;box-shadow:0 12px 42px #0008;font:13px/1.45 Inter,system-ui,sans-serif"><div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:7px"><span style="font-size:10px;letter-spacing:.16em;text-transform:uppercase;color:#c9a46a">OFFBEAT BY JP</span><span id="jp-zip-pct" style="font-size:11px;color:#d8c6a6">0%</span></div><div id="jp-zip-status" style="font-size:14px;color:#efe9df;margin-bottom:10px">Preparing your gallery…</div><div style="height:4px;border-radius:10px;background:#39332c;overflow:hidden"><div id="jp-zip-bar" style="height:100%;width:0;background:#c9a46a;border-radius:10px;transition:width .2s"></div></div><div style="display:flex;justify-content:space-between;gap:12px;margin-top:8px;color:#aaa196;font-size:11px"><span id="jp-zip-count">0 of '+total+' photos</span><span>Keep browsing</span></div></section>';
  document.body.appendChild(root);
 }
 const status=root.querySelector('#jp-zip-status'),count=root.querySelector('#jp-zip-count'),bar=root.querySelector('#jp-zip-bar'),pct=root.querySelector('#jp-zip-pct');
 return {update(done,message){const n=Math.max(0,Math.min(total,done)),p=Math.round(n/Math.max(1,total)*100);count.textContent=n+' of '+total+' photos';bar.style.width=p+'%';pct.textContent=p+'%';if(message)status.textContent=message},phase(message,p){status.textContent=message;bar.style.width=Math.max(0,Math.min(100,p||0))+'%';pct.textContent=Math.max(0,Math.min(100,p||0))+'%'},close(){root.remove()}};
}
async function zipAll(c,btn,list,zn,res){
 if(!(await needEmail(true))||!(await needDlPin()))return;
 const ps=[...new Set(list||c.photos||[])];if(!ps.length)return;
 const watermarked=wmDl(),failed=[],progress=zipProgress(ps.length);
 gcall('zip',{n:ps.length,file:zn||c.slug,res:res||'original',set:window.__zset||''});
 btn.disabled=true;
 const pause=ms=>new Promise(ok=>setTimeout(ok,ms));
 async function directPhoto(url){
  const response=await fetch(url,{cache:'force-cache'});
  if(!response.ok)throw Error('Original photo returned HTTP '+response.status+'.');
  const blob=await response.blob();if(!blob.size)throw Error('Original photo was empty.');return blob;
 }
 async function getPhoto(p){
  const url=dlFetch(res==='web'?p:dlSrc(p));let last=null;
  // A direct fetch commonly fails immediately for cross-origin sources.
  // Try the proxy once, then retry only the proxy for a transient network failure.
  try{
   let blob=await directPhoto(url);
   if(watermarked)blob=await wmBake(blob);
   return blob;
  }catch(err){last=err}
  for(let attempt=0;attempt<2;attempt++){
   try{
    let blob=await downloadSourceBlob(url,c.slug);
    if(watermarked)blob=await wmBake(blob);
    return blob;
   }catch(err){last=err}
   if(attempt===0)await pause(180);
  }
  throw last||Error('Photo could not be retrieved.');
 }
 try{
  progress.phase('Loading the ZIP engine…',0);
  if(!window.JSZip)await new Promise((ok,no)=>{
   const sc=document.createElement('script');sc.src='https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';
   sc.onload=ok;sc.onerror=()=>no(Error('ZIP library could not be loaded. Please check your connection and retry.'));
   document.head.appendChild(sc);
  });
  const z=new JSZip();let cursor=0,done=0;
  progress.phase('Preparing photos in the background…',0);
  const workers=Array.from({length:Math.min(watermarked?4:10,ps.length)},async()=>{
   while(true){
    const i=cursor++;if(i>=ps.length)return;
    const p=ps[i],name=dlName(p);
    try{const blob=await getPhoto(p);z.file(name,blob)}
    catch(err){failed.push({name,error:err&&err.message?err.message:String(err)});console.warn('ZIP photo could not be retrieved:',name,err)}
    done++;progress.update(done,'Preparing photos in the background…');
   }
  });
  await Promise.all(workers);
  if(failed.length){
   const names=failed.slice(0,8).map(x=>x.name+' ('+x.error+')').join('; ')+(failed.length>8?' and '+(failed.length-8)+' more':'');
   throw Error('Could not retrieve '+failed.length+' photo(s): '+names+'. Please retry; no incomplete ZIP was downloaded.');
  }
  if(!Object.keys(z.files).length)throw Error('No photos could be added to the ZIP. Please retry.');
  progress.phase('Combining photos into one ZIP…',0);
  const blob=await z.generateAsync({type:'blob',compression:'STORE',streamFiles:true},m=>progress.phase('Creating your ZIP file…',Math.round(m.percent)));
  if(!blob.size)throw Error('The ZIP file was empty. Please retry.');
  progress.phase('Your ZIP is ready — starting download…',100);
  const href=URL.createObjectURL(blob),a=document.createElement('a');a.href=href;a.download=(zn||c.slug)+'.zip';
  document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),180000);
  progress.phase('Your ZIP is ready.',100);sToast('Gallery ZIP download started');await pause(900);
 }catch(err){
  console.error('Gallery ZIP download failed:',err);progress.close();await jpDialogReady;
  if(window.JPDialog)await JPDialog.alert(err&&err.message?err.message:'The ZIP could not be prepared. Please retry.');
 }finally{progress.close();btn.disabled=false}
}
const at=(l,i,x)=>PV?` data-item="${l}:${i}"${x.hide?' data-hid="1"':''}`:'';
const shown=a=>(a||[]).map((x,i)=>[x,i]).filter(([x])=>PV||!x.hide);
const em=s=>String(s).replace(/\*(.+?)\*/g,'<em>$1</em>');
const logoHtml=()=>{if(C.logoImg)return `<img src="${C.logoImg}" alt="${C.name||''}" style="height:34px;width:auto">`;const m=C.logoMark===undefined?(C.name||'JP').split(' ').filter(Boolean).map(w=>w[0]).join(''):C.logoMark,t=C.logoText===undefined?(C.name||''):C.logoText;return (m?`${m}<i>.</i> `:'')+t};
function track(){const A=C.analytics||{};if(PV||!A.provider||A.provider=='off'||!A.id||window.__tr)return;
 try{if(localStorage.getItem('jp_notrack')=='1')return}catch{}
 window.__tr=1;const id=String(A.id).trim(),s=document.createElement('script');s.defer=true;
 if(A.provider=='cloudflare'){s.src='https://static.cloudflareinsights.com/beacon.min.js';s.setAttribute('data-cf-beacon',JSON.stringify({token:id}))}
 else if(A.provider=='goatcounter'){window.goatcounter={path:()=>location.pathname+location.search};s.src='https://gc.zgo.at/count.js';s.setAttribute('data-goatcounter','https://'+id.replace(/^https?:\/\//,'').replace(/\.goatcounter\.com.*$/,'')+'.goatcounter.com/count')}
 else if(A.provider=='plausible'){s.src='https://plausible.io/js/script.js';s.setAttribute('data-domain',id.replace(/^https?:\/\//,'').replace(/\/.*$/,''))}
 else return;document.head.appendChild(s)}
function favicon(){if(!C.favicon)return;let l=document.querySelector('link[rel="icon"]');if(!l){l=document.createElement('link');l.rel='icon';document.head.appendChild(l)}l.href=C.favicon}
const TF=[['#kick','kicker'],['#role','role'],['#stat-intro','intro'],['#about','about'],['#quote','intro'],['#cnote','contactNote'],['#story','story'],['#svc h3','t'],['#svc p','d'],['#pts h3','t'],['#pts p','d'],['#stats b','n'],['#stats span:not(.itb)','l']];
function markText(){TF.forEach(([s,f])=>$$(s).forEach(el=>{let path=f;if(/^[tdnl]$/.test(f)){const it=el.closest('[data-item]');if(!it)return;const [l,i]=it.dataset.item.split(':');path=l+'.'+i+'.'+f}el.contentEditable='true';el.spellcheck=false;el.dataset.f=path}))}
function markItems(){$$('[data-item]').forEach(el=>{if(el.tagName=='DETAILS')return;el.insertAdjacentHTML('beforeend','<span class="itb"><button data-ia="hide" title="Hide / show">👁</button><button data-ia="del" title="Remove">✕</button></span>')})}
const pics=(pub=true)=>(C.clients||[]).filter(c=>!pub||!c.private).flatMap(c=>(c.photos||[]).map(s=>({src:s,client:c.name,slug:c.slug})));
const tile=(p,cap)=>`<figure class="t" ${p.src?`data-s="${p.src}"`:''}>${p.src?`<img src="${p.src}" alt="${p.client||'Photo'}" loading="lazy">`:`<span class="ph" style="--h:${p.h||0}"></span>`}${cap?`<figcaption>${cap}</figcaption>`:''}</figure>`;
const demo=n=>Array.from({length:n},(_,i)=>({h:i%5,client:'Client'}));
const img=(s,h=0)=>s?`<img src="${s}" alt="">`:`<span class="ph" style="--h:${h}"></span>`;
const txt=(id,v)=>{const e=document.getElementById(id);if(e&&v!=null)e.textContent=v};
function bind(root,list){root.onclick=e=>{if(e.target.closest('.dli'))return;const f=e.target.closest('.t[data-s]');if(!f)return;LB=list.filter(p=>p.src).map(p=>p.src);LI=LB.indexOf(f.dataset.s);show()}}
const LBPRELOAD=new Map();
function preloadClientNeighbors(){const c=window.__dlc||{};if(c.type!=='client'||LB.length<2)return;
 const order=[1,2,-1].map(d=>(LI+d+LB.length)%LB.length).filter((n,i,a)=>n!==LI&&a.indexOf(n)===i);
 order.forEach((n,k)=>{const src=LB[n];if(!src||LBPRELOAD.has(src))return;const im=new Image();im.decoding='async';im.fetchPriority=k===0?'high':'low';LBPRELOAD.set(src,im);im.src=src});
 while(LBPRELOAD.size>6)LBPRELOAD.delete(LBPRELOAD.keys().next().value);
}
function show(){const l=$('#lb');if(!l.classList.contains('o')&&!window.__lbHistory){try{history.pushState({...history.state,jpGalleryLightbox:true},'',location.href);window.__lbHistory=true}catch{}}l.classList.add('o');setTimeout(lbFav,0);const im=$('img',l);im.decoding='async';im.fetchPriority='high';im.src=LB[LI];preloadClientNeighbors();setTimeout(wmLb,0);setTimeout(lbName,0);$('small',l).textContent=`${LI+1} / ${LB.length}`;const dl=$('.dl',l);if(dl){if(window.__dlon){dl.hidden=false;dl.href=dlSrc(LB[LI]);dl.setAttribute('download',dlName(LB[LI]))}else dl.hidden=true}}
function footerHtml(){const F=C.ftr||{},s=F.style||'classic',yr=new Date().getFullYear(),cp=(F.copy||'© {year} {name}').replace(/\{year\}/g,yr).replace(/\{name\}/g,C.name||''),tg=F.tagline||'';
 const menu=F.menu!==false?NV().map(n=>`<a href="${n[0]}">${n[1]}</a>`):[],
  con=[F.email!==false&&C.email?`<a href="mailto:${C.email}">${C.email}</a>`:'',F.insta!==false&&C.instagram?`<a href="${C.instagram}" target="_blank" rel="noopener">Instagram</a>`:'',F.wa&&waNumber()?`<a href="${waHref()}" target="_blank" rel="noopener">WhatsApp</a>`:''].filter(Boolean),
  lg=`<a class="logo" href="/">${logoHtml()}</a>`;let h;
 if(s=='centered')h=`<div class="wrap fc">${lg}${tg?`<p class="tg">${tg}</p>`:''}${menu.length?`<div class="fl">${menu.join('')}</div>`:''}${con.length?`<div class="fl">${con.join('')}</div>`:''}<div class="cp">${cp}</div></div>`;
 else if(s=='columns')h=`<div class="wrap"><div class="cols"><div>${lg}${tg?`<p class="tg">${tg}</p>`:''}</div>${menu.length?`<div><h4>Menu</h4>${menu.join('')}</div>`:'<div></div>'}${con.length?`<div><h4>Contact</h4>${con.join('')}</div>`:'<div></div>'}</div><div class="bt">${cp}</div></div>`;
 else if(s=='minimal')h=`<div class="wrap fm"><span>${cp}</span><span class="fl">${[...menu,...con].join('')}</span></div>`;
 else h=`<div class="wrap"><div class="r"><div>${menu.join('')}</div><div>${con.join('')}</div><div>${cp}</div></div></div>`;
 return `<footer id="ft" class="f-${s}">${h}</footer>`}
function shell(){
 document.body.insertAdjacentHTML('afterbegin',`<header id="hd"><div class="wrap"><a class="logo" href="/">${logoHtml()}</a><button id="mb" aria-label="Menu">☰</button><nav>${NV().map(n=>`<a href="${n[0]}" class="${n[2]==P?'on':''}">${n[1]}</a>`).join('')}</nav></div></header>`);
 document.body.insertAdjacentHTML('beforeend',`${footerHtml()}<div id="lb"><button class="p">‹</button><img alt=""><button class="n">›</button><a class="dl" hidden>${DLI}<span>Download</span></a><small></small></div>`);
 const l=$('#lb'),mv=d=>{LI=(LI+d+LB.length)%LB.length;show()};
 $('.dl',l).addEventListener('click',e=>{e.preventDefault();e.stopPropagation();singleDl()});
 const close=()=>{l.classList.remove('o');if(window.__lbHistory){window.__lbHistory=false;try{history.back()}catch{}}};l.addEventListener('click',e=>{if(e.target===l)close()});$('.p',l).onclick=()=>mv(-1);$('.n',l).onclick=()=>mv(1);
 let ts=null;l.addEventListener('touchstart',e=>{if(e.touches.length!==1||e.target.closest('#lbtools,.dl,.p,.n')){ts=null;return}ts={x:e.touches[0].clientX,y:e.touches[0].clientY}},{passive:true});l.addEventListener('touchend',e=>{if(!ts||!e.changedTouches.length)return;const dx=e.changedTouches[0].clientX-ts.x,dy=e.changedTouches[0].clientY-ts.y;ts=null;if(dy>85&&Math.abs(dy)>Math.abs(dx)*1.15)close();else if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.15)mv(dx<0?1:-1)},{passive:true});l.addEventListener('touchcancel',()=>{ts=null},{passive:true});addEventListener('popstate',()=>{if(window.__lbHistory){window.__lbHistory=false;l.classList.remove('o')}});
 document.onkeydown=e=>{if(!l.classList.contains('o'))return;if(e.key=='Escape')close();if(e.key=='ArrowLeft')mv(-1);if(e.key=='ArrowRight')mv(1)};
 $('#mb').onclick=()=>$('nav').classList.toggle('o');
 addEventListener('scroll',()=>$('#hd').classList.toggle('s',scrollY>40),{passive:true});
 document.title=(document.title.split('—')[0]).trim()+' — '+C.name;
}
function common(){
 txt('about',C.about);txt('stat-intro',C.intro);
 const st=$('#stats');if(st)st.innerHTML=shown(C.stats).map(([s,i])=>`<div${at('stats',i,s)}><b>${s.n}</b><span>${s.l}</span></div>`).join('');
 const pt=$('#pts');if(pt)pt.innerHTML=shown(C.points).map(([p,i],n)=>`<div${at('points',i,p)}><b>0${n+1}</b><h3>${p.t}</h3><p>${p.d}</p></div>`).join('');
 const mq=$('#mq');if(mq){const h=(C.brands||[]).map(b=>`<span>${b.name}</span><b>✦</b>`).join('');mq.innerHTML=h+h+h+h}
 const pr=$('#portrait');if(pr)pr.innerHTML=imgp(C.portrait);
 const em=$('#em');if(em){em.href='mailto:'+C.email;txt('emt',C.email)}const ig=$('#ig');if(ig){ig.href=C.instagram;txt('igt','@'+(C.instagram||'').replace(/\/$/,'').split('/').pop())}
 const wa=$('#wa');if(wa&&waNumber()){wa.hidden=false;wa.href=waHref();txt('wat','+'+C.phone)}
}
const cards=(list)=>list.map(c=>`<a class="cd rv" href="/g/${encodeURIComponent(c.slug)}/"><span class="cv">${imgt(c.cover||(c.photos||[])[0],c.name.length%5)}</span><div class="cd-info">${c.date?`<small>${c.date}</small>`:''}<h3>${c.pinHash?LOCK:''}${c.name}</h3></div></a>`).join('');
function igInit(){const sec=$('#igsec');if(!sec)return;const it=(C.igItems||[]).flatMap((x,k)=>(PV||!x.hide?(x.covers||(x.cover?[x.cover]:[])):[]).map(s=>({src:s,url:x.url,k,h:x.hide})));
 if(!it.length){sec.style.display='none';return}
 const hn=(C.instagram||'').replace(/\/$/,'').split('/').pop();$('#igbtn').href=C.instagram||'#';$('#igbtn').textContent=hn?'@'+hn+' ↗':'Follow ↗';
 const half=Array.from({length:Math.max(1,Math.ceil(8/it.length))},()=>it).flat(),all=[...half,...half];
 $('#igr').innerHTML=all.map(x=>`<a class="igi"${PV?` data-item="igItems:${x.k}"${x.h?' data-hid="1"':''}`:''} href="${x.url||C.instagram}" target="_blank" rel="noopener">${thimg(x.src)}</a>`).join('');
 $('#igr').style.setProperty('--t',Math.max(30,half.length*7)+'s')}
const INIT={
notfound(){const im=(C.heroPics||[])[0]||(C.portfolio||[])[0],b=$('.nfb');if(im&&b){b.style.backgroundImage=`url('${im}')`;b.style.backgroundPosition=pos(im);const t=new Image();t.onload=()=>b.classList.add('on');t.src=im}},
home(){
 txt('kick',C.kicker);txt('role',C.role);
 {const nm=(C.name||'').trim().split(/\s+/).filter(Boolean),bs=$$('.hero h1 b');if(nm.length&&bs.length>1){bs[0].textContent=nm.length>1?nm.slice(0,-1).join(' '):nm[0];bs[1].innerHTML=nm.length>1?`<em>${nm[nm.length-1]}</em>`:''}}
const hp=(C.heroPics||[]).filter(Boolean);
 if(hp[0]&&!document.querySelector(`link[rel=preload][href="${hp[0]}"]`)){const l=document.createElement('link');l.rel='preload';l.as='image';l.href=hp[0];document.head.appendChild(l)}
 $('#slides').innerHTML=`<div class="trk">${(hp.length?hp:[null]).map(s=>`<div class="sl" style="${s?`background-image:url('${s}');background-position:${pos(s)}`:'background:radial-gradient(90% 80% at 30% 20%,#4a3426,#0d0c0b)'}"></div>`).join('')}</div>${hp.length>1?`<div class="dots">${hp.map((_,i)=>`<button aria-label="Slide ${i+1}" data-i="${i}"></button>`).join('')}</div>`:''}`;
 let k=0,dir=1;const trk=$('#slides .trk'),go=n=>{k=n;trk.style.transform=`translateX(-${k*100}%)`;$$('#slides .dots button').forEach((b,i)=>b.classList.toggle('on',i==k))};go(0);
 clearInterval(window.SL);if(hp.length>1){window.SL=setInterval(()=>{if(k+dir>=hp.length||k+dir<0)dir=-dir;go(k+dir)},5500);$$('#slides .dots button').forEach(b=>b.onclick=()=>go(+b.dataset.i))}
 const gp=()=>{const cap=2,pool=[...(C.portfolio||[]).map(s=>({src:s,g:'pf'})),...(C.clients||[]).filter(c=>!c.private&&!c.pinHash).flatMap(c=>shuf(c.photos||[]).slice(0,cap).map(s=>({src:s,g:c.slug})))],out=[],cnt={};
  shuf(pool).forEach(p=>{if(out.length<6&&(cnt[p.g]||0)<(p.g=='pf'?6:cap)){out.push(p);cnt[p.g]=(cnt[p.g]||0)+1}});return out.length?out:demo(6)};
 const dims=ps=>Promise.all(ps.map(p=>new Promise(r=>{if(!p.src){p.r=.8;return r()}const i=new Image();i.onload=()=>{p.r=i.naturalWidth/i.naturalHeight||.8;r()};i.onerror=()=>{p.r=.8;r()};i.src=p.src})));
 const draw=async s=>{await Promise.all(s.map(async p=>{p.r=p.src?await getR(p.src):.8}));const per=innerWidth<700?2:3,rows=[];for(let i=0;i<s.length;i+=per)rows.push(s.slice(i,i+per));
  $('#feat').innerHTML=rows.map(r=>`<div class="fr">${r.map(p=>`<figure class="t" ${p.src?`data-s="${p.src}"`:''} style="flex:${p.r} 1 0;aspect-ratio:${p.r}">${p.src?`${thimg(p.src)}`:`<span class="ph" style="--h:${p.h||0}"></span>`}</figure>`).join('')}</div>`).join('');bind($('#feat'),s)};
 const sig=JSON.stringify([C.portfolio,(C.clients||[]).map(c=>[c.slug,c.photos,c.private])]);if(window.__fsig!=sig){window.__fsig=sig;window.__fs=gp()}
 window.__redraw=()=>draw(window.__fs);draw(window.__fs);
 const pre=s=>Promise.race([Promise.all(s.map(p=>p.src?new Promise(r=>{const i=new Image();i.onload=i.onerror=r;i.src=th(p.src)}):0)),new Promise(r=>setTimeout(r,3000))]);
 clearInterval(window.__gt);
 if(!PV){const fe=$('#feat');let hov=false,seen=true;fe.onmouseenter=()=>hov=true;fe.onmouseleave=()=>hov=false;fe.ontouchstart=()=>{hov=true;clearTimeout(window.__ht);window.__ht=setTimeout(()=>hov=false,8000)};
  if(window.IntersectionObserver)new IntersectionObserver(es=>seen=es[0].isIntersecting).observe(fe);
  window.__gt=setInterval(async()=>{const sc=fe.closest('[data-sec]');if(document.hidden||hov||!seen||(sc&&getComputedStyle(sc).display=='none')||($('#lb')&&$('#lb').classList.contains('o')))return;
   const s=gp();await Promise.all(s.map(async p=>{p.r=p.src?await getR(p.src):.8}));await pre(s);fe.style.opacity=0;await new Promise(r=>setTimeout(r,450));window.__fs=s;await draw(s);fe.style.opacity=1},5000)}
 const galRender=resz=>{const pubs=(C.clients||[]).filter(c=>!c.private),sig=JSON.stringify((C.clients||[]).map(c=>[c.slug,c.onHome,c.private]))+(innerWidth<700);
  if(window.__gsig!=sig){window.__gsig=sig;const f=pubs.filter(c=>c.onHome);window.__gs=(f.length?f:shuf(pubs).slice(0,innerWidth<700?4:3)).map(c=>c.slug)}
  $('#gal').innerHTML=cards(window.__gs.map(s=>pubs.find(c=>c.slug==s)).filter(Boolean));if(resz)$$('#gal .rv').forEach(x=>x.classList.add('on'))};
 window.__galr=galRender;galRender();
 if(!window.__fr){window.__fr=1;let w0=innerWidth<700;addEventListener('resize',()=>{const w=innerWidth<700;if(w!=w0){w0=w;window.__redraw&&window.__redraw();window.__galr&&window.__galr(true)}})}
 if(!$('.hero .sd')){$('.hero').insertAdjacentHTML('beforeend','<button class="sd" aria-label="Scroll down"><span></span></button>');$('.hero .sd').onclick=()=>{let e=$('.hero').nextElementSibling;while(e&&getComputedStyle(e).display=='none')e=e.nextElementSibling;e&&e.scrollIntoView({behavior:'smooth'})}}
 const DEF=['who','stats','feat','pts','brands','ig','gal','cta'];let hm=(C.home||[]).slice();
 DEF.forEach((id,i)=>{if(!hm.some(h=>h.id==id)){const pi=hm.findIndex(h=>h.id==DEF[i-1]);hm.splice(pi+1,0,{id,show:true})}});
 let ref=$('.hero');hm.forEach(h=>{const e=$(`[data-sec="${h.id}"]`);if(!e)return;e.style.display=h.show===false?'none':'';ref.after(e);ref=e});
 igInit();
},
portfolio(){
 const s=(C.portfolio||[]).length?C.portfolio.map(src=>({src})):demo(9);mason($('#grid'),s,C.pfLay);
},
clients(){$('#gal').innerHTML=cards((C.clients||[]).filter(c=>!c.private))},
gallery(){
 const s=new URLSearchParams(location.search).get('c')||window.GSLUG,c=(C.clients||[]).find(x=>x.slug==s);
 if(!c){$('#gt').textContent='Gallery not found';return}
 const run=()=>{document.title=c.name+' — '+C.name;$('#gt').textContent=c.name;txt('gd',c.date);txt('gs',c.story);
  window.__dlc=c;window.__dlon=!!c.download&&c.download!='off';window.__fav=c.type==='client'&&c.favorites!==false;loadLocalFL(c.slug);
  if(window.__fav&&!document.getElementById('fvcss'))document.head.insertAdjacentHTML('beforeend','<style id="fvcss">.fv{position:absolute;left:10px;bottom:10px;z-index:3;width:36px;height:36px;border-radius:50%;border:0;background:#000a;color:#fff;font-size:17px;cursor:pointer;opacity:0;transition:.2s}.t:hover .fv,.fv.on{opacity:1}.fv.on{color:#ff6b81}@media(hover:none){.fv{opacity:1}}@media(max-width:700px){body.cg .fv{display:none!important}}.t{background:#141311}.t img.img-error{visibility:hidden}</style>');
  if((c.private||c.pinHash)&&!document.querySelector('meta[name=robots]'))document.head.insertAdjacentHTML('beforeend','<meta name="robots" content="noindex,nofollow">');
  const sets=(c.sets||[]).filter(x=>x.photos&&x.photos.length);let si=0;
  const draw=()=>{window.__set=sets.length?sets[si].name:'';const l=sets.length?sets[si].photos:(c.photos||[]);mason($('#grid'),l.length?l.map(src=>({src,client:c.name})):demo(9),c.lay)};draw();
  const oldg=$('#gsets');if(oldg)oldg.remove();
  if(sets.length>1){$('#grid').insertAdjacentHTML('beforebegin','<div id="gsets" style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:0 0 18px"></div>');
   const paint=()=>{$('#gsets').innerHTML=sets.map((x,i)=>`<button data-i="${i}" class="btn ${i===si?'f':''}" style="padding:7px 16px">${x.name}</button>`).join('')+(window.__dlon?'<button id="dlset" class="btn" style="margin-left:auto;padding:7px 16px">Download folder</button>':'')};paint();
   $('#gsets').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.id==='dlset'){zipAll(c,b,sets[si].photos,c.slug+'-'+sets[si].name.toLowerCase().replace(/[^a-z0-9]+/g,'-'));return}si=+b.dataset.i;paint();draw()}}
  const publicGalleries=(C.clients||[]).filter(x=>!x.private&&x.slug),currentIndex=publicGalleries.findIndex(x=>x.slug===s||x.slug===c.slug),prevGallery=currentIndex>0?publicGalleries[currentIndex-1]:null,nextGallery=currentIndex>=0?publicGalleries[currentIndex+1]:null;
  const gnav=$('#gallery-nav');
  if(gnav){
   gnav.replaceChildren();
   const addStep=(item,kind,label)=>{if(!item)return;const a=document.createElement('a');a.className='gallery-step '+kind;a.href='/g/'+encodeURIComponent(item.slug)+'/';const small=document.createElement('small');small.textContent=label;const name=document.createElement('b');name.textContent=item.name||'View gallery';a.append(small,name);gnav.appendChild(a)};
   addStep(prevGallery,'prev','← Previous gallery');
   addStep(nextGallery,'next','Next gallery →');
   gnav.hidden=!prevGallery&&!nextGallery;
  }
  let ga=$('#gact');if(!ga){$('#gs').insertAdjacentHTML('afterend','<div id="gact"></div>');ga=$('#gact')}
  ga.innerHTML=window.__dlon&&(c.photos||[]).length?`<span id="dlp"></span><button class="ibtn" id="dlall" title="Download all pictures" aria-label="Download all pictures">${DLI}</button>`:'';
  if($('#dlall'))$('#dlall').onclick=()=>zipAll(c,$('#dlall'));
  const galleryBack=$('.pg .wrap > a.eb, #gbar > a.eb');if(galleryBack)galleryBack.style.display=c.private?'none':'';
  let bar=$('#gbar');if(!bar){const back=$('.pg .wrap > a.eb');if(back){bar=document.createElement('div');bar.id='gbar';back.parentNode.insertBefore(bar,back);bar.appendChild(back)}}
  if(bar&&ga&&ga.parentNode!==bar)bar.appendChild(ga);
  applyDesign(c);clientMode(c);gcover(c)};
 let ok=false;try{ok=sessionStorage.getItem('pin_'+c.slug)==c.pinHash}catch{}
 if(c.pinHash&&!PV&&!ok){$('#gt').textContent='';gate(c,run)}else run()
},
about(){
 $('#story').innerHTML=(C.story||DFL.story).split(/\n\s*\n/).filter(Boolean).map(p=>`<p>${p}</p>`).join('');txt('quote',C.intro);
 txt('svcE',C.svcEyebrow||'What I shoot');$('#svcH').innerHTML=em(C.svcHeading||'What I *shoot*');
 $('#svc').innerHTML=shown((C.services||[]).length?C.services:DFL.services).map(([s,i],n)=>`<div${at('services',i,s)}>${s.img?`<i class="si"><img src="${s.img}" alt=""></i>`:''}<b>0${n+1}</b><h3>${s.t}</h3><p>${s.d}</p></div>`).join('');
 const ap=C.aboutPics||[];$('#apsec').style.display=ap.length?'':'none';const apics=$('#apics'),apset=ap.map(s=>`<img src="${s}" alt="" loading="lazy">`).join('');apics.innerHTML=ap.length?`<div class="ap-track"><div class="ap-group">${apset}</div>${ap.length>1?`<div class="ap-group" aria-hidden="true">${apset}</div>`:''}</div>`:'';
},
contact(){
 txt('cnote',C.contactNote||DFL.note);$('#tc').onclick=e=>{const b=e.target.closest('button');if(!b)return;e.preventDefault();$$('#tc button').forEach(x=>x.classList.remove('on'));b.classList.add('on');$('#ty').value=b.textContent};
 if((C.faq||[]).length)$('#faq').innerHTML=shown(C.faq).map(([x])=>`<details><summary>${x.q}</summary><p>${x.a}</p></details>`).join('');
 $('#f').onsubmit=async e=>{e.preventDefault();txt('ok','Sending…');
 try{const r=await fetch(C.formEndpoint,{method:'POST',body:new FormData(e.target),headers:{Accept:'application/json'}});if(!r.ok)throw 0;e.target.reset();txt('ok',"Thank you — I'll reply to you personally, soon.")}catch{txt('ok','Could not send. Please email me directly.')}}}
,enquire(){
 const root=$('#ew');if(!root)return;
 const S={occasion:'',days:'',wants:[],budget:'',found:'',collabModel:'',collabType:''},seq=()=>isC()?(isB()?[0,1,5,2,4]:[0,1,5,2,3,4]):[0,1,2,3,4],bar=$('#ewb'),lab=$('#ewl'),back=$('#ewback'),next=$('#ewnext'),err=$('#ewerr'),f=$('#ef'),
  val=n=>(f.elements[n]&&f.elements[n].value||'').trim(),
  isC=()=>/collab/i.test(S.occasion||''),
  isB=()=>isC()&&/barter/i.test(S.collabType||''),
  prog=()=>{const q=seq();bar.style.width=(i+1)/q.length*100+'%';lab.textContent=`Step ${i+1} of ${q.length}`},
  note=()=>{const n=$('#ew-collab-note');if(n)n.hidden=!isB()},
  igFix=v=>{v=String(v||'').trim();return v&&!/^@|^https?:\/\//i.test(v)?'@'+v.replace(/\s+/g,''):v};
 let i=0,busy=false;
 const go=(n,quiet)=>{const q=seq();i=Math.max(0,Math.min(q.length-1,n));const id=q[i],c=isC();$$('.ew-step',root).forEach(x=>x.hidden=+x.dataset.s!==id);prog();note();back.hidden=i==0;
  next.textContent=i==q.length-1?'Send enquiry':'Continue';err.textContent='';
  const vb=$('#ewvenueb'),db=$('#ewdaysb'),lc=$('#ewcollabloc'),igf=$('#ewinstagramfield');if(vb)vb.hidden=c;if(db)db.hidden=c;if(lc)lc.hidden=!c;if(igf)igf.hidden=c;
  if(!quiet)$('.ew-top').scrollIntoView({behavior:'smooth',block:'start'});
  if(id==4)setTimeout(()=>f.elements.name.focus({preventScroll:true}),350)};
 const other=g=>{const w=root.querySelector(`.ew-other[data-for=${g}]`);if(!w)return;const on=[].concat(S[g]).includes('Other');w.hidden=!on;return on?w.querySelector('input'):null};
 root.addEventListener('click',e=>{const o=e.target.closest('.ew-opt');if(!o||!o.parentElement.dataset.g)return;
  const box=o.parentElement,g=box.dataset.g,v=o.dataset.v;
  if(box.hasAttribute('data-multi')){o.classList.toggle('on');S[g]=$$('.ew-opt.on',box).map(x=>x.dataset.v)}
  else{const was=o.classList.contains('on');$$('.ew-opt',box).forEach(x=>x.classList.remove('on'));if(was&&g!='occasion'){S[g]=''}else{o.classList.add('on');S[g]=v}}
  const oi=other(g);if(oi&&v=='Other')oi.focus();
  err.textContent='';if(g=='collabType'){prog();note()}
  if(g=='occasion'&&v!='Other'&&S[g])setTimeout(()=>go(1),240)});
 const tbd=$('#ewtbd'),dt=f.elements.date;dt.min=new Date().toISOString().slice(0,10);
 tbd.onclick=()=>{tbd.classList.toggle('on');dt.disabled=tbd.classList.contains('on');if(dt.disabled)dt.value=''};
 const check=()=>{const id=seq()[i];
  if(id==0){if(!S.occasion)return'Please pick one to continue.';if(S.occasion=='Other'&&!val('occasion_other'))return'Please tell me what you have in mind.'}
  if(id==1&&isC()&&window.__ewLocReq!==false){if(!val('collab_city'))return'Please tell me which city you are in.';if(!val('collab_area'))return'Please tell me the area where you stay.'}
  if(id==5){if(!S.collabModel)return'Please tell me who you are collaborating as.';if(S.collabModel=='Other'&&!val('collab_role_other'))return'Please tell me a little about you.';if(val('collab_ig').replace(/[@\s]/g,'').length<2)return'Please add your Instagram handle.';if(!S.collabType)return'Please choose the kind of collaboration you are looking for.'}
  if(id==2&&S.wants.includes('Other')&&!val('wants_other'))return'Please tell me what else you need.';
  if(id==4){if(!val('name'))return'Please add your name.';if(val('phone').replace(/\D/g,'').length<10)return'Please add a valid WhatsApp number.';if(val('email')&&!/^\S+@\S+\.\S+$/.test(val('email')))return'That email does not look right.';if(!val('message'))return'Please describe your requirements so I can understand what you need.';
   if(S.found=='Other'&&!val('found_other'))return'Please tell me where you heard about me.'}
  return''};
 back.onclick=()=>go(i-1);
 f.addEventListener('keydown',e=>{if(e.key=='Enter'&&e.target.tagName=='INPUT'){e.preventDefault();next.click()}});
 const submit=async()=>{if(busy||val('_gotcha'))return;busy=true;next.disabled=true;next.textContent='Sending…';
  const occ=S.occasion=='Other'?val('occasion_other'):S.occasion,wants=S.wants.map(w=>w=='Other'?val('wants_other'):w).filter(Boolean),found=S.found=='Other'?val('found_other'):S.found,
   date=tbd.classList.contains('on')?'Not fixed yet':val('date'),
   q={o:occ,w:wants,d:date,y:isC()?'':S.days,v:isC()?[val('collab_area'),val('collab_city')].filter(Boolean).join(', '):val('venue'),n:val('name'),p:val('phone'),e:val('email'),i:igFix(isC()?val('collab_ig'):val('instagram')),b:isC()?[S.collabType,isB()?'':S.budget].filter(Boolean).join(' \u00b7 '):S.budget,br:'',f:found,m:[val('message'),isC()?'Collab as: '+(S.collabModel=='Other'?val('collab_role_other'):S.collabModel)+' | Collaboration: '+S.collabType:''].filter(Boolean).join('\n')};
  let link='';try{link=location.origin+'/admin/quote.html#e='+(await QCODEC.enc(q))}catch{}
  const payload={name:q.n,phone:q.p,email:q.e||null,instagram:q.i||null,occasion:occ,looking_for:[...wants,...(isC()?['Collaboration']:[])].join(', '),event_date:/^\d{4}-\d{2}-\d{2}$/.test(date)?date:null,days:(parseInt(String(q.y).match(/\d+/)?.[0]||'',10)||null),venue:q.v||null,brand:null,budget:q.b||null,found_via:found||null,message:q.m||null,source:new URLSearchParams(location.search).get('ref')||'direct link'};
  try{if(!window.ENQDB||typeof ENQDB.submitPublic!=='function')throw new Error('Enquiry service is not available.');await ENQDB.submitPublic(payload);
   f.hidden=true;$('.ew-top').hidden=true;$('.ew-tiny').hidden=true;$('#ewok').hidden=false;$('#ewokn').innerHTML='Thank <em>you'+(q.n?', '+q.n.split(' ')[0].replace(/[<>&"]/g,''):'')+'</em>';
   const a=$('#ewokw');if(waNumber()){a.href=waHref(`Hi ${C.name||''}, I just filled the enquiry form.`);a.style.display='inline-flex'}
   window.scrollTo({top:0,behavior:'smooth'})}
  catch(e){err.textContent='Could not send. Please try again, or email '+(C.email||'me')+' directly.';next.disabled=false;next.textContent='Send enquiry';busy=false}};
 next.onclick=()=>{const m=check();if(m){err.textContent=m;return}if(i==seq().length-1)submit();else go(i+1)};
 go(0,1);
}
,quote(){
 const root=$('#qt'),esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),
  paras=s=>esc(s).split(/\n+/).map(x=>x.trim()).filter(Boolean).map(x=>`<p>${x}</p>`).join(''),
  inr=n=>'\u20b9'+new Intl.NumberFormat('en-IN',{maximumFractionDigits:2}).format(Math.round(n*100)/100),
  fd=iso=>{const d=/^\d{4}-\d{2}-\d{2}$/.test(iso||'')?new Date(iso+'T00:00:00'):null;return d&&!isNaN(d)?d.toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'}):''},
  num=v=>{v=+v;return isFinite(v)&&v>0?v:0};
 const draw=async()=>{let q;
  try{
    const shortId=new URLSearchParams(location.search).get('c');
    if(shortId){
     if(!/^[A-Za-z0-9]{12}$/.test(shortId))throw 0;
     const r=await fetch('https://q.sakkhi.co.in/api/'+encodeURIComponent(shortId),{headers:{Accept:'application/json'}});
     if(!r.ok)throw 0;
     const data=await r.json();q=data.quote;
    }else q=await QCODEC.dec(location.hash);
    if(!q||!Array.isArray(q.i))throw 0
   }
  catch{root.innerHTML='<div class="qbad"><h1>Quotation not <em>found</em></h1><p style="margin-top:18px">This link looks incomplete. Please ask for a fresh link.</p></div>';return}
  const items=q.i.slice(0,40).map(r=>({d:r[0],n:r[1],q:num(r[2])||1,r:num(r[3])})),
   sub=items.reduce((s,x)=>s+x.q*x.r,0),dis=Math.min(num(q.ds),sub),tx=sub-dis,gp=num(q.g),gs=tx*gp/100,tot=tx+gs,ap=Math.min(100,num(q.a)),adv=Math.round(tot*ap/100),bal=tot-adv,
   today=(d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'))(new Date()),exp=/^\d{4}-\d{2}-\d{2}$/.test(q.x||'')&&q.x<today,
   title=q.t||'Photography',wm=`Hi ${C.name||''}, I'd like to confirm quotation ${q.n||''} (${title}) for ${inr(tot)}. Please share the next steps.`,
   qm=`Hi ${C.name||''}, I have a question about quotation ${q.n||''} (${title}).`,
   link=m=>waHref(m)||`mailto:${C.email||''}?subject=${encodeURIComponent('Quotation '+(q.n||''))}&body=${encodeURIComponent(m)}`;
  document.title=`Quotation ${q.n||''} \u2014 ${C.name||''}`.trim();
  root.innerHTML=`<span class="eb">Quotation${exp?'<span class="qpill x">Expired</span>':''}</span>
  <div class="qh"><h1>${q.c?`For <em>${esc(q.c)}</em>`:'Your <em>quotation</em>'}</h1><div class="qm">${q.n?`No. <b>${esc(q.n)}</b><br>`:''}${fd(q.d)?`Issued <b>${fd(q.d)}</b><br>`:''}${fd(q.x)?`Valid until <b>${fd(q.x)}</b>`:''}</div></div>
  <div class="qi"><div><small>Shoot</small>${esc(title)}</div>${q.e?`<div><small>Date</small>${esc(q.e)}</div>`:''}${q.l?`<div><small>Venue / city</small>${esc(q.l)}</div>`:''}</div>
  <table><thead><tr><th>Description</th><th class="qr qhq">Qty</th><th class="qr qhq">Rate</th><th class="qr">Amount</th></tr></thead><tbody>${items.map(x=>`<tr><td>${esc(x.d)}${x.n?`<small>${esc(x.n)}</small>`:''}</td><td class="qr qhq">${x.q}</td><td class="qr qhq">${inr(x.r)}</td><td class="qr">${inr(x.q*x.r)}</td></tr>`).join('')}</tbody></table>
  <div class="qtot"><div><span>Subtotal</span><span>${inr(sub)}</span></div>${dis?`<div><span>Discount</span><span>\u2212 ${inr(dis)}</span></div>`:''}${gp?`<div><span>GST (${gp}%)</span><span>${inr(gs)}</span></div>`:''}<div class="qg"><span>Total</span><span>${inr(tot)}</span></div>${ap&&ap<100?`<div class="qa"><span>Advance to confirm (${ap}%)</span><span>${inr(adv)}</span></div><div><span>Balance</span><span>${inr(bal)}</span></div>`:ap==100?`<div class="qa"><span>Payable to confirm</span><span>${inr(tot)}</span></div>`:''}</div>
  ${q.nt?`<div class="qbx"><h4>What's included</h4>${paras(q.nt)}</div>`:''}${q.pb?`<div class="qbx"><h4>Payment details</h4>${paras(q.pb)}</div>`:''}${q.tm?`<div class="qbx"><h4>Terms</h4>${paras(q.tm)}</div>`:''}
  <div class="qacts"><a class="btn f" href="${esc(link(wm))}" target="_blank" rel="noopener">Accept &amp; confirm</a><a class="btn" href="${esc(link(qm))}" target="_blank" rel="noopener">Ask a question</a><button class="btn" id="qp" type="button">Save as PDF</button></div>`;
  $('#qp').onclick=()=>window.print()};
 addEventListener('hashchange',draw);draw();
}

};
const PV=new URLSearchParams(location.search).has('preview'),NOSITE=/^\/admin(\/|$)/.test(location.pathname);
const obs=()=>{const io=new IntersectionObserver(es=>es.forEach(e=>e.isIntersecting&&(e.target.classList.add('on'),io.unobserve(e.target))),{threshold:.1});$$('.rv').forEach(x=>io.observe(x))};
function theme(){const t=C.theme||{},s=document.documentElement.style,set=(k,v)=>v?s.setProperty(k,v):s.removeProperty(k);const studio=t.interface==='studio'||t.interface==='equipment';document.body.classList.remove('ui-equipment','ui-studio','ui-original');document.body.classList.add(studio?'ui-studio':'ui-original');
 set('--acc',t.accent);set('--hs',t.heroScale&&t.heroScale/100);set('--ds',t.headScale&&t.headScale/100);set('--bs',t.bodyScale&&t.bodyScale/100);
 set('--d',t.headFont&&`'${t.headFont}',serif`);set('--bf',t.bodyFont&&`'${t.bodyFont}',sans-serif`);
 [t.headFont,t.bodyFont].filter(Boolean).forEach(n=>{const id='gf-'+n.replace(/\W/g,'');if(!document.getElementById(id)){const l=document.createElement('link');l.id=id;l.rel='stylesheet';l.href='https://fonts.googleapis.com/css2?family='+n.replace(/ /g,'+')+':ital,wght@0,300;0,400;0,500;0,600;1,400&display=swap';document.head.appendChild(l)}})}
function boot(c){C=c;theme();const bc=document.body.classList;[...bc].filter(x=>/^(x|hs)-/.test(x)).forEach(x=>bc.remove(x));bc.add('hs-'+((C.hdr||{}).style||'classic'));Object.entries(C.vis||{}).forEach(([k,v])=>v===false&&bc.add('x-'+k));
 $$('#hd,#ft,#lb').forEach(e=>e.remove());shell();common();INIT[P]&&INIT[P]();obs();favicon();track();if(PV){markItems();markText()}
 if(PV){bc.add('pv');ME.forEach(([s,p])=>$$(s).forEach(x=>x.dataset.edit=p));$$('a[href]').forEach(a=>{const h=a.getAttribute('href');if(/^\/(portfolio|clients|gallery|about|contact)?(\?|$)/.test(h)&&!/preview/.test(h))a.setAttribute('href',h+(h.includes('?')?'&':'?')+'preview=1')})}}
if(NOSITE){}else if(PV){addEventListener('message',e=>{if(e.origin!=location.origin||!e.data)return;if(e.data.type=='content')boot(e.data.data);if(e.data.type=='scroll'){const el=$(e.data.sel);el&&el.scrollIntoView({behavior:'smooth',block:'center'})}});
 document.addEventListener('click',e=>{const ia=e.target.closest('[data-ia]');if(ia){e.preventDefault();e.stopPropagation();const it=ia.closest('[data-item]'),[l,i]=it.dataset.item.split(':');parent.postMessage({type:'item',list:l,i:+i,act:ia.dataset.ia},location.origin);return}
  const t=e.target.closest('[data-edit]');if(t&&!e.target.closest('[data-f]')){e.preventDefault();e.stopPropagation();parent.postMessage({type:'edit',path:t.dataset.edit},location.origin)}},true);
 document.addEventListener('input',e=>{const el=e.target.closest('[data-f]');if(!el)return;const f=el.dataset.f,v=f=='story'?[...el.querySelectorAll('p')].map(p=>(p.innerText??p.textContent).trim()).join('\n\n'):(el.innerText??el.textContent).trim();parent.postMessage({type:'text',path:f,value:v},location.origin)});
 document.addEventListener('keydown',e=>{const el=e.target.closest&&e.target.closest('[data-f]');if(el&&e.key=='Enter'&&el.dataset.f!='story'&&el.dataset.f!='about'){e.preventDefault();el.blur()}});
 document.addEventListener('paste',e=>{const el=e.target.closest&&e.target.closest('[data-f]');if(!el)return;e.preventDefault();document.execCommand('insertText',false,(e.clipboardData||window.clipboardData).getData('text/plain'))});
 parent.postMessage({type:'ready'},location.origin)}
else fetch('/content.json?t='+Date.now(),{cache:'no-store'}).then(r=>r.json()).catch(()=>({})).then(boot);

document.addEventListener('click',async e=>{const b=e.target.closest&&e.target.closest('.fv,.lbh');if(!b)return;e.preventDefault();e.stopPropagation();await toggleFav(b.classList.contains('lbh')?LB[LI]:b.dataset.fv)},true);

if(!document.getElementById('cgcss7'))document.head.insertAdjacentHTML('beforeend','<style id="cgcss7">#cgbar .cgclientname{font-size:18px!important;font-weight:400!important;letter-spacing:.025em!important;line-height:1.2!important}body.cg #gcov{position:relative!important;overflow:hidden!important}body.cg #gcov #gbrand{position:absolute!important;left:0!important;right:0!important;bottom:22px!important;z-index:5!important;display:flex!important;justify-content:center!important;box-sizing:border-box!important;width:100%!important;margin:0!important;padding:8px 16px 0!important;background:transparent!important;border:0!important;box-shadow:none!important}body.cg #gcov #gbrand .gbrandlink{display:flex!important;flex-direction:column!important;align-items:center!important;gap:7px!important;color:#fff!important;text-decoration:none!important;text-shadow:0 1px 10px #0009!important}body.cg #gcov #gbrand .gbrandlogo{display:block!important;width:auto!important;max-width:220px!important;height:auto!important;max-height:78px!important;object-fit:contain!important;background:transparent!important;border:0!important;box-shadow:none!important}body.cg #gcov #gbrand .gbrandname{font:400 11px/1.4 system-ui,sans-serif!important;letter-spacing:.2em!important;text-transform:uppercase!important;color:#fff!important;text-align:center!important;text-shadow:0 1px 10px #0009!important}body.cg #gcov + #gbrand{display:none!important}@media(max-width:700px){#cgbar .cgclientname{font-size:16px!important}body.cg #gcov #gbrand{bottom:18px!important;padding:6px 12px 0!important}body.cg #gcov #gbrand .gbrandlogo{max-width:175px!important;max-height:62px!important}}</style>');
if(!document.getElementById('cgcss8'))document.head.insertAdjacentHTML('beforeend','<style id="cgcss8">#cgbar .cgn .cgclientname{font-size:25px!important;font-weight:400!important;letter-spacing:.01em!important;line-height:1.15!important}@media(max-width:700px){#cgbar .cgn .cgclientname{font-size:21px!important;line-height:1.15!important}}</style>');
if(!document.getElementById('cgcss9'))document.head.insertAdjacentHTML('beforeend','<style id="cgcss9">#cgbar .cgn .cgclientname{font-size:21px!important;line-height:1.18!important}@media(max-width:700px){#cgbar .cgn .cgclientname{font-size:18px!important;line-height:1.18!important}}</style>');
if(!document.getElementById("cgcss10"))document.head.insertAdjacentHTML("beforeend",'<style id="cgcss10">#cgclosing{flex-direction:row!important;align-items:center!important;justify-content:center!important;gap:6px!important;padding:22px 16px!important;text-align:center!important}#cgclosing .cg-credit-label{font:400 10px/1.2 system-ui,sans-serif!important;letter-spacing:.04em!important;text-transform:none!important;color:#8e8375!important}#cgclosing .cg-credit-mark{display:inline-block!important;font:700 15px/1.2 Georgia,serif!important;letter-spacing:.01em!important;color:#b9a17e!important;text-shadow:none!important}#cgclosing .cg-credit-mark:before{display:none!important}@media(max-width:700px){#cgclosing{padding:18px 12px!important}#cgclosing .cg-credit-label{font-size:9px!important}#cgclosing .cg-credit-mark{font-size:14px!important}}</style>');
;if(!document.getElementById('dlfixcss')){const st=document.createElement('style');st.id='dlfixcss';st.textContent="#lb .dl{display:flex;align-items:center;gap:8px;padding:10px 14px;border:1px solid #ffffff28;border-radius:9px;background:#171715ef;color:#f4f1ea;text-decoration:none;font:500 12px/1.2 Inter,system-ui,sans-serif;backdrop-filter:blur(10px);box-shadow:0 5px 22px #0005}#lb .dl svg{width:16px;height:16px;flex:none}#lb .dl span{display:inline}.sm{padding:16px!important;overflow-y:auto;overflow-x:hidden!important}.sb{width:min(360px,calc(100vw - 32px))!important;max-width:100%!important;box-sizing:border-box!important;overflow-x:hidden!important}.sb .rd{display:flex!important;flex-direction:row!important;align-items:center!important;justify-content:flex-start!important;gap:10px!important;width:100%!important;min-width:0!important;box-sizing:border-box!important;padding:11px 12px!important;white-space:normal!important}.sb .rd input[type=radio]{display:block!important;appearance:auto!important;-webkit-appearance:radio!important;width:15px!important;min-width:15px!important;max-width:15px!important;height:15px!important;flex:0 0 15px!important;margin:0!important;padding:0!important;position:static!important;transform:none!important}.sb .rd span{display:block!important;flex:1 1 auto!important;width:auto!important;min-width:0!important;max-width:100%!important;overflow-wrap:anywhere!important;white-space:normal!important}.sb .rd b,.sb .rd small{white-space:normal!important;overflow-wrap:anywhere!important}.sb .dl-error{color:#ff9a8d;font-size:12px;margin:10px 0 0}.sb .dl-note{max-width:100%;overflow-wrap:anywhere}@media(max-width:480px){.sb{width:calc(100vw - 28px)!important;padding:18px!important}.sb .rd{padding:10px!important}}";document.head.appendChild(st)}
