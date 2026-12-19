import http from "node:http";
import {readFile} from "node:fs/promises";
import path from "node:path";
import estimate from "../api/estimate.js";
import health from "../api/health.js";
import scenarios from "../api/scenarios.js";
import scenario from "../api/scenarios/[id].js";
const publicDir=path.resolve("public");
if(!process.env.SUPABASE_URL&&!process.env.VERCEL) {
  process.env.CLOUDWISE_LOCAL_DEMO="1";
  console.log("Local demo only: scenario storage is .cloudwise-dev.json (not cloud).");
}
const types={".html":"text/html",".js":"text/javascript",".css":"text/css",".png":"image/png",".svg":"image/svg+xml"};
http.createServer(async(req,res)=>{
 const pathname=new URL(req.url,"http://localhost").pathname;
 if(pathname==="/health"||pathname==="/api/health")return health(req,res);
 if(pathname==="/api/estimate")return estimate(req,res);
 if(pathname==="/api/scenarios")return scenarios(req,res);
 if(pathname.startsWith("/api/scenarios/"))return scenario(req,res);
 const file=pathname==="/"||pathname.startsWith("/scenario/")?"index.html":pathname.replace(/^\//,"");
 const target=path.resolve(publicDir,file);
 if(!target.startsWith(publicDir+path.sep)){res.writeHead(403);return res.end()}
 try{const body=await readFile(target);res.setHeader("Content-Type",types[path.extname(target)]||"application/octet-stream");res.end(body)}catch{res.writeHead(404);res.end("Not found")}
}).listen(Number(process.env.PORT||3000),"0.0.0.0",()=>console.log("CloudWise: http://localhost:"+Number(process.env.PORT||3000)));
