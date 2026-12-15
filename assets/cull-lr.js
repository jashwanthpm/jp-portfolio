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
 function naiveJpeg(u8){
  var starts=[],i=0,n=u8.length;
  while(i<n-3){i=u8.indexOf(0xFF,i);if(i<0)break;if(u8[i+1]===0xD8&&u8[i+2]===0xFF)starts.push(i);i++}
  var best=null;
  for(var k=0;k<starts.length;k++){
   var s0=starts[k],e0=(k+1<starts.length?starts[k+1]:n),j=e0-2;
   while(j>s0&&!(u8[j]===0xFF&&u8[j+1]===0xD9))j--;
   if(j<=s0)continue;var len=j+2-s0;
   if(!best||len>best.end-best.start)best={start:s0,end:j+2,w:0,h:0};
  }
  return best;
 }
 function pickLevel(levels,target){
  if(!levels.length)return null;
  var s=levels.slice().sort(function(a,b){return Math.max(a.w,a.h)-Math.max(b.w,b.h)});
  for(var i=0;i<s.length;i++)if(Math.max(s[i].w,s[i].h)>=target)return s[i];
  return s[s.length-1];
 }
 function jpegOrientation(u8,start,end){
  var i=start+2,limit=Math.min(end,u8.length);
  while(i+4<limit&&u8[i]===0xFF){
   var marker=u8[i+1];if(marker===0xDA||marker===0xD9)break;
   var len=(u8[i+2]<<8)|u8[i+3];if(len<2||i+2+len>limit)break;
   if(marker===0xE1&&len>=10&&u8[i+4]===0x45&&u8[i+5]===0x78&&u8[i+6]===0x69&&u8[i+7]===0x66){
    var t=i+10,le=u8[t]===0x49&&u8[t+1]===0x49,be=u8[t]===0x4D&&u8[t+1]===0x4D;
    if(!le&&!be)return 0;
    function u16(p){return le?(u8[p]|u8[p+1]<<8):(u8[p]<<8|u8[p+1])}
    function u32(p){return le?(u8[p]|u8[p+1]<<8|u8[p+2]<<16|u8[p+3]<<24):(u8[p]<<24|u8[p+1]<<16|u8[p+2]<<8|u8[p+3])}
    if(u16(t+2)!==42)return 0;
    var ifd=t+u32(t+4),count=u16(ifd);
    for(var n=0,p=ifd+2;n<count;n++,p+=12)if(u16(p)===0x0112){var v=u16(p+8);return v>=1&&v<=8?v:0}
    return 0;
   }
   i+=2+len;
  }
  return 0;
 }
 async function resize(blob,w,h,maxEdge,q,force,orientation,expectedW,expectedH){
  var bmp,alreadyOriented=false;
  try{bmp=await createImageBitmap(blob,{imageOrientation:'none'})}
  catch(e){bmp=await createImageBitmap(blob,{imageOrientation:'from-image'});alreadyOriented=true}
  var o=alreadyOriented?1:orientation;
  if(!o)o=expectedW&&expectedH&&((expectedW<expectedH)!==(bmp.width<bmp.height))?6:1;
  var srcW=bmp.width,srcH=bmp.height,
      sc=Math.min(1,maxEdge/Math.max(srcW,srcH)),
      sw=Math.max(1,Math.round(srcW*sc)),sh=Math.max(1,Math.round(srcH*sc)),
      swap=o>=5,W=swap?sh:sw,H=swap?sw:sh,cv,out;
  if(typeof OffscreenCanvas!=='undefined')cv=new OffscreenCanvas(W,H);else{cv=document.createElement('canvas');cv.width=W;cv.height=H}
  var g=cv.getContext('2d');g.imageSmoothingQuality='high';
  var transforms={
   1:[1,0,0,1,0,0],2:[-1,0,0,1,sw,0],3:[-1,0,0,-1,sw,sh],4:[1,0,0,-1,0,sh],
   5:[0,1,1,0,0,0],6:[0,1,-1,0,sh,0],7:[0,-1,-1,0,sh,sw],8:[0,-1,1,0,0,sw]
  };
  g.setTransform.apply(g,transforms[o]||transforms[1]);g.drawImage(bmp,0,0,sw,sh);
  if(bmp.close)bmp.close();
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
  this.pv=new Map();this.pvDirName='';this.cache=new Map();this.rawCache=new Map();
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
  var head=new Uint8Array(buf,0,32),txt=String.fromCharCode.apply(null,head.subarray(0,15));this.hdr=[head[18],head[19]];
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
   (joinFile?',f.baseName AS bn,f.extension AS ext,f.originalFilename AS orig,f.id_global AS fgid FROM Adobe_images i LEFT JOIN AgLibraryFile f ON f.id_local=i.rootFile':',NULL AS bn,NULL AS ext,NULL AS orig,NULL AS fgid FROM Adobe_images i')+' ORDER BY ct,i.id_local';
  var res=this.db.exec(sql),rows=res.length?res[0].values:[],photos=[];
  for(var k=0;k<rows.length;k++){
   var r=rows[k],name=r[11]?(r[11]+(r[12]?'.'+r[12]:'')):(r[13]||('Photo '+r[0]));
   if(r[10])name+=' ('+r[10]+')';
   var rating=Math.max(0,Math.min(5,Math.round(Number(r[2])||0))),pick=Number(r[3])||0;
   photos.push({id:Number(r[0]),gid:r[1]?String(r[1]):'',rating:rating,pick:pick<0?-1:(pick>0?1:0),color:r[4]||'',ct:r[5]||'',w:Number(r[6])||0,h:Number(r[7])||0,py:r[8]?String(r[8]).toUpperCase():'',virt:!!r[9],name:name,p:0,key:'',fgid:r[14]?String(r[14]):''});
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
  this.pv=new Map();this.pvDirName='';this.pvRoot=null;
  this.diag.match={files:0,photos:this.photos.length,by:{}};
  if(!this.dir)return;
  var root=null,pref=this.base+' Previews.lrdata',alt=null;
  for await(var ent of this.dir.entries()){
   if(ent[1].kind!=='directory'||!/Previews\.lrdata$/i.test(ent[0])||/smart/i.test(ent[0]))continue;
   if(ent[0]===pref){root=ent[1];this.pvDirName=ent[0];break}
   if(!alt){alt=ent}
  }
  if(!root&&alt){root=alt[1];this.pvDirName=alt[0]}
  if(!root)return;
  this.pvRoot=root;
  var self=this,dirs=0,q=[root],busy=0;
  async function walk(d){
   var subs=[];
   for await(var e of d.entries()){
    if(e[1].kind==='directory')subs.push(e[1]);
    else {
     /* Lightroom Classic 13.3+ stores previews as extensionless files ending in
        _90, _180, _320, _720, _1440, _2880, _4096, etc. Older catalogs use .lrprev. */
     var oldPreview=/\.lrprev$/i.test(e[0]),sizeMatch=!oldPreview&&e[0].match(/_(\d+)$/);
     if(oldPreview||sizeMatch){
      var stem=oldPreview?e[0].replace(/\.lrprev$/i,''):e[0].replace(/_\d+$/,'');
      var cut=stem.lastIndexOf('-'),uuid=(cut>0?stem.slice(0,cut):stem).toUpperCase();
      var rank=sizeMatch?Number(sizeMatch[1]):0,prior=self.pv.get(uuid);
      /* Keep the largest available size for each photo. */
      if(!prior||rank>(prior.rank||0))self.pv.set(uuid,{dir:d,name:e[0],rank:rank});
     }
    }
   }
   dirs++;if(step&&dirs%25===0)step('Finding previews',self.pv.size+' preview files found');
   return subs;
  }
  await new Promise(function(resolve,reject){
   (function next(){
    while(busy<8&&q.length){var d=q.shift();busy++;walk(d).then(function(subs){subs.forEach(function(x){q.push(x)});busy--;next()},reject)}
    if(!busy&&!q.length)resolve();
   })();
  });
  this.diag.match.files=this.pv.size;
  this.diag.sampleFiles=Array.from(this.pv.values()).slice(0,3).map(function(x){return x.name});
  this.diag.sampleIds=this.photos.slice(0,3).map(function(p){return p.gid+' / '+p.fgid});
  await this._autoMatch(step);
 };
 /* Lightroom versions link photos to preview files in different ways. Try each until (nearly) everything matches. */
 Catalog.prototype._autoMatch=async function(step){
  var self=this,photos=this.photos,n=photos.length,m=this.diag.match;m.by={};
  var byG=new Map();photos.forEach(function(p){if(p.gid)byG.set(p.gid.toUpperCase(),p);if(p.fgid)byG.set(p.fgid.toUpperCase(),p)});
  function count(){var c=0;for(var i=0;i<n;i++)if(photos[i].p)c++;return c}
  photos.forEach(function(p){p.p=0;p.key=''});
  var done=function(){return count()>=n*0.98};
  var b=count();
  photos.forEach(function(p){var k=p.py&&p.py!=='NONE'?p.py:'';if(k&&self.pv.has(k)){p.p=1;p.key=k}});m.by.pyramidIDCache=count()-b;
  if(!done()){b=count();photos.forEach(function(p){if(p.p)return;[p.gid,p.fgid].forEach(function(g){var k=g&&g.toUpperCase();if(!p.p&&k&&self.pv.has(k)){p.p=1;p.key=k}})});m.by.imageId=count()-b}
  if(!done()&&this.pv.size&&this.pvRoot){b=count();try{await this._viaPreviewsDb(byG)}catch(e){m.previewsDbError=String(e&&e.message||e)}m.by.previewsDb=count()-b}
  if(!done()&&this.pv.size&&this.pvRoot){b=count();try{await this._viaRootPixels(byG)}catch(e){m.rootPixelsError=String(e&&e.message||e)}m.by.rootPixels=count()-b}
  if(!done()&&this.pv.size){b=count();try{await this._viaHeaders(byG,step)}catch(e){m.headerError=String(e&&e.message||e)}m.by.fileHeaders=count()-b}
  m.matched=count();
 };
 /* The previews database is the authoritative link between catalog image IDs and .lrprev UUIDs.
    Do this before heuristics: pyramidIDCache is not populated consistently across Lightroom versions. */
 /* Lightroom stores the photo-to-preview relationship across two tables:
    ImageCacheEntry.imageId -> catalog Adobe_images.id_local
    ImageCacheEntry.uuid -> Pyramid.uuid -> the .lrprev filename UUID. */
 Catalog.prototype._viaPreviewsDb=async function(byG){
  var fh;
  try{fh=await this.pvRoot.getFileHandle('previews.db')}catch(e){this.diag.previewsDb={available:false,reason:'previews.db not found'};return}
  var f=await fh.getFile();
  if(f.size>600*1048576){this.diag.previewsDb={available:true,skipped:'database larger than 600 MB'};return}
  var SQL=await getSQL(),db=new SQL.Database(new Uint8Array(await f.arrayBuffer())),self=this;
  try{
   var tabs=db.exec("SELECT name FROM sqlite_master WHERE type='table'"),names=tabs.length?tabs[0].values.map(function(r){return r[0]}):[];
   function tableName(want){return names.filter(function(n){return n.toLowerCase()===want.toLowerCase()})[0]||''}
   var ice=tableName('ImageCacheEntry'),pyr=tableName('Pyramid');
   if(!ice||!pyr){this.diag.previewsDb={available:true,tables:names,reason:'ImageCacheEntry or Pyramid table not found'};return}
   function columns(t){return db.exec('PRAGMA table_info("'+t.replace(/"/g,'""')+'")')[0].values.map(function(r){return r[1]})}
   var ic=columns(ice),pc=columns(pyr),il={},pl={};
   ic.forEach(function(c){il[c.toLowerCase()]=c});pc.forEach(function(c){pl[c.toLowerCase()]=c});
   var imageCol=il.imageid,entryUuid=il.uuid,pyramidUuid=pl.uuid;
   if(!imageCol||!entryUuid||!pyramidUuid){this.diag.previewsDb={available:true,imageCacheEntryColumns:ic,pyramidColumns:pc,reason:'Expected imageId/uuid columns are missing'};return}
   var q=function(x){return '"'+x.replace(/"/g,'""')+'"'},
    sql='SELECT e.'+q(imageCol)+',p.'+q(pyramidUuid)+' FROM '+q(ice)+' e JOIN '+q(pyr)+' p ON UPPER(e.'+q(entryUuid)+')=UPPER(p.'+q(pyramidUuid)+')';
   var res=db.exec(sql),rows=res.length?res[0].values:[],matched=0,usable=0,missingFile=0;
   rows.forEach(function(r){
    var rawId=r[0],uuid=String(r[1]||'').toUpperCase();
    if(rawId===null||rawId===undefined||!uuid)return;
    var p=self.byId.get(Number(rawId))||byG.get(String(rawId).toUpperCase())||null;
    if(!p)return;
    if(!self.pv.has(uuid)){missingFile++;return}
    usable++;
    if(!p.p){p.p=1;p.key=uuid;matched++}
   });
   this.diag.previewsDb={available:true,imageCacheEntryColumns:ic,pyramidColumns:pc,rows:rows.length,matched:matched,rowsForCatalog:usable,missingPreviewFiles:missingFile};
  }finally{db.close()}
 };
 Catalog.prototype._viaRootPixels=async function(byG){
  var fh=await this.pvRoot.getFileHandle('root-pixels.db'),f=await fh.getFile();
  if(f.size>600*1048576)return;
  var SQL=await getSQL(),db=new SQL.Database(new Uint8Array(await f.arrayBuffer())),self=this,best=null,info={};
  try{
   var t0=db.exec("SELECT name FROM sqlite_master WHERE type='table'"),tabs=t0.length?t0[0].values.map(function(r){return r[0]}):[];
   tabs.forEach(function(t){
    var cols=db.exec('PRAGMA table_info("'+t+'")')[0].values.map(function(r){return r[1]});info[t]=cols;
    var c=db.exec('SELECT COUNT(*) FROM "'+t+'"');if(!c.length||!c[0].values[0][0]||c[0].values[0][0]>250000)return;
    for(var i=0;i<cols.length;i++)for(var j=0;j<cols.length;j++){
     if(i===j)continue;
     var r=db.exec('SELECT "'+cols[i]+'","'+cols[j]+'" FROM "'+t+'"');if(!r.length)continue;
     var rows=r[0].values,hit=0;
     for(var k=0;k<rows.length;k++){var a=rows[k][0],b=rows[k][1];if(typeof a==='string'&&typeof b==='string'&&self.pv.has(a.toUpperCase())&&byG.has(b.toUpperCase()))hit++}
     if(hit&&(!best||hit>best.hit))best={t:t,a:cols[i],b:cols[j],hit:hit,rows:rows};
    }
   });
   this.diag.rootPixels={tables:info,used:best?{table:best.t,preview:best.a,photo:best.b,rows:best.hit}:null};
   if(best)best.rows.forEach(function(r){
    var a=typeof r[0]==='string'?r[0].toUpperCase():'',b=typeof r[1]==='string'?r[1].toUpperCase():'',p=byG.get(b);
    if(p&&!p.p&&self.pv.has(a)){p.p=1;p.key=a}
   });
  }finally{db.close()}
 };
 /* last resort: the preview files themselves usually state which photo they belong to */
 Catalog.prototype._viaHeaders=async function(byG,step){
  var self=this,taken=new Set(this.photos.filter(function(p){return p.p}).map(function(p){return p.key})),
   list=Array.from(this.pv.entries()).filter(function(e){return!taken.has(e[0])}).slice(0,8000),i=0,done=0,re=/[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}/g;
  async function one(e){
   var f=await e[1].dir.getFileHandle(e[1].name).then(function(h){return h.getFile()}),buf=new Uint8Array(await f.slice(0,16384).arrayBuffer()),txt=String.fromCharCode.apply(null,buf.subarray(0,buf.length>8192?8192:buf.length)),mm=txt.match(re)||[];
   if(!self.diag.headerSample){self.diag.headerSample=txt.replace(/[^\x20-\x7e]+/g,'.').slice(0,360)}
   for(var k=0;k<mm.length;k++){var u=mm[k].toUpperCase();if(u===e[0])continue;var p=byG.get(u);if(p&&!p.p){p.p=1;p.key=e[0];break}}
   done++;if(step&&done%80===0)step('Finding previews','Matching '+done+' of '+list.length+' preview files');
  }
  var workers=[];for(var w=0;w<6;w++)workers.push((async function(){while(i<list.length)await one(list[i++])})());
  await Promise.all(workers);
 };

 /* ---------- pictures for the phone ---------- */
 Catalog.prototype.image=async function(id,variant){
  var key=id+variant,hit=this.cache.get(key);
  if(hit){this.cache.delete(key);this.cache.set(key,hit);return hit}
  var p=this.byId.get(id);if(!p||!p.p)return null;
  var ent=this.pv.get(p.key);if(!ent)return null;
  /* Read and index each Lightroom preview package once. Both the grid thumbnail
     and the full image reuse the same bytes/JPEG index instead of rescanning it. */
  var rawEntry=this.rawCache.get(p.key);
  if(rawEntry){this.rawCache.delete(p.key);this.rawCache.set(p.key,rawEntry)}
  else{
   var fh=await ent.dir.getFileHandle(ent.name),buf=await(await fh.getFile()).arrayBuffer(),u8=new Uint8Array(buf);
   var levels=scanJpegs(u8);
   if(!levels.length){var fallback=naiveJpeg(u8);if(fallback)levels=[fallback]}
   rawEntry={u8:u8,levels:levels};this.rawCache.set(p.key,rawEntry);
   while(this.rawCache.size>10)this.rawCache.delete(this.rawCache.keys().next().value);
  }
  var thumb=variant==='t',target=thumb?320:3840,lv=pickLevel(rawEntry.levels,target);
  if(!lv)return null;
  var raw=new Blob([rawEntry.u8.subarray(lv.start,lv.end)],{type:'image/jpeg'});
  var orientation=jpegOrientation(rawEntry.u8,lv.start,lv.end);\n  var out=await resize(raw,lv.w,lv.h,target,thumb?0.68:0.98,thumb||!lv.w,orientation,p.w,p.h);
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
    if(w>0||j>0){r.lock=true;r.hard=true;r.why=w>0?'write-ahead file':'journal file'}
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
  if((pr.lock&&(!this.ignoreLock||pr.hard))||pr.external){this.onSave&&this.onSave('blocked',pr);return'blocked'}
  this.saving=true;this.onSave&&this.onSave('saving');
  var snap=new Map(this.pending),t0=Date.now();
  try{
   await this.ensureBackup();
   var bytes=this.db.export();if(this.hdr&&bytes.length>20&&bytes[18]!==this.hdr[0]){bytes[18]=this.hdr[0];bytes[19]=this.hdr[1]}
   var w=await this.fh.createWritable();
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
  var old=new Map(this.photos.map(function(p){return[p.id,{rating:p.rating,pick:p.pick,p:p.p,key:p.key}]}));
  await this._readDb(step);
  var self0=this;this.photos.forEach(function(p){var o=old.get(p.id);if(o&&o.p){p.p=o.p;p.key=o.key}else{[p.gid,p.fgid,p.py].forEach(function(g){var k=g&&String(g).toUpperCase();if(!p.p&&k&&self0.pv.has(k)){p.p=1;p.key=k}})}});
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