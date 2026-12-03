import {addVnd,getFinancialSummary} from "./calculations";
import {isDate,maxVnd,type Transaction} from "./transactions";
export const horizons = [7,30,60,90] as const;
export type Horizon = typeof horizons[number];
type SalaryScenario={month:string;reductionPercent:number};
type ExpenseScenario={month:string;increasePercent:number};
export type ForecastInput = {asOf:string;days:Horizon;salaryScenario?:SalaryScenario;expenseScenario?:ExpenseScenario};
export type BalancePoint = {date:string;balanceVnd:number};
export type Forecast = {status:"insufficient"} | {status:"ready";startingVnd:number;dailyExpenseVnd:number;oneOffExpenseCount:number; recurringCount:number; lowConfidence:boolean; points:BalancePoint[];lowest:BalancePoint;nextSalaryDate:string|null;salaryDates:string[];shortageDate:string|null};
export type PurchaseInput = ForecastInput & {name:string;date:string;amountVnd:number;monthlyExpenseVnd?:number};
export type GoalInput = {name:string;targetVnd:number;savedVnd:number;targetDate:string};
export type SavingsGoal = GoalInput & {id:string};

export function shiftDay(date:string,days:number) {
  const d=new Date(date+"T00:00:00Z");
  d.setUTCDate(d.getUTCDate()+days);
  return d.toISOString().slice(0,10);
}

export function shiftMonth(date:string,months:number) {
  const [year,month,day]=date.split("-").map(Number);
  const last=new Date(Date.UTC(year,month+months,0));
  last.setUTCDate(Math.min(day,last.getUTCDate()));
  return last.toISOString().slice(0,10);
}

function shortfall(start:number,asOf:string,points:BalancePoint[]) {
  return start<0 ? asOf : points.find(point=>point.balanceVnd<0)?.date ?? null;
}

function recurringKey(e:Transaction) {
  return e.direction+":"+e.category+":"+e.description.normalize("NFC").trim().toLowerCase().replace(/\s+/g," ");
}

export function monthlyRecurringPatterns(entries: readonly Transaction[], asOf: string) {
  const groups = new Map<string, Transaction[]>();
  const floor = shiftDay(asOf, -89);
  for (const entry of entries) {
    if (entry.openingBalance || entry.frequency === "oneOff" || (entry.date < floor && entry.frequency !== "monthly") || entry.date > asOf || (!entry.description.trim() && entry.frequency !== "monthly")) continue;
    const key = recurringKey(entry);
    const group = groups.get(key);
    if (group) group.push(entry);
    else groups.set(key, [entry]);
  }
  const isMonthEnd = (date: string) => shiftDay(date, 1).endsWith("-01");
  const patterns: { latest: Transaction; since: string; observations: number; minVnd: number; maxVnd: number; projectedVnd:number; matchedIds:string[]; monthEnd: boolean }[] = [];
  for (const group of groups.values()) {
    group.sort((a, b) => a.date.localeCompare(b.date));
    const monthCounts = new Map<string, number>();
    for (const entry of group) {
      const month = entry.date.slice(0, 7);
      monthCounts.set(month, (monthCounts.get(month) ?? 0) + 1);
    }
    const unambiguous = (entry: Transaction) => monthCounts.get(entry.date.slice(0, 7)) === 1;
    const explicit = group.findLastIndex(entry => entry.frequency === "monthly");
    if (explicit < 0 && group.at(-1)!.date < shiftDay(asOf, -35)) continue;
    function consecutive(previous: Transaction, next: Transaction) {
      if (!unambiguous(previous) || !unambiguous(next)) return false;
      const nextMonth = shiftMonth(previous.date, 1);
      const onSchedule = (isMonthEnd(previous.date) && isMonthEnd(next.date)) ||
        (next.date >= shiftDay(nextMonth, -3) && next.date <= shiftDay(nextMonth, 3));
      return nextMonth.slice(0, 7) === next.date.slice(0, 7) && onSchedule &&
        Math.abs(previous.amountVnd - next.amountVnd) * 10 <= previous.amountVnd;
    }
    let latestIndex = explicit;
    if (latestIndex < 0) {
      latestIndex = group.findLastIndex((entry,index) => index > 0 &&
        entry.date >= shiftDay(asOf, -65) && consecutive(group[index-1],entry));
    }
    if (latestIndex < 0) continue;
    const latest = group[latestIndex];
    if (explicit >= 0) {
      const lastExplicitMonth=latest.date.slice(0,7);
      for(const anchor of group.filter(entry=>entry.frequency==="monthly"&&entry.date.slice(0,7)===lastExplicitMonth)){
        const matchedIds=group.filter(entry=>entry.frequency!=="monthly"&&
          Math.abs(Number(entry.date.slice(-2))-Number(anchor.date.slice(-2)))<=3&&
          Math.abs(entry.amountVnd-anchor.amountVnd)*10<=anchor.amountVnd).map(entry=>entry.id);
        patterns.push({latest:anchor,since:anchor.date,observations:1,minVnd:anchor.amountVnd,maxVnd:anchor.amountVnd,
          projectedVnd:anchor.amountVnd,matchedIds:[anchor.id,...matchedIds],monthEnd:isMonthEnd(anchor.date)});
      }
      continue;
    }
    const cycle = [latest];
    for (let i = latestIndex - 1; i >= 0 && consecutive(group[i],cycle.at(-1)!); i--) {
      cycle.push(group[i]);
    }
    const values = cycle.map(entry => entry.amountVnd).sort((a,b)=>a-b);
    const middle=Math.floor(values.length/2);
    const projectedVnd=values.length%2?values[middle]:values[middle-1]+Math.round((values[middle]-values[middle-1])/2);
    patterns.push({ latest, since: cycle.at(-1)!.date, observations: cycle.length, minVnd: values[0], maxVnd: values.at(-1)!, projectedVnd,
      matchedIds:cycle.map(entry=>entry.id), monthEnd: cycle.every(entry => isMonthEnd(entry.date)) });
  }
  return patterns.sort((a, b) => b.observations - a.observations || b.latest.amountVnd - a.latest.amountVnd ||
    recurringKey(a.latest).localeCompare(recurringKey(b.latest)));
}

