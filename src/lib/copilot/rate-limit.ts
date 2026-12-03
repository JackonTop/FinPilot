import {cloudflareBudgets,nextUtcDay} from "./cloudflare-contract";

type LimitScope="account"|"global"|"provider";
type LimitWindow="minute"|"day"|"temporary";

export class CopilotRateLimit extends Error{
  constructor(readonly scope:LimitScope,readonly window:LimitWindow,readonly retryAt?:number){
    super("Copilot rate limit reached");
  }
}

export function appRateLimit(
  budgets:ReturnType<typeof cloudflareBudgets>,
  blocks:readonly {index:number;ttlMs:number}[],
  reservedAt:Date,
  receivedAt=Date.now(),
){
  let limit:CopilotRateLimit|undefined;
  for(const {index,ttlMs} of blocks){
    const {scope,window}=budgets[index];
    const expires=receivedAt+ttlMs;
    const retryAt=window==="day"?Math.min(expires,nextUtcDay(reservedAt)):expires;
    if(!limit||retryAt>limit.retryAt!||(retryAt===limit.retryAt&&window==="day")){
      limit=new CopilotRateLimit(scope,window,retryAt);
    }
  }
  return limit;
}

export function providerRateLimit(body:unknown,retryAfter:string|null,now=Date.now()){
  const errors=(body as {errors?:unknown}|null)?.errors;
  if(Array.isArray(errors)&&errors.some(error=>error?.code===3036)){
    return new CopilotRateLimit("provider","day",nextUtcDay(new Date(now)));
  }
  const raw=retryAfter?.trim()??"";
  const candidate=/^\d{1,9}$/.test(raw)?now+Number(raw)*1_000:
    /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun), \d{2} [A-Z][a-z]{2} \d{4} \d{2}:\d{2}:\d{2} GMT$/.test(raw)?Date.parse(raw):NaN;
  return new CopilotRateLimit("provider","temporary",Number.isFinite(candidate)&&candidate>=now?candidate:undefined);
}

export function describeRateLimit(limit:CopilotRateLimit,now=Date.now()){
  const {scope,window,retryAt}=limit;
  const subject=scope==="account"?"Tài khoản này":scope==="global"?"Copilot":"Cloudflare";
  const description=window==="day"?subject+" đã hết hạn mức hôm nay.":
    scope==="provider"?"Cloudflare đang tạm giới hạn yêu cầu.":subject+" đã chạm giới hạn trong phút.";
  const time=retryAt===undefined?undefined:new Intl.DateTimeFormat("vi-VN",{
    timeZone:"Asia/Ho_Chi_Minh",dateStyle:"short",timeStyle:"medium",hourCycle:"h23",
  }).format(retryAt);
  return {
    data:{
      error:description+(time?" Bạn có thể thử lại lúc "+time+" (giờ Việt Nam).":" Cloudflare chưa cung cấp thời điểm thử lại."),
      code:scope+"_"+window,
      ...(retryAt===undefined?{}:{retryAt:new Date(retryAt).toISOString()}),
    },
    retryAfter:retryAt===undefined?undefined:Math.max(1,Math.ceil((retryAt-now)/1000)),
  };
}
