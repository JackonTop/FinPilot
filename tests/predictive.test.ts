import assert from "node:assert/strict";
import {test} from "node:test";
import {forecastCashFlow,simulatePurchase,calculateSavingsPlan,savingsPlanningContext} from "../src/lib/finance/predictive";
import {makeDemoLedger,parseDemoLedger} from "../src/lib/finance/demo";
import {makeDemoGoals} from "../src/lib/finance/demo-goals";
import {getFinancialSummary,getMonthlyCashFlow} from "../src/lib/finance/calculations";
import type {Transaction} from "../src/lib/finance/transactions";
const entries:Transaction[]=[
{id:"1",date:"2026-10-01",amountVnd:1000,direction:"income",category:"salary",description:"Lương"},
{id:"2",date:"2026-11-01",amountVnd:1000,direction:"income",category:"salary",description:"Lương"},
{id:"3",date:"2026-11-28",amountVnd:300,direction:"expense",category:"food",description:"Ăn"},
];
test("monthly recurring income and daily spending use distinct inputs",()=>{
 const f=forecastCashFlow(entries,{asOf:"2026-11-30",days:7});
 assert.equal(f.status,"ready");
 if(f.status!=="ready")return;
 assert.equal(f.points[0].balanceVnd,2690);
 assert.equal(f.points.at(-1)?.balanceVnd,2630);
 assert.deepEqual(f.lowest,{date:"2026-12-07",balanceVnd:2630});
});
test("empty history and negative starting balance",()=>{
 assert.equal(forecastCashFlow([],{asOf:"2026-11-30",days:7}).status,"insufficient");
 const f=forecastCashFlow(entries.map(e=>({...e,direction:"expense",category:"food"})),{asOf:"2026-11-30",days:7});
 assert.equal(f.status==="ready"&&f.shortageDate,"2026-11-30");
});
test("purchase deducts once, monthly commitments recur, and no rows are written",()=>{
 const before=JSON.stringify(entries);
 const s=simulatePurchase(entries,{asOf:"2026-11-30",days:60,name:"Laptop",date:"2026-12-01",amountVnd:3000,monthlyExpenseVnd:100});
 assert.equal(s.status,"ready");
 if(s.status!=="ready")return;
 assert.equal(s.afterVnd,s.beforeVnd-3100);
 assert.equal(s.baseline.points.at(-1)!.balanceVnd-s.points.at(-1)!.balanceVnd,3200);
 assert.equal(s.shortageDate,"2026-12-01");
 assert.equal(JSON.stringify(entries),before);
});
test("goal plans show zero capacity and completed goals",()=>{
 const goal={name:"Goal",targetVnd:1000,savedVnd:100,targetDate:"2027-03-01"};
 const plan=calculateSavingsPlan(goal,"2026-12-01",300);
 assert.equal(plan.requiredMonthlyVnd,300);
 assert.equal(plan.estimate,"2027-03-01");
 assert.equal(calculateSavingsPlan(goal,"2026-12-01",0).estimate,null);
 assert.equal(calculateSavingsPlan({...goal,savedVnd:1000},"2026-12-01",0).requiredMonthlyVnd,0);
});

test("a partial month does not count as a scheduled savings contribution",()=>{
  const goal={name:"Quỹ",targetVnd:1000000,savedVnd:0,targetDate:"2027-01-30"};
  const plan=calculateSavingsPlan(goal,"2026-12-01",500000);
  assert.equal(plan.requiredMonthlyVnd,1000000);
  assert.equal(plan.feasible,false);
});

test("the lowest projected day can precede a later recovery",()=>{
  const rows=[...entries,{...entries[1],id:"4",description:"Thưởng",date:"2026-12-06",amountVnd:1200}];
  const forecast=forecastCashFlow(rows,{asOf:"2026-11-30",days:7});
  assert.equal(forecast.status==="ready"&&forecast.lowest.date,"2026-12-05");
});

