"use server";

import {redirect} from "next/navigation";
import {createSupabaseServerClient,recoveryMatches,clearRecovery,authRedirect} from "@/lib/supabase/server";
import type {AuthState} from "./actions";

const accepted={notice:"Nếu email đủ điều kiện, bạn sẽ nhận được liên kết đặt lại mật khẩu. Hãy mở liên kết trong trình duyệt này."};
const invalid="Phiên đặt lại mật khẩu đã hết hạn. Hãy yêu cầu liên kết mới.";

export async function requestPasswordReset(_previous:AuthState,form:FormData):Promise<AuthState>{
  const value=form.get("email");
  if(typeof value!=="string"||value.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()))return {error:"Hãy nhập địa chỉ email hợp lệ."};
  try{
    const client=await createSupabaseServerClient("recovery");
    if(!client)return {error:"Dịch vụ tài khoản chưa được cấu hình."};
    await client.auth.resetPasswordForEmail(value.trim(),{redirectTo:authRedirect("recovery")});
    return accepted;
  }catch{return {error:"Chưa gửi được yêu cầu. Vui lòng thử lại sau."};}
}

export async function setNewPassword(_previous:AuthState,form:FormData):Promise<AuthState>{
  const password=form.get("password");
  if(typeof password!=="string"||password.length<8||password.length>128)return {error:"Mật khẩu cần từ 8 đến 128 ký tự."};
  if(password!==form.get("confirm"))return {error:"Hai mật khẩu chưa khớp."};
  try{
    const client=await createSupabaseServerClient("recovery");
    if(!client)return {error:invalid};
    const session=await client.auth.getSession();
    const token=session.data.session?.access_token;
    if(!token||!(await recoveryMatches(token)))return {error:invalid};
    const verified=await client.auth.getUser(token);
    if(verified.error||!verified.data.user)return {error:invalid};
    const {error}=await client.auth.updateUser({password});
    if(error)return {error:"Chưa đổi được mật khẩu. Hãy thử mật khẩu khác hoặc yêu cầu liên kết mới."};
    try{await client.auth.signOut({scope:"local"});}catch{/* Password was already saved. */}
    await clearRecovery();
  }catch{return {error:"Dịch vụ tài khoản đang gián đoạn. Vui lòng thử lại."};}
  redirect("/login?status=password-reset");
}
