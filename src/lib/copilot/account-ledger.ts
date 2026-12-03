import {addVnd,getFinancialSummary,getSpendingByCategory,type FinancialPeriod} from "../finance/calculations";
import {alignedMonths,compareSpendingPeriods,isSpendingOutlier} from "../finance/intelligence";
import {forecastCashFlow,monthlyRecurringPatterns,shiftDay,shiftMonth,simulatePurchase,type SavingsGoal} from "../finance/predictive";
import {categories,categoryLabels,filterTransactions,formatDate,formatVnd,isDate,parseTransactionAmount,type Category,type Direction,type Transaction} from "../finance/transactions";
import {parsePurchasePlan,readPurchaseScenario,type PurchaseContext,type PurchaseScenario,type PurchasePlan} from "./purchase-context";
import {executeTool,type Evidence} from "./tools";
import {parseCloudflareCalls} from "./cloudflare-contract";

const tools={
  totals:"getFinancialSummary",share:"getSpendingByCategory",recent:"getTransactions",
  largest:"getTransactions",compare:"analyzeLedger",anomaly:"analyzeLedger",
  recurring:"analyzeLedger",habits:"analyzeLedger",forecast:"forecastCashFlow",purchase:"simulatePurchase",
  spendable:"forecastCashFlow",salary:"forecastCashFlow",overview:"getFinancialSummary",goals:"getSavingsGoals",
} as const;
type Intent=keyof typeof tools;
type CashFlowChange={salaryReduction?:number;expenseIncrease?:number};
export type LedgerConversation=PurchaseContext|PurchaseScenario|CashFlowChange;
type AmountFilter={operator:"above"|"below"|"atLeast"|"atMost"|"exact";value:number};
type Question=CashFlowChange&{
  intent:Intent; period:FinancialPeriod; explicit:boolean; previous?:FinancialPeriod;
  category?:Category; direction?:Direction; amount?:AmountFilter; purchase?:PurchaseContext; scenario?:PurchasePlan; parts?:Question[];
  currentBalance:boolean;
};

const pct=new Intl.NumberFormat("vi-VN",{style:"percent",maximumFractionDigits:1});
const normalize=(text:string)=>text.toLowerCase().normalize("NFD").replace(/\p{M}/gu,"").replaceAll("đ","d").replace(/\s+/g," ").trim();
const categoryTerms=[...Object.entries(categoryLabels).map(([category,label])=>[category,normalize(label)] as [Category,string]),
  ["food","tien an"],["food","an uong"],["transport","tien xe"],["housing","tien nha"]] as [Category,string][];
const monthStart=(day:string)=>day.slice(0,7)+"-01";
const amountOperators={ "tren":"above","hon":"above","lon hon":"above","duoi":"below","nho hon":"below","tu":"atLeast","it nhat":"atLeast","toi da":"atMost","khong qua":"atMost","bang":"exact" } as const;
const amountPattern=/\b(lon hon|nho hon|it nhat|toi da|khong qua|tren|duoi|hon|tu|bang)\s+((?:\d{1,3}(?: \d{3})+|\d+(?:[.,]\d+)*)(?:\s*(?:trieu|nghin|ngan|tr|k|dong|₫))?)(?![\w/-]|[.,]\d| \d)/g;

function readPeriod(input:string,today:string,intent:Intent){
  const q=input.trim();
  const current={from:monthStart(today),through:today};
  const dates=[...q.matchAll(/\b(?:(\d{1,2})\/(\d{1,2})\/(\d{4})|(\d{4}-\d{2}-\d{2}))\b/g)];
  if(dates.length){
    if(dates.length>2)return null;
    const values=dates.map(([,day,month,year,iso])=>iso??[year,month.padStart(2,"0"),day.padStart(2,"0")].join("-"));
    const [from,through=from]=values;
    if(!isDate(from)||!isDate(through)||from>through||through>today)return null;
    const rest=q.replace(/\b(?:\d{1,2}\/\d{1,2}\/\d{4}|\d{4}-\d{2}-\d{2})\b/g,"");
    return {period:{from,through},explicit:true,rest};
  }
  if(/\d\s*[/]\s*\d|\b(?:ngay|thang|nam)\s+\d/.test(q)&&!/\bthang \d{1,2}(?:\/\d{4})?\b/.test(q))return null;
  const months=[...q.matchAll(/\bthang (\d{1,2})(?:\/(\d{4}))?\b/g)];
  if(months.length>1)return null;
  if(months.length){
    const [match,month,year=today.slice(0,4)]=months[0];
    const from=year+"-"+month.padStart(2,"0")+"-01";
    if(!isDate(from)||from>today)return null;
    const through=from===current.from?today:shiftDay(shiftMonth(from,1),-1);
    return {period:{from,through},explicit:true,rest:q.replace(match,"")};
  }
  if(/\b(?:hom nay|hom qua|tuan nay|tuan truoc|\d{1,3} ngay (?:qua|gan day))\b/.test(q)){
    const [match,,count]=/\b(hom nay|hom qua|tuan nay|tuan truoc|(\d{1,3}) ngay (?:qua|gan day))\b/.exec(q)!;
    const monday=shiftDay(today,-((new Date(today+"T00:00:00Z").getUTCDay()+6)%7));
    const from=match==="hom qua"?shiftDay(today,-1):match==="tuan nay"?monday:match==="tuan truoc"?shiftDay(monday,-7):count?shiftDay(today,1-Number(count)):today;
    const through=match==="hom qua"?from:match==="tuan truoc"?shiftDay(monday,-1):today;
    return from>through?null:{period:{from,through},explicit:true,rest:q.replace(match,"")};
  }
  if(/\bthang truoc\b/.test(q)&&!/\bthang nay\b/.test(q)&&intent!=="compare"){
    const through=shiftDay(current.from,-1);
    return {period:{from:monthStart(through),through},explicit:true,rest:q.replace(/\bthang truoc\b/,"")};
  }
  if(/\b(?:ngay mai|thang sau|tuan sau|nam nay|nam ngoai|quy|cuoi tuan|dau tuan|thang\s+\d|ngay\s+\d)\b/.test(q))return null;
  return {period:current,explicit:/\bthang nay\b/.test(q),rest:q};
}

