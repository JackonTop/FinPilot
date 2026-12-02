import type {Metadata} from "next";
import {createSupabaseServerClient} from "@/lib/supabase/server";
import {cloudflareReviewRequested,eligibleForPublicCopilot,isLocalCloudflareReview} from "@/lib/copilot/release";
import {cloudflareConfigured,publicCopilotEnabled} from "@/lib/copilot/cloudflare";
import {headers} from "next/headers";
import {getDemoReviewer} from "@/lib/copilot/reviewer";
import {CopilotChat} from "@/components/workspace/copilot-chat";
import {copilotConfigured,personalCopilotEnabled} from "@/lib/copilot/gemini";

export const metadata:Metadata={title:"Trợ lý AI"};
export const dynamic="force-dynamic";

export default async function CopilotPage(){
  const hosted=process.env.VERCEL==="1";
  if(cloudflareReviewRequested(process.env)){
    const host=(await headers()).get("host");
    const enabled=isLocalCloudflareReview(host,process.env)&&cloudflareConfigured();
    const reviewer=enabled?await getDemoReviewer(process.env.FINPILOT_CLOUDFLARE_REVIEWER_IDS,true):null;
    return <CopilotChat personalEnabled={false} configured={Boolean(reviewer)} usesCloudflare
      reviewPurchase={Boolean(reviewer)} reviewerRestricted={enabled&&!reviewer} regionRestricted={false}/>;
  }
  if(hosted&&process.env.VERCEL_ENV==="production"){
    const enabled=publicCopilotEnabled();
    const country=enabled?(await headers()).get("x-vercel-ip-country"):null;
    const auth=enabled?await createSupabaseServerClient("account",true):null;
    const identity=await auth?.auth.getUser().catch(()=>null);
    const eligible=eligibleForPublicCopilot(identity?.error?null:identity?.data.user??null,true,country);
    return <CopilotChat personalEnabled={false} configured={enabled&&eligible}
      usesCloudflare publicRestricted={enabled&&!eligible} reviewerRestricted={false} regionRestricted={false}/>;
  }
  const enabled=hosted?process.env.VERCEL_ENV==="preview"&&process.env.GEMINI_HOSTED_DEMO_APPROVED==="true":
    process.env.NODE_ENV==="development"||process.env.FINPILOT_PREVIEW==="1";
  const configured=enabled&&copilotConfigured();
  const reviewer=hosted&&configured?await getDemoReviewer(process.env.GEMINI_DEMO_REVIEWER_IDS,true):null;
  const countryAllowed=!hosted||!configured||(await headers()).get("x-vercel-ip-country")==="VN";
  return <CopilotChat personalEnabled={!hosted&&personalCopilotEnabled()}
    configured={configured&&(!hosted||Boolean(reviewer))&&countryAllowed}
    reviewerRestricted={hosted&&configured&&!reviewer} regionRestricted={!countryAllowed}/>;
}
