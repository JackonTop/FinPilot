"use client";

import {ArrowDownLeft,ArrowUpRight,CalendarDays,ChartNoAxesCombined,Wallet} from "lucide-react";
import Link from "next/link";
import {Card} from "@/components/ui/card";
import {getFinancialSummary,getMonthlyCashFlow,getSpendingByCategory} from "@/lib/finance/calculations";
import {filterTransactions,formatDate,formatVnd,vietnamToday,type Transaction} from "@/lib/finance/transactions";
import {DemoEntry,LedgerStatus} from "./ledger-mode";
import {ledgerHref,useLedger} from "./ledger-provider";
import {SpendingCharts} from "./spending-charts";
import {primaryAction,secondaryAction} from "./styles";
import {TransactionList} from "./transaction-list";
import {FinancialInsights} from "./financial-insights";
import {DashboardGoals} from "./dashboard-goals";

const percent=new Intl.NumberFormat("vi-VN",{style:"percent",maximumFractionDigits:1});

export function DashboardView(){
  const ledger=useLedger();
  const today=vietnamToday();
  const period=today.slice(5,7)+"/"+today.slice(0,4);

  if(ledger.mode==="guest")return <header className="balance-panel workspace-intro rounded-xl border p-6 sm:p-10">
    <ChartNoAxesCombined className="mb-5 size-6 text-primary" aria-hidden="true"/>
    <h1 className="text-3xl font-semibold tracking-tight sm:text-5xl">Tổng quan tài chính</h1>
    <p className="mt-4 max-w-md text-sm leading-relaxed text-muted-foreground">Khám phá thu chi, số dư và dòng tiền trên một sổ giao dịch mẫu.</p>
    <div className="mt-7"><DemoEntry/></div>
  </header>;

  return <>
    <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="section-kicker mb-2 flex items-center gap-2"><CalendarDays aria-hidden="true" className="size-3.5"/>Tháng {period}</p>
        <h1 className="text-3xl font-semibold tracking-[-.04em] sm:text-4xl">Tổng quan tài chính</h1>
      </div>
      <Link href={ledgerHref("/transactions", ledger.mode)} className={secondaryAction}>Mở giao dịch <ArrowUpRight aria-hidden="true" className="size-4 text-primary"/></Link>
    </header>
    <LedgerStatus/>
    {ledger.entries!==null&&<DashboardData entries={ledger.entries} today={today} owner={ledger.ownerId}/>}
  </>;
}

function buildDashboard(entries:Transaction[],today:string){
  const period={from:today.slice(0,7)+"-01",through:today};
  const recordedSpending=getSpendingByCategory(entries,period);
  return {
    spendingLabel:"Tháng này đến "+formatDate(today),
    summary:getFinancialSummary(entries,period),
    monthly:getMonthlyCashFlow(entries,today),
    spending:recordedSpending,
    recent:filterTransactions(entries.filter(entry=>entry.date<=today)).slice(0,5),
  };
}

