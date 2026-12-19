/* Culling Master link: a private, temporary channel between your laptop (host) and your phone (remote).
   Nothing is stored in the cloud. Messages (ratings, small previews) travel through Supabase Realtime and are gone when the session ends. */
(function(){
 var DEFAULT={url:'https://kcihpkcpmklzytbsekhy.supabase.co',key:'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtjaWhwa2NwbWtsenl0YnNla2h5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQwNTExMTQsImV4cCI6MjEwOTYyNzExNH0.oX69EkAPERg8MijQi2DTshrzXK3wqByMD8CX-gMQtpU',lib:['https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js','https://unpkg.com/@supabase/supabase-js@2.45.4/dist/umd/supabase.js']};
 var cfg=function(){return Object.assign({},DEFAULT,window.CULL_CFG||{})};
 var libP=null;
 function loadScript(src){return new Promise(function(ok,no){var s=document.createElement('script'),done=false,t=setTimeout(function(){finish(new Error('timeout '+src))},8000);function finish(err){if(done)return;done=true;clearTimeout(t);if(err){s.remove();no(err)}else ok()}s.src=src;s.onload=function(){finish()};s.onerror=function(){finish(new Error('load '+src))};document.head.appendChild(s)})}
 function loadLib(){
  if(window.supabase&&window.supabase.createClient)return Promise.resolve();
  if(libP)return libP;
  var list=[].concat(cfg().lib),i=0;
  libP=new Promise(function(ok,no){(function next(){if(i>=list.length){libP=null;return no(new Error('Could not load the connection library. Check your internet connection.'))}loadScript(list[i++]).then(ok,next)})()});
  return libP;
 }
 function rid(n){var b=new Uint8Array(n);(window.crypto||window.msCrypto).getRandomValues(b);return btoa(String.fromCharCode.apply(null,b)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}

 /* open(token,{onmsg,onstatus}) -> {send(msg),close(),status()} ; messages are plain JSON objects */
 async function open(token,h){
  await loadLib();
  var c=cfg(),sb=window.supabase.createClient(c.url,c.key,{auth:{persistSession:false,autoRefreshToken:false},realtime:{params:{eventsPerSecond:40}}});
  var ch=sb.channel('cull-'+token,{config:{broadcast:{self:false,ack:false}}}),state='connecting',queue=[],timer=0,closed=false;
  function setState(s){if(state===s)return;state=s;if(h.onstatus)h.onstatus(s)}
  ch.on('broadcast',{event:'m'},function(p){if(!closed&&p&&p.payload&&h.onmsg)h.onmsg(p.payload)});
  ch.subscribe(function(st){
   if(st==='SUBSCRIBED')setState('online');
   else if(st==='CLOSED')setState('offline');
   else if(st==='TIMED_OUT'||st==='CHANNEL_ERROR')setState('error');
  });
  /* pace outgoing messages (the server allows a limited number per second) */
  function pump(){
   timer=0;if(closed||!queue.length)return;
   if(state!=='online'){timer=setTimeout(pump,300);return}
   var it=queue.shift();
   ch.send({type:'broadcast',event:'m',payload:it.msg}).then(function(r){it.ok(r)},function(e){it.ok(e)});
   if(queue.length)timer=setTimeout(pump,28);
  }
  function send(msg,urgent){
   return new Promise(function(ok){
    var it={msg:msg,ok:ok};
    if(urgent)queue.unshift(it);else queue.push(it);
    if(!timer)timer=setTimeout(pump,0);
   });
  }
  return{
   send:send,
   status:function(){return state},
   backlog:function(){return queue.length},
   dropQueued:function(fn){queue=queue.filter(function(it){return!fn(it.msg)})},
   close:function(){closed=true;queue=[];clearTimeout(timer);try{sb.removeChannel(ch)}catch(e){}try{sb.realtime.disconnect()}catch(e){}}
  };
 }
 window.CullLink={open:open,rid:rid};
})();