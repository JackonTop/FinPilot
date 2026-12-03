import assert from "node:assert/strict";
import test from "node:test";
import {getFinancialSummary,getSpendingByCategory} from "../src/lib/finance/calculations";
import {formatVnd,type Transaction} from "../src/lib/finance/transactions";
import {answerAccountQuestion,answerLedgerQuestion,parseLedgerQuestion,ledgerToolRequest,readLedgerPlan,readModelLedgerPlan,financialPlanner,requestedActions} from "../src/lib/copilot/account-ledger";

const today="2026-12-12";
const period={from:"2026-12-01",through:today};
const history:Transaction[]=[
  {id:"opening",date:"2026-10-01",direction:"income",category:"other_income",amountVnd:2_000_000,description:"private opening",openingBalance:true},
  {id:"prior-food",date:"2026-11-04",direction:"expense",category:"food",amountVnd:200_000,description:"private prior"},
  {id:"pay",date:"2026-12-01",direction:"income",category:"salary",amountVnd:8_000_000,description:"private pay"},
  {id:"shop",date:"2026-12-02",direction:"expense",category:"shopping",amountVnd:2_000_000,description:"secret merchant user@example.com"},
  {id:"food1",date:"2026-12-04",direction:"expense",category:"food",amountVnd:700_000,description:"private food"},
  {id:"food2",date:"2026-12-09",direction:"expense",category:"food",amountVnd:200_000,description:"private food"},
  {id:"future",date:"2026-12-22",direction:"expense",category:"food",amountVnd:20_000_000,description:"future"},
];
const query=(question:string)=>{
  const parsed=parseLedgerQuestion({mode:"account",consent:true,question},today);
  assert.ok(parsed,question);
  return parsed;
};

test("monthly private totals reuse Dashboard math and refresh after add, edit and delete",()=>{
  const request=query("Thu chi và số dư tháng này?");
  for(const entries of [history,[...history,{...history[4],id:"new"}],history.map(e=>e.id==="food1"?{...e,amountVnd:900_000}:e),history.filter(e=>e.id!=="food1")]){
    const dashboard=getFinancialSummary(entries,period);
    const response=answerLedgerQuestion(request,entries,today);
    assert.deepEqual(response.evidence[0].facts.slice(0,5).map(f=>f.value),
      [dashboard.openingBalanceVnd,dashboard.currentBalanceVnd,dashboard.incomeVnd,dashboard.expensesVnd,dashboard.incomeVnd-dashboard.expensesVnd].map(formatVnd));
  }
});

test("date, category and numeric filters combine without exposing notes or prompt upstream",()=>{
  const req=query("Cho xem giao dịch ăn uống tháng này trên 500k, user@example.com");
  const wire=JSON.stringify(ledgerToolRequest(req.intent));
  assert.doesNotMatch(wire,/user@example|500000|2026|food|private|ăn uống/);
  assert.deepEqual(readLedgerPlan(req.intent,{name:financialPlanner,args:{first:"recent"}}),["recent"]);
  assert.equal(readLedgerPlan(req.intent,{name:financialPlanner,args:{first:"recent",owner:"other"}}),null);
  assert.equal(readLedgerPlan(req.intent,{name:financialPlanner,args:{first:"compare"}}),null);
  const response=JSON.stringify(answerLedgerQuestion(req,history,today));
  assert.match(response,/700[.  ]000/);
  assert.doesNotMatch(response,/200[.  ]000|private|thông tin|user@example/);
  assert.equal(parseLedgerQuestion({mode:"account",consent:true,question:"Thu chi tháng này?",owner:"other"},today),null);
});

test("shares use Dashboard totals and comparisons display zero denominator and unavailable history",()=>{
  const report=answerLedgerQuestion(query("Tỷ trọng ăn uống tháng này"),history,today);
  const category=getSpendingByCategory(history,period).find(e=>e.category==="food")!;
  assert.match(JSON.stringify(report),new RegExp(String(category.amountVnd).replace(/(\d)(?=(\d{3})+$)/g,"$1[.  ]")));
  assert.match(JSON.stringify(report),/31(?:[,\.]0)?\s?%/);
  const comparison=query("So sánh mua sắm tháng này với tháng trước");
  assert.match(JSON.stringify(answerLedgerQuestion(comparison,history,today)),/kỳ trước bằng 0/i);
  assert.match(JSON.stringify(answerLedgerQuestion(comparison,history.filter(e=>e.date>=period.from),today)),/chưa đủ dữ liệu/i);
  assert.match(JSON.stringify(answerLedgerQuestion(query("Chi tiêu bất thường tháng này?"),history,today)),/Mua sắm/);
});

test("invalid dates and unsupported mutations are rejected, forecasts are labeled",async()=>{
  assert.equal(parseLedgerQuestion({mode:"account",consent:true,question:"Xóa giao dịch ăn uống tháng này"},today),null);
  assert.equal(parseLedgerQuestion({mode:"account",consent:true,question:"Thu chi ngày 31/02/2026"},today),null);
  const forecast=await answerAccountQuestion(query("Dự báo dòng tiền"),history,today);
  assert.ok(forecast);
  assert.match(forecast.evidence[0].title,/dự báo/i);
});



