/* Studio publishing. One place that knows where a change has to go:
   words, settings, looks and galleries go to Supabase and are live at once;
   a copy (and the pages WhatsApp reads for link previews) then goes to GitHub in the background. */
window.JPStore=(function(){
 'use strict';
 const FN='https://kcihpkcpmklzytbsekhy.supabase.co/functions/v1/jp-live',BR='main',G='https://api.github.com/repos/jashwanthpm/jp-portfolio';
 const tok=()=>String(localStorage.getItem('jp_tok')||'').trim(),gh=()=>({Authorization:'Bearer '+tok(),Accept:'application/vnd.github+json'}),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),wait=n=>new Promise(r=>setTimeout(r,n));
 const unb64=s=>new TextDecoder().decode(Uint8Array.from(atob(String(s||'').replace(/\s/g,'')),c=>c.charCodeAt(0)));
 const blob64=b=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result.split(',')[1]);r.onerror=no;r.readAsDataURL(b)});
 let rev=0,last=null; /* last: the newest version this tab knows, so publishing does not download it again */
 async function live(q,o){const r=await fetch(FN+q,{cache:'no-store',...o,headers:{'x-gh-token':tok(),...(o&&o.headers)}});const j=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(new Error(j.error||'Supabase said '+r.status),{status:r.status});return j}
 async function git(path,o){const r=await fetch(G+path,{cache:'no-store',...o,headers:{...gh(),...(o&&o.body?{'Content-Type':'application/json'}:{})}});if(!r.ok){let m='';try{m=(await r.json()).message||''}catch(e){}throw Object.assign(new Error(r.status===401?'That token was not accepted.':'GitHub said '+r.status+(m?': '+m:'')+'.'),{status:r.status})}return r.json()}
 async function fromGit(){const j=await git('/contents/content.json?ref='+BR+'&t='+Date.now());const raw=j.content?j.content:(await git('/git/blobs/'+j.sha)).content;return{data:JSON.parse(unb64(raw)),sha:j.sha}}
 /* newest content, from whichever side has it */
 async function known(){if(!last)return null;try{const [h,t]=await Promise.all([live(''),git('/git/trees/'+BR+'?t='+Date.now())]);
   if(h.rev!==last.rev)return null;if(h.synced&&(t.tree.find(x=>x.path==='content.json')||{}).sha!==last.sha)return null;rev=h.rev;return{data:JSON.parse(last.json),sha:last.sha,pending:!h.synced,live:true}}catch(e){return null}}
 async function latest(){const k=await known();if(k)return k;const [g,h]=await Promise.all([fromGit(),live('').catch(()=>null)]);let data=g.data,pending=false;
  if(h){rev=h.rev;if(!h.synced){const f=await live('?full=1');if(f.data){data=f.data;rev=f.rev;pending=!f.synced}}}
  last=h?{rev,sha:g.sha,json:JSON.stringify(data)}:null;return{data,sha:g.sha,pending,live:!!h}}
 async function zip(t){if(!window.CompressionStream)return null;return new Response(new Blob([t]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()}
 async function put(data){const t=JSON.stringify(data),z=await zip(t).catch(()=>null);const r=await live('?base='+rev+(z?'&gz=1':''),{method:'POST',headers:{'Content-Type':'application/json'},body:z||t});rev=r.rev;data._rev=r.rev;last={rev,sha:last?last.sha:'',json:JSON.stringify(data)};return r.rev}
 /* Publish. build(newest) returns the content to save; it runs again if someone else published in between. */
 async function publish(build){
  for(let t=0;;t++){const now=await latest(),data=await build(now.data);
   if(!now.live)return{data,instant:false};
   try{await put(data);return{data,instant:true}}catch(e){if(e.status===409&&t<3)continue;if(e.status===400||e.status===413||e.status===409)throw e;return{data,instant:false}}}}

 /* one GitHub version holding every file */
 async function commit(files,message,step){const ents=Object.entries(files),shas={},tree=[],q=[...ents];let done=0;
  await Promise.all(Array.from({length:4},async()=>{while(q.length){const [p,f]=q.shift();if(f.del){tree.push({path:p,mode:'100644',type:'blob',sha:null})}else{const b=await git('/git/blobs',{method:'POST',body:JSON.stringify(f.text!=null?{content:f.text,encoding:'utf-8'}:{content:f.b64||await blob64(f.blob),encoding:'base64'})});shas[p]=b.sha;tree.push({path:p,mode:'100644',type:'blob',sha:b.sha})}step&&step(++done,ents.length)}}));
  for(let t=0;;t++){try{const head=(await git('/git/ref/heads/'+BR)).object.sha,c=await git('/git/commits/'+head),n=await git('/git/trees',{method:'POST',body:JSON.stringify({base_tree:c.tree.sha,tree})});if(n.sha===c.tree.sha)return{sha:head,shas};
    const k=await git('/git/commits',{method:'POST',body:JSON.stringify({message,tree:n.sha,parents:[head]})});await git('/git/refs/heads/'+BR,{method:'PATCH',body:JSON.stringify({sha:k.sha})});return{sha:k.sha,shas}}
   catch(e){if(t<4&&(e.status===409||e.status===422||e.status>=500)){await wait(700*(t+1));continue}throw e}}}

 /* background copy: only the newest waiting job runs */
 let job=null,busy=null,subs=[],state='idle';
 const tell=(s,x)=>{state=s;subs.forEach(f=>{try{f(s,x)}catch(e){}})};
 async function run(){while(job){const j=job;job=null;tell('copying');let err=null;
   for(let t=0;t<3;t++){try{
     if(j.instant!==false&&(await live('')).rev!==j.data._rev){err=null;break}          /* a newer version was published: its own job copies it */
     const extra=j.files?await j.files(j.data):{};const out=await commit({...extra,'content.json':{text:JSON.stringify(j.data,null,2)}},j.message||'Update site content');
     if(j.instant!==false)await live('?synced=1',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({rev:j.data._rev,sha:out.shas['content.json']})});if(last&&last.rev===j.data._rev){last.sha=out.shas['content.json'];last.json=JSON.stringify(j.data)}err=null;j.done&&j.done(out);break}
    catch(e){err=e;if(job)break;await wait(2500*(t+1))}}
   if(!job)tell(err?'failed':'done',err);if(err&&!job)setTimeout(()=>{if(!job&&!busy&&state==='failed')copy(j)},60000)}
  busy=null}
 function copy(j){job={...j,data:JSON.parse(JSON.stringify(j.data))};if(!busy)busy=run();return busy}
 addEventListener('online',()=>{if(state==='failed')tell('idle')});

 /* two people or two tabs: keep the other side's changes wherever this side changed nothing */
 function mergeClients(mine,base,theirs){const by=l=>new Map((l||[]).map(c=>[c.slug,c])),B=by(base),T=by(theirs),M=by(mine),fix=c=>({...c,photos:c.photos||[],lay:c.lay||{}}),core=c=>{const x={...fix(c)};['ogImg','ogv','ogs','stubSig'].forEach(k=>delete x[k]);return JSON.stringify(x)};
  const out=[];for(const c of mine||[]){const b=B.get(c.slug),t=T.get(c.slug),still=b&&core(c)===core(b);if(still&&!t)continue;out.push(still&&t&&core(t)!==core(b)?fix(t):c)}
  for(const t of theirs||[])if(!B.has(t.slug)&&!M.has(t.slug))out.push(fix(t));return out}
 const MAPS=['dims','focus','hi','names','videos'];
 function merge(mine,base,theirs){const out={...theirs};for(const k of new Set([...Object.keys(mine),...Object.keys(base||{})])){
   if(k==='_rev')continue;const a=mine[k],b=(base||{})[k],t=theirs[k];
   if(base&&same(a,b)&&t!==undefined)continue;
   if(k==='clients'&&base)out[k]=mergeClients(a,b,t);
   else if(MAPS.includes(k)&&a&&t){const o={...t};for(const x in a)if(!b||!same(a[x],b[x]))o[x]=a[x];for(const x in b||{})if(!(x in a))delete o[x];out[k]=o}
   else if(a===undefined)delete out[k];else out[k]=a}
  return out}
 return{latest,publish,put,commit,copy,merge,mergeClients,on:f=>subs.push(f),get state(){return state},get rev(){return rev}}
})();
