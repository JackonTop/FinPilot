import {addVnd,getFinancialSummary,getSpendingByCategory,type FinancialPeriod} from "../finance/calculations";
import {alignedMonths,compareSpendingPeriods,isSpendingOutlier} from "../finance/intelligence";
import {forecastCashFlow,monthlyRecurringPatterns,shiftDay,shiftMonth,type SavingsGoal} from "../finance/predictive";
import {categories,categoryLabels,filterTransactions,formatDate,formatVnd,isDate,parseTransactionAmount,type Category,type Direction,type Transaction} from "../finance/transactions";
import {parseConversationalPurchase,readPurchaseContext,type PurchaseContext} from "./purchase-context";
import {executeTool,type Evidence} from "./tools";

const tools={
  totals:"getFinancialSummary",share:"getSpendingByCategory",recent:"getTransactions",
  largest:"getTransactions",compare:"analyzeLedger",anomaly:"analyzeLedger",
  recurring:"analyzeLedger",forecast:"forecastCashFlow",purchase:"simulatePurchase",
  spendable:"forecastCashFlow",salary:"forecastCashFlow",overview:"getFinancialSummary",goals:"getSavingsGoals",
} as const;
type Intent=keyof typeof tools;
export type LedgerConversation=PurchaseContext|{salaryReduction:number};
type AmountFilter={operator:"above"|"below"|"atLeast"|"atMost"|"exact";value:number};
type Question={
  intent:Intent; period:FinancialPeriod; explicit:boolean; previous?:FinancialPeriod;
  category?:Category; direction?:Direction; amount?:AmountFilter; purchase?:PurchaseContext; salaryReduction?:number;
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
  if(/\bluong\b/.test(q)&&/\bgiam\b/.test(q)&&/\bthang sau\b/.test(q))return "salary";
  if(/\bcuoi thang\b/.test(q)&&/\b(?:con|toi da|bao nhieu)\b/.test(q)&&/\b(?:xai|tieu|chi)\b/.test(q))return "spendable";
  if(/\b(?:du bao|du kien|het tien truoc|dong tien tuong lai)\b/.test(q))return "forecast";
  if(/\b(?:bat thuong|dot bien)\b/.test(q))return "anomaly";
  if(/\b(?:dinh ky|lap lai|lap hang thang)\b/.test(q))return "recurring";
  if(/\b(?:so sanh|ky truoc|so voi|nhieu hon binh thuong|hon thang truoc)\b/.test(q))return "compare";
  if(/\bty le tiet kiem\b/.test(q))return "totals";
  if(/\b(?:ty trong|phan tram|bao nhieu %|chi theo danh muc|chi tieu theo danh muc)\b/.test(q)||q.includes("%"))return "share";
  if(/\b(?:lon nhat|khoan chi lon|chi nhieu nhat)\b/.test(q))return "largest";
  if(/\b(?:giao dich|khoan chi gan day|lich su)\b/.test(q))return "recent";
  if(/\b(?:thu chi|thu nhap|chi tieu|tong thu|tong chi|da chi|chi bao nhieu|tieu bao nhieu|xai bao nhieu|da tieu|so du|dong tien|tiet kiem|luong)\b/.test(q))return "totals";
  return null;
}

function readSalaryContext(raw:unknown):number|null{
  if(!raw||typeof raw!=="object"||Array.isArray(raw)||Object.keys(raw).length!==1||!Object.hasOwn(raw,"salaryReduction"))return null;
  const value=(raw as {salaryReduction:unknown}).salaryReduction;
  return typeof value==="number"&&Number.isInteger(value)&&value>=1&&value<=100?value:null;
}

export function parseLedgerQuestion(body:Record<string,unknown>,today:string):Question|null{
  if(body.mode!=="account"||body.consent!==true||typeof body.question!=="string"||Object.keys(body).some(key=>!["mode","consent","question","context"].includes(key)))return null;
  const question=body.question.trim();
  if(!question||question.length>240)return null;
  const q=normalize(question);
  if(/^(?:(?:hay|giup toi|vui long|cho toi) )*(?:xoa|sua|cap nhat|them|tao|chuyen tien)\b/.test(q))return null;
  const previous=readPurchaseContext(body.context,today);
  const priorSalary=readSalaryContext(body.context);
  if(body.context!==undefined&&!previous&&priorSalary===null)return null;
  const rest={period:{from:monthStart(today),through:today},explicit:false,currentBalance:false};
  const specific=identify(q);
  if(specific==="salary"||(priorSalary!==null&&/\b(?:giam|the|neu|vay|con)\b/.test(q)&&/\d\s*(?:%|phan tram)/.test(q))){
    const percentages=[...q.matchAll(/\b(\d{1,3})(?:\s*%|\s+phan tram)/g)];
    const salaryReduction=Number(percentages[0]?.[1]);
    return percentages.length===1&&salaryReduction>=1&&salaryReduction<=100?{...rest,intent:"salary",salaryReduction}:null;
  }
  if(specific==="overview"||specific==="spendable"||specific==="goals")return {...rest,intent:specific};
  const purchase=parseConversationalPurchase(q,today,previous);
  if(purchase)return {...rest,intent:"purchase",purchase};
  if(purchase===null)return null;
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
  if(intent==="share"&&direction==="income")return null;
  if((intent==="anomaly"||intent==="compare"&&!other)&&window.explicit&&window.period.from!==monthStart(today))return null;
  return {intent,period:window.period,explicit:window.explicit,previous:sameMonthPair?undefined:other?.period,category,direction,amount,currentBalance:/\bso du hien tai\b/.test(q)};
}

