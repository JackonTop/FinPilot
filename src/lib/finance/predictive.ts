import {getFinancialSummary,getMonthlyCashFlow} from "./calculations";
import {isDate,maxVnd,type Transaction} from "./transactions";
export const horizons = [7,30,60,90] as const;
export type Horizon = typeof horizons[number];
export type ForecastInput = {asOf:string;days:Horizon};
export type BalancePoint = {date:string;balanceVnd:number};
export type Forecast = {status:"insufficient"} | {status:"ready";startingVnd:number;dailyExpenseVnd:number; recurringCount:number; points:BalancePoint[];lowest:BalancePoint;nextSalaryDate:string|null;salaryDates:string[];shortageDate:string|null};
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
  return e.direction+":"+e.category+":"+e.description.trim().toLowerCase();
}

export function monthlyRecurringPatterns(entries: readonly Transaction[], asOf: string) {
  const groups = new Map<string, Transaction[]>();
  const floor = shiftDay(asOf, -89);
  for (const entry of entries) {
    if (entry.date < floor || entry.date > asOf || !entry.description.trim()) continue;
    const key = recurringKey(entry);
    const group = groups.get(key);
    if (group) group.push(entry);
    else groups.set(key, [entry]);
  }
  const isMonthEnd = (date: string) => shiftDay(date, 1).endsWith("-01");
  const patterns: { latest: Transaction; since: string; observations: number; minVnd: number; maxVnd: number; monthEnd: boolean }[] = [];
  for (const group of groups.values()) {
    group.sort((a, b) => a.date.localeCompare(b.date));
    const monthCounts = new Map<string, number>();
    for (const entry of group) {
      const month = entry.date.slice(0, 7);
      monthCounts.set(month, (monthCounts.get(month) ?? 0) + 1);
    }
    const unambiguous = (entry: Transaction) => monthCounts.get(entry.date.slice(0, 7)) === 1;
    const latest = group.at(-1)!;
    if (!unambiguous(latest) || latest.date < shiftDay(asOf, -35)) continue;
    const cycle = [latest];
    for (let i = group.length - 2; i >= 0; i--) {
      const previous = group[i], next = cycle.at(-1)!;
      if (!unambiguous(previous)) break;
      if (shiftMonth(previous.date.slice(0, 7) + "-01", 1).slice(0, 7) !== next.date.slice(0, 7) ||
          next.date < shiftDay(previous.date, 25) || next.date > shiftDay(previous.date, 35)) break;
      cycle.push(previous);
    }
    if (cycle.length < 2) continue;
    const values = cycle.map(entry => entry.amountVnd);
    patterns.push({ latest, since: cycle.at(-1)!.date, observations: cycle.length, minVnd: Math.min(...values), maxVnd: Math.max(...values), monthEnd: cycle.every(entry => isMonthEnd(entry.date)) });
  }
  return patterns.sort((a, b) => b.observations - a.observations || b.latest.amountVnd - a.latest.amountVnd ||
    recurringKey(a.latest).localeCompare(recurringKey(b.latest)));
}

