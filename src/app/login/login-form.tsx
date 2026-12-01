"use client";

import { useActionState } from "react";
import { authenticate, type AuthState } from "@/app/auth/actions";
import { fieldStyle, primaryAction } from "@/components/workspace/styles";

const initial: AuthState = {};

export function LoginForm({signup=false}:{signup?:boolean}) {
  const [state, submit, pending] = useActionState(authenticate, initial);

  return (
    <form action={submit} className="space-y-4">
      <label className="block text-sm font-medium">
        Email
        <input type="email" name="email" autoComplete="email" required maxLength={254} className={fieldStyle} />
      </label>
      <label className="block text-sm font-medium">
        Mật khẩu
        <input type="password" name="password" autoComplete={signup?"new-password":"current-password"} minLength={signup?8:undefined} required maxLength={128} className={fieldStyle} />
      </label>
      {signup&&<p className="text-sm text-muted-foreground">Mật khẩu mới cần ít nhất 8 ký tự.</p>}
      {state.error && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
      {state.notice && <p role="status" className="rounded-lg bg-accent p-3 text-sm text-accent-foreground">{state.notice}</p>}
      <input type="hidden" name="intent" value={signup?"signup":"signin"}/>
      <button className={primaryAction+" w-full"} type="submit" disabled={pending}>{pending?"Đang xử lý…":signup?"Tạo tài khoản":"Đăng nhập"}</button>
    </form>
  );
}
