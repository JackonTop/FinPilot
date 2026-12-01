import type {Metadata} from "next";
import {headers} from "next/headers";
import {getDemoReviewer} from "@/lib/copilot/reviewer";
import {CopilotChat} from "@/components/workspace/copilot-chat";
import {copilotConfigured,personalCopilotEnabled} from "@/lib/copilot/gemini";

export const metadata:Metadata={title:"Trợ lý AI"};
export const dynamic="force-dynamic";

export default async function CopilotPage(){
  const hosted=process.env.VERCEL==="1";
  const enabled=hosted?process.env.VERCEL_ENV==="preview"&&process.env.GEMINI_HOSTED_DEMO_APPROVED==="true":
    process.env.NODE_ENV==="development"||process.env.FINPILOT_PREVIEW==="1";
  const configured=enabled&&copilotConfigured();
  const reviewer=hosted&&configured?await getDemoReviewer(true):null;
  const countryAllowed=!hosted||!configured||(await headers()).get("x-vercel-ip-country")==="VN";
  return <CopilotChat personalEnabled={!hosted&&personalCopilotEnabled()}
    configured={configured&&(!hosted||Boolean(reviewer))&&countryAllowed}
    reviewerRestricted={hosted&&configured&&!reviewer} regionRestricted={!countryAllowed}/>;
}
