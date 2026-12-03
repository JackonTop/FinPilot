import assert from "node:assert/strict";
import test from "node:test";
import {cloudflareBudgets} from "../src/lib/copilot/cloudflare-contract";
import {appRateLimit,describeRateLimit,providerRateLimit} from "../src/lib/copilot/rate-limit";

const now=new Date("2026-12-02T23:59:30Z");
const time=now.getTime();
const budgets=cloudflareBudgets("synthetic",now,true);

test("old daily Redis keys cannot overstate the UTC reset time",()=>{
  const limit=appRateLimit(budgets,[{index:3,ttlMs:3_600_000}],now,time)!;
  const result=describeRateLimit(limit,time);
  assert.equal(result.data.code,"account_day");
  assert.equal(result.data.retryAt,"2026-12-03T00:00:00.000Z");
  assert.match(result.data.error,/hết hạn mức hôm nay.*07:00:00/);
  assert.equal(result.retryAfter,30);
});

test("all exhausted windows matter and the longest wait determines retry",()=>{
  const limit=appRateLimit(budgets,[{index:1,ttlMs:86_400_000},{index:2,ttlMs:45_001}],now,time)!;
  const result=describeRateLimit(limit,time);
  assert.equal(result.data.code,"account_minute");
  assert.equal(result.retryAfter,46);
  const global=appRateLimit(budgets,[{index:0,ttlMs:10_000}],now,time)!;
  assert.equal(describeRateLimit(global,time).data.code,"global_minute");
  const day=appRateLimit(budgets,[{index:1,ttlMs:20_000}],now,time)!;
  assert.equal(describeRateLimit(day,time).data.code,"global_day");
  assert.equal(describeRateLimit(day,time).retryAfter,20);
});

test("Cloudflare daily exhaustion and temporary capacity responses are distinct",()=>{
  const daily=describeRateLimit(providerRateLimit({errors:[{code:3036}]},"1",time),time);
  assert.equal(daily.data.code,"provider_day");
  assert.equal(daily.retryAfter,30);
  const temporary=describeRateLimit(providerRateLimit({errors:[{code:3040}]},"12",time),time);
  assert.equal(temporary.data.code,"provider_temporary");
  assert.equal(temporary.retryAfter,12);
  assert.equal(describeRateLimit(providerRateLimit(null,"Thu, 03 Dec 2026 00:00:00 GMT",time),time).retryAfter,30);
  for(const missing of [null,"-1","1.5","arbitrary"]){
    const result=describeRateLimit(providerRateLimit(null,missing,time),time);
    assert.equal(result.data.code,"provider_temporary");
    assert.equal(result.data.retryAt,undefined);
    assert.equal(result.retryAfter,undefined);
  }
});
