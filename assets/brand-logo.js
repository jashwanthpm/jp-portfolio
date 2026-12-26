/* The studio logo on client pages. It comes from the studio's Instagram page (or an upload), is set in the site editor
   (content.json: look.logo) and opens that Instagram page when tapped. */
(function(root){
 'use strict';
 function handle(v){v=String(v||'').trim().replace(/^(https?:\/\/)?(www\.|m\.)?instagram\.com\//i,'').replace(/^@/,'').split(/[\/?#\s]/)[0];return /^[\w.]{1,30}$/.test(v)&&!/^(p|reel|reels|stories|explore|tv|share)$/i.test(v)?v:''}
 function clean(v){v=String(v||'');return(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(v)&&v.length<400000)||/^\/images\/[\w.\/-]+$/.test(v)?v:''}
 function load(src){return new Promise(function(r){if(!src)return r(null);var i=new Image();i.onload=function(){r(i)};i.onerror=function(){r(null)};i.src=src})}
 function esc(s){return String(s||'').replace(/[&<>"']/g,function(c){return'&#'+c.charCodeAt(0)+';'})}
 /* only the logo: no name beside it. Empty when no logo is set */
 function html(C,cls){var l=clean((C.look||{}).logo),h=handle(C.instagram),n=esc(C.name||'Studio');if(!l)return'';
  var i='<img src="'+l+'" alt="'+n+(h?' on Instagram':'')+'">';return h?'<a class="'+cls+'" href="https://www.instagram.com/'+h+'/" target="_blank" rel="noopener">'+i+'</a>':'<span class="'+cls+'">'+i+'</span>'}
 /* a square copy, cut from the middle */
 async function square(src,size){var i=await load(src);if(!i||!i.naturalWidth)return'';var n=Math.min(i.naturalWidth,i.naturalHeight),z=size||320,c=document.createElement('canvas');c.width=c.height=z;var x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,z,z);x.imageSmoothingQuality='high';x.drawImage(i,(i.naturalWidth-n)/2,(i.naturalHeight-n)/2,n,n,0,0,z,z);return c.toDataURL('image/jpeg',.9)}
 async function instagram(h){var k='';try{k=localStorage.getItem('jp_tok')||''}catch(e){}
  var r=await fetch('https://kcihpkcpmklzytbsekhy.supabase.co/functions/v1/jp-instagram-logo',{method:'POST',headers:{'Content-Type':'application/json','x-studio-key':k.trim()},body:JSON.stringify({handle:h})}),d={};try{d=await r.json()}catch(e){}
  if(!r.ok)throw new Error(d.error||'Instagram did not answer. Please try again in a moment.');var p=clean(d.picture)&&await square(d.picture);if(!p)throw new Error('No picture found for @'+h+'. Check the name, or upload the logo instead.');return p}
 root.JPLogo={handle:handle,clean:clean,load:load,html:html,square:square,instagram:instagram};
})(typeof window!=='undefined'?window:globalThis);
