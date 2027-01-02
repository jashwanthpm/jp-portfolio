/* Gallery manager: share as a message, and the lists of client emails and contacts.
   Client details live only in the private database, never in the public website files. */
const CFN='https://kcihpkcpmklzytbsekhy.supabase.co/functions/v1/contacts';
let cbook=null,cbErr='',cbAsk=null,cbQ='',cbG='';
const waNum=p=>{const d=String(p||'').replace(/\D/g,'').replace(/^0+/,'');return d.length===10?'91'+d:d};
const bookAsk=async(opt)=>{const r=await fetch(CFN,{...opt,headers:{'x-gh-token':token,...(opt?{'Content-Type':'application/json'}:{})},cache:'no-store'});const j=await r.json().catch(()=>({}));if(!r.ok)throw Error(r.status===403?'Only the main studio login can see client details.':j.error||'Error '+r.status);return j};
const loadBook=force=>{if(cbook&&!force)return Promise.resolve(cbook);return cbAsk||(cbAsk=bookAsk().then(j=>{cbErr='';return cbook={contacts:j.contacts||[],emails:j.emails||[]}}).finally(()=>cbAsk=null))};
function bookPanel(kind){
 if(!cbook&&!cbErr)loadBook().catch(e=>{cbErr=e.message}).then(()=>{if(view==='settings'&&['emails','contacts'].includes(stSec))render()});
 const mail=kind==='emails',head=mail?['Client emails','Everyone who left an email in your galleries. Emails stay here after a gallery is deleted.']:['Client contacts','One entry for each person, from all your galleries. They stay here for good, even if you delete the gallery.'];
 const top=`<div class="bkh"><div><h2>${head[0]}</h2><p class="muted">${head[1]}</p></div>${mail?'':'<button class="primary" data-act="ctnew">Add contact</button>'}</div>`;
 if(cbErr)return `<div class="panel bk">${top}<div class="anone">Could not load the list. ${esc(cbErr)}<br><button data-act="ctreload">Try again</button></div></div>`;
 if(!cbook)return `<div class="panel bk">${top}<div class="askel"></div><div class="askel"></div><div class="askel"></div></div>`;
 const n=(mail?cbook.emails:cbook.contacts).length,gs=new Map();
 (mail?cbook.emails.map(e=>({slug:e.gallery_slug,name:e.gallery_name})):cbook.contacts.flatMap(x=>x.galleries||[])).forEach(g=>gs.set(g.slug,galName(g)));if(cbG&&!gs.has(cbG))cbG='';
 return `<div class="panel bk">${top}${n?`<div class="bkt"><input id="bkq" type="search" placeholder="Search name, phone, email or gallery" aria-label="Search" value="${esc(cbQ)}"><select id="bkg" aria-label="Gallery"><option value="">All galleries</option>${[...gs].map(([s,t])=>`<option value="${esc(s)}" ${s===cbG?'selected':''}>${esc(t)}</option>`).join('')}</select></div><div id="bkl">${bookRows(kind)}</div><div class="actions bka">${mail?'<button data-act="ctcopy">Copy all emails</button>':'<button data-act="ctvcf">Save to phone contacts</button>'}<button data-act="ctcsv">Download for Excel</button></div>`:`<div class="anone">${mail?'No emails yet. Turn on “Ask for email before download” in a gallery and they appear here.':'No contacts yet. When a client leaves a name, phone or email in a gallery, they appear here.'}</div>`}</div>`}
const galName=g=>{const c=D.clients.find(x=>x.slug===g.slug);return String((c&&c.name)||g.name||g.slug).trim()};
const galGone=g=>!D.clients.some(x=>x.slug===g.slug);
const bookList=kind=>{const q=cbQ.trim().toLowerCase(),qd=/^[\d\s+()-]{3,}$/.test(q)?q.replace(/\D/g,''):'',hit=a=>!q||a.join(' ').toLowerCase().includes(q)||qd&&a.some(x=>String(x||'').replace(/\D/g,'').includes(qd));
 return kind==='emails'?cbook.emails.filter(e=>(!cbG||e.gallery_slug===cbG)&&hit([e.visitor_name,e.email,e.phone,galName({slug:e.gallery_slug,name:e.gallery_name})])):cbook.contacts.filter(c=>(!cbG||(c.galleries||[]).some(g=>g.slug===cbG))&&hit([c.name,c.phone,c.email,c.note,...(c.galleries||[]).map(galName)]))};
