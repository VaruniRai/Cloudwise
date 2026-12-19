import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {mkdtemp,rm} from "node:fs/promises";
import path from "node:path";
import {setTimeout as delay} from "node:timers/promises";
test("HTTP route integration: estimate, save, open, list, share, validation, restart",async()=>{
 const dir=await mkdtemp(path.resolve(".test-"));
 const port=17000+Math.floor(Math.random()*20000);
 const base="http://127.0.0.1:"+port;
 const launch=()=>spawn(process.execPath,["scripts/dev-server.js"],{env:{...process.env,PORT:String(port),CLOUDWISE_LOCAL_DEMO:"1",CLOUDWISE_DEV_FILE:path.join(dir,"data.json"),ROLL_NO:"TEST",COMMIT_SHA:"abcdef123",SUPABASE_URL:""},stdio:"ignore"});
 let child=launch();
 async function ready(){for(let i=0;i<30;i++){try{if((await fetch(base+"/health")).ok)return}catch{}await delay(100)}throw Error("Local server not reachable")}
 const post=(route,body)=>fetch(base+route,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
 try{
  await ready();
  assert.deepEqual(await (await fetch(base+"/health")).json(),{roll_no:"TEST",problem:2,commit:"abcdef1"});
  assert.match(await (await fetch(base)).text(),/CloudWise/);
  const w={name:"HTTP test",users:800,traffic:Array(24).fill(70),storageGB:100,dataOutGB:250,osControl:false,campusData:false};
  const e=await post("/api/estimate",w);assert.equal(e.status,200);assert.equal((await e.json()).recommendation.service,"PaaS");
  const bad=await post("/api/estimate",{...w,traffic:[1]});assert.equal(bad.status,400);
  const save=await post("/api/scenarios",w);assert.equal(save.status,201);const saved=await save.json();
  const save2=await post("/api/scenarios",{...w,name:"Campus data",campusData:true});assert.equal(save2.status,201);const second=await save2.json();
  assert.match(await (await fetch(base+saved.url)).text(),/CloudWise/);
  assert.equal((await (await fetch(base+"/api/scenarios/"+saved.id)).json()).result.workload.name,w.name);
  assert.equal((await (await fetch(base+"/api/scenarios/"+second.id)).json()).result.recommendation.deployment,"Hybrid");
  assert.equal((await (await fetch(base+"/api/scenarios")).json()).length,2);
  child.kill();await new Promise(resolve=>child.on("exit",resolve));child=launch();await ready();
  assert.equal((await (await fetch(base+"/api/scenarios")).json()).length,2);
 }finally{child.kill();await rm(dir,{recursive:true,force:true})}
});
