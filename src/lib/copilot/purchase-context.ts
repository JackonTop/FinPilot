import {shiftDay} from "../finance/predictive";
import {isDate,maxVnd,parseTransactionAmount} from "../finance/transactions";

export type PurchaseContext={amountVnd:number;date:string};

const datePattern=/\b(?:(\d{1,2})\/(\d{1,2})\/(\d{4})|(\d{4}-\d{2}-\d{2}))\b/g;
const productNumbers=/\b(?:iphone|ipad|landmark|galaxy|pixel|macbook|thinkpad|surface|playstation|ps|series)\s+\d+\b(?=\s+\d)/g;
const vndPattern=/\b((?:\d{1,3}(?:[ .]\d{3})+|\d+(?:[,.]\d+)?))\s*(trieu|nghin|ngan|vnd|dong|k|tr|₫)(?!\w)/g;
const removeUnits=(value:string,unit:string)=>value+(unit==="trieu"||unit==="tr"?"tr":
  unit==="nghin"||unit==="ngan"||unit==="k"?"k":"");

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

export function parseConversationalPurchase(question:string,today:string,previous:PurchaseContext|null){
  const reschedule=/\b(?:doi|doi sang|dich sang|chuyen sang|lui|hoan)\b/.test(question);
  const followUp=Boolean(previous&&(
    /^(?:the|vay|neu|con|hay|doi|dich|chuyen|lui|hoan)\b/.test(question)||
    /\b(?:thi sao|thay bang|khoan do)\b/.test(question)
  ));
  const explicitPurchase=/\b(?:mua|tra tien|dat mua|dat hang)\b/.test(question)&&!/\bmua sam\b/.test(question);
  const proposedSpend=/\b(?:co nen|duoc khong|duoc k|dc k|dc khong|du tien|co the|nen chi|chi them)\b/.test(question);
  const candidate=followUp||explicitPurchase||proposedSpend||reschedule;
  if(!candidate)return undefined;

  const dates=[...question.matchAll(datePattern)];
  const cues=[...question.matchAll(/\b((?:ngay )?mai|ngay mot|hom mot|tuan sau|tuan toi|hom nay)\b/g)];
  if(dates.length+cues.length>1)return null;
  const date=dates[0];
  const relative=cues[0]?.[1];
  const mondayOffset=7-(new Date(today+"T00:00:00Z").getUTCDay()+6)%7;
  const next=relative==="tuan sau"||relative==="tuan toi"?shiftDay(today,mondayOffset):
    relative==="hom nay"?today:relative==="ngay mot"||relative==="hom mot"?shiftDay(today,2):relative?shiftDay(today,1):undefined;
  const targetDate=date?(date[4]??[date[3],date[2].padStart(2,"0"),date[1].padStart(2,"0")].join("-")):next;
  const rest=question.replace(datePattern,"").replace(/\b(?:ngay )?mai\b|\b(?:ngay mot|hom mot|tuan sau|tuan toi|hom nay)\b/g,"");
  if(/\d+\s*[/]\s*\d|\b(?:ngay\s+\d|thang sau|thang toi|cuoi tuan|thu (?:hai|ba|tu|nam|sau|bay))\b/.test(rest))return null;
  if(/(?:^|\s)-\s*\d/.test(rest))return null;
  const amounts=[...rest.replace(productNumbers,"").matchAll(vndPattern)];
  if(amounts.length>1)return null;
  const value=amounts[0];
  // Bare integers may be model numbers, addresses or dates. Require a currency
  // unit, or a grouped amount introduced explicitly as a price.
  const priced=rest.match(/\b(?:gia|chi|ton)\s+((?:\d{1,3}[. ]\d{3}(?:[. ]\d{3})*|\d{4,13}))(?![\w\d]|[.,]\d)/);
  const amountVnd=value?parseTransactionAmount(removeUnits(value[1],value[2])):priced?parseTransactionAmount(priced[1]):undefined;
  if(amountVnd===null||(!amountVnd&&(!followUp||!targetDate))||(reschedule&&!targetDate))return null;
  const purchase={amountVnd:amountVnd??previous?.amountVnd??0,date:targetDate??(followUp?previous?.date:undefined)??shiftDay(today,1)};
  return validPurchase(purchase,today)?purchase:null;
}