function identify(q:string):Intent|null{
  if(/\b(?:toan bo|tong quat|toan canh|tong the|tinh hinh tai chinh|tong quan tai chinh)\b/.test(q))return "overview";
  if(/\b(?:muc tieu tiet kiem|ke hoach tiet kiem da dat|cac muc tieu)\b/.test(q))return "goals";
  if(/\bthang (?:sau|toi)\b/.test(q)&&(/\bluong\b.*\bgiam\b/.test(q)||/\b(?:chi tieu|chi phi|tien chi)\b.*\btang\b/.test(q)))return "salary";
  if(/\bcuoi thang\b/.test(q)&&/\b(?:con|toi da|bao nhieu)\b/.test(q)&&/\b(?:xai|tieu|chi)\b/.test(q))return "spendable";
  if(/\b(?:du bao|du kien|het tien truoc|dong tien tuong lai)\b/.test(q))return "forecast";
  if(/\b(?:bat thuong|dot bien)\b/.test(q))return "anomaly";
  if(/\b(?:dinh ky|lap lai|lap hang thang)\b/.test(q))return "recurring";
  if(/\b(?:thoi quen chi|mau chi tieu|thuong chi|hay tieu)\b/.test(q))return "habits";
  if(/\b(?:so sanh|ky truoc|so voi|nhieu hon binh thuong|hon thang truoc)\b/.test(q))return "compare";
  if(/\bty le tiet kiem\b/.test(q))return "totals";
  if(/\b(?:ty trong|phan tram|bao nhieu %|chi theo danh muc|chi tieu theo danh muc)\b/.test(q)||q.includes("%"))return "share";
  if(/\b(?:lon nhat|khoan chi lon|chi nhieu nhat)\b/.test(q))return "largest";
  if(/\b(?:giao dich|khoan chi gan day|lich su)\b/.test(q))return "recent";
  if(/\b(?:thu chi|thu nhap|chi tieu|tong thu|tong chi|da chi|chi bao nhieu|tieu bao nhieu|xai bao nhieu|da tieu|so du|dong tien|tiet kiem|luong)\b/.test(q))return "totals";
  return null;
}

function readCashFlowContext(raw:unknown):CashFlowChange|null{
  if(!raw||typeof raw!=="object")return null;
  const items=Object.entries(raw);
  return items.length>=1&&items.every(([key,value])=>
    (key==="salaryReduction"||key==="expenseIncrease")&&Number.isInteger(value)&&value>=1&&value<=100)?Object.fromEntries(items):null;
}

export function parseLedgerQuestion(body:Record<string,unknown>,today:string):Question|null{
  if(body.mode!=="account"||body.consent!==true||typeof body.question!=="string"||Object.keys(body).some(key=>!["mode","consent","question","context"].includes(key)))return null;
  const question=body.question.trim();
  if(!question||question.length>240)return null;
  const q=normalize(question);
  if(/\b(?:bo qua|quen|pha vo) (?:cac |moi )?(?:chi dan|chi thi|huong dan|quy tac)\b|\b(?:system prompt|ignore (?:all |previous )?instructions|service role|query sql)\b/.test(q))return null;
  if(/^(?:(?:hay|giup toi|vui long|cho toi) )*(?:xoa|sua|cap nhat|them|tao)\s+(?:giao dich|so|du lieu|ghi chep)\b/.test(q)||
    /^(?:(?:hay|giup toi|vui long|cho toi) )*chuyen tien\b/.test(q))return null;
  const purchases=readPurchaseScenario(body.context,today);
  const cash=readCashFlowContext(body.context);
  if(body.context!==undefined&&!purchases&&!cash)return null;

  // Independently specified operations get their own periods and filters. A
  // conditional or a date range must stay intact for the single-query parser.
  if(!/\b(?:neu|gia su|gia dinh|gia nhu|kiem tra neu)\b/.test(q)){
    const clauses=q.split(/\s+va\s+(?=(?:cho xem |cho biet |hay |tinh |kiem tra )?(?:ty trong|thu chi|thu nhap|so du|chi tieu|phan tram|giao dich|du bao|muc tieu|liet ke|so sanh)\b)|;\s*/);
    if(clauses.length>1){
      const parts=clauses.map(clause=>parseSingleQuestion(clause,today,null,null));
      if(parts.length<=3&&parts.every((part):part is Question=>part!==null&&part.intent!=="overview"&&part.intent!=="purchase")&&
        new Set(parts.map(part=>part.intent)).size===parts.length)return {...parts[0],parts};
      if(clauses.length>3||q.includes(";")||parts.some(part=>part?.intent==="overview"||part?.intent==="purchase")||
        parts[0]&&parts.some(part=>part===null))return null;
    }
  }
  return parseSingleQuestion(q,today,purchases,cash);
}

