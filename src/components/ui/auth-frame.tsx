import type {ReactNode} from "react";
import {LockKeyhole} from "lucide-react";
import {Brand} from "./brand";

export function AuthFrame({children}:{children:ReactNode}){
  return <main className="auth-frame">
    <aside className="auth-aside">
      <div className="workspace-orbit" aria-hidden="true"/>
      <div className="relative flex min-h-92 flex-col items-start">
        <Brand/>
        <div className="my-auto py-14">
          <p className="section-kicker mb-4">Your Financial Copilot</p>
          <p className="max-w-[15ch] text-4xl leading-tight font-semibold tracking-[-.055em] xl:text-5xl">Một nơi cho sổ tài chính của bạn.</p>
        </div>
        <p className="flex items-center gap-2 text-sm text-accent-foreground"><LockKeyhole aria-hidden="true" className="size-4"/> Sổ cá nhân chỉ mở trong phiên của bạn.</p>
      </div>
    </aside>
    <section className="mx-auto w-full max-w-md workspace-intro">
      <div className="mb-6 min-[900px]:hidden"><Brand/></div>
      {children}
    </section>
  </main>;
}
