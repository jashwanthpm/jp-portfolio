/* The thin bar at the bottom of the admin: shows when the website is being updated, how long is left and when to refresh.
   It reads GitHub's own list of updates, so it also sees changes made in the code on GitHub, not only those made here. */
(function(){
  var API='https://api.github.com/repos/jashwanthpm/jp-portfolio/actions/runs?branch=main&per_page=12',JOB='pages build and deployment';
  var COPY=/^Update (galleries and portfolio|site content)/; /* content is live at once; GitHub only gets a copy */
  var ls={get:function(k){try{return localStorage.getItem(k)}catch(e){return null}},set:function(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
  var css=document.createElement('style');css.textContent=
   '#dep{--h:30px;position:fixed;z-index:2;left:0;right:0;bottom:0;height:calc(var(--h) + env(safe-area-inset-bottom));padding:0 8px env(safe-area-inset-bottom) 16px;display:flex;align-items:center;gap:14px;background:#100e0c;border-top:1px solid var(--line);color:var(--muted);font:12.5px/1.3 var(--sans)}'
  +'body.dep .shell{height:calc(100% - 30px - env(safe-area-inset-bottom))}body.dep .work{padding-bottom:0}'
  +'#dep .tr{position:absolute;left:0;right:0;top:-2px;height:3px;background:var(--line);opacity:0;transition:opacity .4s}#dep .tr i{display:block;height:100%;width:0;background:var(--gold);transition:width .6s linear}'
  +'#dep.run .tr,#dep.ready .tr{opacity:1}#dep.bad .tr{opacity:1;background:#ec6f62}'
  +'#dep .tx{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#dep .tx b{font-weight:400;color:var(--fg)}#dep .tx span{margin-left:10px}#dep .tm{flex:none;margin-right:8px;color:var(--gold2);font-variant-numeric:tabular-nums}#dep .tm:empty{display:none}'
  +'#dep button,#dep a{flex:none;height:24px;padding:0 12px;border-radius:7px;font-size:12.5px;line-height:24px}#dep .go{background:var(--gold);color:#1a140c}#dep .go:disabled{opacity:.6}#dep a{color:var(--gold2)}#dep .x{width:30px;padding:0;color:var(--muted);font-size:17px}#dep .x:hover{color:var(--fg)}#dep [hidden]{display:none}'
  +'@media(max-width:899px){#dep{--h:46px;gap:10px}#dep.idle{display:none}body.dep:not(.dep-idle) .shell{height:calc(100% - 46px - env(safe-area-inset-bottom))}body.dep.dep-idle .shell{height:100%}body.dep.dep-idle .work{padding-bottom:env(safe-area-inset-bottom)}#dep{font-size:13px}#dep .tx span{display:none}#dep button,#dep a{height:34px;line-height:34px;font-size:13px;padding:0 14px}#dep .x{width:36px;padding:0}.open #dep{z-index:1}}';
  document.head.appendChild(css);
  var el=document.createElement('div');el.id='dep';el.hidden=true;
  el.innerHTML='<div class="tr" role="progressbar" aria-label="Website update" aria-valuemin="0" aria-valuemax="100"><i></i></div><div class="tx" role="status"><b></b><span></span></div><div class="tm"></div><a target="_blank" rel="noopener" hidden>See why</a><button type="button" class="go" hidden>Refresh</button><button type="button" class="x" aria-label="Hide" hidden>×</button>';
  document.body.appendChild(el);
  var q=function(s){return el.querySelector(s)},fill=q('.tr i');
  var usual=70,cur=null,seen={},live={},timer=0,tick=0,plain=false,busy=false;
  var ms=function(s){return Date.parse(s)||0};
  function clock(t){var d=new Date(t),n=new Date(),h=d.toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit',hour12:true}),y=new Date(n-864e5);
    return d.toDateString()===n.toDateString()?'at '+h:d.toDateString()===y.toDateString()?'yesterday at '+h:'on '+d.toLocaleDateString('en-IN',{day:'numeric',month:'short'})}
  function put(k,o){
    el.hidden=false;el.className=k;document.body.classList.add('dep');document.body.classList.toggle('dep-idle',k==='idle');
    var b=q('.tx b'),s=q('.tx span');if(b.textContent!==o.t)b.textContent=o.t;if(s.textContent!==(o.d||''))s.textContent=o.d||'';el.title=o.d||'';q('.tm').textContent=o.m||'';
    q('.go').hidden=!o.go;q('.x').hidden=!o.x;var a=q('a');a.hidden=!o.url;if(o.url)a.href=o.url;
    fill.style.width=(o.p||0)+'%';q('.tr').setAttribute('aria-valuenow',Math.round(o.p||0))}
  /* the page on screen was built before this update started */
  function old(r){var t=ms(r.run_started_at),L=[document.lastModified];try{var d=document.getElementById('view').contentDocument;if(d&&d.URL.indexOf(location.origin+'/')===0)L.push(d.lastModified)}catch(e){}
    return L.some(function(x){var m=new Date(x).getTime();return m&&m<t-1000})}
  function note(r){return String(r.head_commit&&r.head_commit.message||'').split('\n')[0]}
  function draw(){
    clearInterval(tick);if(!cur)return;var r=cur,copy=COPY.test(note(r));
    if(r.status!=='completed'){
      var at=ms(r.run_started_at),first=seen[r.id]||(seen[r.id]=Date.now());if(Math.abs(first-at)>180e3)at=first; /* this device's clock is wrong */
      var step=function(){var s=Math.max(0,(Date.now()-at)/1000),left=usual-s;
        put('run',{t:copy?'Saving a copy of your changes':'Updating your website',d:copy?'They are already live':note(r),m:left>7?'About '+(left>20?Math.ceil(left/5)*5:Math.ceil(left))+' seconds left':s>usual*2.5?'Taking longer than usual':'Almost done',p:left>0?Math.min(92,4+88*s/usual):Math.min(98,92+(s-usual)/15)})};
      step();tick=setInterval(step,1000);return}
    if(r.conclusion==='success'){
      if(!copy&&!live[r.id]){put('run',{t:'Updating your website',d:note(r),m:'Almost done',p:98});arrive(r);return}
      if(!copy&&old(r)&&ls.get('jp_dep')!==String(r.id)){put('ready',{t:'The new version is ready',d:note(r),go:1,x:1,p:100});return}
      return put('idle',{t:'Your website is up to date',d:'Last updated '+clock(ms(r.updated_at))})}
    if(r.conclusion==='cancelled')return put('idle',{t:'Your website is up to date'});
    if(ls.get('jp_dep')===String(r.id))return put('idle',{t:'The last update did not finish',d:'Your website still shows the version before it'});
    put('bad',{t:'The last update did not finish',d:'Your website is safe and still shows the version before it',url:r.html_url,x:1})}
  /* say "ready" only once the live site really gives out the new files */
  function arrive(r){var n=0;(function look(){
    fetch('/admin/?up='+r.id,{method:'HEAD',cache:'no-store'}).then(function(x){return ms(x.headers.get('last-modified'))>=ms(r.run_started_at)-1000},function(){return false}).then(function(ok){
      if(ok||++n>12){live[r.id]=1;if(cur&&cur.id===r.id)draw()}else setTimeout(look,5000)})})()}
  function ask(){
    clearTimeout(timer);if(document.hidden||busy)return;busy=true;
    var k=(ls.get('jp_tok')||'').trim(),own=k&&!/^jpt_/.test(k)&&!plain,h={Accept:'application/vnd.github+json'};if(own)h.Authorization='Bearer '+k;
    fetch(API,{headers:h,cache:'no-cache'}).then(function(r){if(r.ok)return r.json();if(own&&(r.status===401||r.status===403||r.status===404))plain=true;throw 0}).then(function(d){
      var L=(d.workflow_runs||[]).filter(function(r){return r.name===JOB}).sort(function(a,b){return ms(b.run_started_at)-ms(a.run_started_at)});
      var T=L.filter(function(r){return r.conclusion==='success'}).slice(0,6).map(function(r){return(ms(r.updated_at)-ms(r.run_started_at))/1000}).filter(function(s){return s>15&&s<400}).sort(function(a,b){return a-b});
      if(T.length)usual=Math.round(T[Math.floor(T.length/2)]);
      if(L[0]){cur=L.filter(function(r){return r.status!=='completed'})[0]||L[0];draw()}
    }).catch(function(){}).then(function(){busy=false;var on=cur&&cur.status!=='completed';
      /* without the owner's sign-in GitHub allows 60 looks an hour */
      timer=setTimeout(ask,own&&!plain?(on?5e3:15e3):(on?15e3:180e3))})}
  q('.x').onclick=function(){ls.set('jp_dep',cur.id);draw()};
  /* browsers keep pages for ten minutes: fetch every file of the open screens again, then reload */
  q('.go').onclick=function(){var b=this,U={};b.disabled=true;b.textContent='Refreshing';ls.set('jp_dep',cur.id);
    [window,document.getElementById('view').contentWindow].forEach(function(w){try{U[w.location.href.split('#')[0]]=1;w.performance.getEntriesByType('resource').forEach(function(e){var u=new URL(e.name);if(u.origin===location.origin&&/(\.(js|css|html)|\/|\/[\w-]+)$/.test(u.pathname)&&!/[?&]up=/.test(u.search))U[u.href]=1})}catch(e){}});
    var all=Promise.all(Object.keys(U).map(function(u){return fetch(u,{cache:'reload'}).catch(function(){})}));
    Promise.race([all,new Promise(function(r){setTimeout(r,8000)})]).then(function(){location.reload();setTimeout(function(){b.disabled=false;b.textContent='Refresh'},1500)})};
  document.addEventListener('visibilitychange',function(){if(!document.hidden)ask()});
  document.getElementById('view').addEventListener('load',function(){if(cur&&cur.status==='completed')draw()});
  window.JPDeploy={ask:ask};ask();
})();
