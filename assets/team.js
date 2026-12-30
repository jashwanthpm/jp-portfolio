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
  has:sees,edit:edit,get viewOnly(){return ro()},
  signOut:function(){return real(FN,{method:'POST',headers:{'Content-Type':'application/json','x-team-token':tok},body:'{"action":"logout"}'}).catch(function(){}).then(function(){forget();location.replace('/admin/team-login.html')})}
 };
 var css=document.createElement('style');
 css.textContent='.no-payments #paycard,.no-payments [data-pay],.no-payments a[href*="payments.html"]{display:none!important}';
 css.textContent+='.jpro{flex:none;padding:3px 10px;border:1px solid #4a3d29;border-radius:99px;color:#d9bd8b;font:500 11.5px/1.5 Inter,sans-serif;white-space:nowrap}';
 root.appendChild(css);mark();
 document.addEventListener('DOMContentLoaded',function(){var b=ro()&&document.querySelector('.top .brand');if(!b)return;var t=document.createElement('span');t.className='jpro';t.textContent='View only';b.insertAdjacentElement('afterend',t)});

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
  root.style.visibility='';
 }).catch(function(){
  root.style.visibility='';
  addEventListener('DOMContentLoaded',function(){document.body.innerHTML='<p style="padding:32px;font:15px/1.6 system-ui;color:#f0eae0;background:#0c0b0a">Could not check your access. Check your internet connection and reload.</p>'});
 });
})();
