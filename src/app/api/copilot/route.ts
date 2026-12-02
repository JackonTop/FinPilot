import {createHash} from "node:crypto";
import {NextResponse,type NextRequest} from "next/server";
import {makeDemoLedger} from "@/lib/finance/demo";
import {makeDemoGoals} from "@/lib/finance/demo-goals";
import {shiftDay} from "@/lib/finance/predictive";
import {vietnamToday} from "@/lib/finance/transactions";
import {loadAccountLedger} from "@/lib/supabase/ledger";
import {manageGoals} from "@/app/goal-actions";
import {reserveChat} from "@/lib/copilot/limits";
import {answerWithGemini,CopilotFailure,personalCopilotEnabled} from "@/lib/copilot/gemini";
import {LimitUnavailable} from "@/lib/copilot/shared-limit";
import {cloudflareReviewRequested,demoQuestions,eligibleForCopilot,eligibleForPublicCopilot,isLocalCloudflareReview,parseDemoQuestion,parseReviewPurchase} from "@/lib/copilot/release";
import {createSupabaseServerClient} from "@/lib/supabase/server";
import {answerWithCloudflare,cloudflareConfigured,publicCopilotEnabled} from "@/lib/copilot/cloudflare";
import {getDemoReviewer} from "@/lib/copilot/reviewer";
import {parseChat,type CopilotContext} from "@/lib/copilot/tools";

export const runtime="nodejs";
export const maxDuration=60;

function reply(data:object,status=200){
  return NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store",...(status===429?{"Retry-After":"60"}:{})}});
}
const limitError="Trợ lý đã chạm giới hạn lượt gọi. Vui lòng thử lại sau.";
const invalid="Câu hỏi không hợp lệ hoặc chứa thông tin nhận dạng. Hãy dùng câu ngắn, không đính kèm dữ liệu cá nhân.";

async function readBody(request:NextRequest):Promise<unknown>{
  const reader=request.body?.getReader();
  if(!reader)return null;
  const decoder=new TextDecoder();
  let result="",bytes=0;
  for(;;){
    const {done,value}=await reader.read();
    if(done)return JSON.parse(result+decoder.decode());
    bytes+=value.byteLength;
    if(bytes>24_000){await reader.cancel();return null;}
    result+=decoder.decode(value,{stream:true});
  }
}

