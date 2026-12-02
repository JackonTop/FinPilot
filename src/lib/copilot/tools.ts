import type {FunctionDeclaration} from "@google/genai";
import {createReadOnlyFinancialService} from "../finance/service";
import {alignedMonths,analyzeSpending,detectBehavior} from "../finance/intelligence";
import {calculateSavingsPlan,horizons,monthlyRecurringPatterns,savingsPlanningContext,shiftDay,shiftMonth,type Horizon,type SavingsGoal} from "../finance/predictive";
import {categoryLabels,categories,formatDate,formatVnd,isDate,maxVnd,type Category,type Transaction} from "../finance/transactions";

export type CopilotContext={entries:Transaction[];goals:SavingsGoal[]|(()=>Promise<{ok:true;data:SavingsGoal[]}|{ok:false;error:string}>);asOf:string;private?:boolean};
type Fact={label:string;value:string};
export type Evidence={tool:ToolName;title:string;facts:Fact[]};
export type ChatTurn={role:"user";text:string};
export const toolNames=["getFinancialSummary","getTransactions","getSpendingByCategory","forecastCashFlow","simulatePurchase","getSavingsGoals","calculateSavingsPlan","analyzeLedger"] as const;
type ToolName=typeof toolNames[number];

const periodSchema={type:"string",enum:["currentMonth","previousMonth","previousAligned","last30"]};
const dateSchema={type:"string",description:"Ngày YYYY-MM-DD"};
const moneySchema={type:"integer",minimum:1,maximum:maxVnd};
const horizonsSchema={type:"integer",enum:horizons};
const specification:Record<ToolName,{description:string;properties:Record<string,object>;required?:string[]}>={
  getFinancialSummary:{description:"Số dư, tổng thu, chi và tỷ lệ tiết kiệm của một kỳ.",properties:{period:periodSchema}},
  getTransactions:{description:"Giao dịch gần đây đã lược bỏ nội dung riêng tư. Có thể lọc loại/danh mục/kỳ và xem khoản lớn nhất.",properties:{
    direction:{type:"string",enum:["income","expense"]},category:{type:"string",enum:Object.keys(categoryLabels)},
    sort:{type:"string",enum:["newest","highest"]},limit:{type:"integer",minimum:1,maximum:8},period:periodSchema,
  }},
  getSpendingByCategory:{description:"Chi theo nhóm. So sánh currentMonth với previousAligned để tìm nguyên nhân chi tăng; previousMonth là cả tháng trước.",properties:{period:periodSchema}},
  forecastCashFlow:{description:"Dự báo số dư và kỳ lương kế tiếp. Dùng window nextMonth để xem riêng cả tháng sau.",properties:{days:horizonsSchema,window:{type:"string",enum:["nextMonth"]}}},
  simulatePurchase:{description:"Mô phỏng mua, chi phí tháng tùy chọn và ngày thay thế. compareDate là ngày mua thứ hai để so sánh. Ngày phải từ ngày mai, trong kỳ dự báo. Nếu chưa có ngày, dùng ngày mai và ghi rõ giả định.",properties:{amountVnd:moneySchema,date:dateSchema,compareDate:dateSchema,days:horizonsSchema,monthlyExpenseVnd:{...moneySchema,minimum:0}},required:["amountVnd"]},
  analyzeLedger:{description:"Phân tích tài chính: trend so sánh thu chi và thay đổi danh mục cùng số ngày; behavior tìm ngày trong tuần/giai đoạn tháng chi nhiều; recurring nhận diện các khoản thu chi lặp theo tháng.",properties:{focus:{type:"string",enum:["trend","behavior","recurring"]}},required:["focus"]},
  getSavingsGoals:{description:"Tiến độ những mục tiêu tiết kiệm hiện có, với tên mục tiêu được lược bỏ.",properties:{}},
  calculateSavingsPlan:{description:"Lập kế hoạch cho số tiền mục tiêu, với số tháng hoặc ngày hạn. savedVnd mặc định bằng 0.",properties:{targetVnd:moneySchema,months:{type:"integer",minimum:1,maximum:120},targetDate:dateSchema,savedVnd:{...moneySchema,minimum:0}},required:["targetVnd"]},
};

export const declarations:FunctionDeclaration[]=toolNames.map(name=>{
  const {description,properties,required}=specification[name];
  return {name,description,parametersJsonSchema:{type:"object",properties,...(required?{required}:{})}};
});

