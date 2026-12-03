import "server-only";
import {ledgerToolRequest,readModelLedgerPlan} from "./account-ledger";
import {adviceText,executeTool,matchesAdvice} from "./tools";
import {demoQuestions,type ReviewPurchase} from "./release";
import {makeDemoLedger} from "../finance/demo";
import {makeDemoGoals} from "../finance/demo-goals";
import {reserveSharedBudget,LimitUnavailable} from "./shared-limit";
import {appRateLimit,CopilotRateLimit,providerRateLimit} from "./rate-limit";
import {CopilotFailure} from "./gemini";
import {parseCloudflareCalls,cloudflareBudgets,cloudflarePreset,cloudflarePresetRequest,matchesCloudflarePreset} from "./cloudflare-contract";

const model = "@cf/openai/gpt-oss-20b";

export function cloudflareConfigured() {
  return /^[a-f0-9]{32}$/i.test(process.env.CLOUDFLARE_ACCOUNT_ID ?? "") &&
    Boolean(process.env.CLOUDFLARE_API_TOKEN) && process.env.CLOUDFLARE_AI_MODEL === model;
}

export function cloudflareCopilotEnabled() {
  return process.env.FINPILOT_COPILOT_ENABLED === "true" && cloudflareConfigured();
}


export function accountCopilotEnabled(){
  return cloudflareCopilotEnabled()&&process.env.FINPILOT_PERSONAL_COPILOT_ENABLED==="true";
}

type ToolRequest=ReturnType<typeof ledgerToolRequest>|NonNullable<ReturnType<typeof cloudflarePresetRequest>>;
async function reserve(owner:string,signal:AbortSignal){
  const now=new Date();
  const budgets=cloudflareBudgets(owner,now);
  const reservation=await reserveSharedBudget(budgets,signal);
  if(!reservation)throw new LimitUnavailable();
  if(!reservation.allowed)throw appRateLimit(budgets,reservation.blocks,now)??new LimitUnavailable();
}

async function callModel(request:ToolRequest,signal:AbortSignal){
  if(!cloudflareConfigured())throw new CopilotFailure("unavailable");
  const payload=JSON.stringify({model,max_tokens:640,reasoning_effort:"low",temperature:0,seed:42,...request});
  if(Buffer.byteLength(payload)>6500)throw new CopilotFailure("unavailable");

  const deadline=AbortSignal.any([signal,AbortSignal.timeout(18_000)]);
  let result: unknown;
  try{
    const response=await fetch(`https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/ai/v1/chat/completions`,{
      method:"POST",headers:{"Authorization":`Bearer ${process.env.CLOUDFLARE_API_TOKEN}`,"Content-Type":"application/json"},
      body:payload,signal:deadline,redirect:"error",cache:"no-store",
    });
    if(response.status===429){
      const body:unknown=await response.json().catch(()=>null);
      throw providerRateLimit(body,response.headers.get("Retry-After"));
    }
    if(response.status===408||response.status===504)throw new CopilotFailure("timeout");
    if(!response.ok)throw new CopilotFailure("unavailable");
    result=await response.json();
  }catch(error){
    if(error instanceof CopilotFailure||error instanceof CopilotRateLimit)throw error;
    throw new CopilotFailure(deadline.aborted?"timeout":"unavailable");
  }
  return result;
}

export async function selectAccountLedgerPlan(intent:Parameters<typeof ledgerToolRequest>[0],owner:string,signal:AbortSignal,requested?:Parameters<typeof ledgerToolRequest>[1]){
  await reserve(owner,signal);
  const result=await callModel(ledgerToolRequest(intent,requested),signal);
  const plan=readModelLedgerPlan(intent,result,requested);
  if(!plan)throw new CopilotFailure("invalidReply");
  return plan;
}

export async function answerWithCloudflare(question: typeof demoQuestions[number], owner: string, asOf: string, signal: AbortSignal, purchase?: ReviewPurchase) {
  if (!cloudflareConfigured()) throw new CopilotFailure("unavailable");
  const preset = demoQuestions.indexOf(question);
  const request=cloudflarePresetRequest(preset,question);
  const route=cloudflarePreset(preset);
  if(!request||!route||(purchase&&route.name!=="simulatePurchase"))throw new CopilotFailure("invalidReply");
  await reserve(owner,signal);
  const call=parseCloudflareCalls(await callModel(request,signal))?.[0];
  if(!call||!matchesCloudflarePreset(preset,call.name,call.args))throw new CopilotFailure("invalidReply");
  const context={asOf,entries:makeDemoLedger(asOf),goals:makeDemoGoals(asOf)};
  const facts=await executeTool(context,call.name,purchase??call.args);
  if(!facts||facts.tool!==route.name||!facts.facts.length||!matchesAdvice(route.advice,[facts]))throw new CopilotFailure("invalidReply");
  return {text:adviceText[route.advice],evidence:[facts],tools:[call.name],model};
}
