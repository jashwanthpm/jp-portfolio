/* JP Studio look: figures roll up from zero, and couple names fill their cards.
   Display only. It never changes data and leaves the text readable for screen readers. */
(function(){
 'use strict';
 var calm=matchMedia('(prefers-reduced-motion:reduce)').matches,seen={},kind=document.documentElement.getAttribute('data-st');
 var FIG='.kpi b,.k b,.wstat b,.anums b,.tile b';
 function roll(b){
  var t=b.textContent.trim(),name=(b.parentNode.textContent||'').replace(t,'').trim();
  if(b.dataset.rolled===t||b.querySelector('.odg'))return;b.dataset.rolled=t;
  /* roll once per figure and value: typing in a search box must not restart it */
  if(seen[name]===t||calm||!/^[₹\d.,\s%]+$/.test(t)||!/\d/.test(t))return;seen[name]=t;
  b.setAttribute('aria-label',t);var i=0;
  b.innerHTML=t.split('').map(function(c){if(!/\d/.test(c))return c;var n=+c,s='';for(var k=0;k<=n;k++)s+='<i>'+k+'</i>';
   return'<span class="odg" aria-hidden="true"><span style="--n:'+n+';--t:'+(0.75+i*.07).toFixed(2)+'s;--w:'+(i++*.04).toFixed(2)+'s">'+s+'</span></span>'}).join('');
  setTimeout(function(){if(b.isConnected&&b.querySelector('.odg')){b.textContent=t;b.removeAttribute('aria-label')}},1300+i*110);
 }
 var cv;
 function names(){
  document.querySelectorAll('.card .cardinfo h3').forEach(function(h){
   if(h.dataset.big)return;h.dataset.big=1;var n=h.textContent.trim(),L=n.replace(/\s(&|and|\+)\s/i,' $1\n').split('\n');
   if(!cv){cv=document.createElement('canvas').getContext('2d');cv.font="100px 'JP Bodoni','Cormorant Garamond',serif"}
   var w=Math.max.apply(0,L.map(function(t){return cv.measureText(t).width/100-t.length*.035}));
   h.textContent='';L.forEach(function(t){var s=document.createElement('span');s.textContent=t;h.appendChild(s)});
   h.style.setProperty('--cf',Math.min(L.length>1?19:22,87/w).toFixed(2)+'cqw');
  });
 }
 var due=0;
 function run(){due=0;document.querySelectorAll(FIG).forEach(roll);if(kind==='gal')names()}
 function later(){if(!due)due=requestAnimationFrame(run)}
 function start(){run();new MutationObserver(later).observe(document.body,{childList:true,subtree:true})}
 function go(){(document.fonts?document.fonts.load("100px 'JP Bodoni'"):Promise.resolve()).catch(function(){}).then(start)}
 if(document.body)go();else addEventListener('DOMContentLoaded',go);
})();
