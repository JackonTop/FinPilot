import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {randomUUID} from "node:crypto";
import {sharedReservation} from "../src/lib/copilot/shared-limit";

const callers=8;
const cap=3;

async function reserve(id:string){
  const accepted=await sharedReservation([
    {key:"qa:limit:"+id,max:cap,seconds:30},
    {key:"qa:paired:"+id,max:callers,seconds:30},
  ]);
  if(accepted===null)throw new Error("Shared quota backend missing.");
  process.exitCode=accepted?0:3;
}

function reserveFromProcess(id:string):Promise<boolean>{
  return new Promise((resolve,reject)=>{
    const child=spawn(process.execPath,["--import","tsx",__filename,"--worker",id],{
      stdio:"ignore",windowsHide:true,
    });
    child.once("error",reject);
    child.once("exit",code=>{
      if(code===0||code===3)resolve(code===0);
      else reject(new Error("Upstash did not return a decision."));
    });
  });
}

async function verify(){
  if(!process.env.UPSTASH_REDIS_REST_URL||!process.env.UPSTASH_REDIS_REST_TOKEN){
    console.error("Upstash verification blocked. Configure both server-only REST variables.");
    process.exitCode=2;
    return;
  }
  const id=randomUUID();
  const results=await Promise.all(Array.from({length:callers},()=>reserveFromProcess(id)));
  assert.equal(results.filter(Boolean).length,cap);
  console.log("Upstash admitted exactly "+cap+" of "+callers+" concurrent processes. QA keys expire after 30 seconds.");
}

const task=process.argv[2]==="--worker"?reserve(process.argv[3]):verify();
task.catch(()=>{
  console.error("Upstash verification failed. Check REST connectivity, credentials and shared reservation behavior.");
  process.exitCode=1;
});
