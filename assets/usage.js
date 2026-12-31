/* Usage & limits: one place that knows the free limits, shared by the usage page and the studio's warning bar.
   Owner only. The numbers come from the "usage" function; nothing here can change any service. */
window.JPUsage=(function(){
 'use strict';
 var FN='https://kcihpkcpmklzytbsekhy.supabase.co/functions/v1/usage',KEY='jp_usage2',HIDE='jp_usage_hide',HALF=30*60e3;
 var get=function(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set=function(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
 var tok=function(){try{return String(localStorage.getItem('jp_tok')||'').trim()}catch(e){return''}},owner=function(){var t=tok();return!!t&&!/^jpt_/.test(t)};
 var NAME={supabase:'Supabase',cloudflare:'Cloudflare',github:'GitHub'},RANK={over:0,high:1,watch:2,ok:3,unknown:4};
 /* the words shown for Cloudflare: photos and videos share the same storage and limits */
 var WORDS={cf_requests:['Requests today','Every visit to your Cloudflare links today: gallery photos and videos, favourites downloads, quotation links, Ludo and Sakkhi. Automatic internet bots are counted here too. Starts again every day at 5:30 am.'],
  cf_storage:['Photos and videos stored','Photos and videos saved in Cloudflare for your galleries. The ones that stay in Google Drive are not counted here.'],
  cf_writes:['Photo and video uploads','Times a photo or video was saved to Cloudflare this month. Automatic checks are counted too, so this is higher than your number of files.'],
  cf_reads:['Photo and video views','Times a photo or video was opened from Cloudflare this month. One video play can count a few times.']};
 function words(d){all(d).forEach(function(i){var w=WORDS[i.id];if(w){i.name=w[0];i.help=w[1]}});return d}
 function load(fresh){
  if(!owner())return Promise.reject(new Error('Only the owner can see this.'));
  var c=get(KEY);if(!fresh&&c&&c.at&&Date.now()-Date.parse(c.at)<HALF)return Promise.resolve(words(c));
  return fetch(FN+(fresh?'?fresh=1':''),{headers:{'x-gh-token':tok()},cache:'no-store'}).then(function(r){return r.json().catch(function(){return{}}).then(function(j){if(!r.ok)throw new Error(j.error||'Usage could not be checked.');set(KEY,j);return words(j)})});
 }
 function save(gb){return fetch(FN,{method:'POST',headers:{'x-gh-token':tok(),'content-type':'application/json'},body:JSON.stringify({egress:gb})}).then(function(r){return r.json().catch(function(){return{}}).then(function(j){if(!r.ok)throw new Error(j.error||'It could not be saved. Please try again.');set(KEY,j);return words(j)})})}
 function trim(n,d){return n.toFixed(d).replace(/\.0+$|(\.\d*?)0+$/,'$1')}
 function num(v,unit){
  if(v===null||v===undefined)return'Not known';
  if(unit==='bytes')return v>=1e9?trim(v/1e9,2)+' GB':v>=1e6?trim(v/1e6,v>=1e7?0:1)+' MB':v>=1e3?Math.round(v/1e3)+' KB':v+' bytes';
  return Math.round(v).toLocaleString('en-IN');
 }
 function pct(i){return i.pct===undefined?'':(i.pct>0&&i.pct<1?'under 1':String(Math.floor(i.pct)))+'%'}
 function day(s){return new Date(s).toLocaleDateString('en-IN',{day:'numeric',month:'short'})}
 function all(d){var o=[];Object.keys(NAME).forEach(function(k){((d&&d.services&&d.services[k]||{}).items||[]).forEach(function(i){o.push(i)})});return o}
 function alerts(d){return all(d).filter(function(i){return RANK[i.level]<3||i.remind}).map(function(i){return RANK[i.level]<3?i:Object.assign({},i,{level:'watch',only:1})}).sort(function(a,b){return RANK[a.level]-RANK[b.level]||(b.pct||0)-(a.pct||0)})}
 /* one plain sentence per warning */
 function say(i){var n=NAME[i.svc]+', '+(i.name.charAt(0).toLowerCase()+i.name.slice(1)).replace(' (egress)','')+':',lim=i.soft?'recommended':'free';
  if(i.only)return'Time to update your Supabase data number. It takes a few seconds.';
  if(i.level==='over')return n+' over the '+lim+' limit ('+num(i.used,i.unit)+' of '+num(i.limit,i.unit)+').';
  if(i.level==='high')return n+' almost full, '+pct(i)+' of the '+lim+' limit used.';
  if(i.pct<70&&i.forecast)return n+' may pass the '+lim+' limit before '+day(i.resets)+' at this pace.';
  return n+' '+pct(i)+' of the '+lim+' limit used.'}
 /* a closed warning stays closed for a day, and comes back at once if it gets worse */
 function hidden(i){var h=get(HIDE)||{},x=h[i.id];return!!x&&Date.now()-x.t<864e5&&RANK[i.level]>=RANK[x.l]}
 function hide(list){var h=get(HIDE)||{};list.forEach(function(i){h[i.id]={l:i.level,t:Date.now()}});set(HIDE,h)}
 return{load:load,save:save,num:num,pct:pct,day:day,all:all,alerts:alerts,say:say,hidden:hidden,hide:hide,owner:owner,NAME:NAME,RANK:RANK};
})();
