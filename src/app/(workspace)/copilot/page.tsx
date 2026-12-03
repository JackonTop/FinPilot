import type {Metadata} from "next";
import {createSupabaseServerClient} from "@/lib/supabase/server";
import {confirmedCopilotOwner} from "@/lib/copilot/release";
import {accountCopilotEnabled,cloudflareCopilotEnabled} from "@/lib/copilot/cloudflare";
import {CopilotChat} from "@/components/workspace/copilot-chat";

export const metadata:Metadata={title:"Trợ lý AI"};
export const dynamic="force-dynamic";

export default async function CopilotPage({searchParams}:{searchParams:Promise<{mode?:string}>}){
  const mode=(await searchParams).mode==="account"?"account":"demo";
  if(!cloudflareCopilotEnabled()||(mode==="account"&&!accountCopilotEnabled())){
    return <CopilotChat access="disabled" mode={mode}/>;
  }
  const auth=await createSupabaseServerClient("account",true);
  const identity=await auth?.auth.getUser().catch(()=>null);
  const owner=confirmedCopilotOwner(identity?.error?null:identity?.data.user??null);
  return <CopilotChat access={owner?"ready":"signin"} mode={mode} owner={mode==="account"?owner??undefined:undefined}/>;
}
