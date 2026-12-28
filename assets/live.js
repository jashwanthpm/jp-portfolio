/* The newest published content, wherever it is.
   Changes are saved to Supabase first (live in about a second) and copied to GitHub after that.
   GitHub Pages still serves the site: Supabase is asked only for a version number, and for the
   content itself just while Pages is rebuilding. If Supabase cannot be reached, Pages is used. */
(function(){
 'use strict';
 var SB='https://kcihpkcpmklzytbsekhy.supabase.co/rest/v1/rpc/',KEY='sb_publishable_nM8A5AzPXGZn_7phEIEy5Q_WommbEkU',RAW='https://raw.githubusercontent.com/jashwanthpm/jp-portfolio/main',once=null,fresh=new Set();
 function rpc(name,ms){var c=new AbortController(),t=setTimeout(function(){c.abort()},ms);
  return fetch(SB+name,{headers:{apikey:KEY},cache:'no-store',signal:c.signal}).then(function(r){if(!r.ok)throw 0;return r.json()}).finally(function(){clearTimeout(t)})}
 var pics=function(d){return JSON.stringify(d).match(/"\/images\/[^"\\]+"/g)||[]};
 /* pictures so new that Pages does not have them yet come straight from the repository */
 window.JPImg=function(s){return fresh.has(s)?RAW+s:s};
 document.addEventListener('error',function(e){var i=e.target;if(!fresh.size||!i||i.tagName!=='IMG')return;
  var u;try{u=new URL(i.src)}catch(x){return}if(u.origin!==location.origin||u.pathname.indexOf('/images/')!==0)return;
  if(!fresh.has(u.pathname)&&!fresh.has(u.pathname.replace(/^\/images\/(t|hi)\//,'/images/')))return;
  e.stopImmediatePropagation();i.src=RAW+u.pathname},true);
 window.JPLive=function(){return once||(once=(function(){
  var page=window.__c||fetch('/content.json?t='+Date.now(),{cache:'no-store'}).then(function(r){if(!r.ok)throw 0;return r.json()}),head=rpc('jp_live_head',1800).catch(function(){return 0});
  return page.catch(function(){return null}).then(function(d){return head.then(function(rev){
   if(d&&!(rev>(d._rev||0)))return d;
   return rpc('jp_live_content',9000).then(function(n){if(!n||!n.clients)throw 0;
    if(d){var old=new Set(pics(d));pics(n).forEach(function(p){if(!old.has(p))fresh.add(p.slice(1,-1))})}return n}).catch(function(){if(d)return d;throw new Error('Content could not be loaded')})
  })})})())};
 window.JPLive().catch(function(){});
})();