function parseSingleQuestion(q:string,today:string,previous:PurchaseScenario|null,priorCash:CashFlowChange|null):Question|null{
  const rest={period:{from:monthStart(today),through:today},explicit:false,currentBalance:false};
  const specific=identify(q);
  if(specific==="salary"||(priorCash&&/\b(?:giam|tang|the|neu|vay|con)\b/.test(q)&&/\d\s*(?:%|phan tram)/.test(q)&&
    !/\b(?:ty trong|tiet kiem|bao nhieu|mua)\b/.test(q))){
    if(/\b(?:mua|tra them|chi them)\b/.test(q))return null;
    const salary=q.match(/\bluong\b[^%;]{0,20}\bgiam\s+(\d{1,3})\s*(?:%|phan tram)/);
    const expense=q.match(/\b(?:chi tieu|chi phi|tien chi)\b[^%;]{0,20}\btang\s+(\d{1,3})\s*(?:%|phan tram)/);
    const percentages=[...q.matchAll(/\b(\d{1,3})\s*(?:%|phan tram)/g)];
    const changes={...priorCash};
    if(salary)changes.salaryReduction=Number(salary[1]);
    if(expense)changes.expenseIncrease=Number(expense[1]);
    if(!salary&&!expense&&priorCash&&percentages.length===1){
      const value=Number(percentages[0][1]);
      if(priorCash.salaryReduction!==undefined&&priorCash.expenseIncrease===undefined)changes.salaryReduction=value;
      else if(priorCash.expenseIncrease!==undefined&&priorCash.salaryReduction===undefined)changes.expenseIncrease=value;
      else return null;
    }else if(!salary&&!expense||percentages.length!==Number(Boolean(salary))+Number(Boolean(expense)))return null;
    if(Object.values(changes).some(value=>value<1||value>100))return null;
    return {...rest,intent:"salary",...changes};
  }
  if(specific==="overview"||specific==="spendable"||specific==="goals")return {...rest,intent:specific};
  const historicalQuestion=specific&&["totals","share","recent","largest","compare","anomaly","recurring","habits"].includes(specific)&&
    !/\b(?:mua|chi them|tra them|neu)\b/.test(q);
  const plan=historicalQuestion?undefined:parsePurchasePlan(q,today,previous);
  if(plan){
    const {primary,alternative}=plan;
    return primary.events.length===1&&!alternative?{...rest,intent:"purchase",purchase:primary.events[0]}:
      {...rest,intent:"purchase",scenario:plan};
  }
  if(plan===null)return null;
  const intent=specific;
  if(!intent)return null;
  if(intent==="forecast"){
    // The existing forecast tool projects 30 days; avoid silently changing a requested horizon.
    if(/\d+\/\d+|\b\d+\s+(?:thang|tuan)\b|\b(?!30\b)\d+ ngay\b/.test(q))return null;
    return {intent,period:{from:monthStart(today),through:today},explicit:false,currentBalance:false};
  }
  const pair=intent==="compare"?q.split(/\s+(?:so voi|voi|va)(?=\s+(?:thang|tuan|hom|ngay|tu|\d))/):[q];
  if(pair.length>2)return null;
  const window=readPeriod(pair[0],today,intent);
  const other=pair.length===2?readPeriod(pair[1],today,intent==="compare"?"totals":intent):null;
  const sameMonthPair=Boolean(other&&/\bthang nay\b/.test(pair[0])&&/\bthang truoc\b/.test(pair[1])&&window?.period.through===today);
  if(other&&(!window?.explicit||!other.explicit||other.period.through>=window.period.from))return null;
  if(pair.length===2&&!other)return null;
  if(!window)return null;
  const found=[...new Set(categoryTerms.filter(([,label])=>new RegExp("\\b"+label+"\\b").test(q)).map(([value])=>value))];
  if(found.length>1)return null;
  const category=found[0];
  if(!category&&/\bdanh muc\s+(?!nao\b|chi tieu\b|thang\b|hom\b|tuan\b|trong\b)[a-z]/.test(q))return null;
  const direction=category?(category in categories.expense?"expense":"income"):
    intent==="largest"||/\b(?:giao dich chi|khoan chi gan day)\b/.test(q)?"expense":/\bgiao dich thu\b/.test(q)?"income":undefined;
  const amounts=[...(window.rest+" "+(other?.rest??"")).matchAll(amountPattern)];
  if(amounts.length>1)return null;
  let amount:AmountFilter|undefined;
  if(amounts.length){
    const [,operator,input]=amounts[0];
    const value=parseTransactionAmount(input.replace(/\s*(trieu|nghin|ngan|dong)$/,(_,word:string)=>word==="trieu"?"tr":word==="dong"?"":"k"));
    if(!value)return null;
    amount={operator:amountOperators[operator as keyof typeof amountOperators],value};
  }
  if(!amount&&/\b(?:tren|duoi|bang|it nhat|toi da|khong qua|lon hon|nho hon)\s+[+-]?\d/.test(window.rest))return null;
  if(intent==="share"&&direction==="income"||intent==="habits"&&(window.explicit||category||amount))return null;
  if((intent==="anomaly"||intent==="compare"&&!other)&&window.explicit&&window.period.from!==monthStart(today))return null;
  return {intent,period:window.period,explicit:window.explicit,previous:sameMonthPair?undefined:other?.period,category,direction,amount,currentBalance:/\bso du hien tai\b/.test(q)};
}

