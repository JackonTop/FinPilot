import assert from "node:assert/strict";
import test from "node:test";
import {cloudflareBudgets,cloudflarePresetRequest,matchesCloudflarePreset,parseCloudflareCalls} from "../src/lib/copilot/cloudflare-contract";
import {demoQuestions} from "../src/lib/copilot/release";
import {executeTool} from "../src/lib/copilot/tools";
import {makeDemoLedger} from "../src/lib/finance/demo";
import {formatDate,formatVnd} from "../src/lib/finance/transactions";

const completion=(name:string,args:unknown)=>({choices:[{message:{content:"Invented text must not be used",tool_calls:[{type:"function",function:{name,arguments:JSON.stringify(args)}}]}}]});

test("Cloudflare tool output is validated and synthetic savings use deterministic VND",async()=>{
  const calls=parseCloudflareCalls(completion("calculateSavingsPlan",{targetVnd:10_000_000,months:3}));
  assert.equal(calls?.length,1);
  const call=calls![0];
  assert(matchesCloudflarePreset(2,call.name,call.args));
  assert(!matchesCloudflarePreset(2,call.name,{...call.args,months:12}));
  assert(!matchesCloudflarePreset(2,call.name,{...call.args,savedVnd:0}));
  assert(!matchesCloudflarePreset(2,call.name,{targetVnd:10_000_000}));
  const multiple=completion(call.name,call.args);
  multiple.choices[0].message.tool_calls.push(multiple.choices[0].message.tool_calls[0]);
  assert.equal(parseCloudflareCalls(multiple),null);
  assert.equal(parseCloudflareCalls({choices:{0:completion(call.name,call.args).choices[0]}}),null);
  assert(!matchesCloudflarePreset(5,"analyzeLedger",{focus:"recurring"}));
  assert.equal(parseCloudflareCalls(completion("deleteTransaction",{})),null);
  assert.equal(parseCloudflareCalls(completion("calculateSavingsPlan",[])),null);
  assert.equal(parseCloudflareCalls({choices:[{message:{content:"$1000"}}]}),null);
  const asOf="2026-12-02";
  const result=await executeTool({asOf,entries:makeDemoLedger(asOf),goals:[]},call.name,call.args);
  assert(result?.facts.some(f=>f.value===formatVnd(3_333_334)));
});

test("preset paydays cover 31-day gaps and purchases state the tomorrow assumption",async()=>{
  const payday=cloudflarePresetRequest(3,demoQuestions[3]);
  assert.deepEqual(payday?.tools[0].function.parameters.properties.days.enum,[60]);
  const asOf="2026-12-01";
  const evidence=await executeTool({asOf,entries:makeDemoLedger(asOf),goals:[]},"forecastCashFlow",{days:60});
  assert(evidence?.facts.some(fact=>fact.value===formatDate("2027-01-01")));
  assert(demoQuestions[0].startsWith("Ngày mai"));
});

test("each release preset exposes only its own constrained tool and fixed arguments",()=>{
  assert.equal(cloudflarePresetRequest(demoQuestions.length,"unsupported"),null);
  for(const [index,question] of demoQuestions.entries()){
    const request=cloudflarePresetRequest(index,question);
    assert(request);
    assert.equal(request.tools.length,1);
    const {name,parameters}=request.tools[0].function;
    assert.equal(parameters.additionalProperties,false);
    const args=Object.fromEntries(Object.entries(parameters.properties).map(([key,rule])=>[key,rule.enum[0]]));
    assert(matchesCloudflarePreset(index,name,args));
    assert(!matchesCloudflarePreset(index,name,{...args,unknown:true}));
    assert(Buffer.byteLength(JSON.stringify(request))<6500);
  }
});

test("Cloudflare enforces separate per-user and global UTC daily budgets",()=>{
  const before=cloudflareBudgets("a",new Date("2026-12-02T23:59:59Z"),true);
  const after=cloudflareBudgets("a",new Date("2026-12-03T00:00:00Z"),true);
  const other=cloudflareBudgets("b",new Date("2026-12-02T23:59:59Z"),true);
  assert.deepEqual(before.slice(0,2),other.slice(0,2));
  assert.notEqual(before[2].key,other[2].key);
  assert.notEqual(before[1].key,after[1].key);
  assert.deepEqual(before.map(b=>b.max),[20,100,10,50]);
  assert.deepEqual(before.map(b=>b.seconds),[60,1,60,1]);
  assert.equal(after[1].seconds,86_400);
  const qa=cloudflareBudgets("a",new Date("2026-12-02T23:59:59Z"),false);
  assert(qa.every((budget,index)=>budget.key!==before[index].key));
  assert.equal(qa[1].max,20);
});
