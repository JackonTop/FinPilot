import {createHmac} from "node:crypto";

export type Budget={key:string;max:number;seconds:number};
export class LimitUnavailable extends Error{}

type Reservation =
  | {allowed:true}
  | {allowed:false; blocks:{index:number; ttlMs:number}[]};

const reserveScript=`
local blocked = {0}
for i,key in ipairs(KEYS) do
  local used = tonumber(redis.call('GET', key) or '0')
  if used >= tonumber(ARGV[2*i-1]) then
    table.insert(blocked, i-1)
    table.insert(blocked, redis.call('PTTL', key))
  end
end
if #blocked > 1 then return blocked end
for i,key in ipairs(KEYS) do
  if redis.call('INCR', key) == 1 then
    redis.call('EXPIRE', key, tonumber(ARGV[2*i]))
  end
end
return {1}
`;

export async function reserveSharedBudget(budgets:readonly Budget[],signal?:AbortSignal):Promise<Reservation|null>{
  const {UPSTASH_REDIS_REST_URL:url,UPSTASH_REDIS_REST_TOKEN:token,VERCEL}=process.env;
  if(!url&&!token&&VERCEL!=="1")return null;
  if(!url||!token)throw new LimitUnavailable();
  try{
    const endpoint=new URL(url);
    if(endpoint.protocol!=="https:")throw new LimitUnavailable();
    const keys=budgets.map(b=>"{finpilot-copilot}:"+createHmac("sha256",token).update(b.key).digest("hex"));
    const deadline=AbortSignal.timeout(2500);
    const response=await fetch(endpoint,{
      method:"POST",redirect:"error",cache:"no-store",signal:signal?AbortSignal.any([signal,deadline]):deadline,
      headers:{authorization:"Bearer "+token,"content-type":"application/json"},
      body:JSON.stringify(["EVAL",reserveScript,keys.length,...keys,...budgets.flatMap(b=>[b.max,b.seconds])]),
    });
    if(!response.ok)throw new LimitUnavailable();
    const {result}=await response.json();
    if(!Array.isArray(result))throw new LimitUnavailable();
    if(result.length===1&&result[0]===1)return {allowed:true};
    if(result[0]!==0||result.length<3||result.length>1+2*budgets.length||result.length%2!==1){
      throw new LimitUnavailable();
    }
    const blocks=[];
    for(let i=1;i<result.length;i+=2){
      const [index,ttlMs]=result.slice(i,i+2);
      if(!Number.isSafeInteger(index)||index<0||index>=budgets.length||
        index<=(blocks.at(-1)?.index??-1)||!Number.isSafeInteger(ttlMs)||ttlMs<0){
        throw new LimitUnavailable();
      }
      blocks.push({index,ttlMs});
    }
    return {allowed:false,blocks};
  }catch{throw new LimitUnavailable();}
}


export async function sharedReservation(budgets:Budget[],signal?:AbortSignal):Promise<boolean|null>{
  return (await reserveSharedBudget(budgets,signal))?.allowed??null;
}