export function forecastCashFlow(entries:readonly Transaction[], input:ForecastInput):Forecast {
  const {asOf,days,salaryScenario,expenseScenario}=input;
  if(!isDate(asOf)||!horizons.includes(days)) throw new RangeError("Invalid forecast range");
  if(salaryScenario&&(!isDate(salaryScenario.month+"-01")||!Number.isInteger(salaryScenario.reductionPercent)||
    salaryScenario.reductionPercent<1||salaryScenario.reductionPercent>100))throw new RangeError("Invalid salary scenario");
  if(expenseScenario&&(!isDate(expenseScenario.month+"-01")||!Number.isInteger(expenseScenario.increasePercent)||
    expenseScenario.increasePercent<1||expenseScenario.increasePercent>100))throw new RangeError("Invalid expense scenario");
  const end=shiftDay(asOf,days);
  if(!isDate(end)) throw new RangeError("Invalid forecast end");
  const floor=shiftDay(asOf,-89);
  const history=entries.filter(e=>!e.openingBalance&&e.date>=floor&&e.date<=asOf).sort((a,b)=>a.date.localeCompare(b.date));
  const startingVnd=getFinancialSummary(entries,{from:asOf,through:asOf}).currentBalanceVnd;
  if(new Set(history.map(e=>e.date)).size<2 || history[0].date>shiftDay(asOf,-14)) return {status:"insufficient"};
  const recurring=monthlyRecurringPatterns(entries,asOf);
  const recurringIds=new Set(recurring.flatMap(pattern=>pattern.matchedIds));
  const variableExpenses=history.filter(e=>e.direction==="expense"&&e.frequency!=="monthly"&&!recurringIds.has(e.id));
  const amounts=variableExpenses.filter(entry=>entry.frequency!=="oneOff").map(e=>e.amountVnd).sort((a,b)=>a-b);
  const peerMedian=amounts[Math.floor((amounts.length-1)/2)];
  const occurrences=new Map<string,number>();
  for(const entry of variableExpenses){
    const key=recurringKey(entry);
    occurrences.set(key,(occurrences.get(key)??0)+1);
  }
  let oneOffExpenseCount=0;
  const recentSpend=variableExpenses.filter(e=>e.date>=shiftDay(asOf,-29)).reduce((sum,e)=>{
    if(e.frequency==="oneOff" || (amounts.length>=2 && e.amountVnd>=3*peerMedian && occurrences.get(recurringKey(e))===1)){
      oneOffExpenseCount++;
      return sum;
    }
    return addVnd(sum,e.amountVnd);
  },0);
  const dailyExpenseVnd=Math.round(recentSpend/30);
  const future=entries.filter(e=>!e.openingBalance&&e.date>asOf);
  const flows=new Map<string,number>();
  const salaries:string[]=[];
  function add(date:string,delta:number) {
    const value=(flows.get(date)??0)+delta;
    if(!Number.isSafeInteger(value))throw new RangeError("Flow overflow");
    flows.set(date,value);
  }
  function incomeFlow(e:Transaction,date:string,value:number){
    return salaryScenario&&e.category==="salary"&&date.slice(0,7)===salaryScenario.month
      ? Math.round(value*(100-salaryScenario.reductionPercent)/100) : value;
  }
  for(const e of future)if(e.date<=end){
    add(e.date,e.direction==="income"?incomeFlow(e,e.date,e.amountVnd):-e.amountVnd);
    if(e.category==="salary")salaries.push(e.date);
  }
  const usedOverrides=new Set<string>();
  for(const {latest:e,monthEnd,projectedVnd} of recurring) {
    const [anchorYear,anchorMonth]=e.date.split("-").map(Number);
    const [currentYear,currentMonth]=asOf.split("-").map(Number);
    const offset=Math.max(1,(currentYear-anchorYear)*12+currentMonth-anchorMonth);
    const key=recurringKey(e);
    for(let i=offset;i<offset+5;i++) {
      const date=monthEnd?shiftDay(shiftMonth(e.date.slice(0,7)+"-01",i+1),-1):shiftMonth(e.date,i);
      if(date<=asOf||date>end)continue;
      const lower=shiftDay(date,-3),upper=shiftDay(date,3);
      const replacement=future.find(row=>!usedOverrides.has(row.id)&&row.frequency!=="oneOff"&&
        row.date.slice(0,7)===date.slice(0,7)&&recurringKey(row)===key&&
        (e.frequency!=="monthly"||(row.date>=lower&&row.date<=upper)));
      if(replacement){usedOverrides.add(replacement.id);continue;}
      add(date,e.direction==="income"?incomeFlow(e,date,projectedVnd):-projectedVnd);
      if(e.category==="salary")salaries.push(date);
    }
  }
  let balanceVnd=startingVnd;
  const points=Array.from({length:days},(_,i)=>{
    const date=shiftDay(asOf,i+1);
    const daily=expenseScenario&&date.startsWith(expenseScenario.month+"-")?
      Math.round(dailyExpenseVnd*(100+expenseScenario.increasePercent)/100):dailyExpenseVnd;
    balanceVnd=balanceVnd+(flows.get(date)??0)-daily;
    if(!Number.isSafeInteger(balanceVnd))throw new RangeError("Balance overflow");
    return {date,balanceVnd};
  });
  const lowest=points.reduce((min,point)=>point.balanceVnd<min.balanceVnd?point:min);
  const salaryDates=[...new Set(salaries)].sort();
  const lowConfidence=history[0].date>shiftDay(asOf,-30);
  return {status:"ready",startingVnd,dailyExpenseVnd,oneOffExpenseCount,recurringCount:recurring.length,lowConfidence,points,lowest,nextSalaryDate:salaryDates[0]??null,salaryDates,shortageDate:shortfall(startingVnd,asOf,points)};
}

