/* Payments & earnings: what came in, what is still to come, what was spent and what is left.
   Payments themselves stay inside each saved quotation; payment dates and expenses live in the jp-money function. */
(function(){
'use strict';
const $=id=>document.getElementById(id),num=v=>Number(v)||0,out=$('out');
const esc=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
const inr=n=>(n<0?'−':'')+'₹'+Math.abs(Math.round(n)).toLocaleString('en-IN');
const short=n=>n>=1e5?(n/1e5).toFixed(2).replace(/\.?0+$/,'')+'L':n>=1e3?Math.round(n/1e3)+'k':n?String(Math.round(n)):'';
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const at=d=>new Date(d+'T00:00:00'),today=()=>iso(new Date());
const fmt=(d,o)=>{const x=at(d);return isNaN(x)?'':x.toLocaleDateString('en-IN',o)};
const nice=d=>fmt(d,{day:'numeric',month:'short',year:'numeric'}),day=d=>fmt(d,{day:'numeric',month:'long',...(String(d).slice(0,4)===today().slice(0,4)||at(d)-Date.now()<300*864e5&&at(d)>Date.now()?{}:{year:'numeric'})});
const month=k=>fmt(k+'-01',{month:'long',year:'numeric'});
const add=(list,f)=>list.reduce((n,x)=>n+num(f(x)),0);
const RO=!!(window.JPTEAM&&!JPTEAM.edit('payments')); /* a team member who may look but not change */
const KINDS=[['team','Team','Second shooters and team'],['album','Album','Albums and prints'],['travel','Travel','Travel'],['gear','Gear','Gear'],['software','Software','Software'],['other','Other','Other']];
const kindName=(k,i)=>(KINDS.find(x=>x[0]===k)||KINDS[5])[i||1];

let quotes=[],enqs=[],plans={},spent=[],moneyErr='',JOBS=[],ALL=[],LOOSE=[];
let filter='booked',find='',sort='new',when='m0',only='',year='';

/* ---------- saved data ---------- */
const FN='https://kcihpkcpmklzytbsekhy.supabase.co/functions/v1/jp-money';
async function money(body){
 const r=await fetch(FN,{method:body?'POST':'GET',cache:'no-store',headers:{'x-gh-token':String(localStorage.getItem('jp_tok')||'').trim(),...(body?{'Content-Type':'application/json'}:{})},body:body&&JSON.stringify(body)});
 const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||'Could not reach the server. Check your internet and try again.');return j;
}
async function load(){
 try{
  const [q,e,m]=await Promise.all([ENQDB.quoteList(),ENQDB.rest('GET',''),money().catch(x=>({err:x.message}))]);
  quotes=(q||[]).filter(r=>r.payload&&r.payload.f&&Array.isArray(r.payload.items));enqs=e||[];
  moneyErr=m.err||'';plans=m.plans||{};spent=m.expenses||[];route();
 }catch(x){out.innerHTML='<p class="empty"></p>';out.firstChild.textContent=x.message||'Could not load. Check your internet and reload.'}
}

/* ---------- bookings ---------- */
function total(s){const sub=(s.items||[]).reduce((n,x)=>n+num(x[2])*num(x[3]),0),base=sub-Math.min(num(s.f.ds),sub);return Math.round(base+base*num(s.f.g)/100)}
/* quote numbers can repeat, so the saved enquiry id wins */
const linked=r=>{const s=r.payload;return s.enqId?enqs.find(e=>String(e.id)===String(s.enqId)):enqs.find(e=>s.f.n&&String(e.quote_ref||'').split(' ')[0]===s.f.n)};
function eventDay(s,e){if(e&&/^\d{4}-\d\d-\d\d/.test(e.event_date||''))return e.event_date.slice(0,10);const t=String(s.f.e||'').trim();if(/^\d{4}-\d\d-\d\d$/.test(t))return t;if(!/\b20\d\d\b/.test(t))return'';const d=new Date(t);return isNaN(d)?'':iso(d)}
function info(r){
 const s=r.payload,list=s.pays||[],paid=add(list,p=>p.a),t=total(s),e=linked(r);
 return{r,id:String(r.id),list,paid,t,due:Math.max(0,t-paid),e,name:r.client_name||s.f.c||'(no name)',shoot:s.f.t||(e&&e.occasion)||'Photography',event:eventDay(s,e),
  date:String(s.f.d||r.created_at||'').slice(0,10),gone:!!s.enqId&&!e&&enqs.length>0,booked:paid>0||!!(e&&e.status==='booked')};
}
/* The agreed payments. Until dates are set by hand they follow the terms on every quotation:
   the advance confirms the booking, the balance is due by the shoot date. */
function plan(j){
 let st=plans[j.id],own=!!st;
 if(own)st=st.map(x=>({...x}));
 else{
  const pct=Math.min(100,Math.max(0,num(j.r.payload.f.a))),adv=j.list.length?Math.min(j.t,num(j.list[0].a)):Math.round(j.t*pct/100);
  st=[];if(adv>0&&adv<j.t)st.push({n:'Advance',a:adv,d:j.list.length?j.list[0].d:j.date});
  st.push({n:st.length?'Balance':'Full payment',a:j.t-(st.length?adv:0),d:j.event});
 }
 /* the quotation can change after the plan was made: the last payment takes the difference */
 let diff=j.t-add(st,x=>x.a);for(let i=st.length-1;i>=0&&diff;i--){const v=Math.max(0,st[i].a+diff);diff-=v-st[i].a;st[i].a=v}
 let cover=j.paid;st.forEach(x=>{const got=Math.min(cover,x.a);cover-=got;x.left=Math.round(x.a-got)});
 return{own,st:st.filter(x=>x.a>0)};
}
const daysTo=d=>Math.round((at(d)-at(today()))/864e5);
function state(x){
 if(!x.left)return['Paid','t-ok'];if(!x.d)return['No date yet',''];const n=daysTo(x.d);
 return n<0?[(-n)+(n===-1?' day late':' days late'),'t-late']:n===0?['Due today','t-soon']:n===1?['Due tomorrow','t-soon']:n<=7?['Due in '+n+' days','t-soon']:['Due '+day(x.d),''];
}
function build(){
 ALL=quotes.map(info).sort((a,b)=>b.date.localeCompare(a.date)||String(b.r.quote_no).localeCompare(String(a.r.quote_no)));
 /* several quotations can belong to one booked enquiry: only one of them is the booking */
 const taken=new Set(ALL.filter(j=>j.e&&j.paid).map(j=>j.e.id)),ref=j=>String(j.e.quote_ref||'').split(' ')[0]===j.r.quote_no?0:1;
 [...ALL].sort((a,b)=>(a.e&&b.e?ref(a)-ref(b):0)).forEach(j=>{if(j.paid||!j.booked)return;if(taken.has(j.e.id))j.booked=false;else taken.add(j.e.id)});
 JOBS=ALL.filter(j=>j.booked);LOOSE=enqs.filter(e=>e.status==='booked'&&!JOBS.some(j=>j.e&&j.e.id===e.id));
}
const pays=()=>JOBS.flatMap(j=>j.list.map(p=>({...p,a:num(p.a),d:String(p.d||''),j})));
const dues=()=>JOBS.flatMap(j=>plan(j).st.filter(x=>x.left>0).map(x=>({...x,j}))).sort((a,b)=>(a.d||'9').localeCompare(b.d||'9'));
const job=id=>ALL.find(j=>j.id===String(id));

/* ---------- messages ---------- */
const phone=j=>{const n=String(j.r.payload.f.ph||(j.e&&j.e.phone)||'').replace(/\D/g,'').replace(/^0+/,'');return n.length===10?'91'+n:n};
const wa=(j,t)=>'https://wa.me/'+phone(j)+'?text='+encodeURIComponent(t),first=j=>j.name.trim().split(/\s+/)[0],what=j=>/photo|shoot|film|video/i.test(j.shoot)?j.shoot.toLowerCase():j.shoot.toLowerCase()+' photography';
function remindLink(j,a,d){return wa(j,'Hi '+first(j)+', a gentle reminder: '+inr(a)+(d&&daysTo(d)>=0?' is due on '+day(d):' is pending')+' for your '+what(j)+'.\n\nYou can pay here: '+location.origin+'/pay?a='+Math.round(a)+'&n='+encodeURIComponent(j.r.quote_no||'')+'\n\nThank you!\nJashwanth JP')}
function receiptLink(j,p){return wa(j,'Hi '+first(j)+', received with thanks.\n\nAmount: '+inr(p.a)+'\nDate: '+nice(p.d)+'\nPaid by: '+(p.m||'UPI')+'\nFor: '+j.shoot+' ('+(j.r.quote_no||'')+')\n\nTotal: '+inr(j.t)+'\nReceived so far: '+inr(j.paid)+'\nBalance: '+(j.due?inr(j.due):'Nothing, fully paid')+'\n\nThank you!\nJashwanth JP')}

/* ---------- pieces ---------- */
const kpi=(l,v,n,c)=>`<div><small>${l}</small><b${c?` class="${c}"`:''}>${v}</b>${n?`<small>${n}</small>`:''}</div>`;
const bars=(rows,c)=>{const mx=Math.max(1,...rows.map(r=>r[1]));return rows.map(([n,v,col])=>`<div class="br"><div><span>${esc(n)}</span><b>${inr(v)}</b></div><i style="--w:${Math.max(1,v/mx*100)}%;--c:${col||c||'var(--a)'}"></i></div>`).join('')};
function dueRow(x,full){const [t,c]=state(x);
 return`<div class="r due"><button type="button" class="who" data-go="c/${esc(x.j.id)}"><b>${esc(x.j.name)}</b><small>${esc(x.j.shoot+', '+x.n.charAt(0).toLowerCase()+x.n.slice(1))}</small></button><span class="wh ${c}">${t}</span><span class="serif">${inr(x.left)}</span><span class="do"><a class="btn" target="_blank" rel="noopener" href="${esc(remindLink(x.j,x.left,x.d))}">Remind</a>${full&&!RO?`<button type="button" class="btn" data-pay="${esc(x.j.id)}" data-a="${x.left}">Mark paid</button>`:''}</span></div>`}
const note=()=>moneyErr?`<p class="empty">Expenses and payment dates could not load. ${esc(moneyErr)} <button type="button" class="btn" data-reload>Try again</button></p>`:'';

/* ---------- financial year ---------- */
const fyOf=d=>{const y=+d.slice(0,4);return+d.slice(5,7)>=4?y:y-1},fyName=y=>'April '+y+' to March '+(y+1);
const inFy=(d,y)=>/^\d{4}-\d\d/.test(d)&&fyOf(d)===y;
function fyMonths(y){const now=today().slice(0,7),l=[];for(let i=0;i<12;i++){const k=iso(new Date(y,3+i,1)).slice(0,7);if(k<=now)l.push(k)}return l}
function chart(y){
 const P=pays(),M=fyMonths(y).map(k=>({k,a:add(P.filter(p=>p.d.startsWith(k)),p=>p.a),b:add(spent.filter(x=>x.spent_on.startsWith(k)),x=>x.amount)})),mx=Math.max(1,...M.map(m=>Math.max(m.a,m.b)));
 return`<div class="chart" role="img" aria-label="Received and spent each month">${M.map(m=>`<div title="${esc(month(m.k))}: received ${inr(m.a)}, spent ${inr(m.b)}"><b>${short(m.a)}</b><span class="bars"><i style="height:${Math.round(m.a/mx*98)}px"></i><i style="height:${Math.round(m.b/mx*98)}px"></i></span><small>${fmt(m.k+'-01',{month:'short'})}</small></div>`).join('')}</div>`;
}

/* ---------- screens ---------- */
function home(){
 const k=today().slice(0,7),pk=iso(new Date(new Date().getFullYear(),new Date().getMonth()-1,1)).slice(0,7),P=pays(),name=fmt(k+'-01',{month:'long'});
 const got=add(P.filter(p=>p.d.startsWith(k)),p=>p.a),was=add(P.filter(p=>p.d.startsWith(pk)),p=>p.a),sp=add(spent.filter(x=>x.spent_on.startsWith(k)),x=>x.amount);
 const D=dues(),late=add(D.filter(x=>x.d&&daysTo(x.d)<0),x=>x.left),nodate=add(D.filter(x=>!x.d),x=>x.left),by={};
 D.filter(x=>x.d&&daysTo(x.d)>=0).forEach(x=>{const m=x.d.slice(0,7);by[m]=(by[m]||0)+x.left});
 const come=[...(late?[['Late',late,'var(--bad)']]:[]),...Object.keys(by).sort().slice(0,5).map(m=>[month(m),by[m]]),...(nodate?[['No date yet',nodate,'#73685c']]:[])];
 return note()+`<section class="box sum">${kpi('Received in '+name,inr(got),was?got===was?'Same as last month':inr(Math.abs(got-was))+(got>was?' more':' less')+' than last month':'')}${kpi('Spent in '+name,inr(sp),sp?'':'Nothing added yet')}${kpi('You kept',inr(got-sp),'Received minus spent',got-sp>0?'t-ok':'')}${kpi('Still to collect',inr(add(D,x=>x.left)),late?inr(late)+' of it is late':D.length?'Nothing is late':'All clear')}</section>
 <div class="cols"><section class="box"><div class="bh"><h2>Collect next</h2>${D.length>4?'<button type="button" class="tx" data-go="collect">See all</button>':''}</div>${D.slice(0,4).map(x=>dueRow(x)).join('')||'<p class="none">Nothing to collect right now.</p>'}</section>
 <section class="box"><div class="bh"><h2>Money coming in</h2></div><div class="pad">${come.length?bars(come):'<p class="m">Payments still to come from booked clients will show here.</p>'}</div></section></div>
 <section class="box"><div class="bh"><h2>${fyName(fyOf(today()))}</h2><span class="key"><span><i></i>Received</span><span class="o"><i></i>Spent</span></span></div>${chart(fyOf(today()))}</section>`;
}
function collect(){
 const D=dues(),G=[['Late',D.filter(x=>x.d&&daysTo(x.d)<0),1],['In the next 7 days',D.filter(x=>x.d&&daysTo(x.d)>=0&&daysTo(x.d)<=7)],['Later',D.filter(x=>x.d&&daysTo(x.d)>7)],['No date yet',D.filter(x=>!x.d)]].filter(g=>g[1].length);
 return note()+(G.map(([t,l,b])=>`<section class="box${b?' late':''}"><div class="bh"><h2>${t}</h2><span>${inr(add(l,x=>x.left))}</span></div>${l.map(x=>dueRow(x,1)).join('')}</section>`).join('')||'<p class="empty">Nothing to collect. Everyone has paid.</p>');
}
function clientRow(j){
 const nx=plan(j).st.find(x=>x.left>0),[t,c]=!j.booked?[(j.r.status==='draft'?'Draft ':'Sent ')+day(j.date),'']:!j.t?['No amount','']:nx?state(nx):['Fully paid','t-ok'];
 return`<div class="r solo"><button type="button" class="who" data-go="c/${esc(j.id)}"><b>${esc(j.name)}</b><small>${esc([j.shoot,j.event?day(j.event):'',j.r.quote_no].filter(Boolean).join(', '))}</small></button>${j.booked&&j.t?`<span class="prog lg" title="${inr(j.paid)} of ${inr(j.t)} received"><i style="width:${Math.min(100,j.paid/j.t*100)}%"></i></span>`:''}<span class="wh ${c}">${t}</span><span class="serif">${inr(j.booked&&j.due?j.due:j.t)}</span></div>`;
}
function clients(){
 /* what was sent: no drafts, and nothing whose enquiry has since been deleted */
 const sent=ALL.filter(j=>j.booked||(j.r.status!=='draft'&&!j.gone)),sets={booked:JOBS,due:JOBS.filter(j=>j.due>0),done:JOBS.filter(j=>j.t&&!j.due),quoted:sent.filter(j=>!j.booked),all:sent};
 const hit=t=>t.toLowerCase().includes(find.toLowerCase()),late=j=>{const x=plan(j).st.find(y=>y.left>0);return x&&x.d||'9'};
 const L=sets[filter].filter(j=>hit(j.name+' '+j.r.quote_no+' '+j.shoot)).sort((a,b)=>sort==='due'?b.due-a.due:sort==='next'?late(a).localeCompare(late(b)):sort==='name'?a.name.localeCompare(b.name):sort==='event'?(b.event||'').localeCompare(a.event||''):b.date.localeCompare(a.date));
 const X=['booked','all'].includes(filter)?LOOSE.filter(e=>hit(e.name||'')):[];
 let last,h='';L.forEach(j=>{const k=sort==='new'?j.date.slice(0,7):sort==='event'?(j.event||'').slice(0,7):'';if(k!==last){if(last!==undefined)h+='</section>';if(sort==='new'||sort==='event')h+=`<h2 class="month">${k?month(k):'No date'}</h2>`;h+='<section class="box ls">';last=k}h+=clientRow(j)});if(L.length)h+='</section>';
 if(X.length)h+=`<h2 class="month">Booked without a quotation</h2><section class="box ls">${X.map(e=>`<div class="r"><span class="who"><b>${esc(e.name)}</b><small>Create a quotation to record payments</small></span><a class="btn" href="/admin/quote.html">Create quotation</a></div>`).join('')}</section>`;
 return`<div class="bar"><input id="q" type="search" placeholder="Search name or quote number" aria-label="Search clients" value="${esc(find)}"><select id="srt" aria-label="Sort">${[['new','Newest first'],['next','Payment date'],['event','Shoot date'],['due','Highest balance'],['name','Name A to Z']].map(([v,l])=>`<option value="${v}"${sort===v?' selected':''}>${l}</option>`).join('')}</select></div>
 <div class="chips">${[['booked','Booked'],['due','Balance pending'],['done','Fully paid'],['quoted','Not booked yet'],['all','All']].map(([k,l])=>`<button type="button" class="chip${filter===k?' on':''}" data-f="${k}">${l}<span>${sets[k].length+(k==='booked'||k==='all'?LOOSE.length:0)}</span></button>`).join('')}</div>${h||'<p class="empty">No one here.</p>'}`;
}
function client(id){
 const j=job(id);if(!j)return'<p class="empty">That client is no longer in the list. <button type="button" class="btn" data-go="clients">All clients</button></p>';
 const P=plan(j),C=spent.filter(x=>x.quote_id===j.id),cost=add(C,x=>x.amount),nx=P.st.find(x=>x.left>0),l=[...j.list].map((p,i)=>({...p,i})).reverse();
 return`<div class="ch"><button type="button" class="back" data-back aria-label="Back">‹</button><div><h1>${esc(j.name)}</h1><p class="m">${esc([j.shoot,j.event?day(j.event):'',j.r.quote_no].filter(Boolean).join(', '))}</p></div>${phone(j)?`<a class="btn" target="_blank" rel="noopener" href="https://wa.me/${phone(j)}">WhatsApp</a>`:''}</div>
 <section class="box"><div class="tot"><div><span class="m">Total</span><b>${inr(j.t)}</b></div><div><span class="m">Received</span><b>${inr(j.paid)}</b></div><div><span class="m">Balance</span><b class="${j.due?'t-soon':'t-ok'}">${j.due?inr(j.due):'Fully paid'}</b></div></div><div class="pad"><div class="prog"><i style="width:${j.t?Math.min(100,j.paid/j.t*100):0}%"></i></div></div></section>
 <div class="cols"><div style="display:grid;gap:12px;min-width:0"><section class="box"><div class="bh"><h2>Payment plan</h2>${RO||moneyErr||!j.t?'':`<button type="button" class="btn" data-plan="${esc(j.id)}">Change</button>`}</div>${j.t?P.st.map(x=>{const [t,c]=state(x);return`<div class="r solo"><span class="who"><b>${esc(x.n)}</b><small>${x.d?day(x.d):'No date'}${x.left&&x.left<x.a?', '+inr(x.left)+' left':''}</small></span><span class="wh ${c}">${t}</span><span class="serif">${inr(x.a)}</span></div>`}).join(''):'<p class="none">This quotation has no amount yet.</p>'}
 ${P.own||!j.due?'':'<p class="none">These follow your quotation terms: advance first, balance by the shoot date.</p>'}
 ${j.due&&nx?`<div class="r"><span class="do">${RO?'':`<button type="button" class="btn gold" data-pay="${esc(j.id)}" data-a="${nx.left}">Record payment</button>`}<a class="btn" target="_blank" rel="noopener" href="${esc(remindLink(j,nx.left,nx.d))}">Remind</a></span></div>`:''}</section>
 <section class="box"><div class="bh"><h2>Received</h2>${j.list.length&&!RO?`<button type="button" class="tx" data-pay="${esc(j.id)}">Edit</button>`:''}</div>${l.map(p=>`<div class="r"><span class="who"><b>${inr(p.a)}</b><small>${esc([p.n,nice(p.d),p.m].filter(Boolean).join(', '))}</small></span><a class="btn" target="_blank" rel="noopener" href="${esc(receiptLink(j,p))}">Send receipt</a></div>`).join('')||'<p class="none">Nothing received yet.</p>'}</section></div>
 <section class="box"><div class="bh"><h2>Costs for this job</h2>${RO||moneyErr?'':`<button type="button" class="btn" data-cost="${esc(j.id)}">Add cost</button>`}</div>${C.map(x=>`<${RO?'div':'button type="button"'} class="r" style="width:100%;${RO?'':'border-width:1px 0 0;background:none'}"${RO?'':` data-x="${esc(x.id)}"`}><span class="who"><b>${esc(x.what)}</b><small>${kindName(x.kind)}, ${day(x.spent_on)}</small></span><span>${inr(x.amount)}</span></${RO?'div':'button'}>`).join('')||'<p class="none">Add the second shooter, album or travel to see what you really keep.</p>'}
 ${j.t?`<div class="keep" style="margin-top:12px"><span>${j.due?'You keep when fully paid':'You keep'}</span><b class="${j.t-cost>=0?'t-ok':'t-late'}">${inr(j.t-cost)}</b></div>`:''}</section></div>`;
}
function expenses(){
 const k=today().slice(0,7),pk=iso(new Date(new Date().getFullYear(),new Date().getMonth()-1,1)).slice(0,7),fy=fyOf(today());
 const W=[['m0',fmt(k+'-01',{month:'long'}),x=>x.spent_on.startsWith(k)],['m1',fmt(pk+'-01',{month:'long'}),x=>x.spent_on.startsWith(pk)],['fy','This year',x=>inFy(x.spent_on,fy)],['all','All',()=>true]];
 const L=spent.filter(W.find(w=>w[0]===when)[2]).filter(x=>!only||(only==='jobs')===!!x.quote_id),tag=RO?'div':'button';
 return note()+`<div class="chips">${W.map(([v,l])=>`<button type="button" class="chip${when===v?' on':''}" data-when="${v}">${esc(l)}</button>`).join('')}<button type="button" class="chip${only==='jobs'?' on':''}" data-only="jobs">Client jobs</button><button type="button" class="chip${only==='studio'?' on':''}" data-only="studio">Studio</button></div>
 ${L.length?`<section class="box" style="overflow:hidden"><div class="xr hd"><span>Date</span><span>What for</span><span>Type</span><span>Client</span><span class="a">Amount</span></div>${L.map(x=>`<${tag} class="xr"${RO?'':` type="button" data-x="${esc(x.id)}"`}><span class="d">${fmt(x.spent_on,{day:'numeric',month:'short'})}</span><b>${esc(x.what)}</b><span class="k">${kindName(x.kind)}</span><span class="c">${esc(x.quote_id?(job(x.quote_id)||{}).name||x.client_name||'Client':'Studio')}</span><span class="a">${inr(x.amount)}</span></${tag}>`).join('')}<div class="xr"><span class="d lg"></span><b>Total</b><span class="k"></span><span class="c lg"></span><span class="a t-soon">${inr(add(L,x=>x.amount))}</span></div></section>`:moneyErr?'':'<p class="empty">No expenses here yet. Add what you spend on second shooters, albums, travel, gear and software.</p>'}`;
}
const shootKind=t=>/collab|brand/i.test(t)?'Collabs and brands':/pre.?wed|couple|save the date/i.test(t)?'Pre-weddings':/engage|roka|ring/i.test(t)?'Engagements':/haldi|mehendi|sangeet|reception|wedding|muhurth/i.test(t)?'Weddings':/portrait|maternity|baby|birthday|family/i.test(t)?'Portraits and family':'Other shoots';
function report(){
 const P=pays(),years=[...new Set([fyOf(today()),...P.filter(p=>p.d).map(p=>fyOf(p.d)),...spent.map(x=>fyOf(x.spent_on))])].sort((a,b)=>b-a);if(!years.includes(+year))year=years[0];
 const p=P.filter(x=>inFy(x.d,+year)),x=spent.filter(y=>inFy(y.spent_on,+year)),got=add(p,y=>y.a),sp=add(x,y=>y.amount),grp=(l,f,v)=>{const o={};l.forEach(y=>{const k=f(y);o[k]=(o[k]||0)+num(v(y))});return Object.entries(o).sort((a,b)=>b[1]-a[1])};
 const best=grp(p,y=>y.d.slice(0,7),y=>y.a)[0];
 return note()+`<div class="chips">${years.map(y=>`<button type="button" class="chip${+year===y?' on':''}" data-year="${y}">${fyName(y)}</button>`).join('')}<button type="button" class="btn" data-csv>Download<span class="lg">&nbsp;for your accountant</span></button></div>
 <section class="box sum">${kpi('Received',inr(got),new Set(p.map(y=>y.j.id)).size+' clients')}${kpi('Spent',inr(sp),'')}${kpi('You kept',inr(got-sp),got?Math.round((got-sp)/got*100)+'% of what came in':'',got-sp>0?'t-ok':'')}${kpi('Best month',best?fmt(best[0]+'-01',{month:'long'}):'None yet',best?inr(best[1]):'')}</section>
 <section class="box"><div class="bh"><h2>Month by month</h2><span class="key"><span><i></i>Received</span><span class="o"><i></i>Spent</span></span></div>${chart(+year)}</section>
 <div class="cols even"><section class="box"><div class="bh"><h2>Where the money came from</h2></div><div class="pad">${got?bars(grp(p,y=>shootKind(y.j.shoot),y=>y.a)):'<p class="m">No payments in this year yet.</p>'}</div></section><section class="box"><div class="bh"><h2>Where it went</h2></div><div class="pad">${sp?bars(grp(x,y=>kindName(y.kind,2),y=>y.amount),'#8a7d6e'):'<p class="m">No expenses in this year yet.</p>'}</div></section></div>`;
}
function csv(){
 const q=v=>{let s=String(v??'');if(/^[=+\-@\t]/.test(s)&&isNaN(s))s="'"+s;return'"'+s.replace(/"/g,'""')+'"'};
 const rows=[...pays().filter(p=>inFy(p.d,+year)).map(p=>[p.d,'Received',p.j.name,p.j.shoot+(p.n?', '+p.n:''),p.j.r.quote_no,p.m,p.a,'']),...spent.filter(x=>inFy(x.spent_on,+year)).map(x=>[x.spent_on,'Spent',x.quote_id?(job(x.quote_id)||{}).name||x.client_name:'Studio',x.what,'',kindName(x.kind,2),'',num(x.amount)])].sort((a,b)=>a[0].localeCompare(b[0]));
 if(!rows.length)return toast('Nothing in this year yet');
 const s=i=>add(rows,r=>r[i]);rows.push(['','Total','','','','',s(6),s(7)]);
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+[['Date','Type','Client','Details','Quotation','Paid by / kind','Received','Spent'],...rows].map(r=>r.map(q).join(',')).join('\r\n')],{type:'text/csv'}));a.download='payments-'+year+'-'+String(+year+1).slice(2)+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5e3);
}

