import "server-only";
import {createHmac,timingSafeEqual} from "node:crypto";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export function hasSupabaseConfiguration() {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
}

// Used by Server Actions and Route Handlers, where Next can commit refreshed cookies.
export async function createSupabaseServerClient(scope:"account"|"recovery"="account", readOnly=false) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;

  const jar = await cookies();
  return createServerClient(url, key, {
    auth:{experimental:{appendPkceFlowIdToRedirects:true}},
    cookieOptions: {...authCookies(),...(scope==="recovery"?{name:recoveryStorage}:{})},
    cookies: {
      getAll: () => jar.getAll(),
      setAll: changes => {
        if(readOnly)return;
        for (const { name, value, options } of changes) {
          const shortLived=scope==="recovery"&&(/^finpilot-recovery(?:\.\d+)?$/).test(name)&&options.maxAge!==0;
          jar.set(name,value,shortLived?{...options,maxAge:recoverySeconds}:options);
        }
      },
    },
    global: {
      fetch: (input, init) => {
        const timeout = AbortSignal.timeout(10_000);
        return fetch(input, { ...init, cache: "no-store", signal: init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout });
      },
    },
  });
}

const recoveryStorage="finpilot-recovery";
const recoveryMarker="finpilot-recovery-ready";
const recoverySeconds=900;
const authCookies=()=>({httpOnly:true,sameSite:"lax" as const,secure:process.env.NODE_ENV==="production",path:"/"});

export function authRedirect(scope:"account"|"recovery"|"google"="account"){
  const origin=process.env.FINPILOT_AUTH_ORIGIN||(!process.env.VERCEL?"http://localhost:3000":undefined);
  if(!origin)throw Error("FinPilot auth origin is required");
  const url=new URL(origin);
  if(url.protocol!=="https:"&&!(url.protocol==="http:"&&url.hostname==="localhost"))throw Error("Invalid FinPilot auth origin");
  const redirect=new URL("/",url);
  if(scope!=="account")redirect.searchParams.set("purpose",scope);
  return redirect.href;
}

export async function hasRecoveryVerifier(flowId:string|null){
  const jar=await cookies();
  // Supabase SSR stores each PKCE flow's verifier as a cookie, with chunking when needed.
  const name=flowId?recoveryStorage+"-flow-"+flowId+"-code-verifier":recoveryStorage+"-code-verifier";
  return jar.has(name)||jar.has(name+".0");
}

function recoverySignature(token:string,expires:string){
  return createHmac("sha256",token).update("finpilot-password-recovery:"+expires).digest("hex");
}

export async function markRecovery(token:string){
  const expires=String(Math.floor(Date.now()/1000)+recoverySeconds);
  const marker=expires+"."+recoverySignature(token,expires);
  (await cookies()).set(recoveryMarker,marker,{...authCookies(),maxAge:recoverySeconds});
}

export async function recoveryMatches(token:string){
  const marker=(await cookies()).get(recoveryMarker)?.value;
  const parts=marker?.match(/^(\d{10})\.([a-f0-9]{64})$/);
  if(!parts)return false;
  const [,expires,signature]=parts;
  const secondsLeft=Number(expires)-Math.floor(Date.now()/1000);
  return secondsLeft>0&&secondsLeft<=recoverySeconds&&
    timingSafeEqual(Buffer.from(signature,"hex"),Buffer.from(recoverySignature(token,expires),"hex"));
}

export async function hasRecoveryMarker(){
  return (await cookies()).has(recoveryMarker);
}

export async function clearRecovery(){
  const jar=await cookies();
  for(const {name} of jar.getAll()){
    if(name===recoveryMarker||/^finpilot-recovery(?:\.\d+)?$/.test(name))jar.set(name,"",{...authCookies(),maxAge:0});
  }
}
