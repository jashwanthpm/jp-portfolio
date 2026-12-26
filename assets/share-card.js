/* Share preview card (shared by the Editor and the Quotation Studio).
   Draws the 1200x630 card and builds the link title/description that WhatsApp, Instagram, email etc. show. */
(function(){
 var OGC={noir:['#0c0b0a','#c9a46a','#f0eae0','#9a8f82'],ivory:['#ece4d6','#a67c3d','#27221b','#7b6f60'],blush:['#f4e6e2','#b05b5b','#3b2b2b','#8d6f6c'],editorial:['#f3f3f1','#111111','#111111','#6c6c6c']};
 var DEF={
  cardBrand:'Offbeat by JP',cardFoot:'JP.SAKKHI.CO.IN',
  cardQLabel:'PHOTOGRAPHY QUOTATION',cardQTitle:'Quotation for {name} | Offbeat by JP',cardQDesc:'A personalised photography quotation, thoughtfully crafted by Jashwanth JP.',
  cardCLabel:'COLLABORATION PROPOSAL',cardCTitle:'Collaboration proposal for {name} | Offbeat by JP',cardCDesc:'A personalised collaboration proposal from Offbeat by JP: what you get, what I would love, and how we work together.'
 };
 function txt(Q,k){var v=Q&&Q[k];return(typeof v==='string'&&v.trim())?v.trim():DEF[k]}
 function hexA(h,a){h=h.replace('#','');var n=parseInt(h,16);return 'rgba('+(n>>16&255)+','+(n>>8&255)+','+(n&255)+','+a+')'}
 var logoP=null;
 function getLogo(){return logoP||(logoP=new Promise(function(r){var i=new Image();i.onload=function(){r(i)};i.onerror=function(){r(null)};i.src='/images/favicon-1791284648615.png'}))}
 function loadImg(src){return new Promise(function(r){var i=new Image();i.crossOrigin='anonymous';i.onload=function(){r(i)};i.onerror=function(){r(null)};i.src=src})}
 function themeFor(Q,o){var t=(Q&&Q.cardTheme)||(o&&o.th)||(Q&&Q.theme)||'noir';return OGC[t]?t:'noir'}
 /* o: {kind:'quote'|'collab', name, th, label, img(optional custom picture src)} */
 async function draw(cv,Q,o){
  o=o||{};Q=Q||{};if(!cv||!cv.getContext)return null;var ctx=cv.getContext('2d');if(!ctx)return null;
  var W=1200,H=630,collab=o.kind==='collab',name=String(o.name||'').trim()||'Your name';
  try{await Promise.all([document.fonts.load('500 80px "Cormorant Garamond"'),document.fonts.load('italic 500 80px "Cormorant Garamond"'),document.fonts.load('600 20px Inter')])}catch(e){}
  if(o.img){
   var im=await loadImg(o.img);
   if(im&&im.naturalWidth){var s=Math.max(W/im.naturalWidth,H/im.naturalHeight),w=im.naturalWidth*s,h=im.naturalHeight*s;ctx.clearRect(0,0,W,H);ctx.drawImage(im,(W-w)/2,(H-h)/2,w,h);try{return cv.toDataURL('image/jpeg',.84)}catch(e){return null}}
  }
  var th=themeFor(Q,o),c=OGC[th],P=o.color&&window.JPLook?JPLook.palette(th,o.color):null;if(P&&P.color)c=[P.bg,P.acc,P.fg,P.mute];var bg=c[0],ac=c[1],fg=c[2],mu=c[3];
  ctx.clearRect(0,0,W,H);ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
  var g=ctx.createRadialGradient(W*.9,0,0,W*.9,0,W*.75);g.addColorStop(0,hexA(ac,.24));g.addColorStop(1,hexA(ac,0));ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  ctx.strokeStyle=hexA(ac,.5);ctx.lineWidth=2;ctx.strokeRect(30,30,W-60,H-60);
  var LK=window.JPLook,own=LK&&LK.logoOk(o.own)?await LK.load(o.own):null,their=LK&&LK.logoOk(o.logo)?await LK.load(o.logo):null,logo=own||await getLogo();if(logo&&their){LK.disc(ctx,logo,W/2-58,112,38,hexA(ac,.65));LK.disc(ctx,their,W/2+58,112,38,hexA(ac,.65));ctx.fillStyle=ac;ctx.textAlign='center';ctx.font='italic 500 34px "Cormorant Garamond",Georgia,serif';ctx.fillText('\u00d7',W/2,122)}else if(logo){ctx.save();ctx.beginPath();ctx.arc(W/2,112,36,0,Math.PI*2);ctx.clip();ctx.drawImage(logo,W/2-36,76,72,72);ctx.restore();ctx.strokeStyle=hexA(ac,.65);ctx.lineWidth=2;ctx.beginPath();ctx.arc(W/2,112,37,0,Math.PI*2);ctx.stroke()}
  ctx.textAlign='center';ctx.textBaseline='alphabetic';
  var label=String(o.label||txt(Q,collab?'cardCLabel':'cardQLabel')).toUpperCase();
  ctx.fillStyle=ac;ctx.font='600 20px Inter,sans-serif';try{ctx.letterSpacing='7px'}catch(e){}ctx.fillText(label,W/2+4,208);try{ctx.letterSpacing='0px'}catch(e){}
  var brand=txt(Q,'cardBrand'),bs=96;ctx.fillStyle=fg;do{ctx.font='500 '+bs+'px "Cormorant Garamond",Georgia,serif';bs-=4}while(ctx.measureText(brand).width>1000&&bs>40);ctx.fillText(brand,W/2,312);
  ctx.fillStyle=ac;ctx.font='italic 500 64px "Cormorant Garamond",Georgia,serif';ctx.fillText('\u00d7',W/2,376);
  var fs=104;ctx.fillStyle=fg;do{ctx.font='500 '+fs+'px "Cormorant Garamond",Georgia,serif';fs-=4}while(ctx.measureText(name).width>980&&fs>40);ctx.fillText(name,W/2,486);
  ctx.fillStyle=mu;ctx.font='500 18px Inter,sans-serif';try{ctx.letterSpacing='4px'}catch(e){}ctx.fillText(txt(Q,'cardFoot').toUpperCase(),W/2+2,560);try{ctx.letterSpacing='0px'}catch(e){}
  try{return cv.toDataURL('image/jpeg',.84)}catch(e){return null}
 }
 /* Link title/description (and an optional custom picture URL) sent with each short link. */
 function meta(Q,kind,name,origin){
  Q=Q||{};var c=kind==='collab',nm=String(name||'').trim()||'you',fill=function(s){return s.replace(/\{name\}/g,nm)};
  var img=String((c?Q.cardCImg:Q.cardQImg)||'').trim(),url='';
  if(img&&!/^(blob:|data:)/.test(img)){url=/^https?:\/\//.test(img)?img:(origin||'https://jp.sakkhi.co.in')+(img.charAt(0)==='/'?'':'/')+img}
  return{t:fill(txt(Q,c?'cardCTitle':'cardQTitle')).slice(0,120),d:fill(txt(Q,c?'cardCDesc':'cardQDesc')).slice(0,300),i:url,k:c?'collab':'quote'};
 }
 window.JPCard={OGC:OGC,DEF:DEF,draw:draw,meta:meta,themeFor:themeFor};
})();