const adviceText={
  purchase:"Hãy dùng số dư dự kiến sau khi mua và ngày có thể thiếu tiền để cân nhắc. Nếu chi phí hoặc ngày mua thay đổi, mình có thể tính lại.",
  compare:"Hãy đối chiếu các số liệu trong kỳ có cùng số ngày hoặc các phương án dùng cùng giả định. Xem khoản chênh lệch lớn nhất trước khi quyết định.",
  reduce:"Hãy bắt đầu với khoản chi lớn hoặc có thể điều chỉnh. Đối chiếu các giao dịch gần đây trước khi đặt mức cắt giảm.",
  savings:"Đối chiếu mức cần dành mỗi tháng với khả năng tiết kiệm hiện tại. Có thể điều chỉnh thời hạn hoặc số tiền mục tiêu nếu kế hoạch chưa khả thi.",
  forecast:"Đối chiếu ngày số dư dự kiến âm với ngày lương nếu có. Dự báo dựa trên sổ giao dịch và có thể thay đổi.",
  patterns:"Các mẫu dưới đây được suy ra từ lịch sử đã ghi nhận. Hãy kiểm tra số lần xuất hiện và kỳ phân tích trước khi dùng chúng để lập kế hoạch.",
  overview:"Đây là các số liệu từ sổ giao dịch dùng để trả lời câu hỏi của bạn.",
  clarify:"Bạn có thể cho mình biết số tiền, thời hạn hoặc khoảng thời gian bạn muốn xem?",
} as const;
type Advice=keyof typeof adviceText;
export {adviceText};

const allowedEvidence:Record<Advice,readonly ToolName[]>={
  purchase:["simulatePurchase"],compare:["getSpendingByCategory","getFinancialSummary","analyzeLedger","simulatePurchase"],
  reduce:["getSpendingByCategory","getTransactions","analyzeLedger"],savings:["calculateSavingsPlan","getSavingsGoals"],
  forecast:["forecastCashFlow"],patterns:["analyzeLedger"],overview:toolNames,clarify:[],
};

export function matchesAdvice(advice:Advice,evidence:Evidence[]){
  return advice==="clarify"?evidence.length===0:evidence.some(e=>allowedEvidence[advice].includes(e.tool));
}

export function readReply(text:string,count:number){
  try{
    const raw:unknown=JSON.parse(text.trim().replace(/^```(?:json)?\s*|\s*```$/g,""));
    if(!raw||typeof raw!=="object"||Object.keys(raw).length!==2)return null;
    const {evidence,advice}=raw as {evidence?:unknown;advice?:unknown};
    if(!Array.isArray(evidence)||evidence.length>5||!evidence.every(n=>Number.isInteger(n)&&n>=0&&n<count)||
      typeof advice!=="string"||!Object.hasOwn(adviceText,advice))return null;
    if(!evidence.length&&advice!=="clarify")return null;
    return {evidence:[...new Set<number>(evidence)],advice:advice as Advice};
  }catch{return null;}
}

export function parseChat(input:unknown):ChatTurn[]|null{
  if(!Array.isArray(input)||input.length<1||input.length>5)return null;
  const entries:ChatTurn[]=[];
  for(const turn of input){
    if(!turn||typeof turn!=="object"||Object.keys(turn).length!==2||turn.role!=="user"||
       typeof turn.text!=="string"||!turn.text.trim()||turn.text.length>700)return null;
    if(/(?:[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}|(?:\+84|0)[35789]\d{8}\b|\b\d{12,}\b)/i.test(turn.text))return null;
    entries.push({role:"user",text:turn.text.trim()});
  }
  return entries;
}

function periodFor(asOf:string,period:unknown){
  const start=asOf.slice(0,7)+"-01";
  if(period===undefined||period==="currentMonth")return {from:start,through:asOf};
  if(period==="last30")return {from:shiftDay(asOf,-29),through:asOf};
  if(period==="previousAligned")return alignedMonths(asOf).previous;
  if(period==="previousMonth")return {from:shiftMonth(start,-1),through:shiftDay(start,-1)};
  return null;
}

const metric=(label:string,value:number):Fact=>({label,value:formatVnd(value)});
const note=(label:string,value:string):Fact=>({label,value});
const dated=(period:{from:string;through:string})=>formatDate(period.from)+" – "+formatDate(period.through);
const pct=new Intl.NumberFormat("vi-VN",{style:"percent",maximumFractionDigits:1});
const money=(v:unknown,min:number):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=min&&v<=maxVnd;