function DashboardData({entries,today,owner}:{entries:Transaction[];today:string;owner?:string}){
  const {mode}=useLedger();
  let data:ReturnType<typeof buildDashboard>;
  try{data=buildDashboard(entries,today);}
  catch{return <p role="alert" className="rounded-xl border bg-card p-4 text-sm text-destructive">Không thể tính tổng từ sổ giao dịch hiện tại.</p>;}
  const {summary,monthly,spending,spendingLabel,recent}=data;
  const net=summary.incomeVnd-summary.expensesVnd;

  const firstExpense=entries.some(entry=>entry.direction==="expense"&&entry.frequency!=="monthly");
  const opening=entries.some(entry=>entry.openingBalance);
  const monthlyIncome=entries.some(entry=>entry.direction==="income"&&entry.frequency==="monthly");
  const monthlyBill=entries.some(entry=>entry.direction==="expense"&&entry.frequency==="monthly");
  return <div className="workspace-intro space-y-5">
    {mode==="account"&&!firstExpense&&<Card className="space-y-3 p-5">
      <h2 className="text-lg font-semibold">Bắt đầu ghi sổ</h2>
      <ol className="list-decimal space-y-2 pl-5 text-sm">
        <li>{opening?"Đã nhập số dư đầu kỳ":<Link className="min-h-11 inline-flex items-center text-primary underline" href="/transactions?mode=account&add=opening">Nhập số dư đầu kỳ</Link>}</li>
        <li className="space-x-3">
          {monthlyIncome?"Đã nhập thu nhập":<Link className="min-h-11 inline-flex items-center text-primary underline" href="/transactions?mode=account&add=income">Thêm thu nhập hằng tháng</Link>}
          {monthlyBill?"Đã nhập hóa đơn":<Link className="min-h-11 inline-flex items-center text-primary underline" href="/transactions?mode=account&add=bill">Thêm hóa đơn hằng tháng</Link>}
        </li>
        <li><Link className={primaryAction} href="/transactions?mode=account&add=expense">Ghi khoản chi đầu tiên</Link></li>
      </ol>
    </Card>}
    <div className="grid gap-3 lg:grid-cols-[1.45fr_1fr]">
      <Card className="balance-panel">
        <h2 className="flex items-center gap-2 text-sm font-medium text-accent-foreground"><Wallet aria-hidden="true" className="size-4"/>Số dư ghi nhận</h2>
        <p data-testid="current-balance" className="balance-value mt-4 font-semibold">{formatVnd(summary.currentBalanceVnd)}</p>
        <div className="mt-5 flex flex-wrap gap-x-5 gap-y-1 text-xs text-accent-foreground"><span>Đầu tháng: {formatVnd(summary.openingBalanceVnd)}</span><span>Tính đến {formatDate(today)}</span></div>
      </Card>
      <Card className="grid min-w-0 grid-cols-2 divide-x divide-border">
        <Metric title="Thu nhập tháng này" value={summary.incomeVnd} icon={ArrowDownLeft}/>
        <Metric title="Chi tiêu tháng này" value={summary.expensesVnd} icon={ArrowUpRight}/>
      </Card>
    </div>
    <FinancialInsights entries={entries} today={today}/>
    <SpendingCharts spending={spending} spendingLabel={spendingLabel} monthly={monthly}/>
    <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
      <Card className="min-w-0 p-5 sm:p-6">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold tracking-tight">Giao dịch gần đây</h2>
          <Link href={ledgerHref("/transactions", mode)} className="inline-flex min-h-11 shrink-0 items-center gap-1 text-xs font-medium text-primary">Xem tất cả <ArrowUpRight className="size-3" aria-hidden="true"/></Link>
        </div>
        {recent.length?<TransactionList entries={recent}/>:<p className="text-sm text-muted-foreground">Chưa có giao dịch đến ngày {formatDate(today)}.</p>}
      </Card>
      <div className="space-y-5">
        <DashboardGoals key={owner??"demo"} owner={owner} entries={entries} today={today}/>
        <Card className="p-5">
          <h2 className="mb-4 font-semibold">Sức khỏe thu chi</h2>
          <dl className="space-y-3 text-sm">
            <div className="flex flex-wrap justify-between gap-2"><dt className="text-muted-foreground">Tỷ lệ tiết kiệm</dt><dd className="tabular-nums">{summary.savingsRate===null?"Chưa xác định":percent.format(summary.savingsRate)}</dd></div>
            <div className="flex flex-wrap justify-between gap-2"><dt className="text-muted-foreground">Chênh lệch tháng này</dt><dd className={net<0?"tabular-nums text-destructive":"tabular-nums text-primary"}>{formatVnd(net)}</dd></div>
          </dl>
          {summary.savingsRate===null&&<p className="mt-3 text-xs text-muted-foreground">Cần có thu nhập trong tháng để tính tỷ lệ.</p>}
        </Card>
      </div>
    </div>
  </div>;
}

function Metric({title,value,icon:Icon}:{title:string;value:number;icon:typeof ArrowDownLeft}){
  return <div className="flex min-w-0 flex-col justify-center gap-2 px-3 py-4 sm:p-5">
    <Icon aria-hidden="true" className={"size-4 "+(Icon===ArrowDownLeft?"text-primary":"text-warning")}/>
    <h2 className="text-xs font-medium text-muted-foreground sm:text-sm">{title}</h2>
    <p className="metric-value text-lg font-semibold sm:text-2xl">{formatVnd(value)}</p>
  </div>;
}
