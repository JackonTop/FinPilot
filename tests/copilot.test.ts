import assert from "node:assert/strict";
import {test} from "node:test";
import {executeTool,readReply,parseChat,toolNames,toolResponseForProvider,matchesAdvice,hasGroundedMoney} from "../src/lib/copilot/tools";
import {makeDemoLedger} from "../src/lib/finance/demo";
const asOf="2026-12-01";
const context={entries:makeDemoLedger(asOf),goals:[],asOf};
test("allowlists eight read tools and rejects invented or malformed arguments",async()=>{
 assert.equal(toolNames.length,8);
 assert.equal(await executeTool(context,"createTransaction",{}),null);
 assert.equal(await executeTool(context,"forecastCashFlow",{days:31}),null);
 assert.equal(await executeTool(context,"simulatePurchase",{amountVnd:1.5}),null);
 assert.equal(await executeTool(context,"getFinancialSummary",{period:"currentMonth",owner:"other"}),null);
});
test("returns deterministic evidence and strips raw ledger descriptions",async()=>{
 const result=await executeTool(context,"getFinancialSummary",{period:"currentMonth"});
 assert.ok(result?.facts.some(f=>f.value.includes("9.000.000")));
 const rows=await executeTool(context,"getTransactions",{limit:2});
 assert.ok(rows);
 assert.doesNotMatch(JSON.stringify(rows),/Lương tháng|sample-/);
});
test("model reply can only select existing evidence and trusted narrative choices",()=>{
 assert.deepEqual(readReply('{"evidence":[0],"advice":"purchase"}',1),{evidence:[0],advice:"purchase"});
 assert.equal(readReply('{"evidence":[2],"advice":"purchase"}',1),null);
 assert.equal(readReply('{"evidence":[0],"advice":"Bạn có 50 triệu"}',1),null);
 assert.equal(readReply('{"evidence":[0],"advice":"purchase","text":"50 triệu"}',1),null);
});
test("conversation validation rejects attachments, unknown roles and excessive messages",()=>{
 assert.equal(parseChat([{role:"model",text:"Hello"}]),null);
 assert.equal(parseChat([{role:"user",text:"Hi",files:["x"]}]),null);
 assert.ok(parseChat([{role:"user",text:"Tôi có thể mua xe không?"}]));
});

test("Copilot purchase, forecast and savings evidence matches integer calculations",async()=>{
 const {forecastCashFlow,simulatePurchase,shiftDay}=await import("../src/lib/finance/predictive");
 const {formatVnd}=await import("../src/lib/finance/transactions");
 const model=simulatePurchase(context.entries,{asOf,days:30,name:"Synthetic",date:shiftDay(asOf,1),amountVnd:5_000_000});
 assert.equal(model.status,"ready");
 if(model.status!=="ready")return;
 const purchase=await executeTool(context,"simulatePurchase",{amountVnd:5_000_000});
 assert.ok(purchase?.facts.some(f=>f.label==="Số dư sau khoản mua và phí tháng đầu"&&f.value===formatVnd(model.afterVnd)));
 const forecast=forecastCashFlow(context.entries,{asOf,days:30});
 assert.equal(forecast.status,"ready");
 if(forecast.status!=="ready")return;
 const evidence=await executeTool(context,"forecastCashFlow",{});
 assert.ok(evidence?.facts.some(f=>f.label==="Số dư cuối kỳ dự kiến"&&f.value===formatVnd(forecast.points.at(-1)!.balanceVnd)));
 const plan=await executeTool(context,"calculateSavingsPlan",{targetVnd:10_000_000,months:3});
 assert.ok(plan?.facts.some(f=>f.label==="Cần tiết kiệm mỗi tháng"&&f.value===formatVnd(3_333_334)));
});

test("spending comparisons align days across months of unequal length",async()=>{
 const evidence=await executeTool({...context,asOf:"2026-03-31",entries:[]},"getSpendingByCategory",{});
 const aligned=evidence?.facts.find(f=>f.label==="Hai kỳ dùng để đo thay đổi");
 assert.ok(aligned?.value.includes("28/03/2026"));
 assert.ok(aligned?.value.includes("28/02/2026"));
});

test("request windows limit a key and reopen after expiration",async()=>{
 const {acceptChat}=await import("../src/lib/copilot/limits");
 const previous=process.env.COPILOT_REQUESTS_PER_MINUTE;
 process.env.COPILOT_REQUESTS_PER_MINUTE="2";
 try{
   assert.equal(acceptChat("qa-a",0),true);
   assert.equal(acceptChat("qa-a",1),true);
   assert.equal(acceptChat("qa-a",2),false);
   assert.equal(acceptChat("qa-b",2),true);
   assert.equal(acceptChat("qa-a",60_000),true);
 }finally{
   if(previous===undefined)delete process.env.COPILOT_REQUESTS_PER_MINUTE;
   else process.env.COPILOT_REQUESTS_PER_MINUTE=previous;
 }
});

test("intelligence evidence is scoped and private provider receives only opaque references",async()=>{
 const ownerA={...context,private:true,asOf:"2026-11-30"};
 const ownerB={...ownerA,entries:[]};
 const a=await executeTool(ownerA,"analyzeLedger",{focus:"recurring"});
 const b=await executeTool(ownerB,"analyzeLedger",{focus:"recurring"});
 assert.ok(a&&b);
 assert.notDeepEqual(a.facts,b.facts);
 assert.doesNotMatch(JSON.stringify(a),/Lương tháng|Tiền thuê phòng|sample-/);
 assert.deepEqual(toolResponseForProvider(a,0,true),{evidenceIndex:0,tool:"analyzeLedger"});
 assert.equal(await executeTool(ownerA,"analyzeLedger",{focus:"recurring",owner:"other"}),null);
 assert.equal(await executeTool(ownerA,"analyzeLedger",{focus:"other"}),null);
});

test("two-date purchase extends a short requested horizon through the comparison day",async()=>{
 const result=await executeTool(context,"simulatePurchase",{amountVnd:5_000_000,compareDate:"2027-01-01",days:30});
 assert.ok(result?.facts.some(f=>f.label==="Số dư sau khi mua nếu dời đến 01/01/2027"));
 assert.ok(result&&matchesAdvice("compare",[result]));
 assert.ok(result?.facts.find(f=>f.label==="Kỳ mô phỏng")?.value.includes("30/01/2027"));
 assert.equal(await executeTool(context,"simulatePurchase",{amountVnd:5_000_000,compareDate:"2027-05-01"}),null);
});

test("Copilot rejects invented purchase amounts and accepts Vietnamese currency in conversation",()=>{
 const turns=(text:string)=>[{role:"user" as const,text}];
 assert.equal(hasGroundedMoney(turns("Mua laptop tháng sau được không?"),"simulatePurchase",{amountVnd:25_000_000}),false);
 assert.equal(hasGroundedMoney(turns("Ngày 2027-01-01"),"simulatePurchase",{amountVnd:2027}),false);
 assert.equal(hasGroundedMoney(turns("5,5 triệu, trả thêm 200 nghìn mỗi tháng"),"simulatePurchase",{amountVnd:5_500_000,monthlyExpenseVnd:200_000}),true);
 assert.equal(hasGroundedMoney(turns("Mục tiêu 10.000.000 ₫"),"calculateSavingsPlan",{targetVnd:10_000_000,savedVnd:2_000_000}),false);
 assert.equal(hasGroundedMoney(turns("Mục tiêu 10.000.000 ₫"),"calculateSavingsPlan",{targetVnd:10_000_000,savedVnd:0}),true);
});