function validMoney(value:number,min=0) {
  return Number.isSafeInteger(value)&&value>=min&&value<=maxVnd;
}

export function simulatePurchase(entries:readonly Transaction[], input:PurchaseInput) {
  const {name,date,asOf,days,amountVnd,monthlyExpenseVnd=0}=input;
  if(typeof name!=="string"||!name.trim()||name.length>120||!validMoney(amountVnd,1)||!validMoney(monthlyExpenseVnd)||
    !isDate(date)||!isDate(asOf)||date<=asOf||date>shiftDay(asOf,days)) throw new RangeError("Invalid purchase");
  const baseline=forecastCashFlow(entries,input);
  if(baseline.status!=="ready")return baseline;
  const baselinePoints=baseline.points;
  function scenario(purchaseDate:string) {
    const charges=Array.from({length:4},(_,i)=>shiftMonth(purchaseDate,i));
    return baselinePoints.map(point=>{
      const balanceVnd=point.balanceVnd-(point.date>=purchaseDate?amountVnd:0)-charges.filter(day=>day<=point.date).length*monthlyExpenseVnd;
      if(!Number.isSafeInteger(balanceVnd))throw new RangeError("Balance overflow");
      return {...point,balanceVnd};
    });
  }
  const points=scenario(date);
  const afterVnd=points.find(point=>point.date===date)!.balanceVnd;
  const shortageDate=shortfall(baseline.startingVnd,asOf,points);
  const alternativeDate=shortageDate
    ? baseline.points.find(point=>point.date>date&&point.date<=shiftDay(asOf,days-7)&&!shortfall(baseline.startingVnd,asOf,scenario(point.date)))?.date??null
    : null;
  return {status:"ready" as const,baseline,points,beforeVnd:afterVnd+amountVnd+monthlyExpenseVnd,afterVnd,shortageDate,alternativeDate,
    monthlySavingsReductionVnd:monthlyExpenseVnd, horizonImpactVnd:baseline.points.at(-1)!.balanceVnd-points.at(-1)!.balanceVnd};
}

