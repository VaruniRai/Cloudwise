import {json} from "../lib/http.js";
export default function handler(req,res){
  if(req.method!=="GET")return json(res,405,{error:"Use GET."});
  return json(res,200,{roll_no:process.env.ROLL_NO||"NOT_CONFIGURED",problem:2,commit:(process.env.VERCEL_GIT_COMMIT_SHA||process.env.COMMIT_SHA||"local").slice(0,7)});
}