function bookRows(kind){const L=bookList(kind);if(!L.length)return '<div class="anone">No one matches your search.</div>';
 const chip=g=>`<i class="bkgal">${esc(galName(g))}${galGone(g)?'<em>deleted</em>':''}</i>`;
 if(kind==='emails')return L.map(e=>`<div class="bkr em"><span class="bkw"><b>${esc(e.email)}</b><small>${esc(e.visitor_name||'No name given')}</small></span><span class="bkg">${chip({slug:e.gallery_slug,name:e.gallery_name})}</span><span class="bkd">${when(e.created_at)}</span><span class="bkb"><button data-act="ctone" data-v="${esc(e.email)}">Copy</button><a class="btn2" href="${mailUrl(e.email)}" target="_blank" rel="noopener">Email</a></span></div>`).join('');
 return L.map(c=>{const nm=c.name||c.email||c.phone,num=waNum(c.phone);return `<div class="bkr"><button class="bkw" data-act="ctedit" data-id="${c.id}" title="Edit"><i class="av">${esc(nm.trim().charAt(0).toUpperCase())}</i><span><b>${esc(nm)}</b><small>${[c.phone,c.name||c.phone?c.email:''].filter(Boolean).map(esc).join('<br>')||(c.name?'No phone or email':'No name given')}</small>${c.note?`<small class="bkn">${esc(c.note)}</small>`:''}</span></button><span class="bkg">${(c.galleries||[]).map(chip).join('')||'<i class="bkgal">Added by you</i>'}</span><span class="bkb">${num?`<a class="btn2" href="https://wa.me/${num}" target="_blank" rel="noopener">WhatsApp</a><a class="btn2" href="tel:+${num}">Call</a>`:''}${c.email?`<a class="btn2" href="${mailUrl(c.email)}" target="_blank" rel="noopener">Email</a>`:''}<button data-act="ctedit" data-id="${c.id}">Edit</button></span></div>`}).join('')}
const touchy=()=>matchMedia('(pointer:coarse)').matches;
const mailUrl=(to,su='',body='',app=touchy())=>app?`mailto:${encodeURIComponent(to)}?${su?'subject='+encodeURIComponent(su)+'&':''}${body?'body='+encodeURIComponent(body.replace(/\n/g,'\r\n')):''}`.replace(/[?&]$/,''):`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(to)}${su?'&su='+encodeURIComponent(su):''}${body?'&body='+encodeURIComponent(body):''}`;
function contactDialog(id){const c=cbook.contacts.find(x=>x.id===id)||{},d=$('#dlg');
 d.innerHTML=`<form class="dbox ctd"><h2>${id?'Edit contact':'Add contact'}</h2><div class="field"><label for="ctn">Name</label><input id="ctn" value="${esc(c.name||'')}" autocomplete="off"></div><div class="field"><label for="ctp">Phone</label><input id="ctp" type="tel" value="${esc(c.phone||'')}" autocomplete="off"></div><div class="field"><label for="cte">Email</label><input id="cte" type="email" value="${esc(c.email||'')}" autocomplete="off"></div><div class="field"><label for="cto">Note</label><textarea id="cto" rows="2" placeholder="For example, bride’s sister, wants an album">${esc(c.note||'')}</textarea></div><p class="cterr" role="alert"></p><div class="actions">${id?'<button type="button" class="ghost danger" id="ctdel">Delete</button><span style="flex:1"></span>':''}<button type="button" class="ghost" id="ctx">Cancel</button><button class="primary" id="cts">Save contact</button></div></form>`;
 d.classList.add('on');$('#ctn').focus();const close=()=>d.classList.remove('on'),err=t=>{d.querySelector('.cterr').textContent=t};
 $('#ctx').onclick=close;d.onclick=e=>{if(e.target===d)close()};
 d.querySelector('form').onsubmit=async e=>{e.preventDefault();const b=$('#cts');b.disabled=true;b.textContent='Saving';try{const j=await bookAsk({method:'POST',body:JSON.stringify({action:'save',id,name:$('#ctn').value,phone:$('#ctp').value,email:$('#cte').value,note:$('#cto').value})});const i=cbook.contacts.findIndex(x=>x.id===j.contact.id);if(i<0)cbook.contacts.unshift(j.contact);else cbook.contacts[i]=j.contact;close();render();toast('Contact saved.')}catch(x){err(x.message);b.disabled=false;b.textContent='Save contact'}};
 if(id){let sure=false;$('#ctdel').onclick=async e=>{if(!sure){sure=true;e.target.textContent='Yes, delete';err('This removes the contact for good.');return}e.target.disabled=true;try{await bookAsk({method:'POST',body:JSON.stringify({action:'delete',id})});cbook.contacts=cbook.contacts.filter(x=>x.id!==id);close();render();toast('Contact deleted.')}catch(x){err(x.message);e.target.disabled=false}}}}
