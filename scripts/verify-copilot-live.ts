
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {setTimeout as wait} from "node:timers/promises";
import {shiftDay} from "../src/lib/finance/predictive";
import {vietnamToday} from "../src/lib/finance/transactions";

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

async function main() {
  const active=process.env.FINPILOT_QA_REVIEWER==="2"?2:1;
  const [reviewer,unlisted]=await Promise.all([signIn(active),signIn(active===1?2:1)]);
  assert.ok(reviewer.id!==unlisted.id);
  console.log("PASS — two live, email-confirmed Supabase accounts");

  for(const table of ["transactions","savings_goals"]){
    const own=await Promise.all([readOwnerRows(reviewer,table,reviewer.id),readOwnerRows(unlisted,table,unlisted.id)]);
    const cross=await Promise.all([readOwnerRows(unlisted,table,reviewer.id),readOwnerRows(reviewer,table,unlisted.id)]);
    assert.deepEqual(cross,[[],[]],"Cross-account rows must be inaccessible");
    console.log((own.some(rows=>rows.length)?"PASS":"INCONCLUSIVE (no owned fixture rows)")+" — Supabase read isolation for "+table);
  }

  const server=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","localhost","-p","38810"],{
    stdio:["ignore","ignore","inherit"],
    env:{...process.env, NODE_ENV:"production", FINPILOT_PREVIEW:"1", FINPILOT_AUTH_ORIGIN:origin,
      FINPILOT_CLOUDFLARE_REVIEW_ENABLED:"true", FINPILOT_CLOUDFLARE_REVIEWER_IDS:reviewer.id,
      FINPILOT_PUBLIC_AI_ENABLED:"false",GEMINI_ALLOW_PERSONAL_CONTEXT:"false",GEMINI_PRIVATE_PROVIDER_APPROVED:"false",VERCEL:""},
  });
  const base={mode:"demo",adult:true,consent:true,preset:2};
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
      ["unlisted", base, unlisted.cookie, origin, 403],
      ["missing-consent", { ...base, consent:undefined }, reviewer.cookie, origin, 403],
      ["age-not-confirmed", { ...base, adult:false }, reviewer.cookie, origin, 403],
      ["cross-origin", base, reviewer.cookie, "https://example.invalid", 403],
      ["personal-ledger", {...base,mode:"account"}, reviewer.cookie, origin, 403],
      ["DOB and text injection", {...base,dateOfBirth:"2000-01-01",turns:["synthetic rejection marker"]}, reviewer.cookie, origin, 400],
      ["invalid-purchase-date", {mode:"demo",adult:true,consent:true,purchase:{amountVnd:500_000,date:"2026-02-30"}}, reviewer.cookie, origin, 400],
    ] as const;
    for(const [label,body,cookie,requestOrigin,status] of accessCases){
      const response=await call(body,cookie,requestOrigin);
      assert.equal(response.status,status,label);
      assert.equal(response.headers.get("cache-control"),"private, no-store");
      console.log("PASS — "+label+" ("+status+")");
    }

    const items=[
      {preset:2,tool:"calculateSavingsPlan"},
      {purchase:{amountVnd:750_000,date:shiftDay(vietnamToday(),2)},tool:"simulatePurchase"},
      {preset:0,tool:"simulatePurchase"},{preset:1,tool:"analyzeLedger"},
      {preset:3,tool:"forecastCashFlow"},{preset:4,tool:"getSpendingByCategory"},
      {preset:5,tool:"analyzeLedger"},{preset:6,tool:"analyzeLedger"},
    ];
    let failures=0;
    for(const [index,{tool,...question}] of items.entries()){
      const response=await call({mode:"demo",adult:true,consent:true,...question},reviewer.cookie);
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
        const blocked=await call(base,reviewer.cookie);
        assert.equal(blocked.status,429,"Real Upstash third-call denial");
        assert.equal(blocked.headers.get("retry-after"),"60");
        console.log("PASS — live Upstash quota (429, Retry-After 60)");
      }
      if(index%2===1&&index<items.length-1)await wait(61_000);
    }
    assert.equal(failures,0,"All authorized Copilot scenarios returned validated evidence");
  }finally{
    server.kill();
  }

}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Live QA failed");
  process.exitCode = 1;
});
