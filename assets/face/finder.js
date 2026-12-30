/* "Find my photos" inside a client gallery: opens the camera full screen, in the gallery's own colours and lettering.
   JPFinder.open({slug, colors:{bg,fg,acc,on}, font, phone, name, found(photos)}). The selfie never leaves this device. */
window.JPFinder=(function(){'use strict';
var FN='https://kcihpkcpmklzytbsekhy.supabase.co/functions/v1/jp-faces',O,D,cam=null,turn=0,busy=false,lib=null,agreed=false;
var CSS='#jpf{position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;background:var(--b);color:var(--f);font:400 15px/1.55 Inter,system-ui,sans-serif;-webkit-font-smoothing:antialiased;overflow:auto;overscroll-behavior:contain}#jpf[open]{animation:jpfi .35s ease}@keyframes jpfi{from{opacity:0}}#jpf *{box-sizing:border-box}#jpf [hidden]{display:none!important}#jpf :focus-visible{outline:2px solid var(--f);outline-offset:3px}'
+'#jpf .in{min-height:100%;width:min(440px,100%);margin:0 auto;display:flex;flex-direction:column;align-items:center;text-align:center;padding:calc(18px + env(safe-area-inset-top)) 24px calc(24px + env(safe-area-inset-bottom))}#jpf .cl{position:fixed;z-index:2;top:calc(14px + env(safe-area-inset-top));right:14px;width:44px;height:44px;padding:0;border:0;border-radius:50%;background:none;color:inherit;display:grid;place-items:center;cursor:pointer}#jpf .cl svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round}'
+'#jpf h2{margin:26px 0 0;font:400 clamp(32px,8vw,44px)/1.08 var(--t);letter-spacing:0;color:inherit;text-wrap:balance}#jpf h2:focus{outline:0}#jpf p{margin:8px 0 0;color:color-mix(in srgb,var(--f) 72%,var(--b))}'
+'#jpf .ov{position:relative;flex:0 1 min(400px,46dvh);min-height:190px;aspect-ratio:3/4;margin:24px auto 0;border-radius:50%;overflow:hidden;background:color-mix(in srgb,var(--f) 9%,var(--b));box-shadow:0 0 0 1px var(--a),0 0 0 9px var(--b),0 0 0 10px color-mix(in srgb,var(--a) 40%,transparent)}#jpf .ov>*{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}#jpf .ov video,#jpf .ov canvas{transform:scaleX(-1)}#jpf .ov i{top:-30%;height:30%;background:linear-gradient(transparent,color-mix(in srgb,var(--a) 55%,transparent));opacity:0}#jpf.go .ov i{opacity:1;animation:jpfs 1.9s ease-in-out infinite}@keyframes jpfs{to{top:100%}}'
+'#jpf .w{min-height:48px;margin-top:18px;font-size:14px;color:var(--f)}#jpf label{display:flex;gap:12px;align-items:flex-start;margin-top:auto;padding:4px 0;font-size:13px;line-height:1.5;text-align:left;color:color-mix(in srgb,var(--f) 82%,var(--b));cursor:pointer}#jpf input{flex:none;width:22px;height:22px;margin:0;accent-color:var(--a)}#jpf label.no{outline:1px solid var(--a);outline-offset:8px;border-radius:4px}'
+'#jpf .b{display:flex;align-items:center;justify-content:center;width:100%;min-height:54px;margin-top:18px;padding:0 24px;border:1px solid var(--a);border-radius:99px;background:var(--a);color:var(--o);font:500 15px Inter,system-ui,sans-serif;text-decoration:none;cursor:pointer}#jpf .b:disabled{opacity:.6;cursor:default}#jpf .b.l{margin-top:10px;background:none;border-color:color-mix(in srgb,var(--f) 28%,transparent);color:var(--f)}#jpf .mid{margin:auto 0}'
+'@media(min-width:700px) and (min-height:700px){#jpf .in{justify-content:center}#jpf label{margin-top:6px}#jpf .w{min-height:30px}#jpf .mid{margin:0 0 20px}}@media(prefers-reduced-motion:reduce){#jpf[open],#jpf.go .ov i{animation:none}#jpf.go .ov i{top:0;height:100%}}';
var script=function(u){return new Promise(function(ok,no){var s=document.createElement('script');s.src=u;s.onload=ok;s.onerror=no;document.head.appendChild(s)})};
var engine=function(){return lib||(lib=(window.JPFace?Promise.resolve():script('/assets/face/face.js?v=2')).then(function(){return JPFace.load()}).catch(function(e){lib=null;throw e}))};
var $=function(s){return D.querySelector(s)},say=function(t){$('.w').textContent=t||''},NET='Something did not load. Please check your internet and try again.';
var inApp=/Instagram|FBAN|FBAV|FB_IAB|Snapchat|LinkedInApp|; wv\)/i.test(navigator.userAgent);
function stop(){turn++;D.classList.remove('go');if(cam){cam.getTracks().forEach(function(t){t.stop()});cam=null}var v=$('video');if(v){v.srcObject=null;v.hidden=true}}
function button(t,f,off){var b=$('#jpfb');b.textContent=t;b.disabled=!!off;b.onclick=f}
function again(t){say(t);busy=false;D.classList.remove('go');button('Try again',selfie)}
function make(){
 if(!document.getElementById('jpfcss')){var s=document.createElement('style');s.id='jpfcss';s.textContent=CSS;document.head.appendChild(s)}
 D=document.createElement('dialog');D.id='jpf';D.setAttribute('aria-label','Find my photos');var c=O.colors;[['b',c.bg],['f',c.fg],['a',c.acc],['o',c.on],['t',O.font]].forEach(function(x){D.style.setProperty('--'+x[0],x[1])});
 D.innerHTML='<button class="cl" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19"/></svg></button><div class="in" id="jpf1"><h2 tabindex="-1">Take a selfie</h2><p>Look straight, in good light, without sunglasses.</p><div class="ov"><svg viewBox="0 0 270 360" aria-hidden="true" fill="currentColor" opacity=".13"><circle cx="135" cy="150" r="58"/><path d="M22 360c6-84 54-118 113-118s107 34 113 118z"/></svg><video playsinline muted autoplay hidden></video><canvas hidden></canvas><i></i></div><p class="w" role="status"></p><label><input type="checkbox"><span>I am 18 or older, this is my own face, and it can be used once to find my photos. The selfie stays on my phone.</span></label><button class="b" id="jpfb"></button></div>'
 +'<div class="in" id="jpf2" hidden><div class="mid"><h2 tabindex="-1">We could not find you yet</h2><p style="font-size:15px;margin-top:14px">Try once more facing a window or a light. Heavy makeup, a side face or sunglasses can hide you.</p></div><button class="b" data-r>Try another selfie</button><button class="b l" data-x>See all photos</button></div>';
 document.body.appendChild(D);$('.cl').onclick=$('[data-x]').onclick=function(){D.close()};$('[data-r]').onclick=selfie;$('input').checked=agreed;$('input').onchange=function(){agreed=this.checked;$('label').classList.remove('no');if(agreed)say('')};
 var y=document.documentElement.style.overflow;document.documentElement.style.overflow='hidden';
 D.onclose=function(){stop();document.documentElement.style.overflow=y;D.remove();if(O.closed)O.closed()};
 D.showModal();
}
async function selfie(){
 $('#jpf1').hidden=false;$('#jpf2').hidden=true;stop();var me=turn;busy=false;say('');$('canvas').hidden=true;button('Starting the camera…',null,true);D.scrollTop=0;$('h2').focus({preventScroll:true});engine().catch(function(){});
 try{var s=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:1280},height:{ideal:960}},audio:false});
  if(me!==turn){s.getTracks().forEach(function(t){t.stop()});return}
  var v=$('video');cam=s;v.srcObject=s;v.hidden=false;await v.play().catch(function(){});button('Take photo',take);
  s.getVideoTracks()[0].onended=function(){if(cam===s&&!busy){stop();again('The camera stopped.')}};
 }catch(e){if(me===turn)again(e&&e.name==='NotFoundError'?'This device has no camera. Open the gallery on your phone.':'The camera is not open. '+(inApp?'Open this gallery in Chrome or Safari and try again.':'Allow the camera for this page in your browser settings, then try again.'))}
}
async function take(){
 if(busy||!cam)return;if(!$('input').checked){$('label').classList.add('no');say('Please tick the box first.');$('input').focus();return}
 var v=$('video');if(!v.videoWidth)return;busy=true;button('Finding your photos…',null,true);
 var F=[];for(var i=0;i<3;i++){var c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d').drawImage(v,0,0);F.push(c);if(i<2)await new Promise(function(r){setTimeout(r,220)})}
 var s=$('canvas');s.width=F[2].width;s.height=F[2].height;s.getContext('2d').drawImage(F[2],0,0);s.hidden=false;stop();D.classList.add('go');var me=turn,t0=Date.now();say('This takes a few seconds the first time.');
 try{await engine();var sum=null,ok=0;
  for(var f of F){var A=await JPFace.faces(f,{max:1000,min:40,most:4}),a=A[0];if(me!==turn)return;if(!a)continue;
   if(A[1]&&A[1].w*A[1].h>a.w*a.h*.45)throw{see:'Two faces are in the picture. Take it alone.'};
   if(a.w<A.width*.13)throw{see:'Come a little closer to the camera.'};
   ok++;sum=sum?sum.map(function(x,i){return x+a.v[i]}):Array.from(a.v)}
  if(!ok)throw{see:'We could not see a face. Face a light and look straight.'};
  var n=Math.sqrt(sum.reduce(function(t,x){return t+x*x},0)),r=await fetch(FN,{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify({action:'find',g:O.slug,v:sum.map(function(x){return Math.round(x/n*1e5)/1e5})})}),j=await r.json().catch(function(){return{}});
  if(!r.ok)throw{see:j.closed?'This is not open for this gallery right now.':j.error||NET};
  await new Promise(function(y){setTimeout(y,Math.max(0,900-(Date.now()-t0)))});if(me!==turn)return;busy=false;D.classList.remove('go');s.width=s.height=1;
  if(O.found(j.photos||[]))D.close();else{$('#jpf1').hidden=true;$('#jpf2').hidden=false;D.scrollTop=0;$('#jpf2 h2').focus({preventScroll:true})}
 }catch(e){if(me===turn)again(e&&e.see||NET)}
}
document.addEventListener('visibilitychange',function(){if(document.hidden&&cam&&!busy){stop();say('');button('Open the camera',selfie)}});
return{open:function(o){if(D&&D.isConnected)return;O=o;make();selfie()}};
})();
