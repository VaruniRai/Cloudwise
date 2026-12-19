import {CONFIG as C} from "./config.js";

export class InputError extends Error {}
function number(value, name, max, integer=false) {
  if (typeof value !== "number" || !Number.isFinite(value) || value<0 || value>max || (integer && !Number.isInteger(value))) {
    throw new InputError(name + " must be " + (integer?"a whole number":"a number") + " between 0 and " + max + ".");
  }
  return value;
}
export function validate(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new InputError("Send a workload object.");
  if (!Array.isArray(input.traffic) || input.traffic.length!==C.hoursPerDay) throw new InputError("Traffic must contain exactly 24 hourly values.");
  if (typeof input.osControl!=="boolean" || typeof input.campusData!=="boolean") throw new InputError("osControl and campusData must be true or false.");
  if (input.name!==undefined && (typeof input.name!=="string" || input.name.length>80)) throw new InputError("Scenario name must have at most 80 characters.");
  return {
    name: (input.name||"Untitled workload").trim()||"Untitled workload",
    users:number(input.users,"Users",C.maxUsers,true),
    traffic:input.traffic.map((v,i)=>number(v,"Traffic at hour "+i,C.maxRps)),
    storageGB:number(input.storageGB,"Storage GB",C.maxGB),
    dataOutGB:number(input.dataOutGB,"Data-out GB",C.maxGB),
    osControl:input.osControl, campusData:input.campusData
  };
}
const required = (rps,capacity) => Math.max(C.minimumInstances,Math.ceil(rps/(capacity*C.targetUtilization)));
const sum = arr => arr.reduce((a,b)=>a+b,0);
const round = n => Math.round((n + Number.EPSILON)*100)/100;
const costs = (id,label,compute,storage,transfer,detail) => ({
  id,label,compute:round(compute),storage:round(storage),transfer:round(transfer),
  total:round(compute+storage+transfer),detail
});
function simulate(traffic, capacity, hourly, step=Infinity) {
  const needs = traffic.map(v=>required(v,capacity));
  // Start at the actual midnight requirement. Each hour's requested scale-up
  // is first available the following hour. Scale-down is immediate.
  let active=needs[0];
  const served=[];
  const pending=[];
  for(let h=0;h<needs.length;h++){
    if(h>0) {
      const arrivals=pending.filter(p=>p.hour===h).reduce((n,p)=>n+p.count,0);
      active+=arrivals;
    }
    active=Math.min(active,needs[h]);
    served.push(active);
    const outstanding=pending.filter(p=>p.hour>h).reduce((n,p)=>n+p.count,0);
    const add=Math.max(0, Math.min(step,needs[h]-active-outstanding));
    if(add>0) pending.push({hour:h+C.scaleUpDelayHours,count:add});
  }
  const fixed=Math.max(...needs);
  const fixedHours=fixed*C.hoursPerDay;
  return {
    needs,served,fixed,breachHours:needs.map((n,h)=>served[h]<n?h:null).filter(h=>h!==null),
    wastePct:round((fixedHours-sum(needs))/fixedHours*100),
    fixedMonthly:round(fixedHours*hourly*C.daysPerMonth),
    idealMonthly:round(sum(needs)*hourly*C.daysPerMonth),
    delayedMonthly:round(sum(served)*hourly*C.daysPerMonth),
    idealSavings:round((fixedHours-sum(needs))*hourly*C.daysPerMonth),
    delayedSavings:round((fixedHours-sum(served))*hourly*C.daysPerMonth)
  };
}
export function calculate(raw) {
  const workload=validate(raw);
  const {traffic,users,storageGB,dataOutGB,osControl,campusData}=workload;
  const storage=storageGB*C.storagePerGB, transfer=dataOutGB*C.transferPerGB;
  const monthlyHours=C.hoursPerDay*C.daysPerMonth;
  const vmOptions=C.iaas.map(vm=>{
    const nums=traffic.map(t=>required(t,vm.capacity));
    return {...vm, nums, peak:Math.max(...nums), ondemand:sum(nums)*vm.hourly*C.daysPerMonth,
      reserved:Math.max(...nums)*vm.hourly*monthlyHours*(1-C.reservedDiscount)};
  });
  const od=vmOptions.reduce((a,b)=>b.ondemand<a.ondemand?b:a);
  const res=vmOptions.reduce((a,b)=>b.reserved<a.reserved?b:a);
  const paas=simulate(traffic,C.paas.capacity,C.paas.hourly,C.paas.scaleUpStep);
  const iaas=simulate(traffic,od.capacity,od.hourly);
  const premCount=Math.max(...traffic.map(v=>required(v,C.onPrem.capacity)));
  const alternatives=[
    costs("onDemand","On-demand IaaS",od.ondemand,storage,transfer,od.name+" VM · ideal hourly scaling"),
    costs("reserved","Reserved IaaS",res.reserved,storage,transfer,res.peak+" "+res.name+" VM(s) × 720h"),
    costs("paas","PaaS",paas.idealMonthly,storage,transfer,"Ideal capacity-hours; delayed run below"),
    costs("saas","SaaS",users*C.saas.monthlyPerUser,storage,transfer,"Unlimited request capacity · subscription"),
    costs("prem","On-premise",premCount*(C.onPrem.upfront/C.onPrem.amortizationMonths+C.onPrem.monthlyUpkeep),storage,transfer,premCount+" server(s), 36-month amortization")
  ];
  // Enumerate each reserved count for every VM size, then use on-demand for the rest.
  let best=null;
  for(const vm of vmOptions){
    for(let base=0;base<=vm.peak;base++){
      const extra=sum(vm.nums.map(n=>Math.max(0,n-base)));
      const compute=base*monthlyHours*vm.hourly*(1-C.reservedDiscount)+extra*C.daysPerMonth*vm.hourly;
      if(!best || compute<best.compute) best={vm:vm.name,base,peak:vm.peak,extraDailyHours:extra,compute};
    }
  }
  const mixed={...best,compute:round(best.compute),total:round(best.compute+storage+transfer),
    savings:round(od.ondemand-best.compute)};
  const service=osControl?"IaaS":users>0&&users<=25&&Math.max(...traffic)<=100?"SaaS":"PaaS";
  const deployment=campusData?(osControl?"Private":"Hybrid"):"Public";
  const reason=osControl?"OS-level access is required, so IaaS provides VM and operating system control.":
    service==="SaaS"?"A small team with low traffic can use a managed subscription if a suitable SaaS product exists.":
    "No OS-level control is requested; managed PaaS reduces server administration and supports elastic scaling.";
  const deployReason=campusData?(osControl?"Keep both controlled compute and data on campus in a private deployment.":"Keep sensitive data on campus while non-sensitive app processing uses public cloud."):
    "No campus data-residency restriction is specified, so public cloud offers pooled, on-demand resources.";
  // Compare cumulative CAPEX + OPEX against lowest modeled cloud option, not double-counting depreciation.
  const cheapestCloud=alternatives.slice(0,4).reduce((a,b)=>a.total<=b.total?a:b);
  const upfront=premCount*C.onPrem.upfront, upkeep=premCount*C.onPrem.monthlyUpkeep+storage+transfer;
  const months=Array.from({length:61},(_,m)=>m);
  const breakEvenMonth=months.slice(1).find(m=>upfront+upkeep*m<=cheapestCloud.total*m)||null;
  return {
    workload,recommendation:{service,deployment,reason,deployReason},
    alternatives,cheapest:alternatives.reduce((a,b)=>a.total<=b.total?a:b).id,
    iaas:{...iaas,vm:od.name},paas,mixed,
    breakEven:{cloudLabel:cheapestCloud.label,month:breakEvenMonth,months,
      cloud:months.map(m=>round(cheapestCloud.total*m)),prem:months.map(m=>round(upfront+upkeep*m))}
  };
}
