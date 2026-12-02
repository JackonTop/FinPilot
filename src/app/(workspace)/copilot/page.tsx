import type {Metadata} from "next";
import {createSupabaseServerClient} from "@/lib/supabase/server";
import {confirmedCopilotOwner} from "@/lib/copilot/release";
import {cloudflareCopilotEnabled} from "@/lib/copilot/cloudflare";
import {CopilotChat} from "@/components/workspace/copilot-chat";

export const metadata:Metadata={title:"Trợ lý AI"};
export const dynamic="force-dynamic";

export default async function CopilotPage(){
  if(!cloudflareCopilotEnabled())return <CopilotChat access="disabled"/>;
  const auth=await createSupabaseServerClient("account",true);
  const identity=await auth?.auth.getUser().catch(()=>null);
  const owner=confirmedCopilotOwner(identity?.error?null:identity?.data.user??null);
  return <CopilotChat access={owner?"ready":"signin"}/>;
}
