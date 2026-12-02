import {AuthFrame} from "@/components/ui/auth-frame";
import type { Metadata } from "next";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { secondaryAction } from "@/components/workspace/styles";
import { hasSupabaseConfiguration } from "@/lib/supabase/server";
import { continueWithGoogle } from "@/app/auth/actions";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Tài khoản" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ status?: string; intent?: string }> }) {
  const { status,intent } = await searchParams;
  const signup=intent==="signup";
  return (
    <AuthFrame>
      <h1 className="text-3xl font-semibold tracking-tight">{signup?"Tạo tài khoản":"Sổ tài chính cá nhân"}</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{signup?"Dùng email để tạo sổ cá nhân. Bạn sẽ nhận liên kết xác nhận trước khi đăng nhập.":"Đăng nhập để lưu giao dịch và xem sổ của bạn trên các thiết bị."}</p>
      <Card className="mt-6 space-y-4 p-5 sm:p-7">
        {status === "confirmed" && <p role="status" className="text-sm text-primary">Email đã xác nhận. Bạn có thể đăng nhập.</p>}
        {status === "password-reset" && <p role="status" className="text-sm text-primary">Đã đổi mật khẩu. Hãy đăng nhập bằng mật khẩu mới.</p>}
        {status === "confirmation" && <p role="alert" className="text-sm text-destructive">Liên kết xác nhận không còn hợp lệ hoặc không sử dụng được.</p>}
        {status === "google" && <p role="alert" className="text-sm text-destructive">Không thể đăng nhập bằng Google. Vui lòng thử lại hoặc dùng email.</p>}
        {hasSupabaseConfiguration() ? <LoginForm key={signup?"signup":"signin"} signup={signup} /> : <p role="status" className="text-sm text-muted-foreground">Dịch vụ tài khoản chưa được cấu hình.</p>}
        {hasSupabaseConfiguration() && process.env.FINPILOT_GOOGLE_AUTH_ENABLED === "true" && (
          <form action={continueWithGoogle}>
            <button type="submit" className={secondaryAction + " w-full"}>Tiếp tục với Google</button>
          </form>
        )}
      </Card>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold text-primary">
        {signup?<Link className="inline-flex min-h-11 items-center" href="/login">Quay lại đăng nhập</Link>:<>
          <Link className="inline-flex min-h-11 items-center" href="/forgot-password">Quên mật khẩu?</Link>
          <Link className="inline-flex min-h-11 items-center" href="/login?intent=signup">Tạo tài khoản</Link>
        </>}
      </div>
      <Link href="/dashboard?mode=demo" className={secondaryAction + " mt-4"}>Trải nghiệm ngay</Link>
    </AuthFrame>
  );
}