export function isGoalInput(input:unknown):input is GoalInput {
  if(!input||typeof input!=="object")return false;
  const g=input as GoalInput;
  return typeof g.name==="string"&&!!g.name.trim()&&[...g.name.trim()].length<=120&&!g.name.includes("\u0000")&&
     validMoney(g.targetVnd,1)&&validMoney(g.savedVnd)&&isDate(g.targetDate);
}

export function savingsPlanningContext(entries:readonly Transaction[],asOf:string) {
  const forecast=forecastCashFlow(entries,{asOf,days:90});
  const capacityVnd=forecast.status==="ready"&&!forecast.lowConfidence
    ? Math.max(0,Math.round((forecast.points.at(-1)!.balanceVnd-forecast.startingVnd)/3))
    : null;
  return {capacityVnd,forecast};
}

export function calculateSavingsPlan(goal:GoalInput,asOf:string,capacityVnd:number|null,forecast?:Forecast) {
  if(!isGoalInput(goal)||!isDate(asOf)||(capacityVnd!==null&&(!Number.isSafeInteger(capacityVnd)||capacityVnd<0)))throw new RangeError("Invalid savings plan");
  const remainingVnd=Math.max(0,goal.targetVnd-goal.savedVnd);
  const [y,m]=asOf.split("-").map(Number);
  const [ty,tm]=goal.targetDate.split("-").map(Number);
  const difference=(ty-y)*12+tm-m;
  const periods=Math.max(1,difference-(shiftMonth(asOf,difference)>goal.targetDate?1:0));
  const months=remainingVnd&&capacityVnd ? Math.ceil(remainingVnd/capacityVnd):0;
  const requiredMonthlyVnd=Math.ceil(remainingVnd/periods);
  const candidate=remainingVnd===0?asOf:months&&months<=(9999-y)*12+12-m?shiftMonth(asOf,months):null;
  const forecastThrough=forecast?.status==="ready"?forecast.points.at(-1)!.date:null;
  const beyondForecast=forecastThrough!==null&&goal.targetDate>forecastThrough;
  const estimate=candidate&&forecastThrough&&candidate>forecastThrough?null:candidate;
  const cashRiskDate=remainingVnd>0&&forecast?.status==="ready"
    ? forecast.shortageDate===asOf?asOf:forecast.points.find(point=>{
      if(point.date>goal.targetDate)return false;
      let reserved=0;
      for(let i=1;i<=3&&shiftMonth(asOf,i)<=point.date;i++)reserved=Math.min(remainingVnd,reserved+requiredMonthlyVnd);
      return point.balanceVnd<reserved;
    })?.date??null
    : null;
  return {remainingVnd,capacityVnd,progress:Math.min(1,goal.savedVnd/goal.targetVnd),requiredMonthlyVnd,estimate:cashRiskDate?null:estimate,cashRiskDate,
    feasible:remainingVnd===0?true:goal.targetDate<=asOf||cashRiskDate?false:
      capacityVnd===null||forecast?.status==="insufficient"||(beyondForecast&&!estimate)?null:estimate!==null&&estimate<=goal.targetDate};
}