export function forecastCashFlow(entries:readonly Transaction[], input:ForecastInput):Forecast {
  const {asOf,days}=input;
  if(!isDate(asOf)||!horizons.includes(days)) throw new RangeError("Invalid forecast range");
  const end=shiftDay(asOf,days);
  if(!isDate(end)) throw new RangeError("Invalid forecast end");
  const floor=shiftDay(asOf,-89);
  const history=entries.filter(e=>e.date>=floor&&e.date<=asOf).sort((a,b)=>a.date.localeCompare(b.date));
  const startingVnd=getFinancialSummary(entries,{from:asOf,through:asOf}).currentBalanceVnd;
  if(new Set(history.map(e=>e.date)).size<2 || history[0].date>shiftDay(asOf,-14)) return {status:"insufficient"};
  const recurring=monthlyRecurringPatterns(history,asOf);
  const recurringKeys=new Set(recurring.map(pattern=>recurringKey(pattern.latest)));
  const dailyExpenseVnd=Math.round(history.filter(e=>e.direction==="expense"&&e.date>=shiftDay(asOf,-29)&&!recurringKeys.has(recurringKey(e)))
    .reduce((sum,e)=>sum+e.amountVnd,0)/30);
  const future=entries.filter(e=>e.date>asOf);
  const flows=new Map<string,number>();
  const salaries:string[]=[];
  function add(date:string,delta:number) {
    const value=(flows.get(date)??0)+delta;
    if(!Number.isSafeInteger(value))throw new RangeError("Flow overflow");
    flows.set(date,value);
  }
  for(const e of future)if(e.date<=end){
    add(e.date,e.direction==="income"?e.amountVnd:-e.amountVnd);
    if(e.category==="salary")salaries.push(e.date);
  }
  for(const {latest:e,monthEnd} of recurring) {
    const key=recurringKey(e);
    for(let i=1;i<=5;i++) {
      const date=monthEnd?shiftDay(shiftMonth(e.date.slice(0,7)+"-01",i+1),-1):shiftMonth(e.date,i);
      if(date<=asOf||date>end||future.some(row=>row.date.slice(0,7)===date.slice(0,7)&&recurringKey(row)===key))continue;
      add(date,e.direction==="income"?e.amountVnd:-e.amountVnd);
      if(e.category==="salary")salaries.push(date);
    }
  }
  let balanceVnd=startingVnd;
  const points=Array.from({length:days},(_,i)=>{
    const date=shiftDay(asOf,i+1);
    balanceVnd=balanceVnd+(flows.get(date)??0)-dailyExpenseVnd;
    if(!Number.isSafeInteger(balanceVnd))throw new RangeError("Balance overflow");
    return {date,balanceVnd};
  });
  const lowest=points.reduce((min,point)=>point.balanceVnd<min.balanceVnd?point:min);
  const salaryDates=[...new Set(salaries)].sort();
  return {status:"ready",startingVnd,dailyExpenseVnd,recurringCount:recurring.length,points,lowest,nextSalaryDate:salaryDates[0]??null,salaryDates,shortageDate:shortfall(startingVnd,asOf,points)};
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

export function monthlySavingsCapacity(entries:readonly Transaction[],asOf:string) {
  const lastFullDay=shiftDay(asOf.slice(0,7)+"-01",-1);
  const flow=getMonthlyCashFlow(entries,lastFullDay,3);
  const earliest=entries.reduce((date,e)=>e.date<date?e.date:date,asOf);
  const full=flow.filter(m=>m.month+"-01">=earliest);
  if(!full.length)return null;
  return Math.max(0,Math.round(full.reduce((sum,m)=>sum+(m.incomeVnd-m.expensesVnd)/full.length,0)));
}

export function calculateSavingsPlan(goal:GoalInput,asOf:string,capacityVnd:number|null) {
  if(!isGoalInput(goal)||!isDate(asOf)||(capacityVnd!==null&&(!Number.isSafeInteger(capacityVnd)||capacityVnd<0)))throw new RangeError("Invalid savings plan");
  const remainingVnd=Math.max(0,goal.targetVnd-goal.savedVnd);
  const [y,m]=asOf.split("-").map(Number);
  const [ty,tm]=goal.targetDate.split("-").map(Number);
  const difference=(ty-y)*12+tm-m;
  const periods=Math.max(1,difference-(shiftMonth(asOf,difference)>goal.targetDate?1:0));
  const months=remainingVnd&&capacityVnd ? Math.ceil(remainingVnd/capacityVnd):0;
  const estimate=remainingVnd===0?asOf:months&&months<=(9999-y)*12+12-m?shiftMonth(asOf,months):null;
  return {remainingVnd,capacityVnd,progress:Math.min(1,goal.savedVnd/goal.targetVnd),requiredMonthlyVnd:Math.ceil(remainingVnd/periods),estimate,
    feasible:remainingVnd===0?true:goal.targetDate<=asOf?false:capacityVnd===null?null:estimate!==null&&estimate<=goal.targetDate};
}
