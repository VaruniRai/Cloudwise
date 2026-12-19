import {InputError} from "./calculator.js";
export function json(res,status,body){
  res.statusCode=status;
  res.setHeader("Content-Type","application/json; charset=utf-8");
  res.setHeader("Cache-Control","no-store");
  res.end(JSON.stringify(body));
}
export async function readJson(req){
  if(req.body!==undefined){
    if(typeof req.body==="string"){if(req.body.length>25000)throw new InputError("Body too large.");try{return JSON.parse(req.body)}catch{throw new InputError("Invalid JSON.");}}
    if(Buffer.isBuffer(req.body)){try{return JSON.parse(req.body.toString())}catch{throw new InputError("Invalid JSON.");}}
    return req.body;
  }
  let body="";
  for await(const chunk of req){body+=chunk;if(body.length>25000)throw new InputError("Body too large.");}
  try{return JSON.parse(body)}catch{throw new InputError("Invalid JSON.");}
}
export function wrap(fn){
  return async (req,res)=>{
    try{await fn(req,res);} catch(e){
      if(e instanceof InputError)return json(res,400,{error:e.message});
      console.error(e.message);
      return json(res,503,{error:"Service temporarily unavailable. Check database configuration or try again."});
    }
  };
}
