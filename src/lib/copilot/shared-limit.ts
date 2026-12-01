import {createHmac} from "node:crypto";

export type Budget={key:string;max:number;seconds:number};
export class LimitUnavailable extends Error{}

const reserveScript=`
for i,key in ipairs(KEYS) do
  local used = tonumber(redis.call('GET', key) or '0')
  if used >= tonumber(ARGV[2*i-1]) then return 0 end
end
for i,key in ipairs(KEYS) do
  if redis.call('INCR', key) == 1 then
    redis.call('EXPIRE', key, tonumber(ARGV[2*i]))
  end
end
return 1
`;

export async function sharedReservation(budgets:Budget[],signal?:AbortSignal):Promise<boolean|null>{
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
    if(result!==0&&result!==1)throw new LimitUnavailable();
    return result===1;
  }catch{throw new LimitUnavailable();}
}
