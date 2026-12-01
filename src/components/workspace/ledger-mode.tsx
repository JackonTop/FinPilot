"use client";

import Link from "next/link";
import { ArrowRight, FlaskConical, LockKeyhole } from "lucide-react";
import { useState } from "react";
import { useLedger } from "./ledger-provider";
import { primaryAction, secondaryAction } from "./styles";

export function DemoEntry() {
  const ledger = useLedger();
  return (
    <div className="flex flex-wrap gap-2.5">
      <button type="button" onClick={ledger.enterDemo} className={primaryAction}>
        Trải nghiệm ngay <ArrowRight aria-hidden="true" className="size-4" />
      </button>
      <Link href="/login" className={secondaryAction}>Đăng nhập</Link>
    </div>
  );
}

export function LedgerMode() {
  const ledger = useLedger();
  const [error, setError] = useState("");
  if (ledger.mode === "guest") return <div className="workspace-top justify-end"><Link href="/login" className="inline-flex min-h-11 items-center text-sm font-medium text-muted-foreground hover:text-primary">Đăng nhập</Link></div>;

  return (
    <div className="workspace-top block">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        {ledger.mode === "demo" ? (
          <>
            <p className="flex min-h-11 items-center gap-2 text-sm font-semibold text-accent-foreground">
              <FlaskConical aria-hidden="true" className="size-4 shrink-0" /> Dữ liệu mẫu
            </p>
            <nav aria-label="Chế độ trải nghiệm" className="flex flex-wrap items-center gap-x-4 text-sm font-medium">
              <a href="/personal" className="inline-flex min-h-11 items-center text-primary hover:underline">Mở sổ cá nhân</a>
              <Link href="/login" className="inline-flex min-h-11 items-center hover:underline">Đăng nhập</Link>
              <Link href="/login?intent=signup" className="inline-flex min-h-11 items-center hover:underline">Tạo tài khoản</Link>
              <Link href="/" className="inline-flex min-h-11 items-center text-muted-foreground hover:text-foreground">Thoát bản mẫu</Link>
            </nav>
          </>
        ) : (
          <>
            <p className="flex min-h-11 items-center gap-2 text-sm font-semibold text-accent-foreground">
              <LockKeyhole aria-hidden="true" className="size-4 shrink-0" /> Sổ cá nhân
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={secondaryAction} onClick={() => { setError(""); ledger.enterDemo(); }} disabled={ledger.busy}>Dùng bản mẫu</button>
              <button type="button" className={secondaryAction} disabled={ledger.busy} onClick={async () => {
                setError("");
                const result = await ledger.logout();
                if (!result.ok) setError(result.error);
              }}>Đăng xuất</button>
            </div>
          </>
        )}
      </div>
      {error && <p role="alert" className="py-2 text-sm text-destructive">{error}</p>}
    </div>
  );
}

export function LedgerStatus() {
  const ledger = useLedger();
  if (ledger.error) {
    return (
      <div role="alert" className="mb-4 rounded-xl border border-destructive/30 bg-card p-4 text-sm text-destructive">
        <p>{ledger.error}</p>
        {ledger.mode === "account" && <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" className={secondaryAction} onClick={() => void ledger.retryAccount()}>Thử lại</button>
          <Link href="/login" className={secondaryAction}>Đến trang đăng nhập</Link>
        </div>}
      </div>
    );
  }
  return ledger.entries === null
    ? <p role="status" className="rounded-xl border bg-card p-5 text-sm text-muted-foreground">Đang tải sổ giao dịch…</p>
    : null;
}
