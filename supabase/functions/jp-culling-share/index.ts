import { createClient } from "npm:@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"content-type,x-gh-token,apikey,authorization","Access-Control-Allow-Methods":"GET,POST,OPTIONS"};
const J=(b:unknown,s=200)=>new Response(JSON.stringify(b),{status:s,headers:{...cors,"Content-Type":"application/json"}});
const db=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
async function owner(token:string){if(!token)return null;const r=await fetch("https://api.github.com/repos/jashwanthpm/jp-portfolio",{headers:{Authorization:"Bearer "+token,Accept:"application/vnd.github+json","User-Agent":"jp-culling-master"}});if(!r.ok)return null;const j=await r.json();return j.permissions?.push?j.owner?.login:null;}
const clean=(s:string)=>s.normalize("NFKD").replace(/[^a-zA-Z0-9._-]+/g,"_").replace(/^\.+/,"").slice(-150)||"preview.jpg";
const token=()=>{const b=new Uint8Array(32);crypto.getRandomValues(b);return btoa(String.fromCharCode(...b)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=/g,"")};
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{headers:cors});
 if(req.method!=="POST")return J({error:"POST required"},405);
 try{
  const body=await req.json(),action=String(body.action||""),share=String(body.share_token||"");
  if(action==="view"){
   const {data:s,error}=await db.from("jp_culling_shared_sessions").select("id,name,created_at,updated_at,ready,last_seen_at,last_sync_at").eq("share_token",share).eq("ready",true).maybeSingle();
   if(error||!s)return J({error:"This shared culling link is unavailable."},404);
   const {data:photos,error:pe}=await db.from("jp_culling_shared_photos").select("id,file_name,file_size,sort_order,rating,rejected,storage_path,updated_at").eq("session_id",s.id).order("sort_order");
   if(pe)return J({error:pe.message},500);
   const list=photos||[],rows=[];
   for(let i=0;i<list.length;i+=40){
    const batch=await Promise.all(list.slice(i,i+40).map(async p=>{const {data:u}=await db.storage.from("culling-catalogs").createSignedUrl(p.storage_path,3600);return {...p,url:u?.signedUrl||null};}));
    rows.push(...batch);
   }
   return J({session:{id:s.id,name:s.name,created_at:s.created_at,updated_at:s.updated_at,last_seen_at:s.last_seen_at,last_sync_at:s.last_sync_at},photos:rows,server_time:new Date().toISOString()});
  }
  if(action==="updates"){
   const {data:s,error}=await db.from("jp_culling_shared_sessions").select("id,name,created_at,updated_at,ready,last_seen_at,last_sync_at").eq("share_token",share).eq("ready",true).maybeSingle();
   if(error||!s)return J({error:"This shared culling link is unavailable."},404);
   const since=String(body.since||s.created_at),known=new Set((Array.isArray(body.known_ids)?body.known_ids:[]).map(String));
   const {data:photos,error:pe}=await db.from("jp_culling_shared_photos").select("id,file_name,file_size,sort_order,rating,rejected,storage_path,updated_at").eq("session_id",s.id).gte("updated_at",since).order("sort_order").limit(10000);
   if(pe)return J({error:pe.message},500);
   const items=[];
   for(const p of photos||[]){
    let url=null;
    const {data:u}=await db.storage.from("culling-catalogs").createSignedUrl(p.storage_path,3600);url=u?.signedUrl||null;
    items.push({...p,url});
   }
   return J({session:{id:s.id,name:s.name,last_seen_at:s.last_seen_at,last_sync_at:s.last_sync_at},items,server_time:new Date().toISOString()});
  }
  if(action==="rate"){
   const {data:s,error}=await db.from("jp_culling_shared_sessions").select("id").eq("share_token",share).eq("ready",true).maybeSingle();
   if(error||!s)return J({error:"Shared link unavailable."},404);
   const photo_id=String(body.photo_id||""),rating=body.rating===null?null:Number(body.rating),rejected=!!body.rejected;
   if(rating!==null&&(!Number.isInteger(rating)||rating<0||rating>5))return J({error:"Rating must be 0–5 or null."},400);
   const {data,error:e}=await db.from("jp_culling_shared_photos").update({rating:rejected?null:rating,rejected,updated_at:new Date().toISOString()}).eq("id",photo_id).eq("session_id",s.id).select("id").maybeSingle();
   if(e||!data)return J({error:e?.message||"Photo not found in this session."},404);
   await db.from("jp_culling_shared_sessions").update({updated_at:new Date().toISOString()}).eq("id",s.id);
   return J({saved:true});
  }
  const username=await owner(req.headers.get("x-gh-token")||"");
  if(!username)return J({error:"Admin GitHub access required."},403);
  if(action==="create-web"){
   const name=String(body.name||"Web culling session").slice(0,160);
   const photos=Array.isArray(body.photos)?body.photos:[];
   if(!photos.length||photos.length>500)return J({error:"Choose between 1 and 500 image previews."},400);
   const total=photos.reduce((n,p)=>n+Number(p.size||0),0);
   if(photos.some(p=>!Number.isFinite(Number(p.size))||Number(p.size)<1||Number(p.size)>25000000)||total>800000000)return J({error:"Each image must be under 25 MB and the session under 800 MB."},413);
   const share_token=token();
   const {data:s,error}=await db.from("jp_culling_shared_sessions").insert({share_token,name,uploaded_by:username,ready:false}).select("id").single();
   if(error||!s)return J({error:error?.message||"Could not create web culling session."},500);
   const output=[],paths=[];
   for(let i=0;i<photos.length;i++){
    const p=photos[i],file_name=clean(String(p.name||("preview-"+(i+1)+".jpg"))),storage_path=username+"/shared/"+s.id+"/"+String(i).padStart(4,"0")+"-"+crypto.randomUUID()+"-"+file_name;
    const {data:u,error:ue}=await db.storage.from("culling-catalogs").createSignedUploadUrl(storage_path);
    if(ue||!u){
     if(paths.length)await db.storage.from("culling-catalogs").remove(paths);
     await db.from("jp_culling_shared_sessions").delete().eq("id",s.id);
     return J({error:ue?.message||"Could not prepare image upload."},500);
    }
    paths.push(storage_path);
    const {error:pe}=await db.from("jp_culling_shared_photos").insert({session_id:s.id,storage_path,file_name,file_size:Number(p.size),sort_order:i});
    if(pe){
     await db.storage.from("culling-catalogs").remove(paths);
     await db.from("jp_culling_shared_sessions").delete().eq("id",s.id);
     return J({error:pe.message},500);
    }
    output.push({name:file_name,size:Number(p.size),signedUrl:u.signedUrl,token:u.token,path:storage_path});
   }
   return J({session_id:s.id,share_token,photos:output});
  }
  if(action==="delete"){
   const username=await owner(req.headers.get("x-gh-token")||"");
   if(!username)return J({error:"Admin GitHub access required."},403);
   const id=String(body.session_id||"");
   const {data:s,error:se}=await db.from("jp_culling_shared_sessions").select("id,catalog_path,catalog_upload_id,uploaded_by").eq("id",id).eq("uploaded_by",username).maybeSingle();
   if(se||!s)return J({error:se?.message||"Catalog session not found."},404);
   const {data:photos,error:pe}=await db.from("jp_culling_shared_photos").select("storage_path").eq("session_id",id);
   if(pe)return J({error:pe.message},500);
   const paths=(photos||[]).map(x=>x.storage_path).filter(Boolean);
   if(s.catalog_path)paths.push(s.catalog_path);
   for(let i=0;i<paths.length;i+=100){
    const {error:re}=await db.storage.from("culling-catalogs").remove(paths.slice(i,i+100));
    if(re)return J({error:"Could not remove catalog storage: "+re.message},500);
   }
   const {error:photoDelete}=await db.from("jp_culling_shared_photos").delete().eq("session_id",id);
   if(photoDelete)return J({error:photoDelete.message},500);
   if(s.catalog_upload_id){
    const {data:u}=await db.from("jp_culling_catalog_uploads").select("id,storage_path").eq("id",s.catalog_upload_id).eq("uploaded_by",username).maybeSingle();
    if(u){
     if(u.storage_path&&u.storage_path!==s.catalog_path){
      const {error:ue}=await db.storage.from("culling-catalogs").remove([u.storage_path]);
      if(ue)return J({error:"Catalog upload cleanup failed: "+ue.message},500);
     }
     const {error:ud}=await db.from("jp_culling_catalog_uploads").delete().eq("id",u.id).eq("uploaded_by",username);
     if(ud)return J({error:ud.message},500);
    }
   }
   const {error:sd}=await db.from("jp_culling_shared_sessions").delete().eq("id",id).eq("uploaded_by",username);
   if(sd)return J({error:sd.message},500);
   return J({deleted:true,removed_files:paths.length});
  }
  if(action==="create"){
   const name=String(body.name||"Culling session").slice(0,160),photos=Array.isArray(body.photos)?body.photos:[];
   if(!photos.length||photos.length>500)return J({error:"Package must contain between 1 and 500 preview images."},400);
   const total=photos.reduce((n,p)=>n+Number(p.size||0),0);
   if(photos.some(p=>!Number.isFinite(Number(p.size))||Number(p.size)<1||Number(p.size)>25000000)||total>800000000)return J({error:"Each preview must be under 25 MB and the session under 800 MB."},413);
   const catalog=body.catalog&&typeof body.catalog==="object"?body.catalog:null;
   if(!catalog||!catalog.name||!Number.isFinite(Number(catalog.size))||Number(catalog.size)<1||Number(catalog.size)>100000000)return J({error:"A Lightroom catalog file under 100 MB is required in the package."},400);
   const share_token=token();
   const {data:s,error}=await db.from("jp_culling_shared_sessions").insert({share_token,name,uploaded_by:username,ready:false}).select("id").single();
   if(error||!s)return J({error:error?.message||"Could not create session."},500);
   const catalogPath=username+"/shared/"+s.id+"/catalog-"+crypto.randomUUID()+"-"+clean(String(catalog.name));
   const {data:catalogUpload,error:catalogErr}=await db.storage.from("culling-catalogs").createSignedUploadUrl(catalogPath);
   if(catalogErr||!catalogUpload){await db.from("jp_culling_shared_sessions").delete().eq("id",s.id);return J({error:catalogErr?.message||"Could not prepare catalog upload."},500);}
   const {error:catalogMetaErr}=await db.from("jp_culling_shared_sessions").update({catalog_path:catalogPath,catalog_name:clean(String(catalog.name)),catalog_size:Number(catalog.size)}).eq("id",s.id);
   if(catalogMetaErr){await db.from("jp_culling_shared_sessions").delete().eq("id",s.id);return J({error:catalogMetaErr.message},500);}
   const output=[];
   for(let i=0;i<photos.length;i++){
    const p=photos[i],file_name=clean(String(p.name||"preview.jpg")),storage_path=username+"/shared/"+s.id+"/"+String(i).padStart(4,"0")+"-"+crypto.randomUUID()+"-"+file_name;
    const {data:u,error:ue}=await db.storage.from("culling-catalogs").createSignedUploadUrl(storage_path);
    if(ue||!u){await db.from("jp_culling_shared_sessions").delete().eq("id",s.id);return J({error:ue?.message||"Could not prepare preview upload."},500);}
    const {error:pe}=await db.from("jp_culling_shared_photos").insert({session_id:s.id,storage_path,file_name,file_size:Number(p.size),sort_order:i});
    if(pe){await db.from("jp_culling_shared_sessions").delete().eq("id",s.id);return J({error:pe.message},500);}
    output.push({name:file_name,size:Number(p.size),signedUrl:u.signedUrl,token:u.token,path:storage_path});
   }
   return J({session_id:s.id,share_token,catalog:{signedUrl:catalogUpload.signedUrl,path:catalogPath,name:String(catalog.name),size:Number(catalog.size)},photos:output});
  }
  if(action==="finish"){
   const id=String(body.session_id||"");
   const {data:s,error}=await db.from("jp_culling_shared_sessions").update({ready:true,updated_at:new Date().toISOString()}).eq("id",id).eq("uploaded_by",username).select("share_token").single();
   if(error||!s)return J({error:error?.message||"Could not publish session."},500);
   return J({share_token:s.share_token});
  }
  if(action==="list"){
   const {data,error}=await db.from("jp_culling_shared_sessions").select("id,name,share_token,created_at,updated_at,ready,last_seen_at,last_sync_at,last_sync_error,catalog_path,catalog_upload_id").eq("uploaded_by",username).order("created_at",{ascending:false}).limit(40);
   if(error)return J({error:error.message},500);
   const sessions=[];
   for(const s of data||[]){
    const {data:photos}=await db.from("jp_culling_shared_photos").select("rating,rejected").eq("session_id",s.id);
    const p=photos||[];sessions.push({...s,counts:{total:p.length,stars:[0,1,2,3,4,5].map(n=>p.filter(x=>x.rating===n&&!x.rejected).length),selected:p.filter(x=>x.rating>=1&&!x.rejected).length,picks:p.filter(x=>x.rating===1).length,heroes:p.filter(x=>x.rating===5).length,rejects:p.filter(x=>x.rejected).length,unrated:p.filter(x=>x.rating===null&&!x.rejected).length}});
   }
   return J({sessions});
  }
  return J({error:"Unknown action."},400);
 }catch(e){return J({error:e instanceof Error?e.message:"Request failed."},500)}
});