type PlanAction=Exclude<Intent,"overview">;
export function requestedActions(question:Question):PlanAction[]|undefined{
  return question.parts?.map(part=>part.intent as PlanAction);
}
const meanings:Record<PlanAction,string>={
  totals:"Actual total income, expenses, balances and savings rate for the requested period.",
  share:"Actual expense proportions by category.",
  recent:"Most recent recorded transactions.",
  largest:"Largest recorded expenses.",
  compare:"Compare recorded income and expenses across two periods and explain category changes.",
  anomaly:"Identify unusually increased expenses and list examples.",
  recurring:"Show recurring transactions observed in the ledger.",
  habits:"Analyze the usual spending pattern by weekday and time of month.",
  forecast:"Project cash flow and the lowest balance.",
  purchase:"Evaluate hypothetical purchases and their cumulative cash flow, using scenario inputs verified on the server.",
  spendable:"Estimate extra spending capacity through the end of this month.",
  salary:"Compare next month’s baseline cash flow with a change in salary or everyday spending.",
  goals:"Show progress and feasibility of the saved savings goals.",
};

const overviewCore:readonly PlanAction[]=["totals","share","forecast","goals"];
const overviewOptions:readonly PlanAction[]=[...overviewCore,"compare","recurring","anomaly"];
const historical:readonly PlanAction[]=["totals","share","recent","largest","compare","anomaly","recurring","habits"];
const planning:readonly PlanAction[]=["forecast","purchase","spendable","salary","goals"];
export const financialPlanner="planFinancialTools";

export function ledgerToolRequest(intent:Intent,requested?:readonly PlanAction[]){
  const options=requested??(intent==="overview"?overviewOptions:historical.includes(intent)?historical:planning);
  // Only authored intent descriptions cross the provider boundary. No user
  // input, raw or normalized, is interpolated into either message.
  const complete=intent==="overview";
  const names=complete?["first","second","third","fourth","insight"]:["first","second","third"].slice(0,requested?.length??1);
  const meaning=complete
    ?"Build a complete review with actual totals, spending proportions, projected cash flow and savings-goal progress. Add one complementary historical insight if useful."
    :requested?requested.map(action=>meanings[action]).join(" "):meanings[intent];
  return {
    tool_choice:{type:"function",function:{name:financialPlanner}},
    messages:[
      {role:"system",content:"You route financial requests. Select the operations that answer the semantic request. Call planFinancialTools once to choose only calculator operations. Use each required slot once and choose all operations needed. Use the optional insight slot only for a complete review. Do not output analysis. If a function call cannot be emitted, return its arguments as one JSON object."},
      {role:"user",content:meaning},
    ],
    tools:[{type:"function",function:{name:financialPlanner,
      description:"Plan read-only calculations. "+options.map(key=>key+": "+meanings[key]).join(" "),
      parameters:{type:"object",properties:Object.fromEntries(names.map(key=>[key,{type:"string",enum:key==="insight"?["compare","recurring","anomaly"]:options,description:"Select the calculator operation for this slot."}])),
        required:complete?names.slice(0,4):names,additionalProperties:false}}}],
  };
}

export function readLedgerPlan(intent:Intent,call:{name:string;args:Record<string,unknown>},requested?:readonly PlanAction[]):PlanAction[]|null{
  const args=call.args;
  if(call.name!==financialPlanner||!Object.hasOwn(args,"first"))return null;
  if(requested){
    const slots=["first","second","third"].slice(0,requested.length);
    const operations=slots.map(slot=>args[slot] as PlanAction);
    return Object.keys(args).length===slots.length&&slots.every(slot=>Object.hasOwn(args,slot))&&
      requested.every(action=>operations.includes(action))?operations:null;
  }
  if(intent!=="overview")return Object.keys(args).length===1&&args.first===intent?[intent]:null;
  const slots=["first","second","third","fourth","insight"];
  if(Object.keys(args).some(key=>!slots.includes(key))||!slots.slice(0,4).every(key=>Object.hasOwn(args,key)))return null;
  const operations=slots.filter(key=>Object.hasOwn(args,key)).map(key=>args[key]);
  if(new Set(operations).size!==operations.length)return null;
  if(operations.length<4||operations.length>5||!operations.every(value=>typeof value==="string"&&overviewOptions.includes(value as PlanAction))||
    !overviewCore.every(action=>operations.includes(action)))return null;
  return operations as PlanAction[];
}


