"use client";

import {useEffect,useRef,useState,type FormEvent} from "react";
import {ArrowUpRight,LoaderCircle,Send,ShieldCheck,Sparkles} from "lucide-react";
import Link from "next/link";
import {Card} from "@/components/ui/card";
import {useLedger} from "./ledger-provider";
import {fieldStyle,primaryAction,secondaryAction} from "./styles";
import type {ChatTurn,Evidence} from "@/lib/copilot/tools";

import {demoQuestions as suggestions,parseReviewPurchaseQuestion} from "@/lib/copilot/release";

export function CopilotChat({personalEnabled,configured,reviewerRestricted,regionRestricted,usesCloudflare,publicRestricted,reviewPurchase}:{personalEnabled:boolean;configured:boolean;reviewerRestricted:boolean;regionRestricted:boolean;usesCloudflare?:boolean;publicRestricted?:boolean;reviewPurchase?:boolean}){
  const ledger=useLedger();
  const owner=ledger.mode==="account"?ledger.ownerId:undefined;
  return <Chat key={owner??"demo"} personalAvailable={Boolean(owner)&&personalEnabled} owner={owner} configured={configured} reviewerRestricted={reviewerRestricted} regionRestricted={regionRestricted} usesCloudflare={usesCloudflare} publicRestricted={publicRestricted} reviewPurchase={reviewPurchase}/>;
}

