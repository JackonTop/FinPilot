import {sharedReservation} from "./shared-limit";

const windows=new Map<string,{until:number;used:number}>();
const minute=60_000;

function chatLimit(){
  const configured=Number(process.env.COPILOT_REQUESTS_PER_MINUTE);
  return Number.isInteger(configured)&&configured>=1&&configured<=30?configured:4;
}

export async function reserveChat(key:string,signal?:AbortSignal){
  return (await sharedReservation([{key,max:chatLimit(),seconds:60}],signal))??acceptChat(key);
}

export function acceptChat(key:string,now=Date.now()){
  const limit=chatLimit();
  for(const [id,window] of windows)if(now>=window.until)windows.delete(id);
  const window=windows.get(key);
  if(window){
    if(window.used>=limit)return false;
    window.used++;
    return true;
  }
  if(windows.size>=2048)return false;
  windows.set(key,{until:now+minute,used:1});
  return true;
}
