/* Quick-play copies of gallery videos.
   A finished reel can be 30 Mbps, far too heavy for a phone. After Publish, and when Gallery Manager opens, this makes a
   lighter 1080p copy of each heavy video on this computer and sends it to video.sakkhi.co.in. The original in Drive is never changed. */
(()=>{'use strict';
const HOST='https://video.sakkhi.co.in',HEAVY=8e6,TARGET=5.5e6,ROOM=92e6,LEAST=2.2e6;
const token=()=>String(localStorage.getItem('jp_tok')||'').trim(),phone=/Android|iPhone|iPad|iPod/.test(navigator.userAgent);
let running=false,again=null,pill=null,label='';
function show(t,p){if(!t){if(pill)pill.remove();pill=null;return}
 if(!pill){pill=document.createElement('div');pill.setAttribute('role','status');pill.style.cssText='position:fixed;left:16px;bottom:16px;z-index:60;width:min(320px,calc(100vw - 32px));padding:12px 14px;border:1px solid #ffffff24;border-radius:12px;background:#171513;color:#efe9df;font:13px/1.45 system-ui,sans-serif;box-shadow:0 10px 30px #0007';pill.innerHTML='<b style="display:block;font-weight:500"></b><small style="display:block;color:#b8afa4;overflow-wrap:anywhere"></small><i style="display:block;height:3px;margin-top:9px;border-radius:3px;background:#ffffff1f;overflow:hidden"><u style="display:block;height:100%;width:0;background:#c9a46a"></u></i>';document.body.appendChild(pill)}
 pill.querySelector('b').textContent=t;pill.querySelector('small').textContent=label;pill.querySelector('u').style.width=Math.round((p||0)*100)+'%'}
const used=d=>{const live=new Set((d.clients||[]).flatMap(c=>[...(c.photos||[]),...(c.sets||[]).flatMap(s=>s.photos||[])]));return Object.entries(d.videos||{}).filter(([s])=>live.has(s))};
async function read(url,size){const r=await fetch(url,{cache:'no-store'});if(!r.ok)throw Error('The video could not be read.');const rd=r.body.getReader(),parts=[];let n=0;for(;;){const{done,value}=await rd.read();if(done)break;parts.push(value);n+=value.length;show('Reading the video',n/size*.2)}return new Blob(parts)}
async function convert(blob,seconds){
 const M=await import('/assets/vendor/media/mediabunny.min.mjs'),input=new M.Input({source:new M.BlobSource(blob),formats:M.ALL_FORMATS}),v=await input.getPrimaryVideoTrack();if(!v)throw Error('No picture was found in this video.');
 const secs=seconds||await input.computeDuration(),rate=Math.min(TARGET,ROOM*8/secs);if(rate<LEAST)throw Object.assign(Error('This video is too long for a quick copy.'),{stop:true});
 const w=v.displayWidth,h=v.displayHeight,short=rate<4e6?720:1080,k=Math.min(1,short/Math.min(w,h),short*16/9/Math.max(w,h)),even=n=>Math.max(2,Math.round(n*k/2)*2);
 const output=new M.Output({format:new M.Mp4OutputFormat({fastStart:'in-memory'}),target:new M.BufferTarget()});
 const c=await M.Conversion.init({input,output,showWarnings:false,video:{codec:'avc',width:even(w),height:even(h),fit:'fill',bitrate:Math.round(rate),keyFrameInterval:2,forceTranscode:true}});
 if(!c.isValid)throw Error('This browser cannot convert the video.');if(c.discardedTracks.some(t=>t.track.type==='audio'))throw Error('The sound could not be kept.');
 c.onProgress=p=>show('Making a quick-play copy',.2+p*.65);await c.execute();return new Blob([output.target.buffer],{type:'video/mp4'})}
function send(id,blob){return new Promise((ok,no)=>{const x=new XMLHttpRequest();x.open('PUT',HOST+'/quick/'+encodeURIComponent(id));x.setRequestHeader('Authorization','Bearer '+token());x.setRequestHeader('Content-Type','video/mp4');x.upload.onprogress=e=>e.lengthComputable&&show('Saving the quick-play copy',.85+e.loaded/e.total*.15);x.onload=()=>x.status===200?ok():no(Error('Saving failed ('+x.status+').'));x.onerror=()=>no(Error('The connection dropped.'));x.send(blob)})}
async function one(src,id,d){
 const st=await(await fetch(HOST+'/prepare/'+encodeURIComponent(id),{method:'POST'})).json();if(st.ready!=='full'||!st.size)return;
 if(st.seconds&&st.size*8/st.seconds<=HEAVY)return;if(phone||!('VideoEncoder'in window)||!token())return;
 const key='jp_vq_'+id,tries=+localStorage.getItem(key)||0;if(tries>=2)return;
 label=(d.names||{})[src]||'Video';localStorage.setItem(key,tries+1);
 try{const out=await convert(await read(HOST+'/v/'+encodeURIComponent(id)+'.mp4',st.size),st.seconds);await send(id,out);localStorage.removeItem(key);show('Video is ready to play fast',1);await new Promise(r=>setTimeout(r,2500))}
 catch(e){console.warn('Quick-play copy:',e);if(e.stop)localStorage.setItem(key,2);show('The quick-play copy was not made. The full video still plays.',1);await new Promise(r=>setTimeout(r,4000))}finally{show('')}}
async function run(d){if(!d)return;if(running){again=d;return}running=true;
 try{const work=async()=>{for(const[s,id]of used(d))try{await one(s,id,d)}catch(e){console.warn('Video server:',e)}};if(navigator.locks)await navigator.locks.request('jp-video-copies',{ifAvailable:true},l=>l&&work());else await work()}
 finally{running=false;if(again){const n=again;again=null;run(n)}}}
window.JPVideo={run,convert};
})();