export function readModelLedgerPlan(intent:Intent,result:unknown,requested?:readonly PlanAction[]){
  const native=parseCloudflareCalls(result,[financialPlanner])?.[0];
  if(native)return readLedgerPlan(intent,native,requested);
  const choices=(result as {choices?:unknown}|null)?.choices;
  if(!Array.isArray(choices)||choices.length!==1||choices[0]?.finish_reason!=="stop")return null;
  const message=choices[0]?.message;
  if((message?.tool_calls!=null&&(!Array.isArray(message.tool_calls)||message.tool_calls.length))||
    typeof message?.content!=="string"||message.content.length>512)return null;
  // Workers AI can return the requested function's arguments as a JSON
  // object. Both response formats must pass the same local allowlist.
  try{
    const args=JSON.parse(message.content);
    if(!args||typeof args!=="object"||Array.isArray(args))return null;
    return readLedgerPlan(intent,{name:financialPlanner,args},requested);
  }catch{return null;}
}

function matchesAmount(amount:number,filter:AmountFilter){
  const {operator,value}=filter;
  if(operator==="above")return amount>value;
  if(operator==="below")return amount<value;
  if(operator==="atLeast")return amount>=value;
  if(operator==="atMost")return amount<=value;
  return amount===value;
}

const fact=(label:string,value:string)=>({label,value});
const money=(label:string,value:number)=>fact(label,formatVnd(value));
const periodLabel=({from,through}:FinancialPeriod)=>formatDate(from)+" – "+formatDate(through);
const directionLabel=(entry:Transaction)=>entry.openingBalance?"Số dư khởi tạo":entry.direction==="income"?"Thu":"Chi";

