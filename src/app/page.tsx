import {redirect} from "next/navigation";
import { LandingPage } from "@/components/landing/landing-page";
export default async function HomePage({searchParams}:{searchParams:Promise<{code?:string;sb_flow_id?:string;error?:string;error_code?:string;purpose?:string}>}) {
  const {code,sb_flow_id,error,error_code,purpose}=await searchParams;
  if(typeof code==="string"&&code.length<=256){
    const params=new URLSearchParams({code});
    if(purpose==="recovery"||purpose==="google")params.set("purpose",purpose);
    if(typeof sb_flow_id==="string"&&sb_flow_id.length<=256)params.set("sb_flow_id",sb_flow_id);
    redirect("/auth/confirm?"+params.toString());
  }
  if(error||error_code||code)redirect(purpose==="recovery"?"/forgot-password?status=link":purpose==="google"?"/login?status=google":"/login?status=confirmation");
  return <LandingPage />;
}
