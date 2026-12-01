"use client";

import {useActionState} from "react";
import {requestPasswordReset,setNewPassword} from "@/app/auth/password-actions";
import {fieldStyle,primaryAction} from "./styles";

export function PasswordForm({reset=false}:{reset?:boolean}){
  const [state,submit,pending]=useActionState(reset?setNewPassword:requestPasswordReset,{});
  return <form action={submit} className="space-y-4">
    {reset?<><label className="block text-sm font-medium">Mật khẩu mới
      <input name="password" type="password" minLength={8} maxLength={128} autoComplete="new-password" required className={fieldStyle}/>
    </label><label className="block text-sm font-medium">Nhập lại mật khẩu mới
      <input name="confirm" type="password" minLength={8} maxLength={128} autoComplete="new-password" required className={fieldStyle}/>
    </label></>:<label className="block text-sm font-medium">Email
      <input name="email" type="email" maxLength={254} autoComplete="email" required className={fieldStyle}/>
    </label>}
    {state.error&&<p role="alert" className="text-sm text-destructive">{state.error}</p>}
    {state.notice&&<p role="status" className="text-sm text-primary">{state.notice}</p>}
    <button className={primaryAction} disabled={pending}>{pending?"Đang xử lý…":reset?"Lưu mật khẩu mới":"Gửi liên kết đặt lại"}</button>
  </form>;
}