type PlanAction=Exclude<Intent,"overview">;
const meanings:Record<PlanAction,string>={
  totals:"Actual total income, expenses, balances and savings rate for the requested period.",
  share:"Actual expense proportions by category.",
  recent:"Most recent recorded transactions.",
  largest:"Largest recorded expenses.",
  compare:"Compare recorded income and expenses across two periods and explain category changes.",
  anomaly:"Identify unusually increased expenses and list examples.",
  recurring:"Show recurring transactions observed in the ledger.",
  forecast:"Project cash flow and the lowest balance.",
  purchase:"Model an optional one-time purchase while preserving its local scenario inputs.",
  spendable:"Estimate extra spending capacity through the end of this month.",
  salary:"Compare the baseline forecast with a lower salary next month.",
  goals:"Show progress and feasibility of the saved savings goals.",
};

const overviewCore:readonly PlanAction[]=["totals","share","forecast","goals"];
const overviewOptions:readonly PlanAction[]=[...overviewCore,"compare","recurring","anomaly"];
const historical:readonly PlanAction[]=["totals","share","recent","largest","compare","anomaly","recurring"];
const planning:readonly PlanAction[]=["forecast","purchase","spendable","salary","goals"];
export const financialPlanner="planFinancialTools";

export function ledgerToolRequest(intent:Intent){
  const options=intent==="overview"?overviewOptions:historical.includes(intent)?historical:planning;
  // Only authored intent descriptions cross the provider boundary. No user
  // input, raw or normalized, is interpolated into either message.
  const complete=intent==="overview";
  const names=complete?["first","second","third","fourth","insight"]:["first"];
  const meaning=complete
    ?"Build a complete review with actual totals, spending proportions, projected cash flow and savings-goal progress. Add one complementary historical insight if useful."
    :meanings[intent];
  return {
    tool_choice:{type:"function",function:{name:financialPlanner}},
    messages:[
      {role:"system",content:"You route financial requests. Select the operations that answer the semantic request. Call planFinancialTools once to choose only calculator operations. In a single request set first. In a complete review set first, second, third, fourth, and optionally insight. Do not output analysis. If a function call cannot be emitted, return its arguments as one JSON object."},
      {role:"user",content:meaning},
    ],
    tools:[{type:"function",function:{name:financialPlanner,
      description:"Plan read-only calculations. "+options.map(key=>key+": "+meanings[key]).join(" "),
      parameters:{type:"object",properties:Object.fromEntries(names.map(key=>[key,{type:"string",enum:key==="insight"?["compare","recurring","anomaly"]:options,description:"Select the calculator operation for this slot."}])),
        required:complete?names.slice(0,4):names,additionalProperties:false}}}],
  };
}

export function readLedgerPlan(intent:Intent,call:{name:string;args:Record<string,unknown>}):PlanAction[]|null{
  const args=call.args;
  if(call.name!==financialPlanner||!Object.hasOwn(args,"first"))return null;
  if(intent!=="overview")return Object.keys(args).length===1&&args.first===intent?[intent]:null;
  const slots=["first","second","third","fourth","insight"];
  if(Object.keys(args).some(key=>!slots.includes(key))||!slots.slice(0,4).every(key=>Object.hasOwn(args,key)))return null;
  const operations=slots.filter(key=>Object.hasOwn(args,key)).map(key=>args[key]);
  if(new Set(operations).size!==operations.length)return null;
  if(operations.length<4||operations.length>5||!operations.every(value=>typeof value==="string"&&overviewOptions.includes(value as PlanAction))||
    !overviewCore.every(action=>operations.includes(action)))return null;
  return operations as PlanAction[];
}


