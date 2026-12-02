
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {randomUUID} from "node:crypto";
import {setTimeout as wait} from "node:timers/promises";
import {parseReviewPurchaseQuestion} from "../src/lib/copilot/release";

const origin = "http://localhost:38810";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const apikey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
assert.ok(url && apikey);
const authorization = (token: string) => ({apikey, Authorization:"Bearer "+token});

async function signIn(account: number) {
  const email = process.env["TEST_USER_"+account+"_EMAIL"];
  const password = process.env["TEST_USER_"+account+"_PASSWORD"];
  assert.ok(email && password, "Dedicated QA credentials are required");
  const response = await fetch(url + "/auth/v1/token?grant_type=password", {
    method:"POST", headers:{apikey,"Content-Type":"application/json"}, body:JSON.stringify({email,password}),
  });
  assert.equal(response.status,200,"Supabase password sign-in");
  const session = await response.json();
  const verification=await fetch(url + "/auth/v1/user", {headers:authorization(session.access_token)});
  assert.equal(verification.status,200,"Supabase server-side user lookup");
  const user=await verification.json();
  assert.ok(user.email_confirmed_at, "QA email confirmed");
  const name="sb-"+new URL(url).hostname.split(".")[0]+"-auth-token";
  const value="base64-"+Buffer.from(JSON.stringify(session)).toString("base64url");
  const chunks=value.match(/.{1,3000}/g)!;
  const cookie=chunks.map((chunk,index)=>name+(chunks.length===1?"":"."+index)+"="+chunk).join("; ");
  return {id:user.id as string,cookie,accessToken:session.access_token as string};
}

type Account = Awaited<ReturnType<typeof signIn>>;
async function readOwnerRows(account: Account, table: string, owner: string) {
  const lookup=new URL("/rest/v1/"+table,url);
  lookup.search=new URLSearchParams({select:"id",user_id:"eq."+owner,limit:"1"}).toString();
  const result=await fetch(lookup,{headers:authorization(account.accessToken)});
  assert.equal(result.status,200,"Supabase PostgREST "+table);
  return await result.json() as {id:string}[];
}

// Scope this loopback suite's counters without clearing or weakening any live quota.
const isolatedUpstash = `
const fetchFromNode = globalThis.fetch;
const endpoint = new URL(process.env.UPSTASH_REDIS_REST_URL).href;
globalThis.fetch = (input, init) => {
  if (String(input) === endpoint && typeof init?.body === "string") {
    const command = JSON.parse(init.body);
    if (command[0] === "EVAL" && Number.isSafeInteger(command[2])) {
      for (let index = 3; index < 3 + command[2]; index++) {
        command[index] += ":qa:" + process.env.FINPILOT_QA_RUN;
      }
      return fetchFromNode(input, { ...init, body: JSON.stringify(command) });
    }
  }
  return fetchFromNode(input, init);
};
`;

