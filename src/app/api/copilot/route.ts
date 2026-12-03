import {NextResponse,type NextRequest} from "next/server";
import {shiftDay} from "@/lib/finance/predictive";
import {vietnamToday} from "@/lib/finance/transactions";
import {CopilotFailure} from "@/lib/copilot/gemini";
import {LimitUnavailable} from "@/lib/copilot/shared-limit";
import {CopilotRateLimit,describeRateLimit} from "@/lib/copilot/rate-limit";
import {confirmedCopilotOwner,demoQuestions,parseDemoQuestion,parseReviewPurchase} from "@/lib/copilot/release";
import {accountCopilotEnabled,answerWithCloudflare,cloudflareCopilotEnabled,selectAccountLedgerPlan} from "@/lib/copilot/cloudflare";
import {answerAccountQuestion,parseLedgerQuestion,requestedActions} from "@/lib/copilot/account-ledger";
import {manageGoals} from "@/app/goal-actions";
import {loadAccountLedger} from "@/lib/supabase/ledger";
import {createSupabaseServerClient} from "@/lib/supabase/server";

export const runtime="nodejs";
export const maxDuration=60;

function reply(data:object,status=200,retryAfter?:number){
  return NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store",...(retryAfter===undefined?{}:{"Retry-After":String(retryAfter)})}});
}
const invalid="Câu hỏi không hợp lệ. Hãy dùng câu hỏi mẫu hoặc nhập một khoản mua giả định.";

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
  if(request.headers.get("origin")!==request.nextUrl.origin||!request.headers.get("content-type")?.startsWith("application/json")){
    return reply({error:invalid},403);
  }
  if(!cloudflareCopilotEnabled())return reply({error:"Copilot chưa được bật cho môi trường này."},403);
  const body=await readBody(request).catch(()=>null) as Record<string,unknown>|null;
  if((body?.mode!=="demo"&&body?.mode!=="account")||body.consent!==true){
    return reply({error:"Hãy chọn sổ và đồng ý trước khi gửi câu hỏi."},403);
  }
  if(body.mode==="account"&&!accountCopilotEnabled()){
    return reply({error:"Copilot cho sổ tài khoản chưa được bật."},403);
  }
  try{
    const auth=await createSupabaseServerClient();
    const identity=await auth?.auth.getUser();
    const owner=confirmedCopilotOwner(identity?.error?null:identity?.data.user??null);
    if(!owner)return reply({error:"Hãy đăng nhập bằng tài khoản đã xác nhận email để dùng Copilot."},403);

    const asOf=vietnamToday();
    if(body.mode==="account"){
      const {expectedOwner,...query}=body;
      if(expectedOwner!==owner)return reply({error:"Phiên Copilot thuộc tài khoản khác. Hãy mở lại sổ đang đăng nhập."},403);
      const question=parseLedgerQuestion(query,asOf);
      if(!question)return reply({error:"Bạn muốn tính khoản nào, vào ngày nào? Nếu đang sửa một kịch bản, hãy nêu khoản thứ mấy. Với câu hỏi về sổ, hãy nêu số liệu và khoảng thời gian cần xem."},400);
      const plan=await selectAccountLedgerPlan(question.intent,owner,request.signal,requestedActions(question));
      const ledger=await loadAccountLedger(owner);
      if(!ledger.ok)return reply({error:"Không thể đọc sổ tài khoản. Kiểm tra phiên đăng nhập rồi thử lại."},503);
      const goals=plan.includes("goals")?await manageGoals(owner,{kind:"list"}):null;
      if(goals&&!goals.ok)return reply({error:"Không thể đọc mục tiêu tiết kiệm trong phiên hiện tại."},503);
      const answer=await answerAccountQuestion(question,ledger.data.entries,asOf,plan,goals?.data);
      if(!answer)throw new CopilotFailure("invalidReply");
      return reply(answer);
    }
    const purchase=parseReviewPurchase(body);
    if(purchase?.date&&(purchase.date<=asOf||purchase.date>shiftDay(asOf,60))){
      return reply({error:"Chọn ngày mua từ ngày mai đến 60 ngày tới."},400);
    }
    const question=purchase?demoQuestions[0]:parseDemoQuestion(body);
    if(!question)return reply({error:invalid},400);
    return reply(await answerWithCloudflare(question,owner,asOf,request.signal,purchase??undefined));
  }catch(error){
    if(error instanceof CopilotRateLimit){
      const {data,retryAfter}=describeRateLimit(error);
      return reply(data,429,retryAfter);
    }
    if(error instanceof CopilotFailure){
      if(error.kind==="timeout")return reply({error:"Trợ lý phản hồi quá lâu. Vui lòng thử lại."},504);
      if(error.kind==="invalidReply")return reply({error:"Chưa xác minh được câu trả lời từ công cụ tài chính."},502);
    }
    if(error instanceof LimitUnavailable)return reply({error:"Chưa kiểm tra được giới hạn lượt gọi. Vui lòng thử lại sau."},503);
    return reply({error:"Trợ lý tạm thời không khả dụng. Vui lòng thử lại sau."},503);
  }
}
