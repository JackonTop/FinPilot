import type {Metadata} from "next";
import {CopilotChat} from "@/components/workspace/copilot-chat";
import {copilotConfigured,personalCopilotEnabled} from "@/lib/copilot/gemini";

export const metadata:Metadata={title:"Trợ lý AI"};
export const dynamic="force-dynamic";

export default function CopilotPage(){
  return <CopilotChat personalEnabled={personalCopilotEnabled()} configured={copilotConfigured()&&(process.env.VERCEL==="1"?process.env.GEMINI_HOSTED_DEMO_APPROVED==="true":process.env.NODE_ENV==="development"||process.env.FINPILOT_PREVIEW==="1")}/>;
}