test("explicit time ranges and grouped amounts cannot be widened silently",()=>{
  assert.equal(query("Thu chi 60 ngày qua").period.from,"2026-10-14");
  assert.equal(query("Giao dịch ăn uống dưới 500 000 đồng tháng này").amount?.value,500_000);
  const custom=query("So sánh thu chi 01/12/2026 đến 05/12/2026 với 01/11/2026 đến 30/11/2026");
  assert.deepEqual(custom.period,{from:"2026-12-01",through:"2026-12-05"});
  assert.deepEqual(custom.previous,{from:"2026-11-01",through:"2026-11-30"});
  assert.equal(parseLedgerQuestion({mode:"account",consent:true,question:"Chi tiêu trên -500k tháng này"},today),null);
  assert.equal(parseLedgerQuestion({mode:"account",consent:true,question:"Dự báo dòng tiền 15 ngày"},today),null);
});

test("savings percentage and current balance keep their own meaning",()=>{
  const savings=query("Tỷ lệ tiết kiệm tháng này bao nhiêu %?");
  assert.equal(savings.intent,"totals");
  const response=answerLedgerQuestion(query("Số dư hiện tại và số dư cuối kỳ tháng trước"),history,today);
  assert.equal(response.evidence[0].facts.find(row=>row.label==="Số dư hiện tại")?.value,formatVnd(getFinancialSummary(history,period).currentBalanceVnd));
  assert.equal(response.evidence[0].facts.find(row=>row.label==="Số dư cuối kỳ")?.value,formatVnd(getFinancialSummary(history,{from:"2026-11-01",through:"2026-11-30"}).currentBalanceVnd));
});


test("Vietnamese informal purchase and follow-ups keep the amount and date, not product numbers",()=>{
  const parse=(question:string,context?:unknown)=>parseLedgerQuestion({mode:"account",consent:true,question,context},"2026-12-03");
  const first=parse("mai tui làm bát phở 500k ở landmark 81 đc k");
  assert.deepEqual(first?.purchase,{amountVnd:500_000,date:"2026-12-04"});
  assert.deepEqual(parse("Tôi có nên chi 500.000 đồng vào ngày 04/12/2026 không?")?.purchase,first?.purchase);
  const second=parse("Thế 1 triệu thì sao?",first?.purchase);
  assert.deepEqual(second?.purchase,{amountVnd:1_000_000,date:"2026-12-04"});
  assert.deepEqual(parse("Dời sang tuần sau thì sao?",second?.purchase)?.purchase,{amountVnd:1_000_000,date:"2026-12-07"});
  assert.equal(parse("Mai tui mua iPhone 17 đc k"),null);
  assert.equal(parse("Mai tui mua iPhone 17 giá 18tr đc k")?.purchase?.amountVnd,18_000_000);
  assert.equal(parse("Mai mua iPhone 17 500k dc k?")?.purchase?.amountVnd,500_000);
  assert.equal(parse("Mai tui mua iPhone 17 giá 18tr hay 19tr đc k"),null);
  assert.equal(parse("Thế 1 triệu thì sao?",{amountVnd:1,date:"2026-12-04",owner:"fake"}),null);
});

test("natural language produces sanitized semantic plans and distinguishes actuals and scenarios",async()=>{
  assert.equal(query("Tháng này tui tiêu bao nhiêu rồi?").intent,"totals");
  assert.equal(query("Sao tháng này tui tiêu nhiều hơn tháng trước?").intent,"compare");
  assert.equal(query("Tiền ăn chiếm bao nhiêu phần trăm?").category,"food");
  const spend=query("Từ giờ tới cuối tháng tôi còn xài được bao nhiêu?");
  assert.equal(spend.intent,"spendable");
  const shock=query("Nếu tháng sau lương giảm 20% thì sao?");
  assert.equal(shock.salaryReduction,20);
  const overall=query("Phân tích toàn bộ tình hình tài chính của tôi.");
  assert.equal(overall.intent,"overview");
  assert.doesNotMatch(JSON.stringify(ledgerToolRequest(shock.intent)),/20%|2026|user@example/);
  const projection=await answerAccountQuestion(spend,history,today);
  assert.match(projection?.evidence[0].title??"",/dự báo/i);
  const scenario=await answerAccountQuestion(shock,history,today);
  assert.match(scenario?.evidence[0].title??"",/giả định/i);
  assert.deepEqual(scenario?.context,{salaryReduction:20});
  const next=parseLedgerQuestion({mode:"account",consent:true,question:"Thế giảm 10% thì sao?",context:scenario?.context},today);
  assert.equal(next?.salaryReduction,10);
  const complete=readLedgerPlan(overall.intent,{name:financialPlanner,args:{first:"totals",second:"share",third:"forecast",fourth:"goals",insight:"compare"}});
  assert.ok(complete);
  assert.equal(readLedgerPlan(overall.intent,{name:financialPlanner,args:{first:"totals",second:"share",third:"forecast",fourth:"forecast"}}),null);
  const overview=await answerAccountQuestion(overall,history,today,complete,[{id:"g1",name:"Tên mục tiêu riêng",targetVnd:5_000_000,savedVnd:200_000,targetDate:"2027-03-10"}]);
  assert.equal(overview?.evidence.length,5);
  assert.doesNotMatch(JSON.stringify(overview),/Tên mục tiêu riêng/);
});


