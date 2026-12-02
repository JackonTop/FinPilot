"use client";

import {useState,type FormEvent} from "react";
import {LineChart,Line,CartesianGrid,XAxis,YAxis,Tooltip,ResponsiveContainer,ReferenceLine} from "recharts";
import {Card} from "@/components/ui/card";
import {forecastCashFlow,horizons,shiftDay,simulatePurchase,type Horizon,type BalancePoint,type PurchaseInput} from "@/lib/finance/predictive";
import {formatDate,formatVnd,vietnamToday} from "@/lib/finance/transactions";
import {useLedger} from "./ledger-provider";
import {DemoEntry,LedgerStatus} from "./ledger-mode";
import {fieldStyle,primaryAction} from "./styles";

const compact=new Intl.NumberFormat("vi-VN",{notation:"compact"});
const dateLabel=(day:string)=>formatDate(day).slice(0,5);

export function ForecastChart({baseline,scenario}:{baseline:BalancePoint[];scenario?:BalancePoint[]}) {
  const points=baseline.map((p,i)=>({date:p.date,baseline:p.balanceVnd,scenario:scenario?.[i].balanceVnd}));
  return <Card className="min-w-0 p-4 sm:p-6">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold">Số dư dự kiến</h2><span className="text-xs text-muted-foreground">Dự báo · VND</span></div>
    <div className="h-64 min-w-0 sm:h-80">
      <ResponsiveContainer width="100%" height="100%" initialDimension={{width:240,height:256}}>
        <LineChart data={points} margin={{right:12}}>
          <CartesianGrid vertical={false} stroke="var(--border)"/>
          <XAxis dataKey="date" tickFormatter={dateLabel} minTickGap={19} tick={{fontSize:11,fill:"var(--muted-foreground)"}}/>
          <YAxis width={49} tickFormatter={v=>compact.format(v)} tick={{fontSize:11,fill:"var(--muted-foreground)"}}/>
          <ReferenceLine y={0} stroke="var(--destructive)" strokeDasharray="4 4"/>
          <Tooltip labelFormatter={day=>formatDate(String(day))} formatter={value=>formatVnd(Number(value))}/>
          <Line name="Dự báo cơ sở" dataKey="baseline" stroke="var(--primary)" strokeWidth={2.5} dot={false} isAnimationActive={false}/>
          {scenario&&<Line name="Sau khi mua" dataKey="scenario" stroke="var(--warning)" strokeDasharray="5 3" strokeWidth={2.5} dot={false} isAnimationActive={false}/>}
        </LineChart>
      </ResponsiveContainer>
    </div>
    <div className="flex flex-wrap gap-4 text-xs text-muted-foreground"><span className="flex items-center gap-2"><span aria-hidden="true" className="w-5 border-t-2 border-primary"/>Dự báo cơ sở</span>{scenario&&<span className="flex items-center gap-2"><span aria-hidden="true" className="w-5 border-t-2 border-dashed border-warning"/>Sau khi mua</span>}</div>
    <details className="mt-3 border-t pt-2 text-sm">
      <summary className="min-h-11 cursor-pointer py-2 text-primary">Xem số dư từng ngày</summary>
      <ul className="max-h-64 divide-y overflow-y-auto">{points.map(p=><li key={p.date} className="flex flex-wrap justify-between gap-2 py-2"><time dateTime={p.date}>{formatDate(p.date)}</time><span>{formatVnd(p.baseline)}{p.scenario!==undefined?" → "+formatVnd(p.scenario):""}</span></li>)}</ul>
    </details>
  </Card>;
}

function Shortage({date}:{date:string|null}) {
  return <p className={"mt-3 rounded-lg border px-3 py-2 "+(date?"border-destructive/30 bg-destructive/5 font-semibold text-destructive":"bg-accent text-accent-foreground")}>{date?"Số dư dự kiến âm từ "+formatDate(date)+".":"Chưa thấy số dư âm trong thời gian dự báo."}</p>;
}