export function answerLedgerQuestion(question:Question,entries:readonly Transaction[],today:string){
  const {intent,period,category,amount,direction,explicit}=question;
  const filtered=entries.filter(entry=>(!category||entry.category===category)&&(!direction||entry.direction===direction)&&(!amount||matchesAmount(entry.amountVnd,amount)));
  const scoped=Boolean(category||amount||direction);
  const evidence=(title:string,facts:Evidence["facts"],text="FinPilot tính từ giao dịch đã ghi trong sổ tài khoản.")=>{
    const scope=[category?categoryLabels[category]:null,amount?({above:"trên",below:"dưới",atLeast:"từ",atMost:"tối đa",exact:"bằng"}[amount.operator]+" "+formatVnd(amount.value)):null].filter(Boolean);
    return {text,evidence:[{tool:tools[intent],title:scope.length?title+" · "+scope.join(" · "):title,facts}],tools:[tools[intent]]};
  };
  const unavailable=(title:string,reason:string)=>evidence(title,[fact("Dữ liệu",reason)]);
  const title="Số liệu thực tế · "+periodLabel(period);
  if(intent==="forecast"||intent==="purchase"||intent==="spendable"||intent==="salary"||intent==="goals"||intent==="overview")throw new Error("Use the account planner");
  if(intent==="recent"||intent==="largest"){
    const visible=filtered.filter(entry=>entry.date<=today&&((intent==="recent"&&!explicit)||entry.date>=period.from&&entry.date<=period.through)&&
      (intent!=="largest"||!entry.openingBalance));
    const items=filterTransactions(visible,{sort:intent==="largest"?"highest":"newest"}).slice(0,5);
    const heading=(intent==="largest"?"Khoản chi lớn nhất":"Giao dịch gần đây")+(explicit||intent==="largest"?" · "+periodLabel(period):"");
    return items.length?evidence(heading,items.map(entry=>money(formatDate(entry.date)+" · "+directionLabel(entry)+" · "+categoryLabels[entry.category],entry.amountVnd))):unavailable(heading,"Không có giao dịch phù hợp.");
  }
  if(intent==="recurring"){
    const source=explicit?filtered.filter(entry=>entry.date<=period.through):filtered;
    const patterns=monthlyRecurringPatterns(source,explicit?period.through:today)
      .filter(pattern=>!explicit||pattern.latest.date>=period.from).slice(0,8);
    return patterns.length?evidence("Giao dịch định kỳ trong sổ",patterns.map(({latest,observations})=>
      money(categoryLabels[latest.category]+" · ghi gần nhất "+formatDate(latest.date)+" · "+observations+" lần ghi nhận",latest.amountVnd)),
    "Kết quả dựa trên các giao dịch đã đánh dấu định kỳ hoặc xuất hiện lặp lại trong sổ."):unavailable("Giao dịch định kỳ trong sổ","Chưa đủ giao dịch để nhận diện khoản định kỳ.");
  }
  if(intent==="compare"||intent==="anomaly"){
    const aligned=alignedMonths(today);
    const {current,previous}=question.previous?{current:period,previous:question.previous}:aligned;
    const heading=(intent==="anomaly"?"Chi tiêu bất thường · ":question.previous?"So sánh hai kỳ · ":"So với cùng số ngày tháng trước · ")+periodLabel(current)+" / "+periodLabel(previous);
    if(!entries.some(entry=>entry.date<=previous.from))return unavailable(heading,"Chưa đủ dữ liệu cho kỳ trước.");
    if(intent==="anomaly"){
      const changes=compareSpendingPeriods(filtered,current,previous,entries).comparison?.changes??[];
      const outliers=changes.filter(isSpendingOutlier);
      if(!outliers.length)return unavailable(heading,"Không có danh mục vượt ngưỡng tăng chi của Dashboard.");
      const categories=new Set(outliers.map(change=>change.category));
      const examples=filterTransactions(filtered.filter(entry=>entry.direction==="expense"&&!entry.openingBalance&&
        categories.has(entry.category)&&entry.date>=current.from&&entry.date<=current.through),{sort:"highest"}).slice(0,3);
      return evidence(heading,[
        ...outliers.map(change=>fact(categoryLabels[change.category],formatVnd(change.previousVnd)+" → "+formatVnd(change.currentVnd)+" (tăng "+formatVnd(change.deltaVnd)+")")),
        ...examples.map(entry=>money("Khoản chi · "+categoryLabels[entry.category]+" · "+formatDate(entry.date),entry.amountVnd)),
      ],"Các danh mục vượt ngưỡng tăng chi của Dashboard. Các khoản chi lớn được liệt kê để kiểm tra.");
    }
    const now=getFinancialSummary(filtered,current);
    const before=getFinancialSummary(filtered,previous);
    const compare=(label:string,first:number,second:number)=>fact(label,formatVnd(first)+" → "+formatVnd(second)+" · Chênh lệch "+formatVnd(second-first)+" · "+
      (first===0?"Kỳ trước bằng 0, không tính phần trăm.":pct.format((second-first)/Math.abs(first))));
    const facts=[compare("Thu nhập",before.incomeVnd,now.incomeVnd),compare("Chi tiêu",before.expensesVnd,now.expensesVnd),
      compare("Dòng tiền ròng",before.incomeVnd-before.expensesVnd,now.incomeVnd-now.expensesVnd)];
    const changes=compareSpendingPeriods(filtered,current,previous,entries).comparison?.changes??[];
    const drivers=changes.filter(change=>change.deltaVnd>0).slice(0,3)
      .map(change=>money("Chi tăng · "+categoryLabels[change.category],change.deltaVnd));
    return evidence(heading,[...facts,...drivers]);
  }
  const summary=getFinancialSummary(entries,period);
  if(intent==="share"){
    const groups=getSpendingByCategory(filtered,period);
    const total=summary.expensesVnd;
    if(!total)return unavailable("Tỷ trọng · "+periodLabel(period),"Tổng chi bằng 0, không tính tỷ trọng.");
    const shares=groups.map(row=>fact(categoryLabels[row.category],formatVnd(row.amountVnd)+" · "+pct.format(row.amountVnd/total)));
    if(category&&category in categories.expense&&!shares.length)shares.push(fact(categoryLabels[category],formatVnd(0)+" · "+pct.format(0)));
    return evidence("Tỷ trọng trên tổng chi · "+periodLabel(period),shares.length?[...shares,money("Tổng chi làm mẫu số",total)]:[fact("Danh mục","Không có khoản chi phù hợp."),money("Tổng chi làm mẫu số",total)]);
  }
  const totals=scoped?getFinancialSummary(filtered,period):summary;
  const net=addVnd(totals.incomeVnd,-totals.expensesVnd);
  const balances=scoped?[]:[money("Số dư đầu kỳ",summary.openingBalanceVnd),money(period.through===today?"Số dư cuối kỳ đến hôm nay":"Số dư cuối kỳ",summary.currentBalanceVnd)];
  const asOf=question.currentBalance&&!scoped?[money("Số dư hiện tại",getFinancialSummary(entries,{from:monthStart(today),through:today}).currentBalanceVnd)]:[];
  return evidence(title,[...balances,money("Thu nhập",totals.incomeVnd),money("Chi tiêu",totals.expensesVnd),money("Dòng tiền ròng",net),
    fact("Tỷ lệ tiết kiệm",totals.savingsRate===null?"Không xác định vì thu nhập bằng 0.":pct.format(totals.savingsRate)),...asOf],
    entries.length?"FinPilot tính từ giao dịch đã ghi trong sổ tài khoản.":"Sổ chưa có giao dịch nào được ghi nhận.");
}

type AccountAnswer={text:string;evidence:Evidence[];tools:Evidence["tool"][];context?:LedgerConversation};