async function main() {
  const [first,second]=await Promise.all([signIn(1),signIn(2)]);
  assert.ok(first.id!==second.id);
  console.log("PASS — two live, email-confirmed Supabase accounts");

  for(const table of ["transactions","savings_goals"]){
    const own=await Promise.all([readOwnerRows(first,table,first.id),readOwnerRows(second,table,second.id)]);
    const cross=await Promise.all([readOwnerRows(second,table,first.id),readOwnerRows(first,table,second.id)]);
    assert.deepEqual(cross,[[],[]],"Cross-account rows must be inaccessible");
    console.log((own.some(rows=>rows.length)?"PASS":"INCONCLUSIVE (no owned fixture rows)")+" — Supabase read isolation for "+table);
  }

  const preload = "data:text/javascript;base64," + Buffer.from(isolatedUpstash).toString("base64");
  const server=spawn(process.execPath,["--import",preload,"node_modules/next/dist/bin/next","start","-H","localhost","-p","38810"],{
    stdio:["ignore","ignore","inherit"],
    env:{...process.env,NODE_ENV:"production",FINPILOT_PREVIEW:"0",FINPILOT_AUTH_ORIGIN:origin,
      FINPILOT_COPILOT_ENABLED:"true",FINPILOT_QA_RUN:randomUUID(),VERCEL:"1",VERCEL_ENV:"production"},
  });
  const base={mode:"demo",consent:true,preset:2};
  const call=(body:object,cookie?:string,requestOrigin=origin)=>fetch(origin+"/api/copilot",{
    method:"POST",headers:{origin:requestOrigin,"Content-Type":"application/json",...(cookie?{cookie}:{})},body:JSON.stringify(body),
    signal:AbortSignal.timeout(25_000),
  });

  try{
    let ready=false;
    for(let i=0;i<30&&!ready;i++){
      if(server.exitCode!==null)throw new Error("Preview could not start");
      ready=(await fetch(origin+"/copilot?mode=demo").catch(()=>null))?.status===200;
      if(!ready)await wait(500);
    }
    assert.ok(ready,"Production preview readiness");
    const signedOut=await fetch(origin+"/transactions?mode=account",{redirect:"manual"});
    assert.equal(signedOut.status,307,"Signed-out account page redirects");
    assert.equal(new URL(signedOut.headers.get("location")!,origin).pathname,"/login");
    console.log("PASS — signed-out account page redirects to login");
    const accessCases = [
      ["anonymous", base, undefined, origin, 403],
      ["invalid session", base, "invalid=invalid", origin, 403],
      ["missing-consent", { ...base, consent:undefined }, first.cookie, origin, 403],
      ["unexpected age assertion", { ...base, adult:true }, first.cookie, origin, 400],
      ["cross-origin", base, first.cookie, "https://example.invalid", 403],
      ["personal-ledger", {...base,mode:"account"}, first.cookie, origin, 403],
      ["DOB and text injection", {...base,dateOfBirth:"2000-01-01",turns:["synthetic rejection marker"]}, first.cookie, origin, 400],
      ["invalid-purchase-date", {mode:"demo",consent:true,purchase:{amountVnd:500_000,date:"2026-02-30"}}, first.cookie, origin, 400],
    ] as const;
    for(const [label,body,cookie,requestOrigin,status] of accessCases){
      const response=await call(body,cookie,requestOrigin);
      assert.equal(response.status,status,label);
      assert.equal(response.headers.get("cache-control"),"private, no-store");
      console.log("PASS — "+label+" ("+status+")");
    }

    const purchase=parseReviewPurchaseQuestion("Ngày mai mua tai nghe 750k được không?");
    assert.deepEqual(purchase,{amountVnd:750_000});
    const items=[
      {preset:2,tool:"calculateSavingsPlan"},
      {purchase,tool:"simulatePurchase"},
      {preset:0,tool:"simulatePurchase"},{preset:1,tool:"analyzeLedger"},
      {preset:3,tool:"forecastCashFlow"},{preset:4,tool:"getSpendingByCategory"},
      {preset:5,tool:"analyzeLedger"},{preset:6,tool:"analyzeLedger"},
    ];
    let failures=0;
    for(const [index,{tool,...question}] of items.entries()){
      const response=await call({mode:"demo",consent:true,...question},index%4<2?first.cookie:second.cookie);
      const result=await response.json();
      try{
        assert.equal(response.status,200);
        assert.equal(result.model,"@cf/openai/gpt-oss-20b");
        assert.deepEqual(result.tools,[tool]);
        assert.ok(result.evidence[0].facts.length>0);
        if("purchase" in question)assert.match(JSON.stringify(result.evidence),/750[.  ]000/);
        if(question.preset===2)assert.match(JSON.stringify(result.evidence),/3[.  ]333[.  ]334/);
        console.log("PASS — "+(question.preset??"typed purchase")+" → "+tool);
      }catch{
        failures++;
        console.log("FAIL — "+(question.preset??"typed purchase")+" → "+tool+" (HTTP "+response.status+") · "+(typeof result.error==="string"?result.error:"Unexpected evidence"));
      }
      if(index===1){
        const blocked=await call(base,first.cookie);
        assert.equal(blocked.status,429,"Real Upstash third-call denial");
        assert.equal(blocked.headers.get("retry-after"),"60");
        console.log("PASS — live Upstash quota (429, Retry-After 60)");
      }
      if(index===3)await wait(61_000);
    }
    assert.equal(failures,0,"Both ordinary accounts received validated Copilot evidence without age or reviewer metadata");
  }finally{
    server.kill();
  }

}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Live QA failed");
  process.exitCode = 1;
});