type Answer={text:string;evidence:Evidence[]};
type Message={question:string;answer:Answer};
function Chat({personalAvailable,owner,configured,reviewerRestricted,regionRestricted,usesCloudflare,publicRestricted,reviewPurchase}:{personalAvailable:boolean;owner?:string;configured:boolean;reviewerRestricted:boolean;regionRestricted:boolean;usesCloudflare?:boolean;publicRestricted?:boolean;reviewPurchase?:boolean}){
  const [scope,setScope]=useState<"demo"|"account">("demo");
  const [adult,setAdult]=useState(false);
  const [consent,setConsent]=useState(false);
  const [question,setQuestion]=useState("");
  const [messages,setMessages]=useState<Message[]>([]);
  const [pending,setPending]=useState(false);
  const [error,setError]=useState("");
  const inFlight=useRef(false);
  const activeRequest=useRef<AbortController|null>(null);
  useEffect(()=>()=>activeRequest.current?.abort(),[]);

  function clear(){
    setQuestion("");setMessages([]);setError("");
  }

  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const text=question.trim();
    if(inFlight.current||!configured||!consent||!adult||!text)return;
    const preset=suggestions.findIndex(value=>value===text);
    const purchase=reviewPurchase&&preset===-1?parseReviewPurchaseQuestion(text):null;
    if(scope==="demo"&&preset===-1&&!purchase){
      setError("Hãy chọn câu hỏi mẫu hoặc nhập một khoản mua giả định có số tiền và ngày mua theo dạng ngày/tháng/năm.");
      return;
    }
    const turns:ChatTurn[]=[...messages.slice(-4).map(m=>({role:"user" as const,text:m.question})),{role:"user",text}];
    setError("");setPending(true);inFlight.current=true;
    const controller=new AbortController();
    activeRequest.current=controller;
    try{
      const response=await fetch("/api/copilot",{
        method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({mode:scope,adult,consent:true,...(scope==="account"?{expectedOwner:owner,turns}:purchase?{purchase}:{preset})}),
        signal:AbortSignal.any([controller.signal,AbortSignal.timeout(52_000)]),
      });
      const result=await response.json();
      if(!response.ok){setError(result.error??"Không thể gửi câu hỏi. Vui lòng thử lại.");return;}
      setMessages(previous=>[...previous,{question:text,answer:result}]);
      setQuestion("");
    }catch{
      setError("Kết nối bị gián đoạn hoặc quá thời gian. Vui lòng thử lại.");
    }finally{setPending(false);inFlight.current=false;}
  }

  return <>
    <header className="mb-5 workspace-intro">
      <p className="section-kicker mb-2">FinPilot Copilot</p>
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Trợ lý tài chính AI</h1>
      <p className="mt-2 text-sm text-muted-foreground">Kết quả dùng để tham khảo, không phải tư vấn tài chính chuyên nghiệp. Dự báo có thể thay đổi.</p>
    </header>
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_280px]">
      <aside className="min-w-0 xl:col-start-2 xl:row-start-1">
      <Card className="copilot-surface space-y-4 p-4 sm:p-5">
        <h2 className="flex items-center gap-2 text-sm font-semibold"><ShieldCheck aria-hidden="true" className="size-4 text-primary"/> Nguồn dữ liệu và quyền riêng tư</h2>
        {personalAvailable&&<label className="block max-w-sm text-sm font-medium">Nguồn phân tích
          <select value={scope} className={fieldStyle} disabled={pending} onChange={e=>{
            setScope(e.target.value==="account"?"account":"demo");setConsent(false);clear();
          }}>
            <option value="demo">Dữ liệu giả lập</option>
            <option value="account">Sổ cá nhân</option>
          </select>
        </label>}
        <p className="text-sm text-muted-foreground">
          {scope==="demo"
            ?(usesCloudflare?"Cloudflare chỉ nhận nội dung mẫu và khai báo công cụ. FinPilot tính kết quả trên sổ giả lập. Số tiền và ngày bạn nhập chỉ dùng để mô phỏng trong FinPilot.":"Gemini nhận câu hỏi mẫu và dữ liệu giả lập. Các thay đổi trong sổ mẫu giữ riêng trong FinPilot.")
            :"Gemini nhận câu hỏi và tên công cụ để chọn kết quả. FinPilot tính và hiển thị số liệu của sổ cá nhân trong ứng dụng."}
        </p>
        {owner&&!personalAvailable&&<p className="text-sm text-muted-foreground">Phân tích sổ cá nhân bằng AI chưa được bật.</p>}
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={adult} disabled={pending} onChange={e=>setAdult(e.target.checked)} className="mt-1 accent-primary"/> Tôi xác nhận đã đủ 18 tuổi.</label>
        <label className="flex min-h-11 items-start gap-2 text-sm">
          <input type="checkbox" checked={consent} disabled={pending} onChange={e=>setConsent(e.target.checked)} className="mt-1 accent-primary"/>
          <span>Tôi đồng ý cho FinPilot gửi {usesCloudflare?"nội dung mẫu đến Cloudflare Workers AI":"câu hỏi đến Google Gemini"}. Tôi sẽ tránh nhập dữ liệu nhạy cảm.</span>
        </label>
      </Card>
      </aside>
      <div className="flex min-w-0 flex-col gap-4 xl:col-start-1 xl:row-start-1">
      {!configured&&<p role="alert" className="rounded-xl border bg-card p-4 text-sm text-destructive">{publicRestricted?<>Copilot mẫu yêu cầu tài khoản đủ điều kiện. <Link className="underline" href="/login">Đăng nhập</Link>.</>:reviewerRestricted?<>Copilot mẫu chỉ mở cho giám khảo được mời. <Link className="underline" href="/login">Đăng nhập tài khoản giám khảo</Link>.</>:regionRestricted?"Copilot mẫu chỉ khả dụng tại Việt Nam.":"Copilot chưa được bật cho môi trường này."}</p>}
      <div className="space-y-3" aria-live="polite">
        {messages.map((message,i)=><article key={i} className="space-y-2">
          <p className="ml-auto max-w-xl whitespace-pre-wrap break-words rounded-xl bg-accent p-4 text-sm text-accent-foreground"><strong>Bạn</strong><br/>{message.question}</p>
          <Card className="copilot-surface space-y-4 p-4 sm:p-5">
            <div className="grid gap-2"><p className="flex items-center gap-2 text-sm font-semibold"><Sparkles aria-hidden="true" className="size-4 text-primary"/> FinPilot</p><p className="text-sm leading-relaxed">{message.answer.text}</p></div>
            {message.answer.evidence.map((item,j)=><section key={j} className="rounded-lg border bg-background p-3">
              <h2 className="text-sm font-semibold">{item.title}</h2>
              <dl className="mt-1 space-y-1 text-sm">{item.facts.map((fact,k)=><div key={k} className="flex flex-wrap items-baseline justify-between gap-x-3 border-t py-2 first:border-0">
                <dt className="text-muted-foreground">{fact.label}</dt><dd className="font-medium tabular-nums">{fact.value}</dd>
              </div>)}</dl>
            </section>)}
          </Card>
        </article>)}
        {pending&&<p role="status" className="flex items-center gap-2 p-3 text-sm text-muted-foreground"><LoaderCircle aria-hidden="true" className="size-4 text-primary motion-safe:animate-spin"/>Đang đọc dữ liệu và tính kết quả…</p>}
        {error&&<p role="alert" className="rounded-xl border border-destructive/25 bg-card p-4 text-sm text-destructive">{error}</p>}
      </div>
      <Card className="p-4 sm:p-5">
        <form onSubmit={submit} className="space-y-3">
          <label className="block text-sm font-medium">Câu hỏi của bạn
            {scope==="demo"&&!reviewPurchase?<select id="copilot-question" className={fieldStyle} value={question} disabled={pending} onChange={e=>setQuestion(e.target.value)} required>
              <option value="">Chọn câu hỏi mẫu</option>
              {suggestions.map(value=><option key={value} value={value}>{value}</option>)}
            </select>:<textarea id="copilot-question" className={fieldStyle} rows={2} value={question} maxLength={reviewPurchase?160:700} placeholder={reviewPurchase?"Ví dụ: Ngày mai mua tai nghe 500k được không?":undefined} disabled={pending} onChange={e=>setQuestion(e.target.value)} required/>}
          </label>
          <div className="flex flex-wrap gap-2">
            <button className={primaryAction} type="submit" disabled={!consent||!adult||!question.trim()||pending||!configured}>Gửi câu hỏi <Send aria-hidden="true" className="size-4"/></button>
            {messages.length>0&&<button className={secondaryAction} type="button" disabled={pending} onClick={clear}>Cuộc trò chuyện mới</button>}
          </div>
        </form>
      </Card>
      {!messages.length&&<Card className="copilot-surface relative isolate overflow-hidden p-4 sm:p-7">
        <div aria-hidden="true" className="workspace-orbit -z-10 opacity-60"/>
        <div className="grid size-11 place-items-center rounded-lg border bg-accent text-primary"><Sparkles aria-hidden="true" className="size-5"/></div>
        <h2 className="mt-4 text-xl font-semibold tracking-tight sm:text-2xl">Bạn muốn hiểu gì về tiền của mình?</h2>
        <div className="mt-5 grid gap-2 md:grid-cols-2" aria-label="Câu hỏi mẫu">
          {suggestions.map(value=><button key={value} type="button" className="copilot-suggestion text-sm" disabled={pending} onClick={()=>{setQuestion(value);document.getElementById("copilot-question")?.focus();}}>
            <span>{value}</span><ArrowUpRight aria-hidden="true" className="size-4 shrink-0 text-primary"/>
          </button>)}
        </div>
      </Card>}
      </div>
    </div>
  </>;
}
