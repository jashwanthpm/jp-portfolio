/* One payment sheet, shared by the Payments page and Quotation Studio. */
(function(){
const css=`
dialog.ps{box-sizing:border-box;width:100%;max-width:460px;max-height:92dvh;margin:auto;padding:0;border:1px solid #38312b;border-radius:26px;background:#141210;color:#f0eae0;font:14px/1.5 Inter,system-ui,sans-serif;overflow:hidden;box-shadow:0 40px 90px #000}
dialog.ps[open]{display:flex;flex-direction:column;animation:ps-up .28s cubic-bezier(.2,.8,.2,1)}
dialog.ps::backdrop{background:rgba(5,4,3,.74);backdrop-filter:blur(5px)}
@keyframes ps-up{from{opacity:0;transform:translateY(26px)}}
.ps *{box-sizing:border-box;margin:0}
.ps button,.ps input{font:inherit;color:inherit}
.ps button{cursor:pointer;touch-action:manipulation}
.ps :focus-visible{outline:2px solid #c9a46a;outline-offset:2px}
.ps .hd{display:flex;justify-content:space-between;gap:12px;align-items:flex-start;padding:18px 18px 12px}
.ps h3{font:500 29px/1.1 'JP Studio',Inter,sans-serif;overflow-wrap:anywhere}
.ps .sub{color:#9a8f82;font-size:12px;margin-top:3px}
.ps .x{flex:none;width:40px;height:40px;border-radius:50%;border:1px solid #38312b;background:#1a1714;font-size:20px;line-height:1}
.ps .bd{overflow-y:auto;overscroll-behavior:contain;padding:0 18px 18px}
.ps .p-sum{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.ps .p-sum small{display:block;color:#9a8f82;font-size:11px}
.ps .p-sum b{display:block;font:600 22px 'JP Studio',Inter,sans-serif;font-variant-numeric:lining-nums}
.ps .p-sum div:nth-child(2){text-align:center}.ps .p-sum div:nth-child(3){text-align:right;color:#e4c791}
.ps .p-track{display:flex;height:8px;margin-top:10px;border-radius:9px;background:#2a2521;overflow:hidden}
.ps .p-track i{display:block;height:100%;transition:width .25s}
.ps .p-track .was{background:#7fc29b}.ps .p-track .now{background:repeating-linear-gradient(115deg,#c9a46a 0 6px,#e4c791 6px 12px)}
.ps .p-amount{margin-top:16px;padding:14px 12px 12px;border-radius:20px;background:radial-gradient(120% 140% at 50% 0,#2b2317,#191511 70%);border:1px solid #4a3d28;text-align:center}
.ps .p-amount label{color:#9a8f82;font-size:12px}
.ps .money{display:flex;justify-content:center;align-items:baseline;gap:6px;font-family:'JP Studio',Inter,sans-serif;color:#f4e3c0}
.ps .money span{font-size:34px}
.ps .money input{min-width:28px;max-width:100%;width:40px;padding:0;border:0;background:none;outline:0;font:600 58px/1.15 'JP Studio',Inter,sans-serif;font-variant-numeric:lining-nums;text-align:center;color:#f4e3c0;caret-color:#c9a46a}
.ps .money input::placeholder{color:#5d5241}
.ps .after{min-height:18px;font-size:12px;color:#9a8f82}
.ps .p-quick,.ps .p-seg{display:flex;flex-wrap:wrap;gap:7px}
.ps .p-quick{justify-content:center;margin-top:10px}
.ps .p-quick button{min-height:36px;padding:0 13px;border-radius:99px;border:1px solid #4a3d28;background:none;color:#e4c791;font-size:12.5px}
.ps h4{margin:18px 0 8px;font:600 10px Inter,sans-serif;letter-spacing:.18em;text-transform:uppercase;color:#c9a46a}
.ps .p-seg button{flex:1 1 auto;min-height:42px;padding:0 12px;border-radius:12px;border:1px solid #2a2521;background:#1a1714;color:#b8ad9f;font-size:13px}
.ps .p-seg button[aria-pressed=true]{background:#f0eae0;border-color:#f0eae0;color:#17120b;font-weight:600}
.ps .date{display:block;width:100%;min-height:46px;padding:0 14px;border-radius:12px;border:1px solid #2a2521;background:#1a1714;font-size:16px;color-scheme:dark}
.ps .p-row{display:flex;gap:12px;align-items:center;padding:10px 0;border-top:1px solid #2a2521}
.ps .p-row .dot{flex:none;width:9px;height:9px;border-radius:50%;background:#7fc29b}
.ps .p-row div{flex:1;min-width:0}.ps .p-row small{display:block;color:#9a8f82}
.ps .p-row b{font:600 20px 'JP Studio',Inter,sans-serif;font-variant-numeric:lining-nums}
.ps .rm{min-height:34px;padding:0 10px;border:0;background:none;color:#9a8f82;font-size:12px}
.ps .rm.sure{color:#e58b7b;font-weight:600}
.ps .ft{padding:12px 18px calc(14px + env(safe-area-inset-bottom,0px));border-top:1px solid #2a2521;background:#141210}
.ps .save{width:100%;min-height:54px;border:0;border-radius:15px;background:#c9a46a;color:#17120b;font-weight:600;font-size:15px}
.ps .save:disabled{opacity:.45;cursor:default}
.ps .err{color:#e58b7b;font-size:12.5px;margin-bottom:8px}.ps .err:empty{display:none}
.ps .p-done{margin-top:16px;padding:18px;text-align:center;border:1px dashed #7fc29b;border-radius:18px;color:#7fc29b;font:600 26px 'JP Studio',Inter,sans-serif}
.ps .find{width:100%;min-height:48px;padding:0 14px;border-radius:12px;border:1px solid #38312b;background:#1a1714;font-size:16px}
.ps .p-who{display:flex;justify-content:space-between;gap:12px;align-items:center;width:100%;padding:12px 2px;border:0;border-bottom:1px solid #2a2521;background:none;text-align:left}
.ps .p-who small{display:block;color:#9a8f82}.ps .p-who b{font:600 20px 'JP Studio',Inter,sans-serif;font-variant-numeric:lining-nums;white-space:nowrap}
dialog.ps [data-seg=kind]{display:grid;grid-template-columns:1fr 1fr}
dialog.ps [data-seg=way]{display:grid;grid-template-columns:1fr 1fr 1.5fr 1fr}
.ps .col{min-width:0}
@media(min-width:860px){dialog.ps.two{max-width:820px}dialog.ps.two .bd{display:grid;grid-template-columns:1fr 1fr;gap:0 26px;align-items:start}dialog.ps.two .col+.col h4:first-child{margin-top:0}}
@media(max-width:600px){dialog.ps{max-width:100%;margin-bottom:0;border-radius:26px 26px 0 0;border-bottom:0}}
@media(prefers-reduced-motion:reduce){dialog.ps[open]{animation:none}.ps .p-track i{transition:none}}`;
const esc=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
const inr=n=>'₹'+Math.round(n).toLocaleString('en-IN');
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const nice=d=>{const x=new Date(d+'T00:00:00');return isNaN(x)?'':x.toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})};
let dlg;
function shell(title,sub,body,foot){
 if(!dlg){
  const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
  dlg=document.createElement('dialog');dlg.className='ps';document.body.appendChild(dlg);
  /* close on a tap outside the sheet (but not when a text selection drags out of it) */
  const outside=e=>{const r=dlg.getBoundingClientRect();return e.target===dlg&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)};
  let down=false;
  dlg.addEventListener('pointerdown',e=>{down=outside(e)});
  dlg.addEventListener('click',e=>{if(down&&outside(e))dlg.close();down=false});
 }
 dlg.setAttribute('aria-label',title);dlg.classList.remove('two');
 dlg.innerHTML=`<div class="hd"><div><h3>${esc(title)}</h3><div class="sub">${esc(sub)}</div></div><button type="button" class="x" aria-label="Close">×</button></div><div class="bd">${body}</div>${foot?`<div class="ft">${foot}</div>`:''}`;
 dlg.querySelector('.x').onclick=()=>dlg.close();
 if(!dlg.open){dlg.showModal();dlg.querySelector('.x').blur()}
 return dlg;
}
/* opts: name, sub, total, list, onSave(list) -> may be async and may throw */
function open(o){
 const list=o.list||[],total=Math.round(o.total),paid=list.reduce((n,p)=>n+(Number(p.a)||0),0),due=Math.max(0,total-paid),pc=n=>total?Math.min(100,n/total*100):0;
 const full=total>0&&!due,ro=!!(window.JPTEAM&&!JPTEAM.edit('payments')); /* ro: may look, not record */
 const kinds=['Advance','Second payment','Final payment','Payment'],ways=['UPI','Cash','Bank transfer','Other'];
 let kind=!list.length?'Advance':list.length===1?'Second payment':'Payment',way=(list[list.length-1]||{}).m||'UPI',touched=false;
 const seg=(id,opts,on)=>`<div class="p-seg" data-seg="${id}">${opts.map(v=>`<button type="button" aria-pressed="${v===on}">${v}</button>`).join('')}</div>`;
 const quick=[['Full balance',due],['Half',Math.round(total/2)]].filter(([,v],i)=>v>0&&v<=due&&!(i===1&&v===due)).map(([l,v])=>`<button type="button" data-amt="${v}">${l} · ${inr(v)}</button>`).join('')+[5000,10000].filter(v=>v<due).map(v=>`<button type="button" data-amt="${v}">${inr(v)}</button>`).join('');
 const history=list.length?`<h4>Received so far</h4>${list.map((p,i)=>`<div class="p-row"><span class="dot"></span><div>${esc(p.n)}<small>${esc(nice(p.d))} · ${esc(p.m)}</small></div><b>${inr(p.a)}</b>${ro?'':`<button type="button" class="rm" data-psrm="${i}">Remove</button>`}</div>`).join('')}`:'';
 const form=ro?`${full?'<div class="p-done">✓ Fully paid</div>':''}</div><div class="col">${list.length?'':'<h4>No payments yet</h4>'}`:full?`<div class="p-done">✓ Fully paid</div></div><div class="col">`:`<div class="p-amount"><label for="ps-amt">Amount received</label><div class="money"><span>₹</span><input id="ps-amt" inputmode="numeric" autocomplete="off" placeholder="0"></div><div class="after" aria-live="polite"></div></div><div class="p-quick">${quick}</div></div><div class="col">
 <h4>Paid by</h4>${seg('way',ways,way)}<h4>This is the</h4>${seg('kind',kinds,kind)}<h4>Received on</h4><input class="date" type="date" value="${today()}" aria-label="Date received">`;
 const d=shell(o.name,o.sub||'',`<div class="col"><div class="p-sum"><div><small>Total</small><b>${inr(total)}</b></div><div><small>Paid</small><b>${inr(paid)}</b></div><div><small>Balance</small><b>${inr(due)}</b></div></div><div class="p-track"><i class="was" style="width:${pc(paid)}%"></i><i class="now" style="width:0"></i></div>${form}${history}</div>`,
  `<p class="err" role="alert"></p><button type="button" class="save" ${full||ro?'':'disabled'}>${full||ro?'Done':'Enter an amount'}</button>`);
 d.classList.add('two');
 const q=s=>d.querySelector(s),amt=q('#ps-amt'),save=q('.save'),err=q('.err');
 const value=()=>amt?Number(amt.value.replace(/\D/g,''))||0:0;
 const ruler=document.createElement('canvas').getContext('2d');
 function fit(){if(!amt)return;const c=getComputedStyle(amt);ruler.font=c.fontWeight+' '+c.fontSize+' '+c.fontFamily;amt.style.width=Math.ceil(ruler.measureText(amt.value||'0').width)+6+'px'}
 function show(){
  const a=value();
  amt.value=a?a.toLocaleString('en-IN'):'';
  fit();
  q('.now').style.width=Math.min(100-pc(paid),pc(a))+'%';
  q('.after').textContent=!a?'':a>due?inr(a-due)+' more than the balance':a===due?'This clears the balance':inr(due-a)+' will be left';
  save.disabled=!a;save.textContent=a?'Save '+inr(a):'Enter an amount';err.textContent='';
 }
 async function commit(next){
  const all=d.querySelectorAll('button');const was=[...all].map(b=>b.disabled);all.forEach(b=>b.disabled=true);
  try{await o.onSave(next)}catch(x){all.forEach((b,i)=>b.disabled=was[i]);err.textContent='Not saved. '+(x.message||'Check your internet and try again.')}
 }
 if(amt){
  amt.oninput=show;fit();document.fonts&&document.fonts.ready.then(fit);
  d.querySelectorAll('[data-amt]').forEach(b=>b.onclick=()=>{amt.value=b.dataset.amt;if(!touched&&Number(b.dataset.amt)===due&&list.length){kind='Final payment';press('kind',kind)}show()});
  const press=(id,v)=>d.querySelectorAll(`[data-seg=${id}] button`).forEach(b=>b.setAttribute('aria-pressed',b.textContent===v));
  d.querySelectorAll('[data-seg] button').forEach(b=>b.onclick=()=>{const id=b.parentNode.dataset.seg;if(id==='way')way=b.textContent;else{kind=b.textContent;touched=true}press(id,b.textContent)});
 }
 if(amt&&o.amount>0){amt.value=Math.min(due,Math.round(o.amount));if(list.length&&o.amount>=due)kind='Final payment';d.querySelectorAll('[data-seg=kind] button').forEach(b=>b.setAttribute('aria-pressed',b.textContent===kind));show()}
 save.onclick=()=>{if(full||ro){d.close();return}const a=value();if(a)commit([...list,{a,n:kind,m:way,d:q('.date').value||today()}])};
 d.querySelectorAll('[data-psrm]').forEach(b=>b.onclick=()=>{if(!b.classList.contains('sure')){b.classList.add('sure');b.textContent='Tap to remove';return}commit(list.filter((_,i)=>i!==+b.dataset.psrm))});
}
window.PaySheet={open,shell,close:()=>dlg&&dlg.close()};
})();
