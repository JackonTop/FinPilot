"use client";

import {useEffect,useState,type FormEvent} from "react";
import {Card} from "@/components/ui/card";
import {Modal} from "@/components/ui/modal";
import {manageGoals} from "@/app/goal-actions";
import {calculateSavingsPlan,isGoalInput,savingsPlanningContext,type SavingsGoal} from "@/lib/finance/predictive";
import {formatDate,formatVnd,vietnamToday,type Transaction} from "@/lib/finance/transactions";
import {useLedger} from "./ledger-provider";
import {DemoEntry,LedgerStatus} from "./ledger-mode";
import {fieldStyle,primaryAction,secondaryAction} from "./styles";

import {demoGoalsStorageKey as storageKey,readDemoGoals as readDemo} from "@/lib/finance/demo-goals";

type Dialog={kind:"create"}|{kind:"edit"|"delete";goal:SavingsGoal};

export function GoalsView(){
  const ledger=useLedger();
  return <>
    <header className="mb-6 workspace-intro"><h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Mục tiêu tiết kiệm</h1>
      <p className="mt-2 text-sm text-muted-foreground">Theo dõi số tiền đã dành và ước tính thời điểm đạt mục tiêu từ sổ giao dịch.</p></header>
    {ledger.mode==="guest"?<Card className="p-5"><DemoEntry/></Card>:<>
      <LedgerStatus/>
      {ledger.entries!==null&&<GoalBoard key={ledger.mode+":"+ledger.ownerId} owner={ledger.ownerId} entries={ledger.entries}/>}
    </>}
  </>;
}