export function PredictiveView({purchase=false}:{purchase?:boolean}) {
  const ledger=useLedger();
  return <>
    <header className="mb-6 workspace-intro"><h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{purchase?"Mô phỏng khoản mua":"Dự báo dòng tiền"}</h1>
    <p className="mt-2 text-sm text-muted-foreground">{purchase?"So sánh số dư trước và sau khi mua.":"Ước tính số dư và phát hiện ngày có thể thiếu tiền."}</p></header>
    {ledger.mode==="guest"?<Card className="p-5"><DemoEntry/></Card>:<>
      <LedgerStatus/>
      {ledger.entries!==null&&<Analysis key={ledger.mode+":"+ledger.ownerId} purchase={purchase} entries={ledger.entries}/>}
    </>}
  </>;
}

function Analysis({entries,purchase}:{entries:NonNullable<ReturnType<typeof useLedger>["entries"]>;purchase:boolean}) {
  const [days,setDays]=useState<Horizon>(purchase?60:30);
  const [draft,setDraft]=useState<Omit<PurchaseInput,"asOf"|"days">|null>(null);
  const [formError,setError]=useState("");
  const asOf=vietnamToday();
  let baseline:ReturnType<typeof forecastCashFlow>|undefined;
  let simulation:ReturnType<typeof simulatePurchase>|undefined;
  let calculationError="";
  try {
    baseline=forecastCashFlow(entries,{asOf,days});
    if(draft)simulation=simulatePurchase(entries,{...draft,asOf,days});
  } catch {
    calculationError="Không thể tính kết quả. Kiểm tra ngày, thời hạn và số tiền đã nhập.";
  }
  function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form=new FormData(event.currentTarget);
    const amount=String(form.get("amount"));
    const extra=String(form.get("extra")??"");
    if(!/^\d+$/.test(amount)||!/^\d*$/.test(extra)){
      setDraft(null);setError("Nhập số tiền nguyên theo VND.");return;
    }
    setError("");
    setDraft({name:String(form.get("name")),date:String(form.get("date")),amountVnd:Number(amount),monthlyExpenseVnd:Number(extra)});
  }
  return <div className={purchase?"grid items-start gap-4 xl:grid-cols-[minmax(290px,.75fr)_minmax(0,1.25fr)]":"space-y-4"}>
    <Card className={purchase?"min-w-0 p-4 sm:p-6 xl:row-span-3":"p-4 sm:p-6"}>
      <label className="block max-w-xs text-sm font-medium">Thời hạn dự báo
       <select className={fieldStyle} value={days} onChange={e=>{setDays(Number(e.target.value) as Horizon);setDraft(null);setError("");}}>
        {horizons.map(n=><option key={n} value={n}>{n} ngày</option>)}
       </select>
      </label>
      {purchase&&<form onSubmit={submit} className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
        <label className="text-sm font-medium">Tên khoản mua<input name="name" className={fieldStyle} maxLength={120} required/></label>
        <label className="text-sm font-medium">Giá mua (VND)<input name="amount" className={fieldStyle} inputMode="numeric" maxLength={13} required/></label>
        <label className="text-sm font-medium">Ngày mua<input name="date" className={fieldStyle} type="date" min={shiftDay(asOf,1)} max={shiftDay(asOf,days)} defaultValue={shiftDay(asOf,1)} required/></label>
        <label className="text-sm font-medium">Chi phí thêm mỗi tháng (VND)<input name="extra" className={fieldStyle} inputMode="numeric" maxLength={13}/></label>
        <div><button className={primaryAction} type="submit">Tính mô phỏng</button></div>
      </form>}
      {(formError||calculationError)&&<p role="alert" className="mt-3 text-sm text-destructive">{formError||calculationError}</p>}
    </Card>
    {baseline?.status==="insufficient"&&<Card className="p-4 text-sm text-muted-foreground">Cần giao dịch trên ít nhất hai ngày khác nhau trong 90 ngày gần đây, với giao dịch sớm nhất cách hôm nay ít nhất 14 ngày.</Card>}
    {baseline?.status==="ready"&&<>
      {baseline.lowConfidence&&<Card className="p-4 text-sm text-muted-foreground">Độ tin cậy thấp. Sổ có dưới 30 ngày lịch sử, hãy bổ sung giao dịch để đánh giá nguy cơ thiếu tiền.</Card>}
      <Card className="balance-panel min-w-0 space-y-2 text-sm">
        {simulation?.status==="ready"?<>
          <h2 className="text-lg font-semibold">{draft?.name}</h2>
          <dl className="grid gap-4 sm:grid-cols-2">
            <ForecastMetric label="Số dư trước khi mua" value={simulation.beforeVnd}/>
            <ForecastMetric label="Sau khoản mua và phí tháng đầu" value={simulation.afterVnd}/>
          </dl>
          {draft&&<p className="text-muted-foreground">Giá mua {formatVnd(draft.amountVnd)} · Phí mỗi tháng {formatVnd(draft.monthlyExpenseVnd??0)}</p>}
          <p>Cuối kỳ thấp hơn dự báo cơ sở {formatVnd(simulation.horizonImpactVnd)}. Khả năng tiết kiệm giảm {formatVnd(simulation.monthlySavingsReductionVnd)} mỗi tháng do phí định kỳ.</p>
          {(!baseline.lowConfidence||baseline.startingVnd<0)&&<Shortage date={baseline.lowConfidence?asOf:simulation.shortageDate}/> }
          {!baseline.lowConfidence&&simulation.shortageDate&&<p>{simulation.alternativeDate?"Ngày mua thay thế sớm nhất: "+formatDate(simulation.alternativeDate)+".":"Chưa tìm thấy ngày mua muộn hơn phù hợp trong kỳ."} Tiêu chí: số dư cuối ngày không âm trong kỳ và còn ít nhất 7 ngày để quan sát sau khi mua.</p>}
        </>:<>
          <dl className="grid gap-4 sm:grid-cols-3">
            <ForecastMetric label="Số dư hiện tại" value={baseline.startingVnd}/>
            <ForecastMetric label="Số dư dự kiến cuối kỳ" value={baseline.points.at(-1)!.balanceVnd}/>
            <ForecastMetric label={"Mức thấp nhất · "+formatDate(baseline.lowest.date)} value={baseline.lowest.balanceVnd}/>
          </dl>
          {(!baseline.lowConfidence||baseline.startingVnd<0)&&<Shortage date={baseline.shortageDate}/> }
        </>}
      </Card>
      <ForecastChart baseline={baseline.points} scenario={simulation?.status==="ready"?simulation.points:undefined}/>
      <Card className="p-4 text-sm text-muted-foreground sm:p-6"><h2 className="mb-2 font-semibold text-foreground">Giả định dự báo</h2>
        <p>Ước tính chi tiêu không định kỳ {formatVnd(baseline.dailyExpenseVnd)}/ngày từ 30 ngày gần đây. Dự báo dùng giao dịch đã lên lịch và {baseline.recurringCount} khoản lặp hằng tháng đã đánh dấu hoặc suy ra từ lịch sử. {baseline.oneOffExpenseCount>0?`${baseline.oneOffExpenseCount} khoản chi một lần hoặc khoản bất thường đã được tính vào số dư hiện tại và được loại khỏi mức chi dự báo. `:""}Thực tế có thể khác. {purchase?"Chi phí định kỳ bắt đầu vào ngày mua. Mô phỏng không ghi vào sổ.":""}</p>
      </Card>
    </>}
  </div>;
}

function ForecastMetric({label,value}:{label:string;value:number}){
  return <div className="min-w-0">
    <dt className="text-xs text-accent-foreground">{label}</dt>
    <dd className={"metric-value mt-1 text-2xl font-semibold "+(value<0?"text-destructive":"")}>{formatVnd(value)}</dd>
  </div>;
}
