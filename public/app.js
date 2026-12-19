const $=id=>document.getElementById(id);
const templates={
 erp:[12,9,8,7,8,14,30,70,150,260,290,230,180,245,265,230,170,100,55,35,25,20,15,12],
 food:[25,12,8,6,7,15,40,65,75,90,130,290,420,370,230,160,130,190,460,520,410,220,110,55],
 shop:[30,20,15,12,12,20,40,85,135,220,260,300,310,270,250,260,320,430,520,430,310,180,100,50],
 steady:Array(24).fill(100)
};
const names={erp:"College ERP",food:"Food delivery",shop:"Online storefront",steady:"Steady workload"};
const money=n=>"₹"+Number(n).toLocaleString("en-IN",{maximumFractionDigits:2});
const count=n=>Number(n).toLocaleString("en-IN");
const el=(tag,content,cls)=>{const e=document.createElement(tag);if(content!==undefined)e.textContent=content;if(cls)e.className=cls;return e};
let state=null;
let activeView="advisor";
let scenarioList=[];
let loading=false;
let estimateDirty=false;
function setView(name){
 activeView=name;
 document.querySelectorAll(".view").forEach(e=>e.classList.toggle("hidden",e.id!==name));
 document.querySelectorAll(".nav").forEach(b=>b.classList.toggle("active",b.dataset.view===name));
 $("page-label").textContent={advisor:"Cost advisor",scenarios:"Saved scenarios",rules:"How we decide"}[name];
 if(name==="scenarios")loadList();if(name==="advisor"&&state)drawCharts();window.scrollTo(0,0);
}
document.querySelectorAll("[data-view]").forEach(b=>b.addEventListener("click",()=>setView(b.dataset.view)));
function trafficValues(){return $("traffic").value.trim().split(/[\s,;]+/).map(Number)}
function mini(){
 const values=trafficValues(); const wrap=$("minichart");wrap.replaceChildren();
 if(values.length!==24||values.some(v=>!Number.isFinite(v)||v<0))return;
 const max=Math.max(1,...values);
 values.forEach(v=>{const b=el("i");b.style.height=Math.max(3,v/max*100)+"%";wrap.append(b)});
}
function assignTemplate(key){
 if(!templates[key])return;
 $("traffic").value=templates[key].join(", ");$("name").value=names[key];
 mini();
}
function setWorkload(w){
 $("name").value=w.name;$("users").value=w.users;$("storage").value=w.storageGB;$("transfer").value=w.dataOutGB;
 $("os").checked=w.osControl;$("campus").checked=w.campusData;$("traffic").value=w.traffic.join(", ");
 $("template").value=Object.keys(templates).find(k=>templates[k].every((v,i)=>v===w.traffic[i]))||"custom";mini();
}
function workload(){
 return {name:$("name").value,users:Number($("users").value),storageGB:Number($("storage").value),dataOutGB:Number($("transfer").value),
 traffic:trafficValues(),osControl:$("os").checked,campusData:$("campus").checked};
}
async function api(path,options={}){
 const r=await fetch(path,{...options,headers:{"Content-Type":"application/json",...options.headers}});
 let data;try{data=await r.json()}catch{throw Error("The server did not return JSON.");}
 if(!r.ok)throw Error(data.error||"Request failed");return data;
}
function setDirty(){
 estimateDirty=true;$("save").disabled=true;$("save-status").textContent="Calculate the edited workload before saving.";
}
$("workload").addEventListener("input",setDirty);
$("template").addEventListener("change",()=>{assignTemplate($("template").value);setDirty()});
$("traffic").addEventListener("input",()=>{$("template").value="custom";mini()});
$("workload").addEventListener("submit",e=>{e.preventDefault();estimate()});
async function estimate(){
 if(loading)return;loading=true;$("estimate").disabled=true;$("estimate").textContent="Calculating…";$("error").textContent="";
 try{const data=await api("/api/estimate",{method:"POST",body:JSON.stringify(workload())});state=data;estimateDirty=false;render(data);$("save").disabled=false;$("save-status").textContent="";}
 catch(e){$("error").textContent=e.message;$("save").disabled=true}
 finally{loading=false;$("estimate").disabled=false;$("estimate").textContent="Calculate estimate →"}
}
function tableRows(rows){
 const body=$("costtable");body.replaceChildren();
 rows.forEach(r=>{const tr=el("tr");if(r.id===state.cheapest)tr.className="bestrow";
  const first=el("td",r.label);first.title=r.detail;tr.append(first,...[r.compute,r.storage,r.transfer,r.total].map(v=>el("td",money(v))));body.append(tr)});
}
function render(r){
 $("report-workload").textContent=r.workload.name+" · "+count(r.workload.users)+" users · "+count(r.workload.storageGB)+" GB storage · "+count(r.workload.dataOutGB)+" GB out";
 $("model").textContent=r.recommendation.service;
 $("deploy").textContent=r.recommendation.deployment+" cloud";
 $("reason").textContent=r.recommendation.reason;$("deployreason").textContent=r.recommendation.deployReason;
 const cheapest=r.alternatives.find(a=>a.id===r.cheapest);
 $("lowest").textContent=money(cheapest.total);$("lowestlabel").textContent=cheapest.label;
 $("peak").textContent=count(Math.max(...r.workload.traffic));$("saving").textContent=money(r.paas.idealSavings);
 const max=Math.max(1,...r.alternatives.map(a=>a.total));const chart=$("costchart");chart.replaceChildren();
 r.alternatives.forEach(a=>{
   const row=el("div",undefined,"cost-row");row.append(el("span",a.label));
   const track=el("div",undefined,"bar-track"),bar=el("div",undefined,"bar"+(a.id===r.cheapest?" best":""));
   bar.style.width=(100*a.total/max)+"%";track.append(bar);row.append(track,el("span",money(a.total),"bar-value"));chart.append(row);
 });
 tableRows(r.alternatives);
 const mixed=$("mixed");mixed.replaceChildren(el("div",money(r.mixed.total),"mixed-number"),
  el("div",r.mixed.base+" reserved "+r.mixed.vm+" VM(s) + up to "+(r.mixed.peak-r.mixed.base)+" on-demand VM(s).","mixed-detail"),
  el("p","Save "+money(r.mixed.savings)+" per month on compute versus ideal on-demand IaaS.","hint"));
 $("breaknote").textContent=(r.breakEven.month?"On-premise reaches break-even at month "+r.breakEven.month+".":"No on-premise break-even within 60 months.")+" Compared with "+r.breakEven.cloudLabel+". Assumes no server replacement.";
 drawCharts();
}
function chartContext(canvas){
 const rect=canvas.getBoundingClientRect();if(rect.width<10)return null;
 const dpr=window.devicePixelRatio||1,w=rect.width,h=rect.height;
 canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
 const ctx=canvas.getContext("2d");ctx.scale(dpr,dpr);ctx.font="10px system-ui";return {ctx,w,h};
}
function axes(c,max,labels,format){
 const {ctx,w,h}=c; const box={x:45,y:13,w:w-58,h:h-41};
 const x=i=>box.x+i/(labels.length-1)*box.w,y=v=>box.y+box.h-(v/max)*box.h;
 ctx.strokeStyle="#dce7e7";ctx.fillStyle="#657782";ctx.textAlign="right";ctx.textBaseline="middle";
 for(let i=0;i<=4;i++){const val=max*i/4,yy=y(val);ctx.beginPath();ctx.moveTo(box.x,yy);ctx.lineTo(box.x+box.w,yy);ctx.stroke();ctx.fillText(format(val),box.x-5,yy);}
 ctx.textAlign="center";ctx.textBaseline="top";
 labels.forEach((v,i)=>{if(v!==null)ctx.fillText(v,x(i),box.y+box.h+8)});
 return {x,y,box};
}
function line(ctx,arr,x,y,color,dash=[]){
 ctx.strokeStyle=color;ctx.lineWidth=2.2;ctx.setLineDash(dash);ctx.beginPath();arr.forEach((v,i)=>i?ctx.lineTo(x(i),y(v)):ctx.moveTo(x(i),y(v)));ctx.stroke();ctx.setLineDash([]);
}
function drawCharts(){
 if(!state||activeView!=="advisor")return;
 const s=state[$("sim-type").value], c=chartContext($("elastic"));
 $("waste").textContent=s.wastePct+"%";$("ideal").textContent=money(s.idealSavings);$("actual").textContent=money(s.delayedSavings);
 $("breaches").textContent=s.breachHours.length?"SLA breach hours: "+s.breachHours.map(h=>String(h).padStart(2,"0")+":00").join(", "):"No SLA breaches in this traffic profile.";
 if(c){
 const {ctx}=c,max=Math.max(4,Math.ceil(s.fixed/4)*4);
 const ticks=Array.from({length:24},(_,i)=>i%4===0||i===23?String(i).padStart(2,"0")+":00":null);
 const {x,y,box}=axes(c,max,ticks,v=>String(Math.round(v)));
 const dx=box.w/23;
 ctx.fillStyle="#f8e2df";s.breachHours.forEach(h=>ctx.fillRect(Math.max(box.x,x(h)-dx/2),box.y,Math.min(box.x+box.w,x(h)+dx/2)-Math.max(box.x,x(h)-dx/2),box.h));
 line(ctx,Array(24).fill(s.fixed),x,y,"#9ba9ad",[5,4]);line(ctx,s.needs,x,y,"#087b71");line(ctx,s.served,x,y,"#5b84b1");
 }
 const b=state.breakEven,d=chartContext($("breakchart"));
 if(d){
 const max=Math.max(...b.cloud,...b.prem,1);const ticks=b.months.map(m=>m%15===0?String(m):null);
 const {x,y}=axes(d,max,ticks,v=>v>=100000?"₹"+(v/100000).toFixed(1)+"L":"₹"+Math.round(v/1000)+"k");
 line(d.ctx,b.cloud,x,y,"#087b71");line(d.ctx,b.prem,x,y,"#5b84b1");
 d.ctx.textAlign="left";d.ctx.textBaseline="bottom";d.ctx.fillStyle="#087b71";d.ctx.fillText("Cloud",49,11);d.ctx.fillStyle="#5b84b1";d.ctx.fillText("On-premise",100,11);
 }
}
$("sim-type").addEventListener("change",drawCharts);
window.addEventListener("resize",drawCharts);
$("print").addEventListener("click",()=>{if(state&&!estimateDirty)window.print();else $("error").textContent="Calculate the current workload before printing."});
$("save").addEventListener("click",async()=>{
 if(!state||estimateDirty)return;$("save").disabled=true;$("save-status").textContent="Saving…";
 try{
  const saved=await api("/api/scenarios",{method:"POST",body:JSON.stringify(state.workload)});
  const url=new URL(saved.url,location.origin).href;
  const a=el("a",url);a.href=url;
  const button=el("button","Copy link","link");button.type="button";
  button.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(url);button.textContent="Copied!"}catch{button.textContent="Select and copy the displayed link"}});
  $("save-status").replaceChildren(document.createTextNode("Saved. Share: "),a,document.createTextNode(" "),button);
 }catch(e){$("save-status").textContent=e.message}
 finally{$("save").disabled=false}
});
async function loadList(){
 $("scenario-status").textContent="Loading scenarios…";
 try{
  scenarioList=await api("/api/scenarios");
  $("scenario-status").textContent= scenarioList.length?scenarioList.length+" saved scenario(s)":"No saved scenarios yet. Save an estimate from the advisor.";
  const list=$("scenario-list");list.replaceChildren();
  for(const s of scenarioList){
    const row=el("div",undefined,"scenario-row");row.append(el("strong",s.name),el("small",new Date(s.created_at).toLocaleDateString()));
    const open=el("button","Open","secondary");open.addEventListener("click",()=>openScenario(s.id));row.append(open);
    const link=el("a","Share link");link.href="/scenario/"+s.id;row.append(link);list.append(row);
  }
  for(const id of ["select-a","select-b"]){const select=$(id);select.replaceChildren();scenarioList.forEach(s=>{const opt=el("option",s.name+" · "+s.id.slice(0,6));opt.value=s.id;select.append(opt)});}
  if(scenarioList.length>1)$("select-b").selectedIndex=1;
  $("compare").disabled=false;
 }catch(e){$("scenario-status").textContent=e.message;$("compare").disabled=true;}
}
$("refresh").addEventListener("click",loadList);
async function openScenario(id){
 try{
  const row=await api("/api/scenarios/"+encodeURIComponent(id));setWorkload(row.workload);state=row.result;estimateDirty=false;setView("advisor");render(state);$("save").disabled=false;$("save-status").textContent="Opened saved scenario: "+row.name;
 }catch(e){$("scenario-status").textContent=e.message;$("error").textContent=e.message}
}
$("compare").addEventListener("click",async()=>{
 const extract=s=>s.trim().split("/").filter(Boolean).pop()||"";
 const a=extract($("url-a").value)||$("select-a").value,b=extract($("url-b").value)||$("select-b").value,target=$("comparison");target.textContent="Comparing…";
 if(!a||!b||a===b){target.textContent="Choose two different scenarios or enter their shared URLs.";return;}
 try{
   const [x,y]=await Promise.all([api("/api/scenarios/"+encodeURIComponent(a)),api("/api/scenarios/"+encodeURIComponent(b))]);
   const table=el("table");const th=el("thead"), head=el("tr");head.append(el("th","Metric"),el("th",x.name),el("th",y.name));th.append(head);table.append(th);
   const tb=el("tbody");
   const rows=[["Recommended service",x.result.recommendation.service,y.result.recommendation.service],["Deployment",x.result.recommendation.deployment,y.result.recommendation.deployment],["Users",count(x.workload.users),count(y.workload.users)],["Peak req/s",count(Math.max(...x.workload.traffic)),count(Math.max(...y.workload.traffic))],...x.result.alternatives.map((v,i)=>[v.label,money(v.total),money(y.result.alternatives[i].total)]),["PaaS SLA breach hours",x.result.paas.breachHours.length,y.result.paas.breachHours.length],["Mixed plan",money(x.result.mixed.total),money(y.result.mixed.total)]];
   rows.forEach(r=>{const tr=el("tr");tr.append(...r.map(v=>el("td",v)));tb.append(tr)});table.append(tb);const wrapper=el("div",undefined,"table-wrap");wrapper.append(table);target.replaceChildren(wrapper);
 }catch(e){target.textContent=e.message}
});
const sharedMatch=location.pathname.match(/^\/scenario\/([^/]+)$/);
assignTemplate("erp");$("save").disabled=true;
if(sharedMatch)openScenario(sharedMatch[1]);else estimate();
