import {shiftDay,shiftMonth} from "../finance/predictive";
import {isDate,maxVnd,parseTransactionAmount} from "../finance/transactions";

export type PurchaseContext={amountVnd:number;date:string};
export type PurchaseScenario={events:PurchaseContext[]};
export type PurchasePlan={primary:PurchaseScenario;alternative?:PurchaseScenario};

const maxEvents=4;
const datePattern=/\b(?:(\d{1,2})\/(\d{1,2})\/(\d{4})|(\d{4}-\d{2}-\d{2}))\b/g;
const relativePattern=/\b((?:ngay )?mai|ngay mot|hom mot|tuan sau|tuan toi|hom nay|cuoi thang(?: nay| sau| toi)?)\b/g;
const productNumbers=/\b(?:iphone|ipad|landmark|galaxy|pixel|macbook|thinkpad|surface|playstation|ps|series)\s+\d+\b(?=\s+\d)/g;
const vndPattern=/\b(?:(\d+)tr(\d{1,6})|((?:\d{1,3}(?:[ .]\d{3})+|\d+(?:[,.]\d+)?))\s*(trieu|nghin|ngan|vnd|dong|k|tr|₫))(?!\w)/g;

const reschedule=/\b(?:(?:doi|dich|chuyen)(?: [a-z0-9]+){0,5} sang|dieu chinh ngay|lui|hoan)\b/;
const replace=/\b(?:doi|thay|dieu chinh|sua)\b.*\b(?:thanh|bang|gia)\b/;
const remove=/\b(?:bo|bo qua|huy|khong tinh|khong mua)\s+(?:khoan|mon|lan|muc|mua|chi|thu)\b/;
const add=/\b(?:them|kem)\b/;
const purchaseCue=/\b(?:mua(?! sam\b)|tra tien|tra \d|dat hang|co nen|duoc khong|duoc k|dc k|dc khong|du tien|co the chi|nen chi|chi them)\b/;
const reference=/\b(?:khoan|mon|lan|muc) (?:do|ay|truoc|vua roi|thu (?:nhat|hai|ba|tu|[1-4]))\b|\b(?:do|ay|vua roi)\s*[?!]*$/;
const follow=/^(?:the|vay|neu|con|hay)\b|\bthi sao\b/;

function validPurchase(context:PurchaseContext,today:string){
  return Number.isSafeInteger(context.amountVnd)&&context.amountVnd>=1&&context.amountVnd<=maxVnd&&
    isDate(context.date)&&context.date>today&&context.date<=shiftDay(today,60);
}

export function readPurchaseContext(raw:unknown,today:string):PurchaseContext|null{
  if(!raw||typeof raw!=="object"||Array.isArray(raw)||Object.keys(raw).length!==2||
    !Object.hasOwn(raw,"date")||!Object.hasOwn(raw,"amountVnd"))return null;
  const context=raw as PurchaseContext;
  return validPurchase(context,today)?context:null;
}

export function readPurchaseScenario(raw:unknown,today:string):PurchaseScenario|null{
  const single=readPurchaseContext(raw,today);
  if(single)return {events:[single]};
  if(!raw||typeof raw!=="object"||Object.keys(raw).length!==1||!Object.hasOwn(raw,"events"))return null;
  const {events}=raw as {events:unknown};
  if(!Array.isArray(events)||events.length<1||events.length>maxEvents)return null;
  const validated=events.map(value=>readPurchaseContext(value,today));
  return validated.every(event=>event!==null)?{events:validated}:null;
}

function localInputs(text:string,today:string){
  const dates=[...text.matchAll(datePattern)];
  const relative=[...text.matchAll(relativePattern)];
  if(dates.length+relative.length>1)return null;
  const dateMatch=dates[0];
  const cue=relative[0]?.[1];
  const mondayOffset=7-(new Date(today+"T00:00:00Z").getUTCDay()+6)%7;
  const date=dateMatch?(dateMatch[4]??[dateMatch[3],dateMatch[2].padStart(2,"0"),dateMatch[1].padStart(2,"0")].join("-")):
    cue?.startsWith("cuoi thang")?shiftDay(shiftMonth(today.slice(0,7)+"-01",/ (?:sau|toi)$/.test(cue)?2:1),-1):
    cue==="tuan sau"||cue==="tuan toi"?shiftDay(today,mondayOffset):
    cue==="hom nay"?today:cue==="ngay mot"||cue==="hom mot"?shiftDay(today,2):cue?shiftDay(today,1):undefined;
  const rest=text.replace(datePattern,"").replace(relativePattern,"");
  if(date&&(!isDate(date)||date<=today||date>shiftDay(today,60)))return null;
  if(/\d+\s*\/\s*\d|\b(?:ngay\s+\d|thang sau|thang toi|cuoi tuan|thu (?:hai|ba|tu|nam|sau|bay))\b/.test(rest.replace(/\b(?:khoan|mon|lan|muc) thu (?:nhat|hai|ba|tu|[1-4])\b/g,"")))return null;
  if(/(?:^|\s)-\s*\d/.test(rest))return null;
  const amounts=[...rest.replace(productNumbers,"").matchAll(vndPattern)];
  if(amounts.length>1)return null;
  const priced=rest.match(/\b(?:gia|chi|ton)\s+((?:\d{1,3}[. ]\d{3}(?:[. ]\d{3})*|\d{4,13}))(?![\w\d]|[.,]\d)/);
  const token=amounts[0];
  const unit=token?.[4];
  const amount=token?.[1]?token[1]+"."+token[2]+"tr":token?
    token[3]+(unit==="trieu"||unit==="tr"?"tr":unit==="nghin"||unit==="ngan"||unit==="k"?"k":""):priced?.[1];
  const amountVnd=amount===undefined?undefined:parseTransactionAmount(amount);
  return amountVnd===null?null:{date,amountVnd};
}