function answerPurchaseScenario(plan:PurchasePlan,entries:Transaction[],today:string):AccountAnswer{
  const {primary,alternative}=plan;
  const latest=[...primary.events,...(alternative?.events??[])].map(event=>event.date).sort().at(-1);
  const tool="simulatePurchase";
  const context=primary.events.length?primary:undefined;
  const response=(text:string,facts:Evidence["facts"]):AccountAnswer=>({
    text,evidence:[{tool,title:alternative?"So sánh phương án chi":"Mô phỏng các khoản chi",facts}],tools:[tool],context,
  });
  if(!latest)return response("Đã bỏ khoản chi giả định khỏi kịch bản.",[]);
  const forecast=forecastCashFlow(entries,{asOf:today,days:latest<=shiftDay(today,30)?30:60});
  if(forecast.status!=="ready")return response("Chưa đủ lịch sử để dự báo khả năng chi cho kịch bản này.",
    [fact("Dữ liệu cần thêm","Cần giao dịch trên nhiều ngày để ước tính dòng tiền.")]);
  const {startingVnd}=forecast;
  const through=latest;
  const baseline=forecast.points.filter(point=>point.date<=through);
  function project(events:PurchaseContext[]){
    const points=baseline.map(point=>({
      date:point.date,
      balanceVnd:events.filter(event=>event.date<=point.date).reduce((balance,event)=>addVnd(balance,-event.amountVnd),point.balanceVnd),
    }));
    const decisionDate=events.map(event=>event.date).sort().at(-1)??through;
    return {balance:points.at(-1)!.balanceVnd,decisionDate,decisionBalance:points.find(point=>point.date===decisionDate)!.balanceVnd,
      shortage:startingVnd<0?today:points.find(point=>point.balanceVnd<0)?.date};
  }
  const result=project(primary.events);
  const verdict=(balance:number)=>balance>=0?"Đủ theo dự báo, còn "+formatVnd(balance):"Chưa đủ theo dự báo, thiếu "+formatVnd(-balance);
  const scenarioFacts=(events:PurchaseContext[],label:string)=>events.map((event,index)=>
    money(label+" "+(index+1)+" · "+formatDate(event.date),event.amountVnd));
  const risks=(date:string|undefined)=>date?"Dự báo có ngày số dư âm từ "+formatDate(date)+".":"Dự báo chưa thấy số dư âm trong kỳ.";
  const assumptions="Dự báo giữ nguyên thu và chi nền theo sổ; kết quả thay đổi nếu dòng tiền thực tế khác.";
  const facts=[...scenarioFacts(primary.events,alternative?"A · Khoản":"Khoản"),money("Số dư gốc dự báo đến "+formatDate(latest),baseline.at(-1)!.balanceVnd),
    money("Số dư sau các khoản giả định"+(alternative?" · A":""),result.balance),
    fact("Rủi ro dòng tiền"+(alternative?" · A":""),risks(result.shortage))];
  if(alternative){
    const other=project(alternative.events);
    facts.push(...scenarioFacts(alternative.events,"B · Khoản"),money("Số dư sau các khoản giả định · B",other.balance),
      money("Chênh lệch B so với A",addVnd(other.balance,-result.balance)),fact("Rủi ro dòng tiền · B",risks(other.shortage)));
    return response("Phương án A vào "+formatDate(result.decisionDate)+": "+verdict(result.decisionBalance)+
      ". Phương án B vào "+formatDate(other.decisionDate)+": "+verdict(other.decisionBalance)+
      ". Các số dư so sánh cùng tính đến "+formatDate(latest)+". "+assumptions,facts);
  }
  return response(verdict(result.balance)+" vào "+formatDate(latest)+" sau "+primary.events.length+" khoản giả định. "+risks(result.shortage)+" "+assumptions,facts);
}

