import { createClient } from "npm:@supabase/supabase-js@2";
const cors={ "Access-Control-Allow-Origin":"*", "Access-Control-Allow-Headers":"content-type,x-gh-token,apikey,authorization", "Access-Control-Allow-Methods":"GET,POST,OPTIONS" };
const J=(b:unknown,s=200)=>new Response(JSON.stringify(b),{status:s,headers:{...cors,"Content-Type":"application/json"}});
const db=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
async function owner(token:string){if(!token)return null;const r=await fetch("https://api.github.com/repos/jashwanthpm/jp-portfolio",{headers:{Authorization:"Bearer "+token,Accept:"application/vnd.github+json","User-Agent":"jp-culling-master"}});if(!r.ok)return null;const j=await r.json();return j.permissions?.push?j.owner?.login:null;}
const safeName=(s:string)=>s.normalize("NFKD").replace(/[^a-zA-Z0-9._-]+/g,"_").replace(/^\.+/,"").slice(-160)||"preview-catalog";
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{headers:cors});
 if(req.method!=="POST")return J({error:"POST required"},405);
 try{
  const token=req.headers.get("x-gh-token")||"";
  const username=await owner(token);
  if(!username)return J({error:"Admin GitHub access required"},403);
  const body=await req.json();
  const action=body.action;
  if(action==="sign-upload"){
   const name=safeName(String(body.file_name||"catalog"));
   const size=Number(body.file_size||0);
   if(!Number.isFinite(size)||size<1||size>104857600)return J({error:"Catalog must be between 1 byte and 100 MB"},413);
   const path=username+"/"+Date.now()+"-"+crypto.randomUUID()+"-"+name;
   const {data,error}=await db.storage.from("culling-catalogs").createSignedUploadUrl(path);
   if(error||!data)return J({error:error?.message||"Could not prepare upload"},500);
   return J({signedUrl:data.signedUrl,token:data.token,path,username});
  }
  if(action==="complete"){
   const path=String(body.path||"");
   if(!path.startsWith(username+"/"))return J({error:"Invalid upload path"},403);
   const name=safeName(String(body.file_name||"catalog"));
   const size=Number(body.file_size||0);
   const type=String(body.content_type||"application/octet-stream").slice(0,150);
   const {data:files,error:checkErr}=await db.storage.from("culling-catalogs").list(path.split("/")[0],{search:path.split("/").slice(1).join("/")});
   if(checkErr)return J({error:checkErr.message},500);
   const file=files?.find(x=>x.name===path.split("/").slice(1).join("/"));
   if(!file)return J({error:"Uploaded file not found in storage"},404);
   const {data,error}=await db.from("jp_culling_catalog_uploads").insert({storage_path:path,file_name:name,content_type:type,file_size:size,uploaded_by:username}).select("id,storage_path,file_name,file_size,created_at").single();
   if(error)return J({error:error.message},500);
   return J({upload:data});
  }
  if(action==="delete"){
   const path=String(body.path||"");
   if(!path.startsWith(username+"/"))return J({error:"Invalid catalog path"},403);
   const {data:row,error:findErr}=await db.from("jp_culling_catalog_uploads").select("id,storage_path").eq("storage_path",path).eq("uploaded_by",username).maybeSingle();
   if(findErr||!row)return J({error:findErr?.message||"Catalog upload not found."},404);
   const {error:removeErr}=await db.storage.from("culling-catalogs").remove([path]);
   if(removeErr)return J({error:"Could not delete catalog file: "+removeErr.message},500);
   const {error:deleteErr}=await db.from("jp_culling_catalog_uploads").delete().eq("id",row.id).eq("uploaded_by",username);
   if(deleteErr)return J({error:deleteErr.message},500);
   return J({deleted:true});
  }
  if(action==="list"){
   const {data,error}=await db.from("jp_culling_catalog_uploads").select("id,storage_path,file_name,content_type,file_size,created_at").eq("uploaded_by",username).order("created_at",{ascending:false}).limit(50);
   if(error)return J({error:error.message},500);return J({uploads:data||[]});
  }
  if(action==="download"){
   const path=String(body.path||"");if(!path.startsWith(username+"/"))return J({error:"Invalid path"},403);
   const {data,error}=await db.storage.from("culling-catalogs").createSignedUrl(path,600);
   if(error||!data)return J({error:error?.message||"Could not create download"},500);
   return J({url:data.signedUrl});
  }
  return J({error:"Unknown action"},400);
 }catch(e){return J({error:e instanceof Error?e.message:"Request failed"},500)}
});