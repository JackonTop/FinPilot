"use server";

import { redirect } from "next/navigation";
import { createSupabaseServerClient,authRedirect } from "@/lib/supabase/server";

export type AuthState = { error?: string; notice?: string };

export async function authenticate(_previous: AuthState, form: FormData): Promise<AuthState> {
  const email = form.get("email");
  const password = form.get("password");
  const wantsAccount = form.get("intent") === "signup";
  if (
    typeof email !== "string" || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
    typeof password !== "string" || !password || password.length > 128 || (wantsAccount && password.length < 8)
  ) return { error: "Kiểm tra email và mật khẩu. Mật khẩu mới phải có ít nhất 8 ký tự." };

  try {
    const client = await createSupabaseServerClient();
    if (!client) return { error: "Dịch vụ tài khoản chưa được cấu hình." };
    const credentials = { email: email.trim(), password };
    const { data, error } = wantsAccount ? await client.auth.signUp({...credentials,options:{emailRedirectTo:authRedirect()}}) : await client.auth.signInWithPassword(credentials);
    if (error) return { error: wantsAccount ? "Chưa tạo được tài khoản. Vui lòng thử lại sau." : "Đăng nhập thất bại. Hãy kiểm tra thông tin và xác nhận email." };
    if (!data.session) return { notice: "Hãy kiểm tra email để xác nhận tài khoản rồi quay lại đăng nhập." };
  } catch {
    return { error: "Dịch vụ tài khoản đang gián đoạn. Bạn vẫn có thể mở bản mẫu." };
  }
  redirect("/dashboard?mode=account&auth=updated");
}

export async function signOut(): Promise<AuthState> {
  try {
    const client = await createSupabaseServerClient();
    if (!client) return { error: "Dịch vụ tài khoản chưa được cấu hình." };
    const { error } = await client.auth.signOut({ scope: "local" });
    if (error) return { error: "Không thể đăng xuất. Vui lòng thử lại." };
    return {};
  } catch {
    return { error: "Không thể đăng xuất. Vui lòng thử lại." };
  }
}

export async function continueWithGoogle() {
  let destination = "/login?status=google";
  if (process.env.FINPILOT_GOOGLE_AUTH_ENABLED === "true") {
    try {
      const client = await createSupabaseServerClient();
      const result = await client?.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: authRedirect("google"), skipBrowserRedirect: true },
      });
      if (result && !result.error && result.data.url) destination = result.data.url;
    } catch { /* Return a fixed, generic error route. */ }
  }
  redirect(destination);
}
