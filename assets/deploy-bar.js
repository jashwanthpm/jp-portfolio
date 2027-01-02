/* The small box in the side menu, above its three buttons: shows when the website is being updated, how long is left and when to refresh.
   It reads GitHub's own list of updates, so it also sees changes made in the code on GitHub, not only those made here. */
(function(){
  var API='https://api.github.com/repos/jashwanthpm/jp-portfolio/actions/runs?branch=main&per_page=12',JOB='pages build and deployment';
  var COPY=/^Update (galleries and portfolio|site content)/; /* content is live at once; GitHub only gets a copy */
  var ls={get:function(k){try{return localStorage.getItem(k)}catch(e){return null}},set:function(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
  var css=document.createElement('style');css.textContent=
   '#dep{--c:var(--gold);flex:none;margin:8px 0;padding:11px 12px 12px;border:1px solid var(--line);border-radius:12px;background:var(--panel);font:12.5px/1.4 var(--sans);color:var(--muted)}#dep [hidden]{display:none}'
  +'#dep .hd{display:flex;align-items:center;gap:10px}#dep .hd svg{width:17px;height:17px;color:var(--c)}#dep .hd b{flex:1;min-width:0;font-weight:400;font-size:13px;color:var(--fg)}#dep .pc{color:var(--gold2);font-variant-numeric:tabular-nums}'
  +'#dep .tr{height:5px;margin:10px 0 8px;border-radius:9px;background:var(--panel3);overflow:hidden}#dep .tr i{display:block;height:100%;width:0;border-radius:9px;background:var(--c);transition:width .6s linear}'
  +'#dep .ds{padding-left:27px}#dep.run .ds{padding:0}#dep.bad{--c:#ec6f62}#dep.idle{background:none;border-color:transparent;padding-top:6px;padding-bottom:6px}#dep.idle .hd svg{color:#7fae7a}#dep.ready{border-color:#c9a46a66}'
  +'#dep .ac{display:flex;gap:8px;margin-top:10px}#dep .ac>*{flex:1;height:34px;border:1px solid var(--line2);border-radius:9px;color:var(--fg);font-size:13px;line-height:32px;text-align:center}#dep .ac .go{background:var(--gold);border-color:var(--gold);color:#1a140c}#dep .go:disabled{opacity:.6}#dep .ac .x{flex:0 0 76px}'
  +'@media(min-width:900px){.mini #dep{position:relative;display:grid;place-items:center;width:42px;height:42px;margin:8px auto;padding:0;border:0;border-radius:50%;background:none}.mini #dep.run,.mini #dep.ready,.mini #dep.bad{background:conic-gradient(var(--c) var(--p,0%),var(--panel3) 0)}.mini #dep.run::before,.mini #dep.ready::before,.mini #dep.bad::before{content:"";position:absolute;inset:3px;border-radius:50%;background:var(--bg)}.mini #dep .hd{position:relative}.mini #dep .hd b,.mini #dep .pc,.mini #dep .tr,.mini #dep .ds,.mini #dep .ac{display:none}.mini #dep.ready{cursor:pointer}}';
  document.head.appendChild(css);
  var IC={run:'<path d="M7 18.500a4.500 4.500 0 0 1-.6-8.960A6 6 0 0 1 18 10.500a4 4 0 0 1 .2 8"/><path d="M12 20v-8M9 14.500l3-3 3 3"/>',ok:'<circle cx="12" cy="12" r="8.500"/><path d="m8.500 12.200 2.400 2.400 4.700-5"/>',ready:'<path d="M20 11a8 8 0 1 0-2.300 6"/><path d="M20 4v7h-7"/>',bad:'<circle cx="12" cy="12" r="8.500"/><path d="M12 7.800v5M12 16v.1"/>'};
  var el=document.createElement('div');el.id='dep';el.hidden=true;
  el.innerHTML='<div class="hd"><svg viewBox="0 0 24 24" aria-hidden="true"></svg><b role="status"></b><span class="pc"></span></div><div class="tr" role="progressbar" aria-label="Website update" aria-valuemin="0" aria-valuemax="100"><i></i></div><div class="ds"></div><div class="ac"><a target="_blank" rel="noopener">See why</a><button type="button" class="go">Refresh now</button><button type="button" class="x">Later</button></div>';
  var foot=document.querySelector('.side .foot');foot.parentNode.insertBefore(el,foot);
  var q=function(s){return el.querySelector(s)},fill=q('.tr i');
  var usual=70,cur=null,seen={},live={},timer=0,tick=0,plain=false,busy=false;
  var ms=function(s){return Date.parse(s)||0};
  function clock(t){var d=new Date(t),n=new Date(),h=d.toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit',hour12:true}),y=new Date(n-864e5);
    return d.toDateString()===n.toDateString()?'at '+h:d.toDateString()===y.toDateString()?'yesterday at '+h:'on '+d.toLocaleDateString('en-IN',{day:'numeric',month:'short'})}
  function put(k,o){
    el.hidden=false;if(el.className!==k){el.className=k;q('svg').innerHTML=IC[k==='idle'?'ok':k]}
    var b=q('b');if(b.textContent!==o.t)b.textContent=o.t;q('.ds').textContent=o.m||o.d||'';q('.ds').hidden=!(o.m||o.d);
    el.title=o.t+(o.m?'. '+o.m:'')+(o.n?'. '+o.n:'');
    var run=k==='run',p=Math.round(o.p||0);q('.tr').hidden=!run;q('.pc').textContent=run?p+'%':'';fill.style.width=(o.p||0)+'%';el.style.setProperty('--p',(k==='bad'||k==='ready'?100:p)+'%');q('.tr').setAttribute('aria-valuenow',p);
    q('.ac').hidden=!(o.go||o.x);q('.go').hidden=!o.go;q('.x').textContent=o.go?'Later':'Hide';var a=q('a');a.hidden=!o.url;if(o.url)a.href=o.url}
  /* the page on screen was built before this update started */
  function old(r){var t=ms(r.run_started_at),L=[document.lastModified];try{var d=document.getElementById('view').contentDocument;if(d&&d.URL.indexOf(location.origin+'/')===0)L.push(d.lastModified)}catch(e){}
    return L.some(function(x){var m=new Date(x).getTime();return m&&m<t-1000})}
  function note(r){return String(r.head_commit&&r.head_commit.message||'').split('\n')[0]}
  function draw(){
    clearInterval(tick);if(!cur)return;var r=cur,copy=COPY.test(note(r));
    if(r.status!=='completed'){
      var at=ms(r.run_started_at),first=seen[r.id]||(seen[r.id]=Date.now());if(Math.abs(first-at)>180e3)at=first; /* this device's clock is wrong */
      var step=function(){var s=Math.max(0,(Date.now()-at)/1000),left=usual-s;
        put('run',{t:copy?'Saving a copy':'Updating your website',n:note(r),m:copy?'Your changes are already live':left>7?'About '+(left>20?Math.ceil(left/5)*5:Math.ceil(left))+' seconds left':s>usual*2.5?'Taking longer than usual':'Almost done',p:left>0?Math.min(92,4+88*s/usual):Math.min(98,92+(s-usual)/15)})};
      step();tick=setInterval(step,1000);return}
    if(r.conclusion==='success'){
      if(!copy&&!live[r.id]){put('run',{t:'Updating your website',n:note(r),m:'Almost done',p:98});arrive(r);return}
      if(!copy&&old(r)&&ls.get('jp_dep')!==String(r.id)){put('ready',{t:'New version is ready',d:'Refresh to see it',n:note(r),go:1,x:1,p:100});return}
      return put('idle',{t:'Website is up to date',d:'Updated '+clock(ms(r.updated_at))})}
    if(r.conclusion==='cancelled')return put('idle',{t:'Website is up to date'});
    if(ls.get('jp_dep')===String(r.id))return put('idle',{t:'Last update did not finish',d:'The earlier version is still on'});
    put('bad',{t:'Last update did not finish',d:'Your website is safe on the earlier version',url:r.html_url,x:1})}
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
  /* folded menu: the whole circle is the button */
  el.onclick=function(e){if(!e.target.closest('button,a')&&el.className==='ready'&&document.querySelector('.mini')&&innerWidth>=900)q('.go').click()};
  q('.x').onclick=function(){ls.set('jp_dep',cur.id);draw()};
  /* browsers keep pages for ten minutes: fetch every file of the open screens again, then reload */
  q('.go').onclick=function(){var b=this,U={};b.disabled=true;b.textContent='Refreshing';ls.set('jp_dep',cur.id);
    [window,document.getElementById('view').contentWindow].forEach(function(w){try{U[w.location.href.split('#')[0]]=1;w.performance.getEntriesByType('resource').forEach(function(e){var u=new URL(e.name);if(u.origin===location.origin&&/(\.(js|css|html)|\/|\/[\w-]+)$/.test(u.pathname)&&!/[?&]up=/.test(u.search))U[u.href]=1})}catch(e){}});
    var all=Promise.all(Object.keys(U).map(function(u){return fetch(u,{cache:'reload'}).catch(function(){})}));
    Promise.race([all,new Promise(function(r){setTimeout(r,8000)})]).then(function(){location.reload();setTimeout(function(){b.disabled=false;b.textContent='Refresh now'},1500)})};
  document.addEventListener('visibilitychange',function(){if(!document.hidden)ask()});
  document.getElementById('view').addEventListener('load',function(){if(cur&&cur.status==='completed')draw()});
  window.JPDeploy={ask:ask};ask();
})();