test("demo tuition lowers the recorded balance once without changing forecast daily spending",()=>{
 const asOf="2026-12-02";
 const ledger=makeDemoLedger(asOf);
 const withoutTuition=ledger.filter(row=>!row.id.startsWith("sample-course-fee-"));
 const forecast=forecastCashFlow(ledger,{asOf,days:90});
 const comparison=forecastCashFlow(withoutTuition,{asOf,days:90});
 assert(forecast.status==="ready"&&comparison.status==="ready");
 assert.equal(forecast.oneOffExpenseCount,1);
 assert.equal(forecast.dailyExpenseVnd,comparison.dailyExpenseVnd);
 assert.equal(comparison.startingVnd-forecast.startingVnd,12_000_000);
 assert(forecast.points.every((point,index)=>comparison.points[index].balanceVnd-point.balanceVnd===12_000_000));
});

test("opening balance counts once and does not inflate historical income",()=>{
 const asOf="2026-12-02";
 const ledger=parseDemoLedger(JSON.stringify(makeDemoLedger(asOf)));
 const opening=ledger.find(row=>row.openingBalance)!;
 const rows=ledger.filter(row=>!row.openingBalance);
 const period={from:opening.date,through:asOf};
 const actual=getFinancialSummary(ledger,period);
 const without=getFinancialSummary(rows,period);
 assert.equal(actual.openingBalanceVnd,opening.amountVnd);
 assert.equal(actual.currentBalanceVnd-without.currentBalanceVnd,opening.amountVnd);
 assert.equal(actual.incomeVnd,without.incomeVnd);
 assert.deepEqual(getMonthlyCashFlow(ledger,asOf),getMonthlyCashFlow(rows,asOf));
});

test("inferred charges use a typical amount and an explicit scheduled charge overrides them",()=>{
 const housing=(id:string,date:string,amountVnd:number):Transaction=>({id,date,amountVnd,direction:"expense",category:"housing",description:"Tiền thuê"});
 const asOf="2026-12-19";
 const ledger=[...entries,housing("rent-1","2026-09-21",200),housing("rent-2","2026-10-20",200),
   housing("rent-3","2026-11-20",800)];
 const forecast=forecastCashFlow(ledger,{asOf,days:7});
 const scheduled=forecastCashFlow([...ledger,housing("rent-4","2026-12-21",350)],{asOf,days:7});
 assert(forecast.status==="ready"&&scheduled.status==="ready");
 assert.equal(forecast.points[0].balanceVnd,forecast.startingVnd-200-forecast.dailyExpenseVnd);
 assert.equal(scheduled.points[0].balanceVnd,scheduled.startingVnd-scheduled.dailyExpenseVnd);
 assert.equal(forecast.points.at(-1)!.balanceVnd-scheduled.points.at(-1)!.balanceVnd,150);
});

test("demo has a viable and an at-risk goal, and forecast shortages block optimistic estimates",()=>{
 const asOf="2026-12-02";
 const ledger=makeDemoLedger(asOf);
 const goals=makeDemoGoals(asOf);
 const context=savingsPlanningContext(ledger,asOf);
 const results=goals.map(goal=>calculateSavingsPlan(goal,asOf,context.capacityVnd,context.forecast));
 assert.deepEqual(results.map(plan=>plan.feasible),[true,false]);
 const shortage=savingsPlanningContext([...ledger,{id:"bill",date:"2026-12-03",amountVnd:10_000_000,
   direction:"expense",category:"bills",description:"Scheduled bill"}],asOf);
 const plan=calculateSavingsPlan(goals[0],asOf,shortage.capacityVnd,shortage.forecast);
 assert.equal(plan.cashRiskDate,"2026-12-03");
 assert.equal(plan.feasible,false);
 assert.equal(plan.estimate,null);
});

test("demo distinguishes purchases that fit from purchases to delay",()=>{
 const asOf="2026-12-02";
 const ledger=makeDemoLedger(asOf);
 const input={asOf,days:90 as const,date:"2026-12-03",name:"Laptop"};
 const small=simulatePurchase(ledger,{...input,amountVnd:1_000_000});
 const large=simulatePurchase(ledger,{...input,amountVnd:5_000_000});
 assert(small.status==="ready"&&large.status==="ready");
 assert.equal(small.shortageDate,null);
 assert(large.shortageDate);
 assert(large.alternativeDate&&large.alternativeDate>input.date);
});