test("deterministic salary scenario adjusts only next-month salary and retains actual data",async()=>{
  const salaryHistory:Transaction[]=[
    {id:"1",date:"2026-10-05",direction:"income",category:"salary",amountVnd:4_000_000,description:"Monthly",frequency:"monthly"},
    {id:"2",date:"2026-11-05",direction:"income",category:"salary",amountVnd:4_000_000,description:"Monthly",frequency:"monthly"},
    {id:"3",date:"2026-12-05",direction:"income",category:"salary",amountVnd:4_000_000,description:"Monthly",frequency:"monthly"},
    {id:"4",date:"2026-12-05",direction:"expense",category:"food",amountVnd:120_000,description:"Food"},
    {id:"5",date:"2027-01-05",direction:"income",category:"salary",amountVnd:5_000_000,description:"Monthly",frequency:"monthly"},
    {id:"6",date:"2027-01-05",direction:"income",category:"freelance",amountVnd:800_000,description:"Other"},
  ];
  const snapshot=structuredClone(salaryHistory);
  const result=await answerAccountQuestion(query("Nếu tháng sau lương giảm 20% thì sao?"),salaryHistory,today);
  assert.equal(result?.evidence[0].facts.find(f=>f.label==="Chênh lệch so với dự báo gốc")?.value,formatVnd(-1_000_000));
  assert.deepEqual(salaryHistory,snapshot);
});

test("combined questions preserve each tool's own period and validate all requested operations",async()=>{
  const question=query("Thu chi tháng trước và tỷ trọng ăn uống tháng này");
  const actions=requestedActions(question);
  assert.deepEqual(actions,["totals","share"]);
  const wire=JSON.stringify(ledgerToolRequest(question.intent,actions));
  assert.doesNotMatch(wire,/2026|ăn uống|food|private/);
  const planner=(args:Record<string,unknown>)=>readLedgerPlan(question.intent,{name:financialPlanner,args},actions);
  assert.equal(planner({first:"totals",second:"totals"}),null);
  assert.equal(planner({first:"share",second:"recent"}),null);
  const ordered=planner({first:"share",second:"totals"});
  assert.deepEqual(ordered,["share","totals"]);
  const answer=await answerAccountQuestion(question,history,today,ordered!);
  assert.deepEqual(answer?.tools,["getSpendingByCategory","getFinancialSummary"]);
  assert.ok(answer?.evidence[0].facts.some(f=>f.value.includes("31")));
  assert.ok(answer?.evidence[1].facts.some(f=>f.label==="Chi tiêu"&&f.value===formatVnd(200_000)));
});

test("spending habit questions reuse Insights evidence and decline unsupported windows",async()=>{
  const result=await answerAccountQuestion(query("Thói quen chi tiêu của tôi thế nào?"),history,today);
  assert.deepEqual(result?.tools,["analyzeLedger"]);
  assert.equal(result?.evidence[0].facts.find(f=>f.label==="Số ngày ghi nhận chi phí")?.value,"4");
  assert.equal(parseLedgerQuestion({mode:"account",consent:true,question:"Thói quen chi tiêu tháng này"},today),null);
});


test("one inference accepts only native tool calls or exact validated JSON arguments",()=>{
  const native={choices:[{finish_reason:"tool_calls",message:{tool_calls:[
    {type:"function",function:{name:financialPlanner,arguments:'{"first":"purchase"}'}},
  ]}}]};
  assert.deepEqual(readModelLedgerPlan("purchase",native),["purchase"]);
  const json=(content:string,tool_calls?:unknown)=>({choices:[{finish_reason:"stop",message:{content,tool_calls}}]});
  assert.deepEqual(readModelLedgerPlan("purchase",json('{"first":"purchase"}')),["purchase"]);
  assert.deepEqual(readModelLedgerPlan("totals",json('{"first":"share","second":"totals"}'),["totals","share"]),["share","totals"]);
  for(const invalid of [
    json('{"first":"purchase","amountVnd":1}'),json('{"first":"goals"}'),json('[{"first":"purchase"}]'),
    json('{"first":"purchase"}',native.choices[0].message.tool_calls.concat(native.choices[0].message.tool_calls)),
  ])assert.equal(readModelLedgerPlan("purchase",invalid),null);
});
