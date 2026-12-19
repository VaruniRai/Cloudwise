// Production persists through Supabase PostgREST; only local dev uses the file adapter.
import {randomUUID} from "node:crypto";
import {readFile,writeFile} from "node:fs/promises";
const localMode=()=>process.env.CLOUDWISE_LOCAL_DEMO==="1"&&!process.env.VERCEL;
const localPath=()=>process.env.CLOUDWISE_DEV_FILE||".cloudwise-dev.json";
async function localRead(){try{return JSON.parse(await readFile(localPath(),"utf8"))}catch(e){if(e.code==="ENOENT")return [];throw e}}
async function remote(path,opts={}){
  const url=process.env.SUPABASE_URL?.replace(/\/$/,"");
  const key=process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!url||!key)throw new Error("Supabase environment variables missing.");
  const response=await fetch(url+"/rest/v1/scenarios"+path,{
    ...opts,headers:{apikey:key,...(key.startsWith("sb_secret_")?{}:{Authorization:"Bearer "+key}),"Content-Type":"application/json","Prefer":"return=representation",...opts.headers},
    signal:AbortSignal.timeout(10000)
  });
  if(!response.ok)throw new Error("Database HTTP "+response.status);
  return response.json();
}
export async function save(workload){
  const row={id:randomUUID(),name:workload.name,workload,created_at:new Date().toISOString()};
  if(localMode()){const rows=await localRead();rows.unshift(row);await writeFile(localPath(),JSON.stringify(rows,null,2));return row}
  return (await remote("",{method:"POST",body:JSON.stringify(row)}))[0];
}
export async function list(){
  if(localMode())return (await localRead()).slice(0,100).map(({id,name,created_at})=>({id,name,created_at}));
  return remote("?select=id,name,created_at&order=created_at.desc&limit=100");
}
export async function get(id){
  if(localMode())return (await localRead()).find(s=>s.id===id)||null;
  return (await remote("?id=eq."+encodeURIComponent(id)+"&select=id,name,workload,created_at&limit=1"))[0]||null;
}
