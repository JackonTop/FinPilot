import {AuthFrame} from "@/components/ui/auth-frame";
import Link from "next/link";
import {Card} from "@/components/ui/card";
import {PasswordForm} from "@/components/workspace/password-form";

export default async function ForgotPassword({searchParams}:{searchParams:Promise<{status?:string}>}){
  const {status}=await searchParams;
  return <AuthFrame>
    <Link href="/login" className="text-sm font-semibold text-primary">Quay lại đăng nhập</Link>
    <h1 className="mt-5 text-3xl font-semibold">Quên mật khẩu</h1>
    <Card className="mt-6 space-y-4 p-5 sm:p-7">
      {status==="link"&&<p role="alert" className="text-sm text-destructive">Liên kết không hợp lệ hoặc đã hết hạn. Hãy yêu cầu liên kết mới.</p>}
      <PasswordForm/>
    </Card>
  </AuthFrame>;
}