export async function executeTool(context:CopilotContext,name:string,args:unknown):Promise<Evidence|null>{
  if(!toolNames.includes(name as ToolName)||!args||typeof args!=="object"||Array.isArray(args))return null;
  const tool=name as ToolName;
  const a=args as Record<string,unknown>;
  if(Object.keys(a).some(k=>!Object.hasOwn(specification[tool].properties,k)))return null;
  const {asOf,entries,goals}=context;
  const service=createReadOnlyFinancialService({list:async()=>({ok:true,data:entries})},{list:typeof goals==="function"?goals:async()=>({ok:true,data:goals})});
  const period=periodFor(asOf,a.period);
  const days=a.days??30;
  const evidence=(title:string,facts:Fact[]):Evidence=>({tool,title,facts});
  if(!period||typeof days!=="number"||!horizons.includes(days as Horizon))return null;
  const horizon=days as Horizon;
  try{
    switch(tool){
      case "getFinancialSummary":{
        const result=await service.getFinancialSummary(period);
        if(!result.ok)return null;
        const d=result.data;
        return evidence("Tổng quan · "+dated(period),[
          metric("Thu nhập kỳ",d.incomeVnd),metric("Chi tiêu kỳ",d.expensesVnd),metric("Chênh lệch thu chi kỳ",d.incomeVnd-d.expensesVnd),
          metric("Số dư cuối kỳ",d.currentBalanceVnd),note("Tỷ lệ tiết kiệm",d.savingsRate===null?"Chưa xác định":pct.format(d.savingsRate)),
        ]);
      }
      case "getTransactions":{
        const {direction,category,sort}=a;
        const limit=a.limit??5;
        if((direction!==undefined&&direction!=="income"&&direction!=="expense")||
           (category!==undefined&&(typeof category!=="string"||!Object.hasOwn(categoryLabels,category)))||
           (direction&&category&&!Object.hasOwn(categories[direction],category as string))||
           (sort!==undefined&&sort!=="newest"&&sort!=="highest")||
           typeof limit!=="number"||!Number.isInteger(limit)||limit<1||limit>8)return null;
        const result=await service.getTransactions({direction,category:category as Category|undefined,sort});
        if(!result.ok)return null;
        const visible=result.data.filter(e=>e.date>=period.from&&e.date<=period.through).slice(0,limit);
        return evidence("Giao dịch · "+dated(period),visible.length?visible.map(e=>
          note(formatDate(e.date)+" · "+categoryLabels[e.category],(e.direction==="income"?"+":"−")+formatVnd(e.amountVnd))):
          [note("Kết quả","Không có giao dịch phù hợp")]);
      }
      case "getSpendingByCategory":{
        const result=await service.getSpendingByCategory(period);
        if(!result.ok)return null;
        const facts=result.data.length?result.data.map(e=>metric(categoryLabels[e.category],e.amountVnd)):[note("Kết quả","Không có khoản chi trong kỳ")];
        if(a.period==="currentMonth"||a.period===undefined){
          const {current,previous,comparison}=analyzeSpending(entries,asOf);
          facts.push(note("Hai kỳ dùng để đo thay đổi",dated(current)+" / "+dated(previous)));
          if(comparison)facts.push(...comparison.changes.filter(change=>change.deltaVnd>0).slice(0,3).map(change=>metric("Tăng nhiều · "+categoryLabels[change.category],change.deltaVnd)));
          else facts.push(note("Thay đổi","Chưa đủ lịch sử cho kỳ trước"));
        }
        return evidence("Chi theo danh mục · "+dated(period),facts);
      }
      case "analyzeLedger":{
        if(a.focus==="trend"){
          const {current,previous,comparison}=analyzeSpending(entries,asOf);
          const facts=[note("Kỳ hiện tại",dated(current)),note("Kỳ trước",dated(previous))];
          if(!comparison)return evidence("Xu hướng thu chi",[...facts,note("Kết quả","Chưa đủ lịch sử cho kỳ trước")]);
          const {recent,prior,expenseDeltaVnd,incomeDeltaVnd,changes,outlier}=comparison;
          facts.push(metric("Chi tiêu kỳ hiện tại",recent.expensesVnd),metric("Chi tiêu kỳ trước",prior.expensesVnd),
            metric("Thay đổi chi tiêu",expenseDeltaVnd),metric("Thu nhập kỳ hiện tại",recent.incomeVnd),
            metric("Thu nhập kỳ trước",prior.incomeVnd),metric("Thay đổi thu nhập",incomeDeltaVnd));
          for(const change of [...changes].sort((a,b)=>Math.abs(b.deltaVnd)-Math.abs(a.deltaVnd)).slice(0,3)){
            if(change.deltaVnd!==0)facts.push(note(categoryLabels[change.category],formatVnd(change.previousVnd)+" → "+formatVnd(change.currentVnd)+" · Chênh "+formatVnd(change.deltaVnd)));
          }
          if(outlier)facts.push(metric("Tăng đáng chú ý · "+categoryLabels[outlier.category],outlier.deltaVnd));
          return evidence("Xu hướng thu chi cùng số ngày",facts);
        }
        if(a.focus==="behavior"){
          const {period,spendingDays,weekday,monthPart}=detectBehavior(entries,asOf);
          const facts=[note("Số ngày ghi nhận chi phí",String(spendingDays))];
          for(const pattern of [weekday, monthPart]){
            if(pattern)facts.push(note(pattern.label,formatVnd(pattern.averageVnd)+" mỗi ngày lịch · Có chi "+pattern.observed+"/"+pattern.opportunities+" ngày"));
          }
          if(!weekday||!monthPart)facts.push(note("Mẫu chưa đủ bằng chứng",!weekday&&!monthPart?"Ngày trong tuần và giai đoạn tháng":!weekday?"Ngày trong tuần":"Giai đoạn tháng"));
          return evidence("Mẫu chi tiêu · "+dated(period),facts);
        }
        if(a.focus==="recurring"){
          const patterns=monthlyRecurringPatterns(entries,asOf);
          const facts:Fact[]=[note("Số mẫu tháng suy ra",String(patterns.length)),
            note("Mức xác nhận","Suy ra từ lịch sử. Sổ chưa có lịch định kỳ được xác nhận.")];
          if(!patterns.length)facts.push(note("Kết quả","Chưa đủ giao dịch lặp phù hợp để nhận diện."));
          for(const {latest,since,observations,minVnd,maxVnd} of patterns.slice(0,8)){
            const amount=minVnd===maxVnd?formatVnd(minVnd):formatVnd(minVnd)+" – "+formatVnd(maxVnd);
            facts.push(note((latest.direction==="income"?"Thu · ":"Chi · ")+categoryLabels[latest.category],
              amount+" · "+observations+" lần · "+dated({from:since,through:latest.date})));
          }
          return evidence("Khoản lặp suy ra · "+dated({from:shiftDay(asOf,-89),through:asOf}),facts);
        }
        return null;
      }
      case "forecastCashFlow":{
        if(a.window!==undefined&&a.window!=="nextMonth")return null;
        const result=await service.forecastCashFlow({asOf,days:a.window==="nextMonth"?90:horizon});
        if(!result.ok)return null;
        const f=result.data;
        if(f.status!=="ready")return evidence("Dự báo dòng tiền",[note("Kết quả","Chưa đủ lịch sử giao dịch")]);
        if(a.window==="nextMonth"){
          const from=shiftMonth(asOf.slice(0,7)+"-01",1);
          const through=shiftDay(shiftMonth(from,1),-1);
          const points=f.points.filter(p=>p.date>=from&&p.date<=through);
          const low=points.reduce((lowest,p)=>p.balanceVnd<lowest.balanceVnd?p:lowest);
          const firstNegative=points.find(p=>p.balanceVnd<0);
          const salaryDates=f.salaryDates.filter(date=>date>=from&&date<=through);
          return evidence("Dự báo tháng sau · "+dated({from,through}),[
            metric("Mức thấp nhất dự kiến · "+formatDate(low.date),low.balanceVnd),
            metric("Số dư cuối tháng dự kiến",points.at(-1)!.balanceVnd),
            note("Ngày đầu tháng dự kiến âm",firstNegative?formatDate(firstNegative.date):"Chưa thấy trong tháng"),
            note("Ngày lương dự kiến trong tháng",salaryDates.length?salaryDates.map(formatDate).join(", "):"Chưa xác định"),
            note("Thiếu tiền trước kỳ lương đầu tháng",!salaryDates.length?"Chưa xác định":firstNegative&&firstNegative.date<salaryDates[0]?"Có, theo dự báo":"Chưa thấy, theo dự báo"),
          ]);
        }
        const beforeSalary=f.nextSalaryDate ? f.startingVnd<0||f.points.some(p=>p.date<f.nextSalaryDate!&&p.balanceVnd<0) : null;
        return evidence("Dự báo đến "+formatDate(f.points.at(-1)!.date),[
          metric("Số dư hiện tại",f.startingVnd),metric("Số dư cuối kỳ dự kiến",f.points.at(-1)!.balanceVnd),
          metric("Mức thấp nhất dự kiến · "+formatDate(f.lowest.date),f.lowest.balanceVnd),
          note("Ngày đầu dự kiến thiếu tiền",f.shortageDate?formatDate(f.shortageDate):"Chưa thấy trong kỳ"),
          note("Ngày lương kế tiếp dự kiến",f.nextSalaryDate?formatDate(f.nextSalaryDate):"Chưa xác định"),
          note("Thiếu tiền trước ngày lương",beforeSalary===null?"Chưa xác định":beforeSalary?"Có, theo dự báo":"Chưa thấy, theo dự báo"),
        ]);
      }
      case "simulatePurchase":{
        const amount=a.amountVnd, extra=a.monthlyExpenseVnd??0, date=a.date??shiftDay(asOf,1);
        if(!money(amount,1)||!money(extra,0)||!isDate(date)||(a.compareDate!==undefined&&!isDate(a.compareDate)))return null;
        const latestDate=typeof a.compareDate==="string"&&a.compareDate>date?a.compareDate:date;
        const simulationDays=horizons.find(days=>days>=horizon&&shiftDay(asOf,days)>=latestDate);
        if(!simulationDays)return null;
        const result=await service.simulatePurchase({asOf,days:simulationDays,name:"Khoản mua",date,amountVnd:amount,monthlyExpenseVnd:extra});
        if(!result.ok)return null;
        const s=result.data;
        if(s.status!=="ready")return evidence("Mô phỏng khoản mua",[note("Kết quả","Chưa đủ lịch sử giao dịch")]);
        const facts=[
          metric("Giá mua giả định",amount),metric("Số dư trước khi mua",s.beforeVnd),metric("Số dư sau khoản mua và phí tháng đầu",s.afterVnd),
          metric("Số dư cuối kỳ giảm so với dự báo gốc",s.horizonImpactVnd),
          note("Ngày đầu dự kiến thiếu tiền",s.shortageDate?formatDate(s.shortageDate):"Chưa thấy trong kỳ"),
          note("Ngày mua thay thế",s.alternativeDate?formatDate(s.alternativeDate):"Chưa có ngày thay thế theo tiêu chí mô phỏng"),
          note("Kỳ mô phỏng",dated({from:asOf,through:shiftDay(asOf,simulationDays)})),
        ];
        if(typeof a.compareDate==="string"){
          const comparison=await service.simulatePurchase({asOf,days:simulationDays,name:"Khoản mua",date:a.compareDate,amountVnd:amount,monthlyExpenseVnd:extra});
          if(!comparison.ok||comparison.data.status!=="ready")return null;
          const other=comparison.data;
          facts.push(metric("Số dư sau khi mua nếu dời đến "+formatDate(a.compareDate),other.afterVnd),
            note("Ngày thiếu tiền nếu dời",other.shortageDate?formatDate(other.shortageDate):"Chưa thấy trong kỳ"),
            note("So sánh rủi ro",Boolean(s.shortageDate)===Boolean(other.shortageDate)?"Hai phương án cùng trạng thái thiếu tiền trong kỳ":s.shortageDate?"Dời ngày mua tránh thiếu tiền trong kỳ dự báo":"Ngày mua ban đầu tránh thiếu tiền trong kỳ dự báo"));
        }
        return evidence("Mô phỏng ngày "+formatDate(date),facts);
      }
      case "getSavingsGoals":{
        const result=await service.getSavingsGoals();
        if(!result.ok)return null;
        const {capacityVnd:capacity,forecast}=savingsPlanningContext(entries,asOf);
        const facts= result.data.slice(0,5).flatMap((goal,i)=>{
          const plan=calculateSavingsPlan(goal,asOf,capacity,forecast);
          return [
            note("Mục tiêu "+(i+1)+" · đến "+formatDate(goal.targetDate),formatVnd(goal.savedVnd)+" / "+formatVnd(goal.targetVnd)),
            metric("Cần tiết kiệm mỗi tháng · Mục tiêu "+(i+1),plan.requiredMonthlyVnd),
            ...(plan.cashRiskDate?[note("Nguy cơ thiếu tiền · Mục tiêu "+(i+1),formatDate(plan.cashRiskDate))]:[]),
            ...(capacity===null?[]:[metric("Mức cần tăng mỗi tháng · Mục tiêu "+(i+1),Math.max(0,plan.requiredMonthlyVnd-capacity))]),
          ];
        });
        if(capacity!==null&&facts.length)facts.push(metric("Khả năng ước tính mỗi tháng",capacity));
        return evidence("Mục tiêu tiết kiệm · "+formatDate(asOf),facts.length?facts:[note("Kết quả","Chưa có mục tiêu")]);
      }
      case "calculateSavingsPlan":{
        const target=a.targetVnd, saved=a.savedVnd??0, months=a.months;
        if(!money(target,1)||!money(saved,0)||((months!==undefined)&&
          (typeof months!=="number"||!Number.isInteger(months)||months<1||months>120))||
          (a.targetDate!==undefined&&months!==undefined))return null;
        const date=a.targetDate??(typeof months==="number"?shiftMonth(asOf,months):null);
        if(!isDate(date))return null;
        const result=await service.calculateSavingsPlan({name:"Mục tiêu",targetVnd:target,savedVnd:saved,targetDate:date},asOf);
        if(!result.ok)return null;
        const s=result.data;
        return evidence("Kế hoạch đến "+formatDate(date),[
          metric("Mục tiêu",target),metric("Còn phải dành",s.remainingVnd),metric("Cần tiết kiệm mỗi tháng",s.requiredMonthlyVnd),
          ...(s.capacityVnd===null?[]:[metric("Khả năng tiết kiệm ước tính mỗi tháng",s.capacityVnd),metric("Mức cần tăng mỗi tháng",Math.max(0,s.requiredMonthlyVnd-s.capacityVnd))]),
          note("Dự kiến hoàn thành",s.estimate?formatDate(s.estimate):"Chưa ước tính được"),
          ...(s.cashRiskDate?[note("Ngày có nguy cơ thiếu tiền",formatDate(s.cashRiskDate))]:[]),
          note("Khả năng đạt hạn",s.feasible===null?"Chưa đủ lịch sử":s.feasible?"Có thể theo dữ liệu hiện tại":"Khó đạt theo dữ liệu hiện tại"),
        ]);
      }
    }
  }catch{return null;}
}

