"use server";

import {isGoalInput,type SavingsGoal} from "@/lib/finance/predictive";
import {vietnamToday,type Result} from "@/lib/finance/transactions";
import {createSupabaseServerClient} from "@/lib/supabase/server";

type GoalOperation = {kind:"list"}|{kind:"save";input:unknown;id?:string}|{kind:"delete";id:string};
const uuid=/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;

export async function manageGoals(owner:string,op:GoalOperation):Promise<Result<SavingsGoal[]>> {
  const failure={ok:false as const,error:"Không thể truy cập mục tiêu tiết kiệm. Kiểm tra kết nối, phiên đăng nhập và migration."};
  if(typeof owner!=="string"||!uuid.test(owner)||!op||typeof op!=="object"||
    (op.kind!=="list"&&op.kind!=="save"&&op.kind!=="delete")||
    ("id" in op&&op.id!==undefined&&(typeof op.id!=="string"||!uuid.test(op.id)))||
    (op.kind==="delete"&&!op.id))return failure;
  try{
    const client=await createSupabaseServerClient();
    if(!client)return failure;
    const {data,error}=await client.auth.getUser();
    if(error||data.user?.id!==owner)return failure;
    const table=client.from("savings_goals");
    const fields="id,name,target_vnd,saved_vnd,target_date";
    if(op.kind==="delete"){
      const result=await table.delete().eq("user_id",owner).eq("id",op.id).select("id").maybeSingle();
      return result.error||!result.data?failure:{ok:true,data:[]};
    }
    if(op.kind==="save"){
      if(!isGoalInput(op.input))return {ok:false,error:"Thông tin mục tiêu không hợp lệ."};
      const g=op.input;
      if(g.targetDate<vietnamToday()){
        const existing=op.id?await table.select("target_date").eq("user_id",owner).eq("id",op.id).maybeSingle():null;
        if(existing?.data?.target_date!==g.targetDate)return {ok:false,error:"Ngày mục tiêu phải từ hôm nay trở đi."};
      }
      const row={name:g.name.trim(),target_vnd:g.targetVnd,saved_vnd:g.savedVnd,target_date:g.targetDate};
      const result=await (op.id?table.update(row).eq("user_id",owner).eq("id",op.id):table.insert(row)).select("id").maybeSingle();
      return result.error||!result.data?failure:{ok:true,data:[{...g,name:row.name,id:result.data.id}]};
    }
    const goals:SavingsGoal[]=[];
    let cursor:string|undefined;
    for(;;){
      const query=table.select(fields).eq("user_id",owner).order("id").limit(250);
      const result=await (cursor?query.gt("id",cursor):query);
      if(result.error)return failure;
      if(!result.data.length)break;
      for(const row of result.data){
        const goal={id:row.id,name:row.name.trim()||"Mục tiêu",targetVnd:row.target_vnd,savedVnd:row.saved_vnd,targetDate:row.target_date};
        if(!isGoalInput(goal))return failure;
        goals.push(goal);
      }
      cursor=goals.at(-1)?.id;
    }
    return {ok:true,data:goals};
  }catch{return failure;}
}
