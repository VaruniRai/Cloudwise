import {calculate} from "../lib/calculator.js";
import {readJson,json,wrap} from "../lib/http.js";
import {save,list} from "../lib/store.js";
export default wrap(async(req,res)=>{
  if(req.method==="GET")return json(res,200,await list());
  if(req.method==="POST"){
    const result=calculate(await readJson(req));
    const row=await save(result.workload);
    return json(res,201,{...row,url:"/scenario/"+row.id});
  }
  return json(res,405,{error:"Use GET or POST."});
});