const saveFile=(t,type,name)=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([t],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)};
/* a cell that starts like a formula is kept as plain text */
const cell=v=>/^[=+@\-\t]/.test(String(v??''))?"'"+v:v;
function peopleAct(a,el){
 if(a==='ctreload'){cbErr='';cbook=null;render();return true}
 if(a==='ctnew'){contactDialog();return true}
 if(a==='ctedit'){contactDialog(el.dataset.id);return true}
 if(a==='ctone'){navigator.clipboard.writeText(el.dataset.v).then(()=>toast('Email copied'));return true}
 if(a==='ctcopy'){const L=[...new Set(bookList('emails').map(e=>e.email))];navigator.clipboard.writeText(L.join(', ')).then(()=>toast(L.length+(L.length===1?' email copied':' emails copied')));return true}
 if(a==='ctcsv'){if(stSec==='emails')csv([['Email','Name','Phone','Gallery','Date'],...bookList('emails').map(e=>[e.email,e.visitor_name,e.phone,galName({slug:e.gallery_slug,name:e.gallery_name}),when(e.created_at)].map(cell))],'client-emails.csv');else csv([['Name','Phone','Email','Galleries','Note','First seen'],...bookList('contacts').map(c=>[c.name,c.phone,c.email,(c.galleries||[]).map(galName).join('; '),c.note,when(c.first_seen)].map(cell))],'client-contacts.csv');return true}
 if(a==='ctvcf'){const x=s=>String(s||'').replace(/[\\;,]/g,'\\$&').replace(/\r?\n/g,'\\n');saveFile(bookList('contacts').map(c=>['BEGIN:VCARD','VERSION:3.0','FN:'+x(c.name||c.email||c.phone),'N:;'+x(c.name||c.email||c.phone)+';;;',c.phone&&'TEL;TYPE=CELL:+'+waNum(c.phone),c.email&&'EMAIL:'+x(c.email),'NOTE:'+x([(c.galleries||[]).map(galName).join(', '),c.note].filter(Boolean).join('. ')),'END:VCARD'].filter(Boolean).join('\r\n')).join('\r\n'),'text/vcard','client-contacts.vcf');toast('Open the file on your phone to add everyone.');return true}
 return false}
document.addEventListener('input',e=>{if(e.target.id==='bkq'||e.target.id==='bkg'){if(e.target.id==='bkq')cbQ=e.target.value;else cbG=e.target.value;const l=$('#bkl');if(l)l.innerHTML=bookRows(stSec)}});

