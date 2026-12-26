/* Brand colour for everything a client opens: enquiry form, quotations, collaborations, packages and link previews.
   One colour is chosen in the site editor (content.json: look.color). This file turns it into a full, readable palette for each look.
   No colour chosen = every look keeps its own original colours. */
(function(root){
 'use strict';
 var HEX=/^#[0-9a-f]{6}$/i,THEMES=['noir','ivory','blush','editorial'];
 var COLORS=[['#b8456a','Rose'],['#b5532f','Terracotta'],['#15795a','Emerald'],['#2b6cb0','Blue'],['#6b4fc4','Violet']];
 function rgb(h){return[1,3,5].map(function(i){return parseInt(h.slice(i,i+2),16)})}
 function hex(c){return'#'+c.map(function(x){return Math.round(Math.max(0,Math.min(255,x))).toString(16).padStart(2,'0')}).join('')}
 function mix(a,b,k){var x=rgb(a),y=rgb(b);return hex(x.map(function(c,i){return c+(y[i]-c)*k}))}
 function lum(h){var c=rgb(h).map(function(x){x/=255;return x<=.03928?x/12.92:Math.pow((x+.055)/1.055,2.4)});return .2126*c[0]+.7152*c[1]+.0722*c[2]}
 function ratio(a,b){var p=lum(a),q=lum(b);return(Math.max(p,q)+.05)/(Math.min(p,q)+.05)}
 /* move a colour lighter or darker only as far as it needs to go */
 function until(h,on,min,to){for(var k=0;k<1;k+=.03){var c=mix(h,to,k);if(on.every(function(x){return ratio(c,x)>=min&&ratio(c,mix(x,c,.16))>=min*.8}))return c}return to}
 function clean(v){v=String(v||'').trim().toLowerCase();if(/^[0-9a-f]{6}$/.test(v))v='#'+v;if(/^#?[0-9a-f]{3}$/.test(v))v='#'+v.replace('#','').replace(/./g,'$&$&');return HEX.test(v)?v:''}
 var BASE={
  noir:{bg:'#0c0b0a',paper:'#141210',paper2:'#1a1714',fg:'#f0eae0',mute:'#9a8f82',line:'#2a2521',acc:'#c9a46a',fill:'#c9a46a',ink:'#17110a'},
  ivory:{bg:'#ece4d6',paper:'#fbf8f2',paper2:'#f4eee3',fg:'#27221b',mute:'#7b6f60',line:'#e2d8c7',acc:'#a67c3d',fill:'#a67c3d',ink:'#ffffff'},
  blush:{bg:'#f4e6e2',paper:'#fffaf8',paper2:'#fbefec',fg:'#3b2b2b',mute:'#8d6f6c',line:'#efd8d3',acc:'#b05b5b',fill:'#b05b5b',ink:'#ffffff'},
  editorial:{bg:'#f3f3f1',paper:'#ffffff',paper2:'#f7f7f5',fg:'#111111',mute:'#6c6c6c',line:'#e3e3e0',acc:'#111111',fill:'#111111',ink:'#ffffff'}};
 function palette(theme,color){
  var th=THEMES.indexOf(theme)>-1?theme:'noir',o=Object.assign({},BASE[th]),h=clean(color);o.theme=th;o.color=h;if(!h)return o;
  var dark=th==='noir';
  /* the page itself picks up a trace of the colour, so a cool brand never sits on a warm brown page */
  if(dark){o.bg=mix('#0a0a0b',h,.025);o.paper=mix('#121213',h,.04);o.paper2=mix('#17171a',h,.05);o.line=mix('#262629',h,.12);o.fg='#f1eeea';o.mute=mix('#9b9792',h,.08)}
  if(th==='blush'){o.bg=mix('#ffffff',h,.13);o.paper=mix('#ffffff',h,.025);o.paper2=mix('#ffffff',h,.065);o.line=mix('#ffffff',h,.2);o.fg=mix('#2a2628',h,.1)}
  if(!dark)o.mute=until(th==='blush'?mix('#756d6f',h,.22):o.mute,[o.bg],4.5,'#000000');
  o.acc=until(h,[o.paper,o.paper2,o.bg],4.5,dark?'#ffffff':'#000000');
  /* buttons keep the exact colour whenever they can still be seen */
  o.fill=h;for(var k=0;k<1&&ratio(o.fill,o.paper)<(dark?2.2:1.6);k+=.03)o.fill=mix(h,dark?'#ffffff':'#000000',k);
  o.ink=ratio(o.fill,'#ffffff')>=4.2||ratio(o.fill,'#ffffff')>ratio(o.fill,'#14110d')?'#ffffff':'#14110d';
  o.photo=until(mix(h,'#ffffff',.35),['#2b2927'],4.5,'#ffffff');o.print=until(h,['#ffffff'],4.5,'#000000');
  return o}
 /* writes the palette for the current page. kind: 'quote' | 'enquiry' */
 function apply(doc,theme,color,kind){
  var p=palette(theme,color),b=doc.body,s=doc.getElementById('brand-look'),m=doc.querySelector('meta[name=theme-color]');
  if(!p.color){b.removeAttribute('data-brand');if(s)s.remove();if(m)m.content=p.bg;return p}
  if(!s){s=doc.createElement('style');s.id='brand-look';doc.head.appendChild(s)}
  var S='body[data-brand][data-theme]',v='--bg:'+p.bg+';--fg:'+p.fg+';--mute:'+p.mute+';--line:'+p.line+';--acc:'+p.acc+';--fill:'+p.fill+';';
  if(kind==='enquiry')v+='--bg2:'+p.paper+';--ew-ink:'+p.ink+';--ew-label:'+mix(p.fg,p.mute,.45)+';--ew-ph:'+mix(p.mute,p.paper,.25)+';--ew-dash:'+mix(p.line,p.mute,.35)+';';
  else v+='--paper:'+p.paper+';--paper2:'+p.paper2+';--ink:'+p.ink+';--onphoto:'+p.photo+';';
  s.textContent='@media screen{'+S+'{'+v+'}}@media print{'+S+'{--acc:'+p.print+';--fill:'+p.print+';--onphoto:'+p.print+'}}'
   +'html{background:'+p.bg+'}*{scrollbar-color:'+mix(p.line,p.mute,.4)+' '+p.bg+'!important}'
   +(kind==='enquiry'?S+' #hd,'+S+' #hd.s{background:'+p.bg+'f0!important}'+S+' nav{background:'+p.bg+'fa}':'');
  b.dataset.brand='1';if(m)m.content=p.bg;return p}
 /* the strongest colours in a logo or picture, most important first */
 function fromImage(src){return new Promise(function(done){var i=new Image();i.crossOrigin='anonymous';i.onerror=function(){done([])};i.onload=function(){try{
   var n=240,c=document.createElement('canvas'),k=n/Math.max(i.naturalWidth,i.naturalHeight,1);c.width=Math.max(1,Math.round(i.naturalWidth*k));c.height=Math.max(1,Math.round(i.naturalHeight*k));
   var x=c.getContext('2d',{willReadFrequently:true});x.drawImage(i,0,0,c.width,c.height);var d=x.getImageData(0,0,c.width,c.height).data,B={};
   for(var j=0;j<d.length;j+=4){if(d[j+3]<200)continue;var r=d[j],g=d[j+1],b=d[j+2],mx=Math.max(r,g,b),mn=Math.min(r,g,b),sat=mx?(mx-mn)/mx:0;if(mx<80||sat<.28)continue;
    var dl=mx-mn,hu=mx===r?((g-b)/dl+6)%6:mx===g?(b-r)/dl+2:(r-g)/dl+4,key=Math.round(hu*3)%18,w=sat*sat*(mx/255),q=B[key]||(B[key]={w:0,p:[]});q.w+=w;q.p.push([sat*mx*mx,r,g,b])}
   var out=Object.keys(B).map(function(q){return B[q]}).filter(function(q){return q.p.length>=5}).sort(function(a,b){return b.w-a.w}).map(function(q){/* the clearest pixels only: soft edges would make it muddy */var t=q.p.sort(function(a,b){return b[0]-a[0]}).slice(0,Math.max(3,Math.ceil(q.p.length*.25)));return hex([1,2,3].map(function(z){return t.reduce(function(s,x){return s+x[z]},0)/t.length}))}),pick=[];
   out.forEach(function(h){if(pick.length<5&&pick.every(function(p){var a=rgb(p),b=rgb(h);return Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])+Math.abs(a[2]-b[2])>70}))pick.push(h)});done(pick)}catch(e){done([])}};i.src=src})}
 /* the picture WhatsApp and Instagram show for the enquiry form link */
 async function enquiryCard(cv,theme,color,o){o=o||{};var p=palette(theme,color),x=cv.getContext('2d'),W=1200,H=630,SF='"Cormorant Garamond",Georgia,serif';cv.width=W;cv.height=H;
  try{await Promise.all(['500 96px "Cormorant Garamond"','italic 500 96px "Cormorant Garamond"','500 16px Inter'].map(function(f){return document.fonts.load(f)}))}catch(e){}
  var a=function(h,n){var c=rgb(h);return'rgba('+c+','+n+')'},sp=function(n){try{x.letterSpacing=n+'px'}catch(e){}};
  x.fillStyle=p.bg;x.fillRect(0,0,W,H);[[1020,30,620,.2],[60,640,420,.08]].forEach(function(q){var g=x.createRadialGradient(q[0],q[1],0,q[0],q[1],q[2]);g.addColorStop(0,a(p.fill,q[3]));g.addColorStop(1,a(p.fill,0));x.fillStyle=g;x.fillRect(0,0,W,H)});
  x.strokeStyle=a(p.acc,.45);x.lineWidth=1.5;x.strokeRect(28,28,W-56,H-56);x.textBaseline='alphabetic';x.textAlign='left';
  var lg=await load(logoOk(o.logo)),w;if(lg){disc(x,lg,116,92,32,a(p.acc,.6));w=40}else{x.fillStyle=p.fg;x.font='500 46px '+SF;var mk=o.mark||'JP';x.fillText(mk,84,104);w=x.measureText(mk).width;x.fillStyle=p.acc;x.fillText('.',84+w,104);x.fillStyle=p.line;x.fillRect(84+w+28,80,1.5,17)}
  x.fillStyle=p.mute;x.font='500 14px Inter,sans-serif';sp(4);x.fillText(String((o.name||'Jashwanth JP')+' · Photography').toUpperCase(),84+w+46,lg?97:94);
  x.fillStyle=p.acc;x.font='500 15px Inter,sans-serif';sp(5);x.fillText('ENQUIRY FORM',84,189);sp(0);
  x.fillStyle=p.fg;x.font='500 98px '+SF;x.fillText('Tell me about',84,292);x.fillStyle=p.acc;x.font='italic 500 98px '+SF;x.fillText('your shoot',84,390);
  x.fillStyle=p.mute;x.font='400 23px Inter,sans-serif';x.fillText('A few quick questions, then your quotation, sent personally.',84,456);
  x.fillStyle=p.fill;x.fillRect(84,510,334,54);x.fillStyle=p.ink;x.font='600 15px Inter,sans-serif';sp(4);x.textAlign='center';x.fillText('START YOUR ENQUIRY →',253,542);sp(1);
  x.textAlign='right';x.fillStyle=p.mute;x.font='400 17px Inter,sans-serif';x.fillText(o.url||'jp.sakkhi.co.in/enquire',W-84,543);sp(0);return cv.toDataURL('image/jpeg',.9)}
 /* ---- logos and Instagram pages ---- */
 function handle(v){v=String(v||'').trim().replace(/^(https?:\/\/)?(www\.|m\.)?instagram\.com\//i,'').replace(/^@/,'').split(/[\/?#\s]/)[0];return /^[\w.]{1,30}$/.test(v)&&!/^(p|reel|reels|stories|explore|tv|share)$/i.test(v)?v:''}
 function logoOk(v){v=String(v||'');return(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(v)&&v.length<400000)||/^\/images\/[\w.\/-]+$/.test(v)?v:''}
 function load(src){return new Promise(function(r){if(!src)return r(null);var i=new Image();i.onload=function(){r(i)};i.onerror=function(){r(null)};i.src=src})}
 /* a small square copy, cut from the middle, so it stays light enough to travel with a quotation */
 async function square(src,size){var i=await load(src);if(!i||!i.naturalWidth)return'';var n=Math.min(i.naturalWidth,i.naturalHeight),z=size||256,c=document.createElement('canvas');c.width=c.height=z;var x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,z,z);x.imageSmoothingQuality='high';x.drawImage(i,(i.naturalWidth-n)/2,(i.naturalHeight-n)/2,n,n,0,0,z,z);return c.toDataURL('image/jpeg',.88)}
 /* asks Instagram for the profile picture of a page. Resolves to a picture, or throws a message to show */
 async function instagram(h){var k='';try{k=localStorage.getItem('jp_tok')||''}catch(e){}
  var r=await fetch('https://kcihpkcpmklzytbsekhy.supabase.co/functions/v1/jp-instagram-logo',{method:'POST',headers:{'Content-Type':'application/json','x-studio-key':k.trim()},body:JSON.stringify({handle:h})}),d={};try{d=await r.json()}catch(e){}
  if(!r.ok)throw new Error(d.error||'Instagram did not answer. Please try again in a moment.');var p=logoOk(d.picture)&&await square(d.picture);if(!p)throw new Error('No picture found for @'+h+'. Check the name, or upload the logo instead.');return p}
 function disc(x,img,cx,cy,r,ring){x.save();x.beginPath();x.arc(cx,cy,r,0,Math.PI*2);x.clip();x.drawImage(img,cx-r,cy-r,r*2,r*2);x.restore();x.strokeStyle=ring;x.lineWidth=2;x.beginPath();x.arc(cx,cy,r+1,0,Math.PI*2);x.stroke()}
 root.JPLook={handle:handle,logoOk:logoOk,load:load,square:square,instagram:instagram,disc:disc,COLORS:COLORS,THEMES:THEMES,clean:clean,palette:palette,apply:apply,ratio:ratio,fromImage:fromImage,enquiryCard:enquiryCard};
})(typeof window!=='undefined'?window:globalThis);