export function toolResponseForProvider(evidence: Evidence, evidenceIndex: number, privateContext: boolean) {
  return privateContext ? { evidenceIndex, tool: evidence.tool }
    : { evidenceIndex, title: evidence.title, facts: evidence.facts };
}

export function hasGroundedMoney(turns: readonly ChatTurn[], tool: string, args: Record<string, unknown>) {
  const keys = tool === "simulatePurchase" ? ["amountVnd", "monthlyExpenseVnd"]
    : tool === "calculateSavingsPlan" ? ["targetVnd", "savedVnd"] : [];
  if (!keys.length) return true;
  const values = new Set<number>();
  const mentions = /(?<![\d.,])((?:\d{1,3}(?:[., \u00a0]\d{3})+)|(?:\d+[.,]\d+)|\d+)(?:\s*(triệu|tr(?=\b)|nghìn|ngàn|k(?=\b)|tỷ|tỉ|vnd|vnđ|đồng|[₫đ]))?/giu;
  for (const {text} of turns) {
    for (const [, raw, unit = ""] of text.matchAll(mentions)) {
      const suffix = unit.toLowerCase();
      const multiplier = /^triệu$|^tr$/.test(suffix) ? 1_000_000 : /^(nghìn|ngàn|k)$/.test(suffix) ? 1_000
        : /^(tỷ|tỉ)$/.test(suffix) ? 1_000_000_000 : 1;
      const grouped = /^\d{1,3}(?:[., \u00a0]\d{3})+$/.test(raw);
      if (!suffix && !grouped && !/^\d{5,}$/.test(raw)) continue;
      const amount = Math.round(Number(grouped ? raw.replace(/\D/g, "") : raw.replace(",", ".")) * multiplier);
      if (Number.isSafeInteger(amount)) values.add(amount);
    }
  }
  return keys.every(key => args[key] === undefined || args[key] === 0 ||
    (typeof args[key] === "number" && values.has(args[key])));
}
