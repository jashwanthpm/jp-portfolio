/* Six gallery openings made only of photographs, lettering and space.
   The same layout is used on the client's page (#gcov) and, small, on the cards in the admin. */
window.JPLooks=(()=>{
 const LIST={
  whisper:{n:'Whisper',font:"'Cormorant Garamond',serif",load:'Cormorant+Garamond:wght@400;500'},
  overlap:{n:'Overlap',font:"'Playfair Display',serif",load:'Playfair+Display:wght@400'},
  duet:{n:'Duet',font:"'Italiana',serif",load:'Italiana'},
  three:{n:'Three',font:"'Marcellus',serif",load:'Marcellus'},
  chapters:{n:'Chapters',font:"'Gilda Display',serif",load:'Gilda+Display'},
  wide:{n:'Wide',font:"'Jost',sans-serif",load:'Jost:wght@300'}};
 const e=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
 const plain=s=>String(s||'').replace(/&amp;/g,'&').trim();
 const split=n=>{const m=plain(n).match(/^(.+?)\s+(&|and|\+|weds|with)\s+(.+)$/i);return m?[m[1],m[2],m[3]]:null};
 const letters=s=>window.Intl&&Intl.Segmenter?[...new Intl.Segmenter().segment(s)].map(x=>x.segment):[...s];
 const fonts=k=>{const L=LIST[k];if(!L||document.getElementById('lkf-'+k))return;const l=document.createElement('link');l.id='lkf-'+k;l.rel='stylesheet';l.href='https://fonts.googleapis.com/css2?family='+L.load+'&display=swap';document.head.appendChild(l)};
 /* d: name, date, count, story, cover, pics, sets, img(src,big) -> url */
 function html(k,d,mini){
  const name=plain(d.name),two=split(name),T=mini?'span':'h1',p=(d.pics||[]).filter(x=>x!==d.cover),at=i=>p.length?p[i%p.length]:d.cover;
  const im=(s,big)=>s?`<img src="${e(d.img(s,big))}" data-src="${e(s)}" ${big?'data-big':''} alt="" draggable="false">`:'<i class="lkno"></i>';
  const brand='<span class="lkbrand"></span>',go=mini?'<span class="lkgo">View gallery</span>':'<button type="button" class="lkgo">View gallery</button>';
  const cnt=d.count?d.count+(d.count===1?' photograph':' photographs'):'',l1=two?two[0]:name,l2=two?two[1]+' '+two[2]:'',date=d.date?`<span>${e(d.date)}</span>`:'',num=cnt?`<span>${cnt}</span>`:'';
  if(k==='whisper')return `<div class="im">${im(d.cover,1)}</div>${brand}<div class="wh"><${T} class="lkname fit" data-h=".078"><b>${e(name)}</b></${T}>${date||num}${go}</div>`;
  if(k==='overlap'){const nm=`<b>${e(l1)}</b>${l2?`<b>${e(l2)}</b>`:''}`;return `<div class="im">${im(d.cover,1)}</div><${T} class="lkname fit ov${two?'':' one'}" data-h=".46">${nm}</${T}><div class="ovc" aria-hidden="true"><span class="lkname fit ov${two?'':' one'}" data-h=".46">${nm}</span></div>${brand}<div class="ovd">${date}${num}${go}</div>`}
  if(k==='duet')return `<${T} class="lkname du ${two?'':'one'}"><b class="fit" data-h=".31" data-g="d"><b>${e(l1)}</b></b>${l2?`<b class="fit l2" data-h=".31" data-g="d"><b>${e(l2)}</b></b>`:''}</${T}><div class="im ${two?'':'one'}">${im(d.cover,1)}</div><div class="dud">${brand}${date}${num}${go}</div>`;
  if(k==='three')return `<div class="th"><figure>${im(at(0))}</figure><figure class="on">${im(d.cover,1)}</figure><figure>${im(at(1))}</figure></div><div class="thd"><${T} class="lkname fit" data-h=".085"><b>${e(name)}</b></${T}><div class="lkmeta">${date}${num}</div>${go}</div>${brand}`;
  if(k==='chapters'){const S=(d.sets||[]).length>1?d.sets.slice(0,7):[];return `<div class="chl">${brand}<${T} class="lkname fit" data-h=".3"><b>${e(l1)}</b>${l2?`<b>${e(l2)}</b>`:''}</${T}></div><div class="im">${im(d.cover,1)}</div><div class="chr">${S.length?`<ol>${S.map((x,i)=>`<li>${mini?e(x):`<button type="button" data-ch="${i}">${e(x)}</button>`}</li>`).join('')}</ol>`:d.story?`<p>${e(d.story)}</p>`:''}<div class="lkmeta">${date}${num}</div>${go}</div>`}
  if(k==='wide'){const row=s=>`<b class="ws${letters(s).length<4?' few':''}">${letters(s).map(c=>`<b>${c===' '?'&nbsp;':e(c)}</b>`).join('')}</b>`;return `<${T} class="lkname wd" ${mini?'':`aria-label="${e(name)}"`}><span class="w1" aria-hidden="true">${row(name)}</span><span class="w2" aria-hidden="true">${row(l1)}${l2?row(l2):''}</span></${T}><div class="im">${im(d.cover,1)}</div><div class="wdd">${brand}${date}${num}${go}</div>`}
  return ''}
 /* lettering is measured, so any name fits any screen */
 function fit(root){const W=root.clientWidth,H=root.clientHeight;if(!W||!H)return;const ts=parseFloat(getComputedStyle(root).getPropertyValue('--ts'))||1,G={},F=[...root.querySelectorAll('.fit')];
  F.forEach(t=>{t.style.fontSize='100px';const L=[...t.children],w=Math.max(...L.map(x=>x.offsetWidth/(+getComputedStyle(x).getPropertyValue('--part')||1)))||1,tall=W<H*.9,s=Math.min(98.500*t.clientWidth/w,H*+t.dataset.h*ts*(tall?(root.classList.contains('lk-duet')?.42:.62):1)/L.length);t._s=s;const g=t.dataset.g;if(g)G[g]=Math.min(G[g]||1e9,s)});
  F.forEach(t=>{t.style.fontSize=(G[t.dataset.g]||t._s).toFixed(2)+'px'});
  root.querySelectorAll('.wd>span').forEach(r=>{if(!r.offsetWidth)return;r.style.fontSize='100px';const s=Math.min(...[...r.children].map(x=>{const n=[...x.children].reduce((a,c)=>a+c.offsetWidth,0);return 74*r.clientWidth/n}),H*(r.className==='w1'?.17:.1)*ts);r.style.fontSize=s.toFixed(2)+'px'})}
 return{LIST,html,fit,fonts,split}})();
