import {AuthFrame} from "@/components/ui/auth-frame";
import Link from "next/link";
import {Card} from "@/components/ui/card";
import {PasswordForm} from "@/components/workspace/password-form";
import {hasRecoveryMarker} from "@/lib/supabase/server";

export const metadata={referrer:"no-referrer" as const};

export default async function ResetPassword(){
  const ready=await hasRecoveryMarker();
  return <AuthFrame>
    <h1 className="text-3xl font-semibold">Đặt lại mật khẩu</h1>
    <Card className="mt-6 space-y-4 p-5 sm:p-7">
      {ready?<PasswordForm reset/>:<p role="alert" className="text-sm text-destructive">Phiên đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.</p>}
      <Link href="/forgot-password" className="inline-block text-sm font-semibold text-primary">Yêu cầu liên kết mới</Link>
    </Card>
  </AuthFrame>;
}
