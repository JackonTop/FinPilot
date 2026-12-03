import {toolNames} from "./tools";

const presets = [
  {name:"simulatePurchase",args:{amountVnd:5_000_000},advice:"purchase"},
  {name:"analyzeLedger",args:{focus:"trend"},advice:"compare"},
  {name:"calculateSavingsPlan",args:{targetVnd:10_000_000,months:3},advice:"savings"},
  {name:"forecastCashFlow",args:{days:60},advice:"forecast"},
  {name:"getSpendingByCategory",args:{period:"currentMonth"},advice:"reduce"},
  {name:"analyzeLedger",args:{focus:"behavior"},advice:"patterns"},
  {name:"analyzeLedger",args:{focus:"recurring"},advice:"patterns"},
] as const;

export function cloudflarePreset(index:number) {
  return presets[index];
}

export function cloudflarePresetRequest(index:number,question:string) {
  const preset=cloudflarePreset(index);
  if(!preset)return null;
  const parameters={
    type:"object",
    properties:Object.fromEntries(Object.entries(preset.args).map(([key,value])=>[
      key,{type:typeof value==="number"?"integer":"string",enum:[value]},
    ])),
    required:Object.keys(preset.args),
    additionalProperties:false,
  };
  return {
    tool_choice:{type:"function",function:{name:preset.name}},
    messages:[
      {role:"system",content:`Call the sole function ${preset.name} for the following synthetic test. Use exactly the arguments ${JSON.stringify(preset.args)}. Do not answer in prose.`},
      {role:"user",content:question},
    ],
    tools:[{type:"function",function:{name:preset.name,description:"Read synthetic FinPilot evidence.",parameters}}],
  };
}

export function nextUtcDay(now:Date){
  return Date.parse(now.toISOString().slice(0,10))+86_400_000;
}

export function cloudflareBudgets(owner:string, now=new Date(), production=process.env.VERCEL_ENV==="production"){
  const day=now.toISOString().slice(0,10);
  const seconds=Math.ceil((nextUtcDay(now)-now.getTime())/1000);
  const prefix=production?"cloudflare:":"cloudflare:qa:";
  return [
    {key:prefix+"minute",max:production?20:8,seconds:60,scope:"global",window:"minute"},
    {key:prefix+"day:"+day,max:production?100:20,seconds,scope:"global",window:"day"},
    {key:prefix+"user:minute:"+owner,max:production?10:2,seconds:60,scope:"account",window:"minute"},
    {key:prefix+"user:day:"+day+":"+owner,max:production?50:8,seconds,scope:"account",window:"day"},
  ] as const;
}

export function parseCloudflareCalls(value:unknown,allowed:readonly string[]=toolNames){
  const result=value as {choices?:{message?:{tool_calls?:unknown}}[]}|null;
  if(!Array.isArray(result?.choices)||result.choices.length!==1)return null;
  const calls=result.choices[0]?.message?.tool_calls;
  if(!Array.isArray(calls)||calls.length!==1)return null;
  const resultCalls:{name:string;args:Record<string,unknown>}[]=[];
  for(const call of calls){
    const name=call?.function?.name;
    const data=call?.function?.arguments;
    if(call?.type!=="function"||!allowed.includes(name)||typeof data!=="string"||data.length>1000)return null;
    try{
      const args=JSON.parse(data);
      if(!args||typeof args!=="object"||Array.isArray(args))return null;
      resultCalls.push({name,args});
    }catch{return null;}
  }
  return resultCalls;
}

export function matchesCloudflarePreset(preset:number, name:string, args:Record<string,unknown>){
  const expected=cloudflarePreset(preset);
  if(!expected||expected.name!==name)return false;
  const expectedArgs=Object.entries(expected.args);
  return Object.keys(args).length===expectedArgs.length&&expectedArgs.every(([key,value])=>Object.hasOwn(args,key)&&args[key]===value);
}