export function confirmLedgerPlan(intent:Intent){
  const name=intent==="overview"?"analyzeLedger":tools[intent];
  return {
    tool_choice:{type:"function",function:{name}},
    messages:[
      {role:"system",content:"Call the sole financial function for this operation. Use an empty JSON object. Do not answer in prose."},
      {role:"user",content:"Call "+name+" now with {}. Return only the function call."},
    ],
    tools:[{type:"function",function:{name,description:"Run the "+name+" operation.",
      parameters:{type:"object",properties:{},required:[],additionalProperties:false}}}],
  };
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

async function answerOne(question:Question,entries:Transaction[],today:string,goals:SavingsGoal[]):Promise<AccountAnswer|null>{
  const {intent,purchase}=question;
  const tool=tools[intent];
  const response=(text:string,title:string,facts:Evidence["facts"]):AccountAnswer=>({text,evidence:[{tool,title,facts}],tools:[tool],
    ...(intent==="salary"?{context:{salaryReduction:question.salaryReduction!}}:{})});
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
    const reduction=question.salaryReduction!;
    const title="Giả định lương giảm "+reduction+"% · "+periodLabel({from:month,through:end});
    const baseline=forecastCashFlow(entries,{asOf:today,days:90});
    if(baseline.status!=="ready"||!baseline.salaryDates.some(date=>date.startsWith(month.slice(0,7))))return response(
      "Chưa có dự báo lương đáng dùng cho tháng sau.",title,[fact("Kết quả","Cần đủ lịch sử và một khoản lương dự kiến trong tháng.")]);
    const scenario=forecastCashFlow(entries,{asOf:today,days:90,salaryScenario:{month:month.slice(0,7),reductionPercent:reduction}});
    if(scenario.status!=="ready")return null;
    const original=baseline.points.find(point=>point.date===end)!.balanceVnd;
    const edited=scenario.points.find(point=>point.date===end)!.balanceVnd;
    const lowest=scenario.points.filter(point=>point.date>=month&&point.date<=end).reduce((low,point)=>point.balanceVnd<low.balanceVnd?point:low);
    return response("Mô phỏng chỉ giảm lương dự kiến tháng sau. Các dòng tiền khác giữ theo dự báo và sổ giao dịch không bị sửa.",
      title,[money("Số dư cuối tháng theo dự báo gốc",original),money("Số dư cuối tháng nếu lương giảm",edited),
      money("Chênh lệch so với dự báo gốc",edited-original),money("Mức thấp nhất có thể chạm · "+formatDate(lowest.date),lowest.balanceVnd),
      fact("Độ tin cậy",scenario.lowConfidence?"Thấp vì lịch sử dưới 30 ngày.":"Phụ thuộc vào dữ liệu đã ghi.")]);
  }
  if(intent!=="forecast"&&intent!=="purchase"&&intent!=="goals")return answerLedgerQuestion(question,entries,today);
  const result=await executeTool({asOf:today,entries,goals,private:true},tool,purchase??(intent==="forecast"?{days:30}:{}));
  if(!result)return null;
  let text=intent==="forecast"?"Dự báo 30 ngày dựa trên giao dịch đã ghi, có thể thay đổi.":"Tiến độ và khả năng đạt hạn của mục tiêu đã lưu.";
  if(purchase){
    const shortage=result.facts.find(row=>row.label==="Ngày đầu dự kiến thiếu tiền")?.value;
    const assessment=shortage==="Chưa thấy trong kỳ"?"Dự báo chưa thấy số dư âm trong kỳ.":
      shortage?"Trong kịch bản này, số dư dự kiến âm từ "+shortage+".":"Chưa đủ lịch sử để đánh giá khoản mua.";
    text="Mô phỏng khoản mua "+formatVnd(purchase.amountVnd)+" vào "+formatDate(purchase.date)+". "+assessment;
  }
  return {text,evidence:[result],tools:[tool],...(purchase?{context:purchase}:{})};
}

export async function answerAccountQuestion(
  question:Question,entries:Transaction[],today:string,
  operations:readonly PlanAction[]=question.intent==="overview"?overviewCore:[question.intent],
  goals:SavingsGoal[]=[]
):Promise<AccountAnswer|null>{
  const results=await Promise.all(operations.map(intent=>answerOne({...question,intent},entries,today,goals)));
  if(results.some(result=>result===null))return null;
  const answers=results.filter((result):result is AccountAnswer=>result!==null);
  if(question.intent!=="overview")return answers[0]??null;
  return {text:"Tổng quan sổ tài khoản. Các phần dự báo và khả năng đạt mục tiêu dựa trên giả định của FinPilot.",
    evidence:answers.flatMap(result=>result.evidence),tools:[...new Set(answers.flatMap(result=>result.tools))]};
}
