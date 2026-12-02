import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  if(request.nextUrl.searchParams.get("mode")!=="account")return NextResponse.next();

  let response=NextResponse.next({request});
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const cookieName=url?"sb-"+new URL(url).hostname.split(".")[0]+"-auth-token":"";
  if(url&&key&&(request.cookies.has(cookieName)||request.cookies.has(cookieName+".0"))){
    try{
      const client=createServerClient(url,key,{
        cookieOptions:{httpOnly:true,sameSite:"lax",secure:process.env.NODE_ENV==="production",path:"/"},
        cookies:{
          getAll:()=>request.cookies.getAll(),
          setAll:(changes)=>{
            for(const {name,value} of changes)request.cookies.set(name,value);
            response=NextResponse.next({request});
            for(const {name,value,options} of changes)response.cookies.set(name,value,options);
          },
        },
        global:{fetch:(input,init)=>{
          const timeout=AbortSignal.timeout(10_000);
          return fetch(input,{...init,cache:"no-store",signal:init?.signal?AbortSignal.any([init.signal,timeout]):timeout});
        }},
      });
      const {data,error}=await client.auth.getUser();
      if(data.user&&!error){
        response.headers.set("Cache-Control","private, no-store");
        return response;
      }
    }catch{
      // Account pages fail closed when a session cannot be verified.
    }
  }
  const login=NextResponse.redirect(new URL("/login",request.url),{headers:{"Cache-Control":"private, no-store"}});
  for(const cookie of response.cookies.getAll())login.cookies.set(cookie);
  return login;
}

export const config={matcher:["/dashboard","/transactions","/forecast","/simulator","/goals","/copilot"]};
