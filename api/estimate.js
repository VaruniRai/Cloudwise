import {calculate} from "../lib/calculator.js";
import {json,readJson,wrap} from "../lib/http.js";
export default wrap(async(req,res)=>{
  if(req.method!=="POST")return json(res,405,{error:"Use POST."});
  return json(res,200,calculate(await readJson(req)));
});
