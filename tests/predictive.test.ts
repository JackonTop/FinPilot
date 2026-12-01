import assert from "node:assert/strict";
import {test} from "node:test";
import {forecastCashFlow,simulatePurchase,calculateSavingsPlan} from "../src/lib/finance/predictive";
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
