"use client";

import {useEffect,useState} from "react";
import Link from "next/link";
import {ArrowUpRight,Target} from "lucide-react";
import {ledgerHref,useLedger} from "./ledger-provider";
import {manageGoals} from "@/app/goal-actions";
import {Card} from "@/components/ui/card";
import {demoGoalsStorageKey,readDemoGoals} from "@/lib/finance/demo-goals";
import {calculateSavingsPlan,savingsPlanningContext,type SavingsGoal} from "@/lib/finance/predictive";
import {formatDate,formatVnd,type Transaction} from "@/lib/finance/transactions";

export function DashboardGoals({owner, entries, today}:{owner?:string;entries:Transaction[];today:string}){
  const {mode}=useLedger();
  const [goals,setGoals]=useState<SavingsGoal[]|null>(null);
  const [error,setError]=useState(false);
  useEffect(()=>{
    let active=true;
    async function load(){
      try{
        const result=owner?await manageGoals(owner,{kind:"list"}):{ok:true as const,data:readDemoGoals()};
        if(!active)return;
        if(result.ok){setGoals(result.data);setError(false);}
        else setError(true);
      }catch{if(active)setError(true);}
    }
    const timer=setTimeout(()=>void load(),0);
    const handle=(event:StorageEvent)=>{if(!owner&&event.key===demoGoalsStorageKey)void load();};
    window.addEventListener("storage",handle);
    return()=>{active=false;clearTimeout(timer);window.removeEventListener("storage",handle);};
  },[owner]);

  let planning: ReturnType<typeof savingsPlanningContext>|undefined;
  try { planning=savingsPlanningContext(entries,today); } catch { /* Leave the estimate unavailable. */ }
  const capacity=planning?.capacityVnd??null;
  return <Card className="min-w-0 p-5">
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 font-semibold"><Target aria-hidden="true" className="size-4 text-primary"/> Mục tiêu tiết kiệm</h2>
      <Link aria-label="Xem mục tiêu tiết kiệm" href={ledgerHref("/goals", mode)} className="grid size-11 shrink-0 place-items-center rounded-lg text-primary hover:bg-accent"><ArrowUpRight aria-hidden="true" className="size-4"/></Link>
    </div>
    {error?<p className="text-sm text-destructive">Chưa tải được mục tiêu.</p>:goals===null?<p role="status" className="text-sm text-muted-foreground">Đang tải mục tiêu…</p>:goals.length===0?<p className="text-sm text-muted-foreground">Chưa có mục tiêu tiết kiệm.</p>:
      <ul className="space-y-4">{goals.slice(0,3).map(goal=>{
        const plan=calculateSavingsPlan(goal,today,capacity,planning?.forecast);
        return <li key={goal.id}>
        <p className="break-words text-sm font-medium">{goal.name}</p>
        <progress aria-label={goal.name} className="fin-progress" max={goal.targetVnd} value={Math.min(goal.savedVnd,goal.targetVnd)}/>
        <p className="text-xs tabular-nums text-muted-foreground">{formatVnd(goal.savedVnd)} / {formatVnd(goal.targetVnd)}</p>
        <p className="mt-1 text-xs text-muted-foreground">{plan.remainingVnd===0?"Đã đạt mục tiêu":
          "Cần "+formatVnd(plan.requiredMonthlyVnd)+"/tháng đến "+formatDate(goal.targetDate)+
          (plan.cashRiskDate?" · Nguy cơ thiếu tiền từ "+formatDate(plan.cashRiskDate):plan.feasible===false&&capacity!==null?" · Khả năng ước tính "+formatVnd(capacity)+"/tháng":"")}</p>
      </li>;})}</ul>}
  </Card>;
}