test("a scheduled bonus cannot support a goal plan extrapolated beyond the forecast",()=>{
 const asOf="2026-11-30";
 const bonus:Transaction={...entries[0],id:"bonus",category:"other_income",description:"Thưởng một lần",date:"2026-12-15",amountVnd:12_000_000};
 const context=savingsPlanningContext([...entries.filter(row=>row.id!=="2"),bonus],asOf);
 const goal={name:"Mục tiêu",targetVnd:30_000_000,savedVnd:0,targetDate:"2027-10-01"};
 const plan=calculateSavingsPlan(goal,asOf,context.capacityVnd,context.forecast);
 assert.equal(plan.estimate,null);
 assert.equal(plan.feasible,null);
});

test("engineering QA ledger keeps a positive balance and projects January salary",()=>{
 const rows:Transaction[]=[
  {id:"open",date:"2026-11-01",amountVnd:3_500_000,direction:"income",category:"other_income",description:"Số dư đầu kỳ",openingBalance:true},
  {id:"s1",date:"2026-11-01",amountVnd:8_000_000,direction:"income",category:"salary",description:"Lương"},
  {id:"r1",date:"2026-11-02",amountVnd:2_500_000,direction:"expense",category:"housing",description:"Tiền thuê"},
  {id:"f1",date:"2026-11-15",amountVnd:2_000_000,direction:"expense",category:"food",description:"Ăn uống"},
  {id:"s2",date:"2026-12-01",amountVnd:8_000_000,direction:"income",category:"salary",description:"Lương"},
  {id:"r2",date:"2026-12-02",amountVnd:2_500_000,direction:"expense",category:"housing",description:"Tiền thuê"},
  {id:"fee",date:"2026-12-02",amountVnd:6_000_000,direction:"expense",category:"education",description:"Học phí"},
 ];
 const forecast=forecastCashFlow(rows,{asOf:"2026-12-02",days:60});
 assert(forecast.status==="ready");
 assert.equal(forecast.startingVnd,6_500_000);
 assert.equal(forecast.recurringCount,2);
 assert.equal(forecast.nextSalaryDate,"2027-01-01");
 assert.equal(forecast.oneOffExpenseCount,1);
 assert.equal(forecast.dailyExpenseVnd,66_667);
 assert.equal(forecast.shortageDate,null);
 assert(forecast.points.every(point=>point.balanceVnd>0));
 const purchase=simulatePurchase(rows,{asOf:"2026-12-02",days:60,date:"2026-12-03",name:"Laptop",amountVnd:6_500_000});
 assert(purchase.status==="ready"&&purchase.alternativeDate==="2027-01-01");
});

test("explicit transaction frequency overrides inference and short histories are low confidence",()=>{
 const rows:Transaction[]=[
  {id:"salary",date:"2026-11-28",amountVnd:9_000_000,direction:"income",category:"salary",description:"Lương",frequency:"monthly"},
  {id:"fee1",date:"2026-11-19",amountVnd:3_000_000,direction:"expense",category:"education",description:"Học phí",frequency:"oneOff"},
  {id:"fee2",date:"2026-12-02",amountVnd:3_000_000,direction:"expense",category:"education",description:"Học phí",frequency:"oneOff"},
 ];
 const forecast=forecastCashFlow(rows,{asOf:"2026-12-03",days:60});
 assert(forecast.status==="ready");
 assert.equal(forecast.lowConfidence,true);
 assert.equal(forecast.dailyExpenseVnd,0);
 assert.equal(forecast.oneOffExpenseCount,2);
 assert.equal(forecast.recurringCount,1);
 assert.equal(forecast.nextSalaryDate,"2026-12-28");
});

test("declared monthly bills with the same label both persist beyond 90 days",()=>{
 const rows:Transaction[]=[
  ...entries,
  {id:"bill1",date:"2026-06-25",amountVnd:100,direction:"expense",category:"bills",description:"",frequency:"monthly"},
  {id:"bill2",date:"2026-06-26",amountVnd:200,direction:"expense",category:"bills",description:"",frequency:"monthly"},
 ];
 const asOf="2026-11-30";
 const base=forecastCashFlow(entries,{asOf,days:30});
 const withBills=forecastCashFlow(rows,{asOf,days:30});
 assert(base.status==="ready"&&withBills.status==="ready");
 assert.equal(withBills.recurringCount,base.recurringCount+2);
 assert.equal(base.startingVnd-withBills.startingVnd,300);
 assert.equal(base.points.at(-1)!.balanceVnd-withBills.points.at(-1)!.balanceVnd,600);
});
