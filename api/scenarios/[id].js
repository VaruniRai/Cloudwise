import {calculate} from "../../lib/calculator.js";
import {json,wrap} from "../../lib/http.js";
import {get} from "../../lib/store.js";
export default wrap(async(req,res)=>{
  if(req.method!=="GET")return json(res,405,{error:"Use GET."});
  const id=req.query?.id||new URL(req.url,"http://localhost").pathname.split("/").pop();
  if(typeof id!=="string"||!/^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.test(id))return json(res,400,{error:"Invalid scenario ID."});
  const row=await get(id);
  if(!row)return json(res,404,{error:"Scenario not found."});
  return json(res,200,{...row,result:calculate(row.workload)});
});