export async function POST(request:NextRequest){
  if(request.headers.get("origin")!==request.nextUrl.origin||!request.headers.get("content-type")?.startsWith("application/json"))return reply({error:invalid},403);
  const vercel=process.env.VERCEL==="1";
  const review=cloudflareReviewRequested(process.env);
  if(review||(vercel&&process.env.VERCEL_ENV==="production")){
    const enabled=review?isLocalCloudflareReview(request.nextUrl.host,process.env)&&cloudflareConfigured():publicCopilotEnabled();
    if(!enabled)return reply({error:"Copilot chưa được bật cho môi trường này."},403);
    const body=await readBody(request).catch(()=>null) as Record<string,unknown>|null;
    if(body?.mode!=="demo"||body?.adult!==true||body?.consent!==true){
      return reply({error:"Copilot công khai chưa khả dụng."},403);
    }
    try{
      let owner: string | null = null;
      if(review){
        owner=await getDemoReviewer(process.env.FINPILOT_CLOUDFLARE_REVIEWER_IDS);
      }else{
        const auth=await createSupabaseServerClient();
        const identity=await auth?.auth.getUser();
        if(identity&&!identity.error&&eligibleForPublicCopilot(identity.data.user,body.consent,request.headers.get("x-vercel-ip-country"))){
          owner=identity.data.user.id;
        }
      }
      if(!owner)return reply({error:"Tài khoản chưa đủ điều kiện dùng Copilot."},403);

      const asOf=vietnamToday();
      const purchase=review?parseReviewPurchase(body):null;
      if(purchase?.date&&(purchase.date<=asOf||purchase.date>shiftDay(asOf,60))){
        return reply({error:"Chọn ngày mua từ ngày mai đến 60 ngày tới."},400);
      }
      const question=purchase?demoQuestions[0]:parseDemoQuestion(body);
      if(!question)return reply({error:"Hãy chọn câu hỏi mẫu hoặc dùng công cụ mô phỏng."},400);
      return reply(await answerWithCloudflare(question,owner,asOf,request.signal,purchase??undefined));
    }catch(error){
      if(error instanceof CopilotFailure){
        if(error.kind==="quota")return reply({error:limitError},429);
        if(error.kind==="timeout")return reply({error:"Trợ lý phản hồi quá lâu. Vui lòng thử lại."},504);
        if(error.kind==="invalidReply")return reply({error:"Chưa xác minh được câu trả lời từ công cụ tài chính."},502);
      }
      if(error instanceof LimitUnavailable)return reply({error:"Chưa kiểm tra được giới hạn lượt gọi. Vui lòng thử lại sau."},503);
      return reply({error:"Trợ lý tạm thời không khả dụng. Vui lòng thử lại sau."},503);
    }
  }

  const local=!vercel&&(process.env.NODE_ENV==="development"||
    (process.env.FINPILOT_PREVIEW==="1"&&["localhost","127.0.0.1","[::1]"].includes(request.nextUrl.hostname)));
  if(!local&&(!vercel||process.env.VERCEL_ENV!=="preview"||process.env.GEMINI_HOSTED_DEMO_APPROVED!=="true")){
    return reply({error:"Copilot chưa được bật cho môi trường này."},403);
  }
  const ip=process.env.VERCEL==="1"?request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim():null;
  const scope=createHash("sha256").update(ip?.slice(0,80)||"shared-local").digest("hex");
  try{
    const reviewer=vercel?await getDemoReviewer(process.env.GEMINI_DEMO_REVIEWER_IDS):null;
    if(vercel&&!reviewer)return reply({error:"Copilot mẫu chỉ dành cho giám khảo đã được cấp quyền. Hãy đăng nhập bằng tài khoản được mời."},403);
    if(!(await reserveChat("network:"+scope,request.signal)))return reply({error:limitError},429);
    const body=await readBody(request).catch(()=>null);
    if(!body||typeof body!=="object"||Array.isArray(body))return reply({error:invalid},400);
    const {mode,turns:raw,consent,expectedOwner,adult}=body as Record<string,unknown>;
    if(consent!==true||(mode!=="demo"&&mode!=="account"))return reply({error:invalid},400);
    if(!eligibleForCopilot(adult,!local,process.env.GEMINI_HOSTED_DEMO_APPROVED==="true",request.headers.get("x-vercel-ip-country"))){
      return reply({error:"Copilot chỉ dành cho người từ 18 tuổi tại Việt Nam khi bản phát hành AI đã được duyệt."},403);
    }
    const question=mode==="demo"?parseDemoQuestion(body as Record<string,unknown>):null;
    const turns=mode==="demo"?(question?[{role:"user" as const,text:question}]:null):parseChat(raw);
    if(!turns)return reply({error:mode==="demo"?"Hãy chọn câu hỏi mẫu có sẵn.":invalid},400);
    if(vercel&&mode!=="demo")return reply({error:"Phân tích sổ cá nhân chưa được bật."},403);
    if(reviewer&&!(await reserveChat("reviewer:"+reviewer,request.signal)))return reply({error:limitError},429);
    const asOf=vietnamToday();
    let context:CopilotContext;
    if(mode==="account"){
      if(!personalCopilotEnabled())return reply({error:"Phân tích sổ cá nhân chưa được bật. Bạn có thể dùng dữ liệu giả lập."},403);
      if(typeof expectedOwner!=="string"||!/^[a-f0-9-]{36}$/i.test(expectedOwner))return reply({error:invalid},400);
      const ledger=await loadAccountLedger(expectedOwner);
      if(!ledger.ok)return reply({error:ledger.error},401);
      if(!(await reserveChat("account:"+ledger.data.ownerId,request.signal)))return reply({error:limitError},429);
      const ownerId=ledger.data.ownerId;
      context={asOf,entries:ledger.data.entries,goals:()=>manageGoals(ownerId,{kind:"list"}),private:true};
    }else{
      context={asOf,entries:makeDemoLedger(asOf),goals:makeDemoGoals(asOf)};
    }
    return reply(await answerWithGemini(turns,context,request.signal));
  }catch(error){
    if(error instanceof LimitUnavailable)return reply({error:"Chưa kiểm tra được giới hạn lượt gọi. Vui lòng thử lại sau."},503);
    if(error instanceof CopilotFailure){
      if(error.kind==="quota")return reply({error:limitError},429);
      if(error.kind==="timeout")return reply({error:"Gemini phản hồi quá lâu. Vui lòng thử lại."},504);
      if(error.kind==="invalidReply")return reply({error:"Chưa xác minh được câu trả lời từ dữ liệu. Hãy thử hỏi cụ thể hơn."},502);
    }
    return reply({error:"Hiện chưa kết nối được với Gemini. Vui lòng thử lại sau."},503);
  }
}