function target(text:string,events:PurchaseContext[],date?:string,amountVnd?:number){
  const ordinal=text.match(/\b(?:khoan|mon|lan|muc) thu (nhat|hai|ba|tu|[1-4])\b/)?.[1];
  const order=["nhat","hai","ba","tu"];
  if(ordinal){
    const index=Number(ordinal)?Number(ordinal)-1:order.indexOf(ordinal);
    return events[index]?index:-1;
  }
  const matches=events.flatMap((event,index)=>(date===undefined||date===event.date)&&
    (amountVnd===undefined||amountVnd===event.amountVnd)?[index]:[]);
  return matches.length===1?matches[0]:-1;
}

function makeScenario(text:string,today:string,prior:PurchaseContext[]):PurchaseScenario|null{
  const edits=remove.test(text)||replace.test(text)||reschedule.test(text)||
    Boolean(prior.length&&follow.test(text)&&!purchaseCue.test(text)&&!add.test(text)&&!reference.test(text));
  if(edits){
    const input=localInputs(text,today);
    if(!input)return null;
    const deleting=remove.test(text);
    const index=target(text,prior,deleting?input.date:undefined,deleting?input.amountVnd:undefined);
    if(index<0)return null;
    if(deleting)return {events:prior.filter((_,i)=>i!==index)};
    if((!input.date&&!input.amountVnd)||(reschedule.test(text)&&!input.date))return null;
    const event={date:input.date??prior[index].date,amountVnd:input.amountVnd??prior[index].amountVnd};
    return {events:prior.map((previous,i)=>i===index?event:previous)};
  }

  const parts=text.split(/\s+(?:thi|va|roi|sau do|kem(?: them)?)\s+|[;,](?!\d)\s*/);
  const events=add.test(text)?[...prior]:[];
  for(const part of parts){
    const input=localInputs(part,today);
    if(!input)return null;
    if(/\b(?:thu nhap|so du|ty trong|thang truoc|phan tram|bao nhieu %)\b/.test(part)&&
      !/\b(?:du|con lai|thieu)\b/.test(part))return null;
    if(input.amountVnd){
      const referenced=reference.test(part);
      const index=referenced?target(part,prior):-1;
      if(referenced&&index<0)return null;
      const old=prior[index];
      const event={amountVnd:input.amountVnd,date:input.date??old?.date??shiftDay(today,1)};
      if(old&&(old.date!==event.date||old.amountVnd!==event.amountVnd))return null;
      if(!old||!events.includes(old))events.push(old??event);
      continue;
    }
    if(reference.test(part)){
      const index=target(part,prior);
      if(index<0)return null;
      const old=prior[index];
      const event={...old,date:input.date??old.date};
      const alreadyIncluded=events.indexOf(old);
      if(alreadyIncluded>=0)events[alreadyIncluded]=event;
      else events.push(event);
    }else if(input.date||/\b(?:mua|tra tien|dat hang)\b/.test(part)){
      return null;
    }
  }
  return events.length>=1&&events.length<=maxEvents&&events.every(event=>validPurchase(event,today))?{events}:null;
}

export function parsePurchasePlan(question:string,today:string,previous:PurchaseScenario|null):PurchasePlan|null|undefined{
  const prior=previous?.events??[];
  const qualified=Boolean(previous&&(reference.test(question)||follow.test(question)||reschedule.test(question)||
    replace.test(question)||remove.test(question)||add.test(question)));
  const capability=purchaseCue.test(question)||qualified||reschedule.test(question);
  if(!capability)return undefined;
  const comparison=/^so sanh\s+/.test(question);
  const alternatives=question.replace(/^so sanh\s+/,"").split(comparison?/\s+(?:hoac|hay|thay vi|so voi|voi)\s+/:/\s+(?:hoac|thay vi|so voi)\s+/);
  if(alternatives.length>2)return null;
  const primary=makeScenario(alternatives[0],today,prior);
  if(!primary)return null;
  if(alternatives.length===1)return {primary};

  const right=alternatives[1];
  const input=localInputs(right,today);
  const [event]=primary.events;
  if(input&&event&&primary.events.length===1&&!purchaseCue.test(right)&&!reference.test(right)&&
    !add.test(right)&&!remove.test(right)&&(input.date||input.amountVnd)){
    return {primary,alternative:{events:[{date:input.date??event.date,amountVnd:input.amountVnd??event.amountVnd}]}};
  }
  const alternative=makeScenario(right,today,prior);
  if(alternative)return {primary,alternative};
  return null;
}