function GoalBoard({owner,entries}:{owner?:string;entries:Transaction[]}){
  const [goals,setGoals]=useState<SavingsGoal[]|null>(null);
  const [dialog,setDialog]=useState<Dialog|null>(null);
  const [error,setError]=useState("");
  const [revision,setRevision]=useState(0);
  const [busy,setBusy]=useState(false);
  const today=vietnamToday();
  let planning: ReturnType<typeof savingsPlanningContext>|undefined;
  try{planning=savingsPlanningContext(entries,today);}catch{/* Unusable totals leave the estimate unavailable. */}
  const capacity=planning?.capacityVnd??null;
  useEffect(()=>{
    let live=true;
    async function load(){
      try{
        const result=owner?await manageGoals(owner,{kind:"list"}):{ok:true as const,data:readDemo()};
        if(!live)return;
        if(result.ok)setGoals(result.data);
        else setError(result.error);
      }catch{if(live)setError("Không thể đọc mục tiêu đã lưu.");}
    }
    const timer=setTimeout(()=>void load(),0);
    function sync(event:StorageEvent){if(!owner&&event.key===storageKey)void load();}
    window.addEventListener("storage",sync);
    return ()=>{live=false;clearTimeout(timer);window.removeEventListener("storage",sync);};
  },[owner,revision]);

  function open(next:Dialog|null){setError("");setDialog(next);}

  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(busy||!dialog)return;
    const form=new FormData(event.currentTarget);
    const id=dialog.kind==="create"?undefined:dialog.goal.id;
    const digits=(name:string)=>{const value=String(form.get(name)??"");return /^\d+$/.test(value)?Number(value):NaN;};
    const input={name:String(form.get("name")??"").trim(),targetVnd:digits("target"),savedVnd:digits("saved"),targetDate:String(form.get("date")??"")};
    if(dialog.kind!=="delete"&&!isGoalInput(input)){setError("Nhập tên, số tiền nguyên hợp lệ và ngày mục tiêu.");return;}
    if(dialog.kind!=="delete"&&input.targetDate<today&&(dialog.kind==="create"||dialog.goal.targetDate!==input.targetDate)){
      setError("Ngày mục tiêu phải từ hôm nay trở đi.");return;
    }
    setBusy(true);
    setError("");
    try{
      if(owner){
        const result=await manageGoals(owner,dialog.kind==="delete"?{kind:"delete",id:dialog.goal.id}:{kind:"save",id,input});
        if(!result.ok){setError(result.error);return;}
        setGoals(current=>[...(current??[]).filter(g=>g.id!==id),...result.data]);
      }else{
        const current=readDemo();
        if(id&&!current.some(g=>g.id===id)){setError("Mục tiêu không còn tồn tại.");return;}
        const updated=current.filter(g=>g.id!==id);
        if(dialog.kind!=="delete")updated.push({...input,id:id??crypto.randomUUID()});
        localStorage.setItem(storageKey,JSON.stringify(updated));
        setGoals(updated);
      }
      setDialog(null);
    }catch{setError("Không thể lưu thay đổi. Vui lòng thử lại.");}
    finally{setBusy(false);}
  }

  if(goals===null)return error?<Card className="p-5">
    <p role="alert" className="mb-3 text-destructive">{error}</p>
    <button className={secondaryAction} onClick={()=>{setError("");setRevision(n=>n+1);}}>Thử lại</button>
  </Card>:<p role="status">Đang tải mục tiêu…</p>;

  const selected=dialog&&dialog.kind!=="create"?dialog.goal:undefined;
  return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <button className={primaryAction} type="button" onClick={()=>open({kind:"create"})}>Tạo mục tiêu</button>
      <p className="text-sm text-muted-foreground">{capacity===null?"Chưa đủ dữ liệu để dự báo.":"Dòng tiền dư ước tính từ dự báo 90 ngày: "+formatVnd(capacity)+"/tháng. Mỗi mục tiêu được đánh giá riêng."}</p>
    </div>
    {!goals.length&&<Card className="p-5 text-sm text-muted-foreground">Chưa có mục tiêu tiết kiệm.</Card>}
    <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
      {goals.map(goal=>{
        const plan=calculateSavingsPlan(goal,today,capacity,planning?.forecast);
        return <Card key={goal.id} className="min-w-0 space-y-4 p-5 sm:p-6">
          <h2 className="break-words text-lg font-semibold">{goal.name}</h2>
          <p className="metric-value text-xl font-semibold">{formatVnd(goal.savedVnd)} / {formatVnd(goal.targetVnd)}</p>
          <progress className="fin-progress" aria-label={"Tiến độ "+goal.name} max={1} value={plan.progress}/>
          <p className="text-sm text-muted-foreground">Hạn {formatDate(goal.targetDate)}{plan.remainingVnd>0?" · Cần "+formatVnd(plan.requiredMonthlyVnd)+"/tháng":""}</p>
          {plan.remainingVnd===0?<p className="text-sm font-medium text-primary">Đã hoàn thành</p>:<>
            <p className="text-sm">Dự kiến hoàn thành {plan.estimate?formatDate(plan.estimate):"chưa ước tính được"}</p>
            <p className="text-sm">{plan.cashRiskDate?"Có nguy cơ thiếu tiền từ "+formatDate(plan.cashRiskDate)+" nếu theo kế hoạch này.":plan.feasible===null?"Chưa đủ dữ liệu đánh giá.":plan.feasible?"Có thể đạt hạn theo dữ liệu hiện tại.":"Khó đạt hạn theo dữ liệu hiện tại."}</p>
          </>}
          <div className="flex flex-wrap gap-2">
            <button className={secondaryAction} type="button" onClick={()=>open({kind:"edit",goal})}>Sửa mục tiêu</button>
            <button className={secondaryAction} type="button" onClick={()=>open({kind:"delete",goal})}>Xóa mục tiêu</button>
          </div>
        </Card>;
      })}
    </div>
    <p className="text-sm text-muted-foreground">Ước tính dùng dòng tiền dư trong dự báo 90 ngày. Các mục tiêu được đánh giá riêng và có thể dùng chung một khoản tiết kiệm.</p>
    {dialog&&<Modal title={dialog.kind==="delete"?"Xóa mục tiêu?":dialog.kind==="edit"?"Sửa mục tiêu":"Tạo mục tiêu"} onDismiss={()=>open(null)} busy={busy}>
      <form onSubmit={submit} className="space-y-3">
        {dialog.kind==="delete"?<p className="break-words">Xóa mục tiêu {dialog.goal.name}?</p>:<>
          <label className="block text-sm font-medium">Tên mục tiêu<input className={fieldStyle} name="name" defaultValue={selected?.name} maxLength={240} required/></label>
          <label className="block text-sm font-medium">Số tiền mục tiêu (VND)<input className={fieldStyle} name="target" inputMode="numeric" maxLength={13} defaultValue={selected?.targetVnd} required/></label>
          <label className="block text-sm font-medium">Đã tiết kiệm (VND)<input className={fieldStyle} name="saved" inputMode="numeric" maxLength={13} defaultValue={selected?.savedVnd??0} required/></label>
          <label className="block text-sm font-medium">Ngày mục tiêu<input className={fieldStyle} type="date" name="date" min={selected&&selected.targetDate<today?selected.targetDate:today} max="9999-12-31" defaultValue={selected?.targetDate} required/></label>
        </>}
        {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex gap-2">
          <button type="button" className={secondaryAction} disabled={busy} onClick={()=>open(null)}>Hủy</button>
          <button className={primaryAction} disabled={busy}>{busy?"Đang lưu…":dialog.kind==="delete"?"Xác nhận xóa":"Lưu mục tiêu"}</button>
        </div>
      </form>
    </Modal>}
  </div>;
}
