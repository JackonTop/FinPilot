import {LedgerMode} from "@/components/workspace/ledger-mode";
import {LedgerProvider} from "@/components/workspace/ledger-provider";
import {Brand} from "@/components/ui/brand";
import {Suspense,type ReactNode} from "react";
import {WorkspaceNavigation} from "@/components/workspace/navigation";

export default function WorkspaceLayout({children}:{children:ReactNode}){
  return <Suspense fallback={<p role="status" className="p-6">Đang mở FinPilot…</p>}><LedgerProvider>
    <div className="app-shell">
      <a href="#main-content" className="sr-only z-50 bg-card px-4 py-3 focus:not-sr-only focus:fixed focus:top-4 focus:left-4">Chuyển đến nội dung chính</a>
      <aside className="workspace-sidebar">
        <div className="sidebar-brand"><Brand/></div>
        <WorkspaceNavigation/>
        <div className="sidebar-end"><span className="size-1.5 rounded-full bg-primary"/>Your Financial Copilot</div>
      </aside>
      <div className="workspace-body">
        <LedgerMode/>
        <main id="main-content" tabIndex={-1} className="workspace-content">{children}</main>
      </div>
    </div>
  </LedgerProvider></Suspense>;
}
