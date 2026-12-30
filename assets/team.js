/* Team sign-in for JP Studio. For the owner (GitHub key) this file changes nothing.
   For a team member it checks their access and sends studio requests through the
   "team" function, which enforces permissions on the server. */
(function(){
 'use strict';
 /* Studio tools open inside the one screen at /admin/. A direct visit goes there too. */
 var KEY={'/admin/all/':'tools','/admin/enquiries':'enquiries','/admin/quote':'quotations','/admin/payments':'payments','/admin/galleries':'gallery','/admin/team':'team','/admin/usage':'usage','/admin/editor':'website'};
 var key=KEY[location.pathname.replace(/(index)?\.html$/,'')];
 if(window.self===window.top&&key&&!/[?&](solo|return)\b/.test(location.search)){
  var h=key+location.search+(location.hash?'/'+location.hash.slice(1):'');
  location.replace('/admin/'+(h==='tools'?'':'#'+h));return;
 }
 /* Inside the one-screen studio the menu already shows the logo, so tool headers keep only their title. */
 if(window.self!==window.top){
  document.documentElement.classList.add('framed');
  var f=document.createElement('style');
  f.textContent='html.framed .brand>img{display:none!important}html.framed #allToolsLink,html.framed .top a.btn[href$="all/"],html.framed .top a.tlink{display:none!important}'
   /* the menu takes some width, so tighten the Quotation Studio bar */
   +'html.framed .top a.btn.hm[href="enquiries.html"]{display:none!important}@media(max-width:1350px){html.framed .top .doc{display:none}html.framed .top .brand small{display:none}html.framed .top .brand b{font-size:19px}}';
  document.documentElement.appendChild(f);
 }
 var FN='https://kcihpkcpmklzytbsekhy.supabase.co/functions/v1/team';
 var LS={get:function(k){try{return localStorage.getItem(k)}catch(e){return null}},set:function(k,v){try{localStorage.setItem(k,v)}catch(e){}},del:function(k){try{localStorage.removeItem(k)}catch(e){}}};
 var tok=String(LS.get('jp_tok')||'').trim();
 if(!/^jpt_/.test(tok))return;

 var me;try{me=JSON.parse(LS.get('jp_me'))||{}}catch(e){me={}}
 me.perms=me.perms||[];
 var path=location.pathname.replace(/index\.html$/,'');
 var NEED={'/admin/editor.html':'website','/admin/enquiries.html':'enquiries','/admin/quote.html':'quotes','/admin/payments.html':'payments','/admin/galleries.html':'gallery','/admin/culling-master.html':'culling','/admin/team.html':'owner','/admin/usage.html':'owner'};
 var need=NEED[path],real=window.fetch.bind(window),root=document.documentElement;

 function toLogin(q){location.replace('/admin/team-login.html?'+(q?q+'&':'')+'return='+encodeURIComponent(location.pathname+location.search))}
 function forget(){LS.del('jp_tok');LS.del('jp_me')}
 /* a section is off, view only ("gallery:view") or view and edit ("gallery") */
 function edit(p){return me.perms.indexOf(p)>=0}
 function sees(p){return edit(p)||me.perms.indexOf(p+':view')>=0}
 function ro(){return !!need&&need!=='owner'&&sees(need)&&!edit(need)}
 function mark(){root.classList.toggle('no-payments',!sees('payments'));root.classList.toggle('ro',ro())}
 window.JPTEAM={
  get me(){return me},
  has:sees,edit:edit,get viewOnly(){return ro()},no:no,
  signOut:function(){return real(FN,{method:'POST',headers:{'Content-Type':'application/json','x-team-token':tok},body:'{"action":"logout"}'}).catch(function(){}).then(function(){forget();location.replace('/admin/team-login.html')})}
 };
 /* ---------- view only: everything opens and can be read, nothing can be changed ----------
    In the first three tools anything that is not in the LOOK list is locked. Enquiries and Payments
    hide their buttons themselves, so only the few left over are named in LOCK. The server refuses changes too. */
 var NAMES={enquiries:'Enquiries',quotes:'Quotations',payments:'Payments',gallery:'Galleries',website:'the website editor'};
 var EVERY='.jsi *,.jpdlg-backdrop *,#jpro *,#jpmenu,summary,summary *,[data-go],input[type=search],[aria-label^=Close]';
 var act=function(l){return l.split(' ').map(function(a){return'[data-act='+a+']'}).join(',')};
 var LOOK={
  gallery:'#bell,#deploybtn,#deployclose,#size,#gq,#q,#actq,#pkey,#bkq,#bkg,#shto,#shsu,#shtx,.shr *,[data-m=close],[data-m=prev],[data-m=next],[data-act=pop][data-p=grid],[data-act=pop][data-p=share],'+act('back bigopen bigdl bigname cardmenu cardcopy cardshare cardview cardopen copyshare copylink copyall copynames viewlive feedclear feedgo feedread person personclose personcopy actexport dlexport emexport actreload favcopy favexport copylr copydl copyfavall copyfav gtab dsec ssec asec dsub stsec dev filter fit set pick clearpick selectall dlsel dlone ctreload ctcopy ctcsv ctvcf ctone'),
  website:'#rail *,#pg,#dk,#mb,#mm,#mh,#mpop *,#help,#helpx,#pcl,[data-m],[data-t],[data-pk=retry],[data-p=own],'+act('gopen gback itog copyurl copy qpv helpopen signout'),
  quotes:'#lib,#sq,#pksa,#pkso,#dx,#op,#te,#tp,#pkrf,#pkex,#pkretry,#pm_pv,#ok_pv,[data-pt],[data-mc],[data-m],[data-d],[data-o],[data-pay],[data-lc],[data-lp],[data-pkprev]'
 },LOCK={enquiries:'#add,#mq,#bk,#ub,#dl,#la,#lt,#nt,#de,#e_ok,#a_k,#wsCSave,[data-st],[data-fu],[data-wsdate],[data-wscustom]',payments:'#add,[data-psrm]'};
 var ITEM='button,input,select,textarea,label,[data-act],[contenteditable=true],.fz,#fbox,.wmed,.dz,.hct,[data-pkcard]',FIELD='input,select,textarea,[contenteditable=true]',HARD='select,input[type=range],input[type=color],input[type=date],input[type=file]';
 function lockedAt(t){
  if(!ro()||!t||!t.closest)return null;
  if(LOCK[need])return t.closest(LOCK[need]);
  var x=t.closest(ITEM);if(!x)return null;
  var ok=EVERY+','+LOOK[need];
  if(x.matches(ok)||x.control&&x.control.matches(ok))return null;
  if(x.tagName==='BUTTON'&&/^(close|cancel|not now|back|← back|done|got it|ok|✕|×)$/i.test(x.textContent.trim()))return null;
  return x;
 }
 var asked=0;
 function no(){
  if(document.getElementById('jpro')||Date.now()-asked<400||!document.body)return;
  var d=document.createElement('div'),was=document.activeElement;d.id='jpro';
  d.innerHTML='<div role="alertdialog" aria-modal="true" aria-labelledby="jprot" aria-describedby="jprop"><h2 id="jprot">View only</h2><p id="jprop">You can see everything in '+(NAMES[need]||'this section')+', but you can’t change it. Ask Jashwanth if you need to edit.</p><button type="button">OK</button></div>';
  function close(){d.remove();try{sessionStorage.setItem('jp_ro_'+need,'1')}catch(e){}asked=Date.now();removeEventListener('keydown',key,true);if(was&&was.focus)was.focus({preventScroll:true})}
  function key(e){if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close()}else if(e.key==='Tab')e.preventDefault()}
  d.addEventListener('click',function(e){e.stopPropagation();if(e.target===d||e.target.tagName==='BUTTON')close()});addEventListener('keydown',key,true);
  (document.querySelector('dialog[open]')||document.body).appendChild(d);d.querySelector('button').focus();
 }
 function stop(e){if(e.cancelable)e.preventDefault();e.stopImmediatePropagation()}
 function guard(w,find){
  function on(t,f,o){w.addEventListener(t,function(e){if(ro())f(e)},o||true)}
  on('pointerdown',function(e){if(find(e.target))e.stopImmediatePropagation()});
  on('mousedown',function(e){if(find(e.target))stop(e)});
  on('dblclick',function(e){if(find(e.target))stop(e)});
  on('click',function(e){
   var x=find(e.target);
   /* sliders, lists and date boxes ignore the finger, so look for one under the tap */
   if(!x&&e.target.querySelectorAll&&e.detail)x=[].find.call(e.target.querySelectorAll(HARD),function(h){var b=h.getBoundingClientRect();return b.width&&e.clientX>=b.left&&e.clientX<=b.right&&e.clientY>=b.top&&e.clientY<=b.bottom&&find(h)});
   if(x){stop(e);no()}
  });
  on('keydown',function(e){var x=e.target.closest&&e.target.closest(FIELD);if(!x||!find(x)||/^(Tab|Escape|Shift|Control|Meta|Alt)$/.test(e.key)||(e.ctrlKey||e.metaKey)&&/^[ac]$/i.test(e.key))return;stop(e);no()});
  ['beforeinput','input','change','cut'].forEach(function(t){on(t,function(e){var x=find(e.target);if(!x)return;stop(e);if(t==='beforeinput'||t==='cut')no()})});
  on('paste',function(e){if(find(e.target)||(e.clipboardData&&e.clipboardData.files.length)){stop(e);no()}});
  on('dragstart',function(e){stop(e);no()});
  ['dragenter','dragover'].forEach(function(t){on(t,function(e){stop(e);if(e.dataTransfer)e.dataTransfer.dropEffect='none'})});
  on('drop',function(e){stop(e);no()});
 }
 if(NAMES[need]){
  guard(window,lockedAt);
  /* the website preview: its words can normally be typed on, and its cards have hide and remove buttons */
  if(need==='website')document.addEventListener('load',function(e){if(e.target.id!=='fr')return;try{guard(e.target.contentWindow,function(t){return t&&t.closest?t.closest('[data-f],[data-ia]'):null})}catch(x){}},true);
 }
 var css=document.createElement('style');
 css.textContent='.no-payments #paycard,.no-payments [data-pay],.no-payments a[href*="payments.html"]{display:none!important}';
 css.textContent+=''+(LOOK[need]?'html.ro :is('+HARD+'):not('+EVERY+','+LOOK[need]+'){pointer-events:none}':'')+'#jpro{position:fixed;inset:0;z-index:100001;display:grid;place-items:center;padding:20px;background:rgba(8,7,6,.66);backdrop-filter:blur(3px)}#jpro>div{box-sizing:border-box;width:min(330px,100%);padding:20px;border:1px solid #38312b;border-radius:16px;background:#141210;color:#f0eae0;box-shadow:0 24px 70px rgba(0,0,0,.5);text-align:left}#jpro h2{margin:0;font:500 22px/1.2 "Cormorant Garamond",Georgia,serif;color:#f0eae0}#jpro p{margin:7px 0 16px;color:#b3a899;font:400 13.5px/1.55 Inter,system-ui,sans-serif}#jpro button{width:100%;min-height:40px;border:0;border-radius:10px;background:#c9a46a;color:#17120b;font:600 13.5px Inter,system-ui,sans-serif;cursor:pointer}#jpro button:focus-visible{outline:2px solid #f0eae0;outline-offset:2px}';
 css.textContent+='.jpro{flex:none;padding:3px 10px;border:1px solid #4a3d29;border-radius:99px;color:#d9bd8b;font:500 11.5px/1.5 Inter,sans-serif;white-space:nowrap}';
 root.appendChild(css);mark();
 document.addEventListener('DOMContentLoaded',function(){var b=ro()&&document.querySelector('.top .brand');if(!b)return;var t=document.createElement('span');t.className='jpro';t.textContent='View only';b.insertAdjacentElement('afterend',t)});


 /* say it once when the tool is opened */
 function hello(){if(!ro()||!NAMES[need])return;var k='jp_ro_'+need;try{if(sessionStorage.getItem(k))return}catch(e){}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',no);else no()}

 window.fetch=function(input,init){
  var url;try{url=new URL(typeof input==='string'?input:input.url||String(input),location.href)}catch(e){return real(input,init)}
  var head=new Headers((init&&init.headers)||(input&&input.headers)||{}),q=null;
  if(url.host==='api.github.com')q='gh='+encodeURIComponent(url.pathname+url.search);
  else if(url.host==='q.sakkhi.co.in'&&url.pathname.indexOf('/pkg')===0)q='pkg='+encodeURIComponent(url.pathname);
  else if(url.host==='kcihpkcpmklzytbsekhy.supabase.co'){
   var m=url.pathname.match(/^\/functions\/v1\/(jp-enquiries|gallery)$/);
   if(m&&((head.get('authorization')||'').indexOf('jpt_')>=0||(head.get('x-gh-token')||'').indexOf('jpt_')===0))q='fn='+m[1]+'&q='+encodeURIComponent(url.search.slice(1));
  }
  var way=String((init&&init.method)||(input&&input.method)||'GET').toUpperCase();
  if(ro()&&way!=='GET'&&way!=='HEAD'&&(q!==null||/\/functions\/v1\/(jp-live|contacts)$/.test(url.pathname)||url.host==='files.sakkhi.co.in'&&way!=='POST'))
   return Promise.resolve(new Response('{"error":"You can view this, but not change it.","message":"You can view this, but not change it."}',{status:403,headers:{'Content-Type':'application/json'}}));
  if(q===null)return real(input,init);
  return real(FN+'?'+q,{method:(init&&init.method)||'GET',headers:{'Content-Type':'application/json','x-team-token':tok},body:init&&init.body,cache:'no-store'}).then(function(r){
   if(r.status===401){forget();toLogin('ended=1')}
   return r;
  });
 };

 root.style.visibility='hidden';
 real(FN,{method:'POST',headers:{'Content-Type':'application/json','x-team-token':tok},body:'{"action":"me"}',cache:'no-store'})
 .then(function(r){
  if(r.status===401){forget();toLogin('ended=1');return null}
  if(!r.ok)throw 0;return r.json();
 }).then(function(d){
  if(!d)return;
  var before=JSON.stringify(me.perms);
  me=d.me;LS.set('jp_me',JSON.stringify(me));mark();
  if(me.must_change){toLogin('change=1');return}
  if(need&&!sees(need)){location.replace('/admin/all/?denied=1');return}
  if(JSON.stringify(me.perms)!==before){location.reload();return}
  root.style.visibility='';hello();
 }).catch(function(){
  root.style.visibility='';
  addEventListener('DOMContentLoaded',function(){document.body.innerHTML='<p style="padding:32px;font:15px/1.6 system-ui;color:#f0eae0;background:#0c0b0a">Could not check your access. Check your internet connection and reload.</p>'});
 });
})();