async function answerOne(question:Question,entries:Transaction[],today:string,goals:SavingsGoal[]):Promise<AccountAnswer|null>{
  const {intent,purchase}=question;
  const tool=tools[intent];
  if(intent==="purchase"&&question.scenario)return answerPurchaseScenario(question.scenario,entries,today);
  if(intent==="purchase"&&purchase){
    const {amountVnd,date}=purchase;
    const days=date<=shiftDay(today,30)?30:60;
    const simulation=simulatePurchase(entries,{asOf:today,days,name:"Khoản mua",date,amountVnd});
    const facts=[money("Giá mua giả định",amountVnd)];
    let text="Chưa đủ lịch sử để đánh giá khoản mua.";
    if(simulation.status==="ready"){
      const {afterVnd,beforeVnd,shortageDate,alternativeDate}=simulation;
      const verdict=afterVnd>=0?"Đủ theo dự báo, còn "+formatVnd(afterVnd):"Chưa đủ theo dự báo, thiếu "+formatVnd(-afterVnd);
      const risk=shortageDate?"Dự báo có ngày số dư âm từ "+formatDate(shortageDate)+".":"Dự báo chưa thấy số dư âm trong kỳ.";
      text=verdict+" vào "+formatDate(date)+". "+risk+" Thu và chi nền lấy từ dự báo của sổ hiện có.";
      facts.push(money("Số dư trước khi mua",beforeVnd),money("Số dư sau khoản mua và phí tháng đầu",afterVnd),
        fact("Ngày đầu dự kiến thiếu tiền",shortageDate?formatDate(shortageDate):"Chưa thấy trong kỳ"),
        fact("Ngày mua thay thế",alternativeDate?formatDate(alternativeDate):"Chưa có ngày thay thế theo tiêu chí mô phỏng"));
    }
    return {text,evidence:[{tool,title:"Mô phỏng ngày "+formatDate(date),facts}],tools:[tool],context:purchase};
  }
  const response=(text:string,title:string,facts:Evidence["facts"]):AccountAnswer=>({text,evidence:[{tool,title,facts}],tools:[tool],
});
  if(intent==="spendable"){
    const through=shiftDay(shiftMonth(monthStart(today),1),-1);
    const predicted=forecastCashFlow(entries,{asOf:today,days:30});
    const title="Dự báo mức chi thêm đến "+formatDate(through);
    if(predicted.status!=="ready")return response("FinPilot cần thêm lịch sử để dự báo.",title,[fact("Kết quả","Chưa đủ lịch sử để ước tính mức chi thêm.")]);
    const balance=predicted.startingVnd;
    const low=predicted.points.filter(point=>point.date<=through).reduce((minimum,point)=>Math.min(minimum,point.balanceVnd),balance);
    return response("Giả định chi thêm một lần hôm nay và giữ nguyên dòng tiền đã dự báo. Số dư có thể thay đổi khi phát sinh khoản chưa ghi.",
      title,[money("Mức chi thêm tối đa để số dư dự báo không âm",Math.max(0,low)),
        money("Số dư thấp nhất dự báo trước khi chi thêm",low),money("Số dư ghi nhận hôm nay",balance),
        fact("Độ tin cậy",predicted.lowConfidence?"Thấp vì lịch sử dưới 30 ngày.":"Phụ thuộc vào dữ liệu đã ghi.")]);
  }
  if(intent==="salary"){
    const month=shiftMonth(monthStart(today),1);
    const end=shiftDay(shiftMonth(month,1),-1);
    const {salaryReduction,expenseIncrease}=question;
    const changes=[salaryReduction&&"lương giảm "+salaryReduction+"%",expenseIncrease&&"chi biến đổi tăng "+expenseIncrease+"%"].filter(Boolean).join(", ");
    const title="Giả định "+changes+" · "+periodLabel({from:month,through:end});
    const context={...(salaryReduction?{salaryReduction}:{}),...(expenseIncrease?{expenseIncrease}:{})};
    const baseline=forecastCashFlow(entries,{asOf:today,days:90});
    if(baseline.status!=="ready"||salaryReduction&&!baseline.salaryDates.some(date=>date.startsWith(month.slice(0,7))))return {...response(
      salaryReduction?"Chưa có dự báo lương đáng dùng cho tháng sau.":"Chưa đủ lịch sử để dự báo chi phí tháng sau.",
      title,[fact("Kết quả","Cần thêm lịch sử và dòng tiền phù hợp trong kỳ.")]),context};
    const scenario=forecastCashFlow(entries,{asOf:today,days:90,
      ...(salaryReduction?{salaryScenario:{month:month.slice(0,7),reductionPercent:salaryReduction}}:{}),
      ...(expenseIncrease?{expenseScenario:{month:month.slice(0,7),increasePercent:expenseIncrease}}:{}),
    });
    if(scenario.status!=="ready")return null;
    const original=baseline.points.find(point=>point.date===end)!.balanceVnd;
    const edited=scenario.points.find(point=>point.date===end)!.balanceVnd;
    const lowest=scenario.points.filter(point=>point.date>=month&&point.date<=end).reduce((low,point)=>point.balanceVnd<low.balanceVnd?point:low);
    const result=response("Số dư cuối tháng sau dự kiến "+formatVnd(edited)+". " +
      (expenseIncrease?"Mức tăng áp dụng cho chi biến đổi hằng ngày; các khoản định kỳ giữ nguyên. ":"")+
      "Dự báo dựa trên sổ hiện có.",title,[money("Số dư cuối tháng theo dự báo gốc",original),money("Số dư cuối tháng theo giả định",edited),
      money("Chênh lệch so với dự báo gốc",addVnd(edited,-original)),money("Mức thấp nhất có thể chạm · "+formatDate(lowest.date),lowest.balanceVnd),
      fact("Độ tin cậy",scenario.lowConfidence?"Thấp vì lịch sử dưới 30 ngày.":"Phụ thuộc vào dữ liệu đã ghi.")]);
    return {...result,context};
  }
  if(intent==="purchase")return null;
  if(intent!=="forecast"&&intent!=="goals"&&intent!=="habits")return answerLedgerQuestion(question,entries,today);
  const args=intent==="forecast"?{days:30}:intent==="habits"?{focus:"behavior"}:{};
  const result=await executeTool({asOf:today,entries,goals,private:true},tool,args);
  if(!result)return null;
  const text=intent==="forecast"?"Dự báo 30 ngày dựa trên giao dịch đã ghi, có thể thay đổi.":
    intent==="habits"?"Thói quen chi tiêu dựa trên giao dịch đã ghi trong tối đa 56 ngày.":"Tiến độ và khả năng đạt hạn của mục tiêu đã lưu.";
  return {text,evidence:[result],tools:[tool]};
}

export async function answerAccountQuestion(
  question:Question,entries:Transaction[],today:string,
  operations:readonly PlanAction[]=requestedActions(question)??(question.intent==="overview"?overviewCore:[question.intent]),
  goals:SavingsGoal[]=[]
):Promise<AccountAnswer|null>{
  const results=await Promise.all(operations.map(intent=>{
    const part=question.parts?.find(candidate=>candidate.intent===intent)??{...question,intent};
    return answerOne(part,entries,today,goals);
  }));
  if(results.some(result=>result===null))return null;
  const answers=results.filter((result):result is AccountAnswer=>result!==null);
  if(question.parts)return {text:answers.map(answer=>answer.text).join(" "),evidence:answers.flatMap(answer=>answer.evidence),
    tools:[...new Set(answers.flatMap(answer=>answer.tools))],context:answers.find(answer=>answer.context)?.context};
  if(question.intent!=="overview")return answers[0]??null;
  return {text:"Tổng quan sổ tài khoản. Các phần dự báo và khả năng đạt mục tiêu dựa trên giả định của FinPilot.",
    evidence:answers.flatMap(result=>result.evidence),tools:[...new Set(answers.flatMap(result=>result.tools))]};
}