/* ---------- moving around: the address keeps the screen, so Back works ---------- */
const TABS={home,collect,clients,spent:expenses,report};
let here='';
function route(keep){
 let h='';try{h=decodeURIComponent(location.hash.slice(1))}catch(e){}
 const c=/^c\/(.+)$/.exec(h),t=c?'clients':TABS[h]?h:'home';
 build();out.innerHTML=c?client(c[1]):TABS[t]();if(!keep&&h!==here)scrollTo(0,0);here=h;
 document.querySelectorAll('#tabs [data-tab]').forEach(b=>{const on=b.dataset.tab===t;b.classList.toggle('on',on);if(on)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
 $('add').hidden=RO||!ALL.length;$('addx').hidden=RO||!!moneyErr;
}
function go(h){if(location.hash.slice(1)===h)route();else location.hash=h}
let moved=0;addEventListener('hashchange',()=>{moved++;route()});
let tt;function toast(t){const e=$('toast');e.textContent=t;e.hidden=false;clearTimeout(tt);tt=setTimeout(()=>e.hidden=true,2600)}

/* ---------- record a payment ---------- */
/* Keep this device's quotation copy in step, so it never overwrites a payment. */
function mirror(id,s){
 try{
  const lib=JSON.parse(localStorage.getItem('q_lib'))||[],x=lib.find(y=>String(y.id)===String(id));
  if(x){x.st.pays=s.pays;x.st.payAt=s.payAt;localStorage.setItem('q_lib',JSON.stringify(lib))}
  const c=JSON.parse(localStorage.getItem('q_cur'));
  if(c&&String(c.id)===String(id)){c.pays=s.pays;c.payAt=s.payAt;localStorage.setItem('q_cur',JSON.stringify(c))}
 }catch(e){}
}
async function save(r,list){
 /* re-read first so edits made elsewhere are kept */
 const fresh=(await ENQDB.quoteList()).find(q=>String(q.id)===String(r.id))||r,now=Date.now(),s={...fresh.payload,pays:list,payAt:now,updatedAt:new Date(now).toISOString()},more=list.length>(r.payload.pays||[]).length;
 await ENQDB.quoteSave({id:r.id,client_name:fresh.client_name||'',quote_no:fresh.quote_no||'',status:fresh.status,payload:s});
 r.payload=s;mirror(r.id,s);const e=linked(r);
 if(e&&list.length&&e.status!=='booked'){try{await ENQDB.rest('PATCH','?id=eq.'+encodeURIComponent(e.id),{status:'booked'});e.status='booked'}catch(x){}}
 if(more){PaySheet.close();go('c/'+r.id);toast('Payment saved. You can send the receipt.')}else{route(1);pay(r.id)}
}
function pay(id,amount){const j=job(id);if(!j)return;PaySheet.open({name:j.name,sub:j.shoot+' · '+(j.r.quote_no||''),total:j.t,list:j.list,amount:amount||0,onSave:l=>save(j.r,l)})}
function pick(){
 const d=PaySheet.shell('Who paid you?','Choose a client','<input class="find" type="search" placeholder="Search name or quote number" aria-label="Search clients"><div id="pl"></div>'),f=d.querySelector('.find');
 const list=()=>{const v=f.value.toLowerCase();d.querySelector('#pl').innerHTML=ALL.filter(j=>(j.name+' '+j.r.quote_no).toLowerCase().includes(v)).sort((a,b)=>(b.booked&&b.due>0)-(a.booked&&a.due>0)||b.booked-a.booked).map(j=>`<button type="button" class="p-who" data-pay="${esc(j.id)}"><span>${esc(j.name)}<small>${esc(j.r.quote_no)} · ${j.paid?'Paid '+inr(j.paid):'Nothing paid yet'}</small></span><b>${inr(j.t)}</b></button>`).join('')||'<p class="sub" style="padding:16px 0">No one matches.</p>'};
 f.oninput=list;list();
}

/* ---------- small pop-up ---------- */
const dlg=$('dlg');let down=null;
dlg.addEventListener('pointerdown',e=>{down=e.target});
dlg.addEventListener('click',e=>{if(e.target.closest('[data-close]'))return dlg.close();const r=dlg.getBoundingClientRect();if(e.target===dlg&&down===dlg&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))dlg.close()});
function form(title,body,label,extra,onSave){
 dlg.innerHTML=`<button type="button" class="x" data-close aria-label="Close">×</button><form novalidate><h3>${title}</h3>${body}<p class="err" role="alert"></p><div class="foot">${extra||''}<button type="submit" class="btn gold">${label}</button></div></form>`;
 const f=dlg.querySelector('form');f.onsubmit=async e=>{e.preventDefault();const b=f.querySelector('[type=submit]');b.disabled=true;f.querySelector('.err').textContent='';try{const m=await onSave(f);dlg.close();route(1);toast(m)}catch(x){f.querySelector('.err').textContent=x.message;b.disabled=false}};
 if(!dlg.open)dlg.showModal();dlg.scrollTop=0;return f;
}
const amt=v=>num(String(v).replace(/[^\d.]/g,''));
const live=i=>{i.inputMode='numeric';i.oninput=()=>{const n=Math.round(amt(i.value));i.value=n?n.toLocaleString('en-IN'):'';i.dispatchEvent(new Event('typed',{bubbles:true}))}};
function expense(x,forJob){
 x=x||{what:'',kind:forJob?'team':'other',amount:0,spent_on:today(),quote_id:forJob||''};
 const jobs=[...JOBS].sort((a,b)=>(b.event||b.date).localeCompare(a.event||a.date)),gone=x.quote_id&&!jobs.some(j=>j.id===x.quote_id);
 const f=form(x.id?'Edit expense':'Add expense',`<label for="xa">Amount</label><input class="in" id="xa" placeholder="₹" autocomplete="off" value="${x.amount?Math.round(x.amount).toLocaleString('en-IN'):''}"><label for="xw">What for</label><input class="in" id="xw" maxlength="120" autocomplete="off" placeholder="For example, second shooter" value="${esc(x.what)}"><span class="l">Type</span><div class="kinds">${KINDS.map(([k,n])=>`<button type="button" data-k="${k}" aria-pressed="${k===x.kind}">${n}</button>`).join('')}</div><label for="xc">Client</label><select class="in" id="xc"><option value="">Studio, not for one client</option>${gone?`<option value="${esc(x.quote_id)}" selected>${esc(x.client_name||'Client')}</option>`:''}${jobs.map(j=>`<option value="${esc(j.id)}"${j.id===x.quote_id?' selected':''}>${esc(j.name+' · '+j.shoot)}</option>`).join('')}</select><label for="xd">Date</label><input class="in" id="xd" type="date" value="${esc(x.spent_on)}">`,x.id?'Save':'Save expense',x.id?'<button type="button" class="btn red" id="xdel">Delete</button>':'',async f=>{
  const id=$('xc').value,j=job(id),a=amt($('xa').value);if(!a)throw new Error('Enter the amount.');if(!$('xw').value.trim())throw new Error('Write what it was for.');
  const r=(await money({action:'expense',id:x.id,amount:a,what:$('xw').value,kind:f.querySelector('.kinds [aria-pressed=true]').dataset.k,quote_id:id||null,client_name:j?j.name:x.client_name||'',spent_on:$('xd').value})).expense;
  spent=spent.filter(y=>y.id!==r.id).concat(r).sort((p,q)=>q.spent_on.localeCompare(p.spent_on));return'Expense saved'});
 live($('xa'));f.querySelector('.kinds').onclick=e=>{const b=e.target.closest('[data-k]');if(b)f.querySelectorAll('[data-k]').forEach(y=>y.setAttribute('aria-pressed',y===b))};
 if(x.id)$('xdel').onclick=async()=>{dlg.close();if(!await JPDialog.confirm(x.what+', '+inr(x.amount)+' will be removed from your expenses.',{title:'Delete this expense?',confirmText:'Delete',danger:true}))return expense(x);
  try{await money({action:'expense_delete',id:x.id});spent=spent.filter(y=>y.id!==x.id);route(1);toast('Expense deleted')}catch(e){toast(e.message)}};
 if(!x.id)$('xa').focus();
}
function changePlan(id){
 const j=job(id);if(!j)return;let st=plan(j).st.map(x=>({n:x.n,a:x.a,d:x.d||''}));
 const f=form('Payment plan',`<p class="m">Total ${inr(j.t)}. Change the dates and amounts you agreed with ${esc(first(j))}.</p><div class="pls"></div><p class="left"></p><button type="button" class="btn" id="pa" style="margin-top:10px">Add a payment</button>`,'Save plan','',async()=>{
  read();if(Math.round(add(st,x=>x.a))!==j.t)throw new Error('The payments must add up to '+inr(j.t)+'.');if(st.some(x=>!x.a))throw new Error('Every payment needs an amount.');
  plans[j.id]=(await money({action:'plan',quote_id:j.id,stages:st})).stages;return'Plan saved'}),box=f.querySelector('.pls');
 const read=()=>{st=[...box.children].map(r=>({n:r.querySelector('[data-n]').value.trim(),a:amt(r.querySelector('[data-a]').value),d:r.querySelector('[data-d]').value}))};
 const left=()=>{const n=j.t-Math.round(add(st,x=>x.a));f.querySelector('.left').innerHTML=n?`<span class="t-soon">${inr(Math.abs(n))} ${n>0?'still to place':'too much'}</span>`:'Adds up to the full amount.'};
 const draw=()=>{box.innerHTML=st.map((x,i)=>`<div class="pl"><input class="in" data-n maxlength="60" aria-label="Name of payment ${i+1}" value="${esc(x.n)}"><button type="button" class="del" data-del="${i}" aria-label="Remove this payment"${st.length<2?' hidden':''}>×</button><div class="g"><input class="in" data-a aria-label="Amount" placeholder="₹" value="${x.a?Math.round(x.a).toLocaleString('en-IN'):''}"><input class="in" data-d type="date" aria-label="Date" value="${esc(x.d)}"></div></div>`).join('');box.querySelectorAll('[data-a]').forEach(live);left()};
 box.addEventListener('typed',()=>{read();left()});
 box.onclick=e=>{const b=e.target.closest('[data-del]');if(b){read();st.splice(+b.dataset.del,1);draw()}};
 $('pa').onclick=()=>{read();st.push({n:st.length===1?'Before the shoot':'With the photos',a:Math.max(0,j.t-add(st,x=>x.a)),d:''});draw()};
 draw();
}

/* ---------- taps ---------- */
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(b.id==='add')pick();else if(b.id==='addx')expense();
 else if(d.tab)go(d.tab==='home'?'':d.tab);else if(d.go)go(d.go);
 else if('back'in d){if(moved)history.back();else go('clients')}
 else if(d.pay)pay(d.pay,num(d.a));else if(d.plan)changePlan(d.plan);else if(d.cost)expense(null,d.cost);else if(d.x)expense(spent.find(x=>x.id===d.x));
 else if(d.f){filter=d.f;route(1)}else if(d.when){when=d.when;route(1)}else if(d.only){only=only===d.only?'':d.only;route(1)}else if(d.year){year=+d.year;route(1)}
 else if('csv'in d)csv();else if('reload'in d)load();
});
out.addEventListener('input',e=>{if(e.target.id!=='q')return;find=e.target.value;const p=e.target.selectionStart;route(1);const q=$('q');q.focus();try{q.setSelectionRange(p,p)}catch(x){}});
out.addEventListener('change',e=>{if(e.target.id==='srt'){sort=e.target.value;route(1)}});
load();
})();
