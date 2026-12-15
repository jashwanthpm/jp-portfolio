/* Culling Master catalog engine (runs in your browser, on your laptop).
   Opens a Lightroom Classic catalog (.lrcat) directly, reads photos + ratings, pulls preview pictures out of the
   "... Previews.lrdata" folder, notices when Lightroom has the catalog open, and writes ratings back safely. */
(function(){
 var SQLJS=window.CULL_SQLJS||['https://cdn.jsdelivr.net/npm/sql.js@1.10.3/dist/','https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.10.3/'];
 var sqlP=null;
 function loadScript(src){return new Promise(function(ok,no){var s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=function(){no(new Error('load '+src))};document.head.appendChild(s)})}
 function getSQL(){
  if(sqlP)return sqlP;
  sqlP=(async function(){
   for(var i=0;i<SQLJS.length;i++){
    var base=SQLJS[i];
    try{if(!window.initSqlJs)await loadScript(base+'sql-wasm.js');return await window.initSqlJs({locateFile:function(f){return base+f}})}
    catch(e){window.initSqlJs=undefined}
   }
   sqlP=null;throw new Error('Could not load the catalog reader. Check your internet connection and try again.');
  })();
  return sqlP;
 }
 var sleep=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
 var MAXBYTES=1.6*1024*1024*1024;

 /* ---------- small helpers ---------- */
 async function exists(dir,name){
  try{await dir.getFileHandle(name);return true}
  catch(e){if(e&&e.name==='TypeMismatchError')return true;return false}
 }
 async function fileSize(dir,name){try{var h=await dir.getFileHandle(name);return(await h.getFile()).size}catch(e){return -1}}
 function stamp(){var d=new Date(),p=function(n){return String(n).padStart(2,'0')};return d.getFullYear()+p(d.getMonth()+1)+p(d.getDate())+'-'+p(d.getHours())+p(d.getMinutes())}

 /* ---------- JPEG level extraction from a .lrprev file ---------- */
 function parseJpeg(u8,s){
  var i=s+2,w=0,h=0,n=u8.length;
  while(i<n-1){
   if(u8[i]!==0xFF){i++;continue}
   var m=u8[i+1];
   if(m===0xFF){i++;continue}
   if(m===0xD9)return{start:s,end:i+2,w:w,h:h};
   if(m===0xD8||m===0x01||m===0x00||(m>=0xD0&&m<=0xD7)){i+=2;continue}
   var len=(u8[i+2]<<8)|u8[i+3];
   if(m>=0xC0&&m<=0xCF&&m!==0xC4&&m!==0xC8&&m!==0xCC){h=(u8[i+5]<<8)|u8[i+6];w=(u8[i+7]<<8)|u8[i+8]}
   if(m===0xDA){
    i+=2+len;
    while(i<n-1){
     if(u8[i]===0xFF){var b=u8[i+1];if(b===0x00||(b>=0xD0&&b<=0xD7)){i+=2;continue}if(b===0xFF){i++;continue}break}
     i++;
    }
    continue;
   }
   i+=2+len;
  }
  return null;
 }
 function scanJpegs(u8){
  var out=[],i=0,n=u8.length;
  while(i<n-3){
   i=u8.indexOf(0xFF,i);if(i<0||i>=n-3)break;
   if(u8[i+1]===0xD8&&u8[i+2]===0xFF){var r=parseJpeg(u8,i);if(r&&r.w>0&&r.h>0){out.push(r);i=r.end;continue}}
   i++;
  }
  return out;
 }
 function pickLevel(levels,target){
  if(!levels.length)return null;
  var s=levels.slice().sort(function(a,b){return Math.max(a.w,a.h)-Math.max(b.w,b.h)});
  for(var i=0;i<s.length;i++)if(Math.max(s[i].w,s[i].h)>=target)return s[i];
  return s[s.length-1];
 }
 async function resize(blob,w,h,maxEdge,q,force){
  if(!force&&Math.max(w,h)<=maxEdge*1.05)return blob;
  var bmp=await createImageBitmap(blob),sc=Math.min(1,maxEdge/Math.max(bmp.width,bmp.height)),W=Math.max(1,Math.round(bmp.width*sc)),H=Math.max(1,Math.round(bmp.height*sc)),cv,out;
  if(typeof OffscreenCanvas!=='undefined')cv=new OffscreenCanvas(W,H);else{cv=document.createElement('canvas');cv.width=W;cv.height=H}
  var g=cv.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(bmp,0,0,W,H);if(bmp.close)bmp.close();
  out=cv.convertToBlob?await cv.convertToBlob({type:'image/jpeg',quality:q}):await new Promise(function(r){cv.toBlob(r,'image/jpeg',q)});
  return out;
 }

 /* ---------- remembered folder (so next time is one click) ---------- */
 var IDB={
  open:function(){return new Promise(function(ok,no){var r=indexedDB.open('jp-culling-master',1);r.onupgradeneeded=function(){r.result.createObjectStore('kv')};r.onsuccess=function(){ok(r.result)};r.onerror=function(){no(r.error)}})},
  get:async function(k){try{var db=await IDB.open();return await new Promise(function(ok){var t=db.transaction('kv').objectStore('kv').get(k);t.onsuccess=function(){ok(t.result)};t.onerror=function(){ok(null)}})}catch(e){return null}},
  set:async function(k,v){try{var db=await IDB.open();return await new Promise(function(ok){var t=db.transaction('kv','readwrite');t.objectStore('kv').put(v,k);t.oncomplete=function(){ok(true)};t.onerror=function(){ok(false)}})}catch(e){return false}}
 };

 /* ---------- Catalog ---------- */
 function Catalog(dir,fh){
  this.dir=dir;this.fh=fh;this.name=fh.name;this.base=fh.name.replace(/\.lrcat$/i,'');
  this.db=null;this.photos=[];this.byId=new Map();this.pending=new Map();
  this.pv=new Map();this.pvDirName='';this.cache=new Map();
  this.mtime=0;this.size=0;this.ignoreLock=false;this.saving=false;this.timer=0;this.lastFlushMs=0;
  this.backupName='';this.onSave=null;this.diag={};this.ratingNotNull=false;
 }
 Catalog.scan=async function(dir){
  var found=[];
  for await(var ent of dir.entries()){
   var n=ent[0],h=ent[1];
   if(h.kind!=='file'||!/\.lrcat$/i.test(n))continue;
   if(/before-culling|backup/i.test(n))continue;
   var f=await h.getFile();found.push({name:n,handle:h,mtime:f.lastModified,size:f.size});
  }
  found.sort(function(a,b){return b.mtime-a.mtime});
  return found;
 };
 Catalog.sqlReady=getSQL;

 Catalog.prototype._readDb=async function(step){
  var file=await this.fh.getFile();
  if(file.size>MAXBYTES)throw new Error('This catalog is '+(file.size/1073741824).toFixed(1)+' GB, which is too big for the browser to open. Try a smaller catalog (one per shoot works best).');
  if(file.size<4096)throw new Error('That file is empty or is not a Lightroom catalog.');
  step&&step('Reading catalog','Loading '+Math.round(file.size/1048576)+' MB…');
  var buf=await file.arrayBuffer(),SQL=await getSQL();
  step&&step('Opening catalog','');
  if(this.db){try{this.db.close()}catch(e){}this.db=null}
  var head=new Uint8Array(buf,0,16),txt=String.fromCharCode.apply(null,head.subarray(0,15));
  if(txt!=='SQLite format 3')throw new Error('That is not a Lightroom catalog (.lrcat) file.');
  this.db=new SQL.Database(new Uint8Array(buf));buf=null;
  this.mtime=file.lastModified;this.size=file.size;
  var t=this.db.exec("SELECT name FROM sqlite_master WHERE type='table' AND name='Adobe_images'");
  if(!t.length)throw new Error('This file does not look like a Lightroom Classic catalog (no photo table found).');
  try{this.db.run('PRAGMA journal_mode=DELETE')}catch(e){}
  var cols=this.db.exec('PRAGMA table_info(Adobe_images)')[0].values.map(function(r){return{name:r[1],notnull:r[3]}}),has={};
  cols.forEach(function(c){has[c.name]=1;if(c.name==='rating')this.ratingNotNull=!!c.notnull},this);
  this.diag.columns=cols.length;this.diag.hasPyramid=!!has.pyramidIDCache;
  step&&step('Reading photos','');
  var col=function(n,alias,dflt){return has[n]?('i.'+n+' AS '+alias):((dflt||'NULL')+' AS '+alias)};
  var joinFile=!!this.db.exec("SELECT name FROM sqlite_master WHERE type='table' AND name='AgLibraryFile'").length&&has.rootFile;
  var sql='SELECT i.id_local AS id,'+col('id_global','gid')+','+col('rating','rating')+','+col('pick','pick')+','+col('colorLabels','color')+','+col('captureTime','ct')+','+col('fileWidth','w')+','+col('fileHeight','h')+','+col('pyramidIDCache','py')+','+col('masterImage','master')+','+col('copyName','copy')+
   (joinFile?',f.baseName AS bn,f.extension AS ext,f.originalFilename AS orig FROM Adobe_images i LEFT JOIN AgLibraryFile f ON f.id_local=i.rootFile':',NULL AS bn,NULL AS ext,NULL AS orig FROM Adobe_images i')+' ORDER BY ct,i.id_local';
  var res=this.db.exec(sql),rows=res.length?res[0].values:[],photos=[];
  for(var k=0;k<rows.length;k++){
   var r=rows[k],name=r[11]?(r[11]+(r[12]?'.'+r[12]:'')):(r[13]||('Photo '+r[0]));
   if(r[10])name+=' ('+r[10]+')';
   var rating=Math.max(0,Math.min(5,Math.round(Number(r[2])||0))),pick=Number(r[3])||0;
   photos.push({id:Number(r[0]),gid:r[1]?String(r[1]):'',rating:rating,pick:pick<0?-1:(pick>0?1:0),color:r[4]||'',ct:r[5]||'',w:Number(r[6])||0,h:Number(r[7])||0,py:r[8]?String(r[8]).toUpperCase():'',virt:!!r[9],name:name,p:0});
  }
  this.photos=photos;this.byId=new Map(photos.map(function(p){return[p.id,p]}));
 };

 Catalog.prototype.load=async function(step){
  await this._readDb(step);
  step&&step('Finding previews','');
  await this._indexPreviews(step);
  this.diag.photos=this.photos.length;
  this.diag.withPreview=this.photos.filter(function(p){return p.p}).length;
  return this;
 };

 Catalog.prototype._indexPreviews=async function(step){
  this.pv=new Map();this.pvDirName='';
  if(!this.dir)return;
  var root=null,pref=this.base+' Previews.lrdata',alt=null;
  for await(var ent of this.dir.entries()){
   if(ent[1].kind!=='directory'||!/Previews\.lrdata$/i.test(ent[0])||/smart/i.test(ent[0]))continue;
   if(ent[0]===pref){root=ent[1];this.pvDirName=ent[0];break}
   if(!alt){alt=ent}
  }
  if(!root&&alt){root=alt[1];this.pvDirName=alt[0]}
  if(!root)return;
  var tops=[];
  for await(var e1 of root.entries())if(e1[1].kind==='directory')tops.push(e1[1]);
  var subs=[];
  for(var a=0;a<tops.length;a++){for await(var e2 of tops[a].entries())if(e2[1].kind==='directory')subs.push(e2[1])}
  var self=this,done=0;
  async function walk(d){
   for await(var e3 of d.entries()){
    if(e3[1].kind!=='file'||!/\.lrprev$/i.test(e3[0]))continue;
    var stem=e3[0].replace(/\.lrprev$/i,''),cut=stem.lastIndexOf('-'),uuid=(cut>0?stem.slice(0,cut):stem).toUpperCase();
    self.pv.set(uuid,{dir:d,name:e3[0]});
   }
   done++;if(step&&done%40===0)step('Finding previews',done+' of '+subs.length+' folders');
  }
  var q=subs.slice(),workers=[];
  for(var w=0;w<8;w++)workers.push((async function(){while(q.length)await walk(q.shift())})());
  await Promise.all(workers);
  this._matchPreviews();
  /* fallback: some catalogs do not fill pyramidIDCache; root-pixels.db knows the link */
  var matched=this.photos.filter(function(p){return p.p}).length;
  if(this.photos.length&&matched<this.photos.length*0.5&&this.pv.size){
   try{await this._fallbackPyramid(root)}catch(e){this.diag.fallbackError=String(e&&e.message||e)}
  }
 };
 Catalog.prototype._matchPreviews=function(){
  for(var i=0;i<this.photos.length;i++){var p=this.photos[i];p.p=(p.py&&this.pv.has(p.py))?1:0}
 };
 Catalog.prototype._fallbackPyramid=async function(root){
  var fh=await root.getFileHandle('root-pixels.db'),f=await fh.getFile();
  if(f.size>400*1048576)return;
  var SQL=await getSQL(),db=new SQL.Database(new Uint8Array(await f.arrayBuffer()));
  try{
   var r=db.exec('SELECT uuid,fileUuid FROM Pyramid'),map=new Map();
   if(r.length)r[0].values.forEach(function(v){if(v[1])map.set(String(v[1]).toUpperCase(),String(v[0]).toUpperCase())});
   this.photos.forEach(function(p){if(!p.p&&p.gid&&map.has(p.gid.toUpperCase())){p.py=map.get(p.gid.toUpperCase())}});
   this._matchPreviews();this.diag.usedFallback=true;
  }finally{db.close()}
 };

 /* ---------- pictures for the phone ---------- */
 Catalog.prototype.image=async function(id,variant){
  var key=id+variant,hit=this.cache.get(key);
  if(hit){this.cache.delete(key);this.cache.set(key,hit);return hit}
  var p=this.byId.get(id);if(!p||!p.p)return null;
  var ent=this.pv.get(p.py);if(!ent)return null;
  var fh=await ent.dir.getFileHandle(ent.name),buf=await(await fh.getFile()).arrayBuffer(),u8=new Uint8Array(buf);
  var levels=scanJpegs(u8),thumb=variant==='t',target=thumb?320:1440,lv=pickLevel(levels,target);
  if(!lv)return null;
  var raw=new Blob([u8.subarray(lv.start,lv.end)],{type:'image/jpeg'});
  var out=await resize(raw,lv.w,lv.h,target,thumb?0.72:0.8,thumb);
  out.cmw=lv.w;out.cmh=lv.h;
  this.cache.set(key,out);
  if(this.cache.size>160)this.cache.delete(this.cache.keys().next().value);
  return out;
 };

 /* ---------- Lightroom open? changed outside? ---------- */
 Catalog.prototype.probe=async function(){
  var r={lock:false,why:'',external:false};
  if(this.dir){
   var n=this.name;
   if(await exists(this.dir,n+'.lock')){r.lock=true;r.why='lock file'}
   else{
    var w=await fileSize(this.dir,n+'-wal'),j=await fileSize(this.dir,n+'-journal');
    if(w>0||j>0){r.lock=true;r.why=w>0?'write-ahead file':'journal file'}
   }
  }
  try{var f=await this.fh.getFile();r.external=(f.lastModified!==this.mtime||f.size!==this.size)}catch(e){r.missing=true}
  return r;
 };

 /* ---------- ratings ---------- */
 Catalog.prototype._sql=function(id,v){
  var rating=(v.rating>0||this.ratingNotNull)?v.rating:null;
  this.db.run('UPDATE Adobe_images SET rating=?,pick=? WHERE id_local=?',[rating,v.pick,id]);
 };
 Catalog.prototype.rate=function(id,patch){
  var p=this.byId.get(id);if(!p)return null;
  var rating=patch.rating===undefined?p.rating:Math.max(0,Math.min(5,patch.rating|0)),pick=patch.pick===undefined?p.pick:(patch.pick<0?-1:(patch.pick>0?1:0));
  p.rating=rating;p.pick=pick;
  var v={rating:rating,pick:pick};
  this._sql(id,v);this.pending.set(id,v);this._schedule();
  return p;
 };
 Catalog.prototype._schedule=function(){
  if(this.timer)return;
  var self=this,delay=Math.min(15000,Math.max(1500,this.lastFlushMs*3));
  this.timer=setTimeout(function(){self.timer=0;self.flush()},delay);
 };
 Catalog.prototype.ensureBackup=async function(){
  if(this.backupName||!this.dir||this.noBackup)return;
  var name=this.base+'-before-culling-'+stamp()+'.lrcat';
  var f=await this.fh.getFile(),h=await this.dir.getFileHandle(name,{create:true}),w=await h.createWritable();
  await w.write(f);await w.close();this.backupName=name;
 };
 Catalog.prototype.flush=async function(){
  if(this.timer){clearTimeout(this.timer);this.timer=0}
  if(!this.pending.size||this.saving)return this.pending.size?'busy':'clean';
  var pr=await this.probe();
  if((pr.lock&&!this.ignoreLock)||pr.external){this.onSave&&this.onSave('blocked',pr);return'blocked'}
  this.saving=true;this.onSave&&this.onSave('saving');
  var snap=new Map(this.pending),t0=Date.now();
  try{
   await this.ensureBackup();
   var bytes=this.db.export(),w=await this.fh.createWritable();
   await w.write(bytes);await w.close();
   var f=await this.fh.getFile();this.mtime=f.lastModified;this.size=f.size;
   snap.forEach(function(v,k){var cur=this.pending.get(k);if(cur&&cur.rating===v.rating&&cur.pick===v.pick)this.pending.delete(k)},this);
   this.lastFlushMs=Date.now()-t0;this.lastSaved=Date.now();
   this.onSave&&this.onSave('saved');
  }catch(e){this.onSave&&this.onSave('error',e)}
  finally{this.saving=false;if(this.pending.size)this._schedule()}
  return'done';
 };

 /* Lightroom (or anything else) changed the file: read it again, keep our unsaved ratings on top. */
 Catalog.prototype.refresh=async function(step){
  var old=new Map(this.photos.map(function(p){return[p.id,{rating:p.rating,pick:p.pick}]})),oldPy=new Map(this.photos.map(function(p){return[p.id,p.py]}));
  await this._readDb(step);
  this._matchPreviews();
  var self=this;
  this.pending.forEach(function(v,id){var p=self.byId.get(id);if(p){p.rating=v.rating;p.pick=v.pick;self._sql(id,v)}else self.pending.delete(id)});
  var changed=[],added=0,removed=0;
  this.photos.forEach(function(p){var o=old.get(p.id);if(!o)added++;else if(o.rating!==p.rating||o.pick!==p.pick)changed.push(p.id)});
  old.forEach(function(v,k){if(!self.byId.has(k))removed++});
  this.cache.clear();
  if(this.pending.size)this._schedule();
  return{changed:changed,added:added,removed:removed};
 };
 Catalog.prototype.counts=function(){
  var c={total:this.photos.length,unrated:0,rated:0,picks:0,rejects:0,stars:[0,0,0,0,0,0],noPreview:0};
  this.photos.forEach(function(p){
   if(p.pick<0)c.rejects++;else if(p.rating>0){c.rated++;c.stars[p.rating]++}else c.unrated++;
   if(p.pick>0)c.picks++;if(!p.p)c.noPreview++;
  });
  return c;
 };
 Catalog.prototype.close=function(){if(this.timer)clearTimeout(this.timer);try{this.db&&this.db.close()}catch(e){}this.db=null};

 window.CullLR={Catalog:Catalog,IDB:IDB,scanJpegs:scanJpegs,sleep:sleep};
})();