/* ---------- share: a ready message, with a preview of what the client receives ---------- */
let shCh=localStorage.getItem('gm_share')==='mail'?'mail':'wa';
function shareBox(c){
 if(c.off){JPDialog.confirm('The link shows that the gallery is no longer available. Publish it first, then share.',{title:'This gallery is unpublished',confirmText:'Publish gallery'}).then(y=>{if(y)setOff(c,false)});return}
 const d=$('#dlg'),url=shareUrl(c),pin0=[localStorage.getItem(pinKey(c))||'',localStorage.getItem(downloadPinKey(c))||'',c.cpin?localStorage.getItem(cpinKey(c))||'':''],two=!!(c.cpin&&c.pinHash),plain=String(c.name||'Your gallery').replace(/&amp;/g,'&').trim();
 let who='client';const write=()=>galleryShareText({...c,name:plain},url,who);let text=write(),subject=plain+', your photos are ready',to='',pins=[...pin0],img=ogCover(c),small=c.cover||(c.photos||[])[0],blob=null;
 const cover=small?tsrc(small,900):'';
 const need=()=>[[/\{clientPin\}/,'Client PIN',2],[/\{pin\}/,c.cpin?'Guest PIN':'PIN',0],[/\{(downloadPin|dlPin)\}/,'Download PIN',1]].filter(([r])=>r.test(text));
 const full=()=>text.replace(/\{clientPin\}/g,pins[2]||'{clientPin}').replace(/\{pin\}/g,pins[0]||'{pin}').replace(/\{(downloadPin|dlPin)\}/g,pins[1]||'{downloadPin}');
 const link=t=>esc(t).replace(/https?:\/\/[^\s<]+/g,m=>`<u>${m}</u>`).replace(/\{(pin|clientPin|downloadPin)\}/g,'<mark>type the PIN</mark>');
 const host=location.host.replace(/^www\./,'');
 const preview=()=>shCh==='wa'?`<div class="shwa"><div class="shb">${full().includes(url)?`<div class="shl">${cover?`<img src="${esc(cover)}" style="object-position:${focusOf(small)}" alt="">`:''}<b>${esc(plain)}</b><small>${esc(host)}</small></div>`:''}<p>${link(full())}</p><time>${new Date().toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})}</time></div></div>`
  :`<div class="shml"><p class="shs">${esc(subject)}</p>${cover?`<img src="${esc(cover)}" style="object-position:${focusOf(small)}" alt="">`:''}<h3>${esc(plain)}</h3><p>${link(full())}</p></div>`;
 const people=()=>cbook?cbook.contacts.filter(x=>(shCh==='wa'?x.phone:x.email)&&(x.galleries||[]).some(g=>g.slug===c.slug)).slice(0,6):[];
 const draw=()=>{const wa=shCh==='wa',N=need(),P=people(),pub=dirty;
  d.innerHTML=`<div class="dbox shr" role="dialog" aria-modal="true" aria-label="Share ${esc(plain)}"><button class="shx" data-s="x" aria-label="Close">✕</button><div class="shp">${preview()}</div><div class="shc"><h2>Share ${esc(plain)}</h2>
   ${pub?'<div class="shpub"><p>You have changes that are not live yet. Publish them, then send.</p><button class="primary" data-s="pub">Publish now</button></div>':''}
   ${two?`<div class="shseg shwho" role="group" aria-label="Who it is for"><button data-s="client" class="${who==='client'?'on':''}" aria-pressed="${who==='client'}">For the client</button><button data-s="guest" class="${who==='guest'?'on':''}" aria-pressed="${who==='guest'}">For guests</button></div>`:''}
   <div class="shseg" role="group" aria-label="Send with"><button data-s="wa" class="${wa?'on':''}" aria-pressed="${wa}">WhatsApp</button><button data-s="mail" class="${wa?'':'on'}" aria-pressed="${!wa}">Email</button></div>
   <div class="field"><label for="shto">${wa?'Phone number':'Email address'} <i>(optional)</i></label><input id="shto" type="${wa?'tel':'email'}" value="${esc(to)}" autocomplete="off" placeholder="${wa?'Leave empty to choose in WhatsApp':'Leave empty to choose later'}"><div class="shch">${P.map(x=>`<button data-s="to" data-v="${esc(wa?x.phone:x.email)}">${esc(x.name||x.email||x.phone)}</button>`).join('')}</div></div>
   ${N.map(([,t,i])=>`<div class="field"><label for="shpin${i}">${t}</label><input id="shpin${i}" data-pin="${i}" inputmode="numeric" autocomplete="off" value="${esc(pins[i])}" placeholder="Type it once, it goes in the message"></div>`).join('')}
   ${wa?'':`<div class="field"><label for="shsu">Subject</label><input id="shsu" value="${esc(subject)}"></div>`}
   <div class="field"><label for="shtx">Message</label><textarea id="shtx" rows="9">${esc(text)}</textarea></div>
   <div class="sha"><a class="btn2 primary ${pub?'off':''}" id="shgo" target="_blank" rel="noopener">${wa?'Open WhatsApp':'Open email'}</a>${wa?(touchy()&&navigator.canShare?'<button data-s="pic">Send with photo</button>':'<button data-s="copy">Copy message</button>'):'<button data-s="rich">Copy with picture</button>'}</div>
   <small class="shn">${wa?'WhatsApp adds the picture from the link by itself.':'To put the picture in the email, press Copy with picture and paste it in the message.'}</small></div></div>`;
  go()};
 const go=()=>{const a=$('#shgo');if(!a)return;a.href=shCh==='wa'?`https://wa.me/${waNum(to)}?text=${encodeURIComponent(full())}`:mailUrl(to,subject,full())};
 const upd=()=>{const p=d.querySelector('.shp');if(p)p.innerHTML=preview();go()};
 const ready=()=>{if(dirty){toast('Publish your changes first.');return false}if(/\{(pin|clientPin|downloadPin|dlPin)\}/.test(full())){toast('Type the PIN first.');const i=d.querySelector('[data-pin]');if(i)i.focus();return false}pins.forEach((p,i)=>{if(p&&p.length>=4&&p.length<=10&&text.match([/\{pin\}/,/\{(downloadPin|dlPin)\}/,/\{clientPin\}/][i]))localStorage.setItem([pinKey,downloadPinKey,cpinKey][i](c),p)});localStorage.setItem('gm_share',shCh);return true};
 const close=()=>{d.classList.remove('on');d.oninput=null};
 draw();d.classList.add('on');loadBook().then(()=>{const b=d.querySelector('.shch');if(b&&d.classList.contains('on')&&!b.children.length&&people().length){const v=document.activeElement,f=v&&v.id,s=v&&v.selectionStart;draw();const n=f&&document.getElementById(f);if(n){n.focus();try{n.setSelectionRange(s,s)}catch{}}}}).catch(()=>{});
 if(img&&touchy())fetch(img).then(r=>r.ok?r.blob():null).then(b=>{blob=b}).catch(()=>{});
 d.oninput=e=>{const t=e.target;if(t.id==='shto')to=t.value.trim();else if(t.id==='shtx')text=t.value;else if(t.id==='shsu')subject=t.value;else if(t.dataset.pin)pins[+t.dataset.pin]=t.value.trim();else return;upd()};
 d.onclick=async e=>{if(e.target===d)return close();if(e.target.closest('#shgo')){if(!ready())e.preventDefault();return}
  const b=e.target.closest('[data-s]');if(!b)return;const s=b.dataset.s;
  if(s==='x')return close();
  if(s==='wa'||s==='mail'){if(shCh!==s){shCh=s;to='';draw();const n=d.querySelector(`[data-s="${s}"]`);n&&n.focus()}return}
  if(s==='client'||s==='guest'){if(who!==s){who=s;text=write();draw();const n=d.querySelector(`[data-s="${s}"]`);n&&n.focus()}return}
  if(s==='to'){to=b.dataset.v;$('#shto').value=to;go();return}
  if(s==='pub'){b.disabled=true;b.textContent='Publishing';await publish();if(d.classList.contains('on')&&d.querySelector('.shr')){draw();if(!dirty)toast('Published. You can send it now.')}return}
  if(!ready())return;
  if(s==='copy')navigator.clipboard.writeText(full()).then(()=>toast('Message copied'));
  if(s==='pic'){const f=blob&&new File([blob],(c.slug||'gallery')+'.jpg',{type:blob.type||'image/jpeg'}),data=f&&navigator.canShare({files:[f]})?{files:[f],text:full()}:{text:full()};navigator.clipboard&&navigator.clipboard.writeText(full()).catch(()=>{});navigator.share(data).catch(()=>{})}
  if(s==='rich'){const body=full(),html=`<div style="font-family:Georgia,serif;color:#1b1a18;max-width:600px">${img?`<a href="${esc(url)}"><img src="${esc(img)}" width="600" alt="${esc(plain)}" style="width:100%;max-width:600px;height:auto;border:0"></a>`:''}<h1 style="font-weight:400;font-size:32px;margin:22px 0 12px">${esc(plain)}</h1><p style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6">${esc(body.split('\n').filter(l=>l.trim()!==url).join('\n')).replace(/\n/g,'<br>')}</p><p><a href="${esc(url)}" style="display:inline-block;background:#1b1a18;color:#ffffff;text-decoration:none;font-family:Arial,sans-serif;font-size:15px;padding:13px 24px">Open the gallery</a></p></div>`;
   try{await navigator.clipboard.write([new ClipboardItem({'text/html':new Blob([html],{type:'text/html'}),'text/plain':new Blob([body],{type:'text/plain'})})]);toast('Copied. Paste it in your email.')}catch{toast('This browser could not copy the picture. Use Open email instead.')}}};
}
document.head.insertAdjacentHTML('beforeend',`<style>
.shr{position:relative;width:min(920px,95vw)!important;max-height:92dvh;overflow:auto;padding:0!important;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr)}
.shx{position:absolute;right:12px;top:12px;z-index:3;width:40px;height:40px;padding:0;border-radius:50%}
.shp{display:grid;background:#0b0a09;min-height:100%}.shp>*{align-self:center;justify-self:center}
.shwa{align-self:stretch!important;width:100%;display:grid;align-content:center;padding:26px 22px;background:#e9e2d8}
.shb{justify-self:end;width:min(330px,100%);padding:4px;border-radius:12px 2px 12px 12px;background:#dcf5cf;color:#14201a;box-shadow:0 1px 2px #0003;font:400 14px/1.45 Inter,system-ui,sans-serif}
.shl{border-radius:9px;overflow:hidden;background:#cbe8bd;padding-bottom:9px}.shl img{display:block;width:100%;aspect-ratio:1.91;object-fit:cover;margin-bottom:9px}.shl b,.shl small{display:block;padding:0 10px;color:inherit;font-size:14px;margin:0}.shl small{font-size:12px;opacity:.7}
.shb p{margin:7px 7px 0;white-space:pre-line;overflow-wrap:anywhere}.shb u{color:#0a5a9c;text-decoration:underline}.shb time{display:block;text-align:right;font-size:11px;opacity:.6;padding:0 7px 3px}.shp mark{background:#ffd98a;color:#3a2600;padding:0 5px;border-radius:4px}
.shml{width:calc(100% - 44px);max-width:380px;margin:26px 0;background:#fff;color:#1b1a18;border-radius:12px;overflow:hidden;font:400 14px/1.55 Inter,system-ui,sans-serif}.shml .shs{margin:0;padding:13px 18px;font-weight:600;border-bottom:1px solid #e6e2dc}.shml img{display:block;width:100%;aspect-ratio:1.91;object-fit:cover}.shml h3{font:500 27px/1.15 var(--client);margin:18px 18px 6px;color:inherit}.shml p:last-child{margin:0 18px 20px;white-space:pre-line;overflow-wrap:anywhere}.shml u{color:#0a5a9c}
.shc{padding:24px 24px 20px}.shc h2{margin:0 44px 14px 0!important;font-size:27px!important;line-height:1.15}.shc .field{margin-top:13px}.shc .field label i{font-style:normal;opacity:.7}.shc textarea,.ctd textarea{width:100%;resize:vertical;font-size:14px;line-height:1.5}
.shseg{display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:4px;border:1px solid var(--line);border-radius:13px}.shseg button{min-height:42px;border:0;border-radius:10px;background:none;color:var(--muted);font-weight:500}.shseg button.on{background:var(--p3);color:var(--fg)}
.shwho{margin-bottom:9px}
.shch{display:flex;flex-wrap:wrap;gap:7px;margin-top:8px}.shch:empty{display:none}.shch button{min-height:36px;padding:0 13px;border-radius:99px;font-size:13px}
.sha{display:grid;grid-template-columns:1.35fr 1fr;gap:9px;margin-top:16px}.sha>*{display:flex!important;align-items:center;justify-content:center;min-height:48px;border-radius:12px;font-weight:600;font-size:14px;text-align:center}.sha .btn2.primary{background:var(--gold);border-color:var(--gold);color:#17120b}.sha .off{opacity:.45}.shn{display:block;margin-top:10px;color:var(--muted);font-size:12.5px}
.shpub{display:flex;align-items:center;gap:14px;margin-bottom:14px;padding:12px 14px;border:1px solid var(--gold);border-radius:12px}.shpub p{margin:0;font-size:13px;flex:1}.shpub button{flex:none}
@media(max-width:760px){.shr{grid-template-columns:1fr}.shwa{padding:22px 16px 18px}.shb p{max-height:7.4em;overflow:hidden}.shml{margin:20px 0}.shml p:last-child{max-height:7.4em;overflow:hidden}.shc{padding:18px 16px 0}.shc input,.shc textarea,.ctd input,.ctd textarea{font-size:16px!important}.sha{position:sticky;bottom:0;margin:14px -16px 0;padding:12px 16px;background:var(--p);border-top:1px solid var(--line)}.shn{margin:0 0 16px}}
.setbody:has(.bk){max-width:1100px}.bkh{display:flex;align-items:flex-start;justify-content:space-between;gap:18px}.bkh p{margin:4px 0 0}.bkh .primary{flex:none}
.bkt{display:grid;grid-template-columns:minmax(0,1fr) 200px;gap:10px;margin:18px 0 8px}.bkt select,.bkt input{width:100%}
.bkr{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr) auto;gap:18px;align-items:center;padding:14px 0;border-top:1px solid var(--line2)}.bkr.em{grid-template-columns:minmax(0,1.4fr) minmax(0,1fr) 92px auto}
#bkl button.bkw{display:flex;align-items:center;gap:13px;min-width:0;height:auto;padding:0;border:0;background:none;text-align:left;font-weight:400;color:inherit}.bkw>span{min-width:0}.bkw b,.bkw small{display:block;overflow-wrap:anywhere}.bkw b{font-size:15px;font-weight:500}.bkw small{margin:2px 0 0;color:var(--muted);line-height:1.5}.bkw .bkn{color:var(--gold)}.bkw .av{font-style:normal}
.bkg{display:flex;flex-wrap:wrap;gap:6px;min-width:0}.bkgal{font-style:normal;font-size:12.5px;padding:4px 10px;border:1px solid var(--line);border-radius:99px;color:var(--fg)}.bkgal em{font-style:normal;color:var(--muted);margin-left:6px}.bkd{color:var(--muted);font-size:12.5px}
.bkb{display:flex;gap:7px;justify-content:flex-end}#bkl .bkb :is(button,.btn2){min-height:38px;height:38px;padding:0 12px;font-size:13px}.bka{margin-top:14px;padding-top:16px;border-top:1px solid var(--line2);justify-content:flex-start}
@media(max-width:1180px){.bkr:not(.em){grid-template-columns:minmax(0,1fr) minmax(0,.8fr)}.bkr:not(.em) .bkb{grid-column:1/-1;justify-content:flex-start}}
@media(max-width:900px){.bkr.em{grid-template-columns:minmax(0,1fr) auto}.bkr.em .bkd{text-align:right}.bkr.em .bkb{grid-column:auto}.bkr.em .bkw{grid-column:1/-1}.bkr.em .bkg{grid-column:1;grid-row:2}.bkr.em .bkd{display:none}}
@media(max-width:640px){.bkt{grid-template-columns:1fr}.bkr:not(.em){grid-template-columns:1fr;gap:11px}.bkr .bkb{flex-wrap:wrap}#bkl .bkb :is(button,.btn2){min-height:42px;height:42px}.bkh{flex-wrap:wrap}.bka{flex-wrap:wrap}.bka button{flex:1 1 100%}}
.cterr{margin:10px 0 0;color:var(--red);font-size:13px}.cterr:empty{display:none}
</style>`);
