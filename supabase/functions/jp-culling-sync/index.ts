import { createClient } from "npm:@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"content-type,x-gh-token,apikey,authorization","Access-Control-Allow-Methods":"POST,OPTIONS"};
const J=(b:unknown,s=200)=>new Response(JSON.stringify(b),{status:s,headers:{...cors,"Content-Type":"application/json"}});
const db=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
async function owner(token:string){if(!token)return null;const r=await fetch("https://api.github.com/repos/jashwanthpm/jp-portfolio",{headers:{Authorization:"Bearer "+token,Accept:"application/vnd.github+json","User-Agent":"jp-culling-sync"}});if(!r.ok)return null;const j=await r.json();return j.permissions?.push?j.owner?.login:null;}
function randomToken(bytes=32){const b=new Uint8Array(bytes);crypto.getRandomValues(b);return btoa(String.fromCharCode(...b)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=/g,"");}
async function hash(s:string){const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s));return Array.from(new Uint8Array(d)).map(x=>x.toString(16).padStart(2,"0")).join("");}
async function syncSession(id:string,key:string){if(!id||!key)return null;const h=await hash(key);const {data,error}=await db.from("jp_culling_shared_sessions").select("id,name,catalog_name,uploaded_by,ready,sync_key_hash").eq("id",id).eq("sync_key_hash",h).maybeSingle();return error||!data?null:data;}
const safe=(s:string)=>s.normalize("NFKD").replace(/[^a-zA-Z0-9._-]+/g,"_").replace(/^\.+/,"").slice(-180)||"photo.jpg";
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{headers:cors});
 if(req.method!=="POST")return J({error:"POST required"},405);
 try{
  const body=await req.json(),action=String(body.action||"");
  if(action==="create"||action==="rotate"){
   const username=await owner(req.headers.get("x-gh-token")||"");
   if(!username)return J({error:"Admin GitHub access required."},403);
   if(action==="create"){
    const uploadId=String(body.catalog_upload_id||"");
    const {data:u,error:ue}=await db.from("jp_culling_catalog_uploads").select("id,storage_path,file_name,file_size,uploaded_by").eq("id",uploadId).eq("uploaded_by",username).maybeSingle();
    if(ue||!u)return J({error:"Upload the .lrcat catalog first, then create its sync session."},404);
    const sync_key=randomToken(),share_token=randomToken();
    const {data:s,error}=await db.from("jp_culling_shared_sessions").insert({share_token,name:String(body.name||u.file_name).slice(0,160),uploaded_by:username,catalog_upload_id:u.id,catalog_path:u.storage_path,catalog_name:u.file_name,catalog_size:u.file_size,sync_key_hash:await hash(sync_key),ready:true,updated_at:new Date().toISOString()}).select("id,name,share_token,created_at").single();
    if(error||!s)return J({error:error?.message||"Could not create sync session."},500);
    return J({session_id:s.id,name:s.name,share_token:s.share_token,sync_key});
   }
   const id=String(body.session_id||"");
   const {data:s,error}=await db.from("jp_culling_shared_sessions").select("id").eq("id",id).eq("uploaded_by",username).maybeSingle();
   if(error||!s)return J({error:"Catalog session not found."},404);
   const sync_key=randomToken();
   const {error:up}=await db.from("jp_culling_shared_sessions").update({sync_key_hash:await hash(sync_key),updated_at:new Date().toISOString()}).eq("id",id);
   if(up)return J({error:up.message},500);
   return J({session_id:id,sync_key});
  }
  if(action==="pull"||action==="push"||action==="ping"){
   const s=await syncSession(String(body.session_id||""),String(body.sync_key||""));
   if(!s)return J({error:"Lightroom connection code is invalid or has been reset."},403);
   if(action==="ping"){
    const seen=new Date().toISOString();
    const heartbeatUpdate:Record<string,unknown>={last_seen_at:seen,last_sync_error:String(body.last_sync_error||"").slice(0,500)||null};
    if(body.last_sync_at&&Number.isFinite(Date.parse(String(body.last_sync_at))))heartbeatUpdate.last_sync_at=new Date(String(body.last_sync_at)).toISOString();
    const {error:heartbeatError}=await db.from("jp_culling_shared_sessions").update(heartbeatUpdate).eq("id",s.id);
    if(heartbeatError)return J({error:"Connection heartbeat failed: "+heartbeatError.message},500);
    return J({connected:true,name:s.name,catalog_name:s.catalog_name,last_seen_at:seen});
   }
   if(action==="pull"){
    const {data,error}=await db.from("jp_culling_shared_photos").select("id,photo_key,file_name,file_size,sort_order,rating,rejected,updated_at,source_path,local_identifier,lightroom_edit_time").eq("session_id",s.id).not("photo_key","is",null).order("sort_order").limit(10000);
    if(error)return J({error:error.message},500);
    return J({items:data||[],server_time:new Date().toISOString()});
   }
   const items=Array.isArray(body.items)?body.items:[];
   if(items.length>25)return J({error:"Sync batches are limited to 25 photos."},413);
   const output=[];
   for(const item of items){
    const key=String(item.photo_key||"");
    if(!/^[a-zA-Z0-9._-]{1,100}$/.test(key))return J({error:"Invalid Lightroom photo key."},400);
    const name=safe(String(item.file_name||"Photo"));
    const rating=item.rating===null||item.rating===undefined?null:Number(item.rating);
    if(rating!==null&&(!Number.isInteger(rating)||rating<0||rating>5))return J({error:"Rating must be 0–5 or null."},400);
    const rejected=!!item.rejected,order=Math.max(0,Math.min(1000000,Number(item.sort_order)||0));
    const path="sync/"+s.id+"/"+key+".jpg";
    const {data:existingPhoto}=await db.from("jp_culling_shared_photos").select("file_size").eq("session_id",s.id).eq("photo_key",key).maybeSingle();
    let bytes=0;
    if(item.preview_b64){
     const b64=String(item.preview_b64);
     if(b64.length>1800000)return J({error:"Preview is too large; send a smaller Lightroom thumbnail."},413);
     const raw=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));bytes=raw.byteLength;
     const {error:se}=await db.storage.from("culling-catalogs").upload(path,raw,{contentType:"image/jpeg",upsert:true,cacheControl:"3600"});
     if(se)return J({error:"Preview upload failed: "+se.message},500);
    }
    const row={session_id:s.id,photo_key:key,storage_path:path,file_name:name,file_size:bytes||Number(existingPhoto?.file_size)||0,sort_order:order,rating,rejected,source_path:String(item.source_path||"").slice(0,2000),local_identifier:String(item.local_identifier||"").slice(0,100),lightroom_edit_time:Number(item.lightroom_edit_time)||null,updated_at:new Date().toISOString()};
    const {data,error}=await db.from("jp_culling_shared_photos").upsert(row,{onConflict:"session_id,photo_key"}).select("photo_key,updated_at").single();
    if(error)return J({error:error.message},500);
    output.push(data);
   }
   await db.from("jp_culling_shared_sessions").update({updated_at:new Date().toISOString()}).eq("id",s.id);
   return J({saved:true,items:output,server_time:new Date().toISOString()});
  }
  return J({error:"Unknown action."},400);
 }catch(e){return J({error:e instanceof Error?e.message:"Request failed."},500)}
});
