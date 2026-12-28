/* Six gallery openings. The same drawing is used on the client's page (#gcov) and, small, on the cards in the admin. */
window.JPLooks=(()=>{
 const F=n=>n.replace(/ /g,'+');
 const LIST={
  arch:{n:'Royal arch',t:'A palace arch, names on both sides',font:"'Cormorant Garamond',serif",load:'Cormorant+Garamond:ital,wght@0,400;0,500;1,400'},
  front:{n:'Front page',t:'The day as a newspaper',font:"'Playfair Display',serif",load:'Playfair+Display:ital,wght@0,400;0,900;1,400'},
  film:{n:'Film roll',t:'One strip of film, still rolling',font:"'Bebas Neue',sans-serif",load:'Bebas+Neue'},
  prints:{n:'Prints',t:'Photo prints on a table',font:"'Caveat',cursive",load:'Caveat:wght@500'},
  ring:{n:'Ring',t:'A round photo, words turning around it',font:"'Italiana',serif",load:'Italiana&family=Jost:wght@400;500'},
  cut:{n:'Cut-out',t:'Giant letters cut into the photo',font:"'Anton',sans-serif",load:'Anton'}};
 const e=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
 const plain=s=>String(s||'').replace(/&amp;/g,'&').trim();
 const split=n=>{const m=String(n||'').trim().match(/^(.+?)\s+(&|and|\+|weds|with)\s+(.+)$/i);return m?[m[1],m[2],m[3]]:null};
 const plural=n=>n+(n===1?' photograph':' photographs');
 const fonts=k=>{const L=LIST[k];if(!L||document.getElementById('lkf-'+k))return;const l=document.createElement('link');l.id='lkf-'+k;l.rel='stylesheet';l.href='https://fonts.googleapis.com/css2?family='+L.load+'&display=swap';document.head.appendChild(l)};
 const ARCH=(()=>{const L=[[0,64],[4,46],[14,31],[29,18],[50,2]],c=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);let d='M0 140L0 64';for(let i=1;i<5;i++){const r=(c(L[i-1],L[i])*(i<4?.6:.95)).toFixed(1);d+=`A${r} ${r} 0 0 1 ${L[i]}`}for(let i=3;i>=0;i--){const r=(c(L[i],L[i+1])*(i<3?.6:.95)).toFixed(1);d+=`A${r} ${r} 0 0 1 ${100-L[i][0]} ${L[i][1]}`}return d+'L100 140Z'})();
 const mask=`url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='-6 0 112 140' preserveAspectRatio='none'><path d='${ARCH}'/></svg>`)}")`;
 let uid=0;
 /* d: name, date, count, story, cover, pics, sets, img(src,big) -> url */
 function html(k,d,mini){
  d={...d,name:plain(d.name)};const T=mini?'span':'h1',two=split(d.name),p=(d.pics||[]).filter(x=>x!==d.cover),at=i=>p.length?p[i%p.length]:d.cover;
  const im=(s,big,c='')=>s?`<img class="${c}" src="${e(d.img(s,big))}" data-src="${e(s)}" ${big?'data-big':''} alt="" draggable="false">`:'<i class="lkno"></i>';
  const brand='<span class="lkbrand"></span>',go=t=>mini?`<span class="lkgo">${t}</span>`:`<button type="button" class="lkgo">${t}</button>`,cnt=d.count?plural(d.count):'',nm=e(d.name);
  if(k==='arch')return `<i class="ar-top"></i><div class="ar-l"><${T} class="lkname fit" data-h=".2" data-g="n"><span>${two?e(two[0]):nm}</span>${two?`<i class="sr"> ${e(two[1])} ${e(two[2])}</i>`:''}</${T}></div>
   <div class="ar-w"><svg viewBox="-9 -9 118 149" preserveAspectRatio="none" aria-hidden="true"><path d="${ARCH}" transform="translate(-7 -7.5) scale(1.14 1.06)" class="ar-o"/><path d="${ARCH}" transform="translate(-3.500 -3.500) scale(1.07 1.03)" class="ar-i"/></svg><div class="ar-p" style="-webkit-mask-image:${e(mask)};mask-image:${e(mask)}">${im(d.cover,1)}</div></div>
   <div class="ar-r">${two?`<span class="lkname fit" data-h=".2" data-g="n" aria-hidden="true"><span>${e(two[2])}</span></span>`:`<span class="ar-d fit" data-h=".085"><span>${e(d.date||cnt)}</span></span>`}</div>
   ${two?`<span class="ar-amp lkname" aria-hidden="true">${e(/^and$/i.test(two[1])?'&':two[1])}</span>`:''}
   <div class="ar-f">${brand}<span class="ar-dt">${e(two?[d.date,cnt].filter(Boolean).join('  ·  '):d.date?cnt:'')}</span>${go('Open the gallery')}</div>`;
  if(k==='front'){const S=(d.sets||[]).slice(0,5);return `<div class="fp-t"><span>${e(cnt)}</span><span>${e(d.date||'')}</span>${brand}</div><${T} class="lkname fit fp-n" data-h=".25"><span>${nm}</span></${T}><i class="fp-rule"></i>
   <div class="fp-b"><figure class="fp-lead">${im(d.cover,1)}</figure><figure class="fp-a">${im(at(0))}</figure><figure class="fp-c">${im(at(1))}</figure><div class="fp-x">${d.story?`<p>${e(d.story)}</p>`:`<p class="fp-big">${e(d.count||'')}<small>${d.count===1?'photograph':'photographs'} from ${two?'their':'the'} day</small></p>`}${S.length>1?`<ul>${S.map(x=>`<li>${e(x)}</li>`).join('')}</ul>`:''}${go('Read on')}</div></div>`}
  if(k==='film'){const o=[at(0),at(1),at(2),d.cover,at(3),at(4),at(5)];return `<div class="fl-h"><${T} class="lkname fit fl-n" data-h=".2"><span>${nm}</span></${T}><span class="fl-d">${e(d.date||'')}</span></div>
   <div class="fl-s"><i class="fl-o"></i><div class="fl-t">${o.map((s,i)=>`<figure class="${i===3?'on':''}">${im(s,i===3)}<figcaption>${i+1}<b>▸</b>${i+1}A</figcaption></figure>`).join('')}</div><i class="fl-o"></i></div>
   <div class="fl-f">${brand}<span>${e(cnt)}</span>${go('Roll the film')}</div>`}
  if(k==='prints'){return `<div class="pr-all">${[0,1,2,3,4,5].map(i=>`<figure class="pr p${i}">${im(at(i))}</figure>`).join('')}<figure class="pr main">${im(d.cover,1)}<figcaption><${T} class="lkname fit" data-h=".1"><span>${nm}</span></${T}></figcaption></figure></div><div class="pr-f">${brand}<span>${e([d.date,cnt].filter(Boolean).join('  ·  '))}</span>${go('See all the prints')}</div>`}
  if(k==='ring'){const id='rg'+(++uid),w=[d.name,d.date,cnt].filter(Boolean).map(e).join('  ·  ')+'  ·  ',n=Math.max(1,Math.round(74/w.length)),nn=two?`<span>${e(two[0])}</span><span>${e(two[1])} ${e(two[2])}</span>`:`<span>${nm}</span>`;return `${brand}<div class="rg-w"><${T} class="lkname fit rg-n" data-h=".19" data-g="r">${nn}</${T}><div class="rg-c">${im(d.cover,1)}<span class="lkname fit rg-n in" data-h=".19" data-g="r" aria-hidden="true">${nn}</span></div>
   <div class="rg-o"><svg class="rg-t" viewBox="0 0 200 200" aria-hidden="true"><defs><path id="${id}" d="M100 9a91 91 0 1 1-.01 0"/></defs><text><textPath href="#${id}" textLength="568" lengthAdjust="spacing">${w.repeat(n)}</textPath></text></svg></div></div>${go('Open')}`}
  if(k==='cut'){return `<div class="ct-p">${im(d.cover,1)}</div><svg class="ct-s" aria-hidden="true"></svg><${T} class="sr">${nm}</${T}><div class="ct-t">${brand}<span>${e(d.date||'')}</span></div><div class="ct-f"><span>${e(cnt)}</span>${go('View the photos')}</div>`}
  return ''}
 /* letters are measured, so any name fits any screen */
 function fit(root,name){name=plain(name);const el=root.firstElementChild,W=root.clientWidth,H=root.clientHeight;if(!el||!W||!H)return;const ts=parseFloat(getComputedStyle(root).getPropertyValue('--ts'))||1,G={};
  root.querySelectorAll('.fit').forEach(t=>{const box=t.parentNode.classList.contains('lkin')||t.classList.contains('rg-n')?null:t.parentNode,v=getComputedStyle(t).writingMode.startsWith('vertical');t.style.fontSize='100px';
   const sp=[...t.querySelectorAll('span')],line=t.classList.contains('rg-n')&&getComputedStyle(sp[0]).display!=='block',w=(line?sp.reduce((n,x)=>n+x.offsetWidth+26,-26):Math.max(...sp.map(x=>v?x.offsetHeight:x.offsetWidth)))||1,cs=box?getComputedStyle(box):null;let av=v?t.clientHeight||box.clientHeight:box?box.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight):t.classList.contains('rg-n')?W*.94:t.clientWidth;
   if(t.classList.contains('fl-n')&&!v)av-=(box.querySelector('.fl-d').offsetWidth||0)+W*.04;
   const lim=root.classList.contains('lk-prints')?box.clientHeight*.7:1e9,stack=t.classList.contains('rg-n')&&getComputedStyle(sp[0]).display==='block'?sp.length:1,s=Math.min(lim,100*av/w*.985,(v?W*.24:H*+t.dataset.h*(root.classList.contains("lk-arch")&&W<H*.9?.5*Math.min(ts,1):ts))/(stack>1?1.35:1)),g=t.dataset.g||'';t._s=s;if(g)G[g]=Math.min(G[g]||1e9,s)});
  root.querySelectorAll('.fit').forEach(t=>{t.style.fontSize=(G[t.dataset.g]||t._s).toFixed(2)+'px'});
  const sv=root.querySelector('.ct-s');if(sv){const two=split(name),tall=W<H*.9,fam=getComputedStyle(sv).fontFamily,cv=document.createElement('canvas').getContext('2d'),up=s=>s.toUpperCase(),L=(tall&&two?[two[0],two[1]+' '+two[2]]:[name]).map(up),pad=W*.03,top=H*.085,max=H*(tall?.33:.3)*Math.min(1.12,ts);
   cv.font='100px '+fam;let R=L.map(t=>{const m=cv.measureText(t),s=(W-pad*2)/m.width*100;return{t,s,a:m.actualBoundingBoxAscent/100*s,w:m.width/100*s}});const gap=H*.016,sum=R.reduce((n,r)=>n+r.a+gap,0),k=Math.min(1,max/sum);R=R.map(r=>({...r,s:r.s*k,a:r.a*k,w:r.w*k}));
   let y=top;const id='ct'+(++uid),tx=R.map((r,i)=>{y+=r.a+(i?gap:0);return `<text x="${((W-r.w)/2).toFixed(1)}" y="${y.toFixed(1)}" font-size="${r.s.toFixed(2)}">${e(r.t)}</text>`}).join('');
   sv.setAttribute('viewBox',`0 0 ${W} ${H}`);sv.innerHTML=`<defs><mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><rect width="${W}" height="${y.toFixed(1)}" fill="#fff"/><g fill="#000">${tx}</g></mask></defs><rect class="ct-r" width="${W}" height="${y.toFixed(1)}" mask="url(#${id})"/>`;root.style.setProperty('--cut',(y/H*100).toFixed(2)+'%')}}
 return{LIST,html,fit,fonts,split}})();
