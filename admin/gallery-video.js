/* After a publish, GitHub makes a light copy of each new video (scripts/gallery-videos.py). This only shows when they are ready. */
(()=>{'use strict';
const HOST='https://video.sakkhi.co.in';let pill=null,run=0;
function show(t,s,busy){if(!t){if(pill)pill.remove();pill=null;return}
 if(!pill){pill=document.createElement('div');pill.setAttribute('role','status');pill.style.cssText='position:fixed;left:16px;bottom:16px;z-index:60;width:min(330px,calc(100vw - 32px));padding:12px 14px;border:1px solid #ffffff24;border-radius:12px;background:#1e2022;color:#eceded;font:13px/1.45 system-ui,sans-serif;box-shadow:0 10px 30px #0007';pill.innerHTML='<b style="display:block;font-weight:500"></b><small style="display:block;color:#a3a6a9"></small>';document.body.appendChild(pill)}
 pill.querySelector('b').textContent=t;pill.querySelector('small').textContent=s||'';pill.style.borderColor=busy?'#ffffff24':'#c9a46a'}
const used=d=>{const live=new Set((d.clients||[]).flatMap(c=>[...(c.photos||[]),...(c.sets||[]).flatMap(s=>s.photos||[])]));return Object.entries(d.videos||{}).filter(([s])=>live.has(s)).map(x=>x[1])};
const waiting=async ids=>(await Promise.all(ids.map(id=>fetch(HOST+'/status/'+encodeURIComponent(id),{cache:'no-store'}).then(r=>r.json()).then(j=>j.video&&j.clip?null:id).catch(()=>null)))).filter(Boolean);
async function watch(d){const me=++run;let left=await waiting(used(d||{}));if(!left.length||me!==run)return;const n=left.length;
 for(let i=0;i<90&&left.length;i++){show(n===1?'Getting your video ready':'Getting '+n+' videos ready','This takes about 2 to 5 minutes. You can keep working or close this page.',true);await new Promise(r=>setTimeout(r,10000));if(me!==run)return;left=await waiting(left)}
 if(left.length)show('A video is taking longer than usual','It still plays from Google Drive, but slowly. Check that its Drive sharing is “Anyone with the link”.');else show(n===1?'Your video is ready':'Your videos are ready','You can send the gallery link now.');
 setTimeout(()=>me===run&&show(''),9000)}
window.JPVideo={run:watch};
})();
