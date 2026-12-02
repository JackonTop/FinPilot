import {createClient} from "@supabase/supabase-js";
import {NextResponse,type NextRequest} from "next/server";
import {createSupabaseServerClient,hasRecoveryVerifier,markRecovery} from "@/lib/supabase/server";

export async function GET(request:NextRequest){
  const params=request.nextUrl.searchParams;
  const code=params.get("code");
  const flowId=params.get("sb_flow_id");
  const token=params.get("token_hash");
  const go=(path:string)=>NextResponse.redirect(new URL(path,request.url),{
    headers:{"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer"},
  });
  const requestedRecovery=params.get("purpose")==="recovery";
  let recovery=requestedRecovery;
  try{
    if(code&&code.length<=256&&(!flowId||/^[a-zA-Z0-9_-]{1,128}$/.test(flowId))){
      recovery=requestedRecovery||(flowId!==null&&await hasRecoveryVerifier(flowId));
      if(recovery&&!(await hasRecoveryVerifier(flowId)))return go("/forgot-password?status=link");
      const client=await createSupabaseServerClient(recovery?"recovery":"account");
      const result=await client?.auth.exchangeCodeForSession(code,flowId?{flowId}:undefined);
      if(result&&!result.error&&result.data.session){
        if(recovery){
          if(!("redirectType" in result.data)||result.data.redirectType!=="recovery")return go("/forgot-password?status=link");
          await markRecovery(result.data.session.access_token);
          return go("/reset-password");
        }
        return go("/dashboard?mode=account&auth=updated");
      }
    }else if(params.get("type")==="email"&&token&&token.length<=256){
      const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
      const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
      if(url&&key){
        const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
        const result=await client.auth.verifyOtp({token_hash:token,type:"email"});
        if(!result.error)return go("/login?status=confirmed");
      }
    }
  }catch{/* Keep provider details and credentials out of the URL. */}
  return go(recovery?"/forgot-password?status=link":params.get("purpose")==="google"?"/login?status=google":"/login?status=confirmation");
}
