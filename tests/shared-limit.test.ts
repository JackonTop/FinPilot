import assert from "node:assert/strict";
import {test} from "node:test";
import {LimitUnavailable,reserveSharedBudget,sharedReservation} from "../src/lib/copilot/shared-limit";

test("shared reservation uses hashed keys, returns quota decisions and fails closed",async t=>{
  const names=["UPSTASH_REDIS_REST_URL","UPSTASH_REDIS_REST_TOKEN","VERCEL"] as const;
  const original=names.map(name=>process.env[name]);
  t.after(()=>names.forEach((name,i)=>{
    if(original[i]===undefined)delete process.env[name];
    else process.env[name]=original[i];
  }));
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  process.env.VERCEL="1";
  const budgets=[{key:"private-user-id",max:4,seconds:60},{key:"provider-day",max:100,seconds:86400}];
  await assert.rejects(sharedReservation(budgets),LimitUnavailable);
  process.env.UPSTASH_REDIS_REST_URL="https://example.invalid";
  process.env.UPSTASH_REDIS_REST_TOKEN="synthetic-token";
  let result:unknown=[1];
  t.mock.method(globalThis,"fetch",async (_url:RequestInfo|URL,options?:RequestInit)=>{
    const request=JSON.parse(String(options?.body));
    assert.equal(request[0],"EVAL");
    assert.equal(request[2],2);
    assert.notEqual(request[3],request[4]);
    assert.doesNotMatch(JSON.stringify(request),/private-user-id|provider-day/);
    assert.deepEqual(request.slice(5),[4,60,100,86400]);
    return new Response(JSON.stringify({result}));
  });
  assert.equal(await sharedReservation(budgets),true);
  result=[0,0,12345,1,45000];
  assert.deepEqual(await reserveSharedBudget(budgets),{allowed:false,blocks:[{index:0,ttlMs:12345},{index:1,ttlMs:45000}]});
  assert.equal(await sharedReservation(budgets),false);
  for(const invalid of [[0,0,-1],[0,2,45],[0,0,5,0,9],[0,0],[1,0]]){
    result=invalid;
    await assert.rejects(reserveSharedBudget(budgets),LimitUnavailable);
  }
  result="unexpected";
  await assert.rejects(sharedReservation(budgets),LimitUnavailable);
});
