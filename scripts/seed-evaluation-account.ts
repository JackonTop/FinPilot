import {createClient} from "@supabase/supabase-js";
import {makeDemoLedger} from "../src/lib/finance/demo";
import {makeDemoGoals} from "../src/lib/finance/demo-goals";
import {isDate} from "../src/lib/finance/transactions";

async function main() {
  const {NEXT_PUBLIC_SUPABASE_URL:url, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:key,
    FINPILOT_EVALUATION_EMAIL:email, FINPILOT_EVALUATION_PASSWORD:password,
    FINPILOT_EVALUATION_SEED_DATE:date}=process.env;
  if(!url||!key||!email||!password||!date||!isDate(date))throw new Error("Thiếu cấu hình tài khoản hoặc ngày tạo dữ liệu mẫu.");

  const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
  const {data,error}=await client.auth.signInWithPassword({email,password});
  if(error||!data.session||data.user?.role!=="authenticated"||!data.user.email_confirmed_at||
    data.user.email?.toLowerCase()!==email.toLowerCase())throw new Error("Không đăng nhập được bằng tài khoản thường đã xác nhận.");

  const ledger=makeDemoLedger(date).map(entry=>({direction:entry.direction,amount_vnd:entry.amountVnd,
    occurred_on:entry.date,category:entry.category,description:entry.description,
    forecast_frequency:entry.frequency??null,is_opening_balance:entry.openingBalance??false}));
  const goals=makeDemoGoals(date).map(goal=>({name:goal.name,target_vnd:goal.targetVnd,
    saved_vnd:goal.savedVnd,target_date:goal.targetDate}));

  const datasets=[{table:"transactions",rows:ledger},{table:"savings_goals",rows:goals}];
  const states=[];
  for(const {table,rows} of datasets){
    const columns=Object.keys(rows[0]);
    const read=()=>client.from(table).select(columns.join(","),{count:"exact"}).eq("user_id",data.user.id);
    const signature=(items:Record<string,unknown>[])=>items.map(row=>JSON.stringify(columns.map(column=>row[column]))).sort().join("\n");
    const expected=signature(rows);
    const existing=await read();
    if(existing.error||!existing.data||existing.count===null)throw new Error(`Không đọc được ${table}. Kiểm tra migration và RLS.`);
    const isSeeded=(result:typeof existing)=>!result.error&&result.count===rows.length&&
      signature((result.data??[]) as unknown as Record<string,unknown>[])===expected;
    if(existing.count>0&&!isSeeded(existing))throw new Error(`Dừng vì ${table} đã có dữ liệu khác bộ mẫu.`);
    states.push({table,rows,read,isSeeded,empty:existing.count===0});
  }

  if(!process.argv.includes("--apply")){
    console.log("Kiểm tra quyền đọc đạt. Dùng --apply để nạp dữ liệu vào tài khoản đánh giá.");
    return;
  }
  for(const {table,rows,read,isSeeded,empty} of states){
    if(empty){
      const {error:insertError}=await client.from(table).insert(rows);
      if(insertError)throw new Error(`Không nạp được ${table}. Kiểm tra project và quyền ghi.`);
    }
    if(!isSeeded(await read()))throw new Error(`Không xác minh được dữ liệu đã nạp vào ${table}.`);
    console.log(`Đã xác minh ${rows.length} bản ghi giả lập trong ${table}.`);
  }
}

void main().catch((error:unknown)=>{
  console.error(error instanceof Error?error.message:"Không nạp được dữ liệu đánh giá.");
  process.exitCode=1;
});
