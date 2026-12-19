import test from "node:test";
import assert from "node:assert/strict";
import {calculate,InputError} from "../lib/calculator.js";
const input=(traffic=Array(24).fill(70),extra={})=>({name:"Test",users:10,traffic,storageGB:10,dataOutGB:20,osControl:false,campusData:false,...extra});
test("ABES rate card baseline: 1 small instance, 720h and savings",()=>{
 const r=calculate(input());const c=r.alternatives;
 assert.equal(c[0].compute,2880);assert.equal(c[0].storage,20);assert.equal(c[0].transfer,100);assert.equal(c[0].total,3000);
 assert.equal(c[1].compute,1728);assert.equal(c[2].compute,4320);assert.equal(c[3].compute,1500);
 assert.equal(c[4].compute,9666.67);assert.equal(r.recommendation.service,"SaaS");
 assert.equal(r.paas.breachHours.length,0);
});
test("zero traffic still maintains minimum one",()=>{const r=calculate(input(Array(24).fill(0)));assert.ok(r.iaas.needs.every(n=>n===1));assert.equal(r.iaas.wastePct,0)});
test("exact capacity threshold and delayed one-at-a-time PaaS",()=>{
 const t=Array(24).fill(100);t[1]=400;t[2]=400;t[3]=400;t[4]=400;
 const r=calculate(input(t));assert.deepEqual(r.paas.needs.slice(0,5),[1,4,4,4,4]);
 assert.deepEqual(r.paas.served.slice(0,5),[1,1,2,3,4]);assert.deepEqual(r.paas.breachHours,[1,2,3]);
 assert.equal(r.paas.needed,undefined);assert.ok(r.paas.delayedSavings>=r.paas.idealSavings);
});
test("recommendation rules",()=>{assert.equal(calculate(input(undefined,{osControl:true,campusData:true})).recommendation.deployment,"Private");assert.equal(calculate(input(undefined,{users:800,campusData:true})).recommendation.service,"PaaS");assert.equal(calculate(input(undefined,{campusData:true})).recommendation.deployment,"Hybrid")});
test("mixed optimized plan cannot exceed all-on-demand compute",()=>{const r=calculate(input(Array.from({length:24},(_,i)=>i*50)));assert.ok(r.mixed.savings>=0);assert.ok(r.mixed.compute<=r.alternatives[0].compute);assert.equal(r.breakEven.prem.length,61)});
test("reject invalid values",()=>{assert.throws(()=>calculate(input([1,2])),InputError);assert.throws(()=>calculate(input(Array(24).fill(-1))),InputError);assert.throws(()=>calculate(input(undefined,{users:2.5})),InputError);assert.throws(()=>calculate(input(undefined,{osControl:"false"})),InputError)});
