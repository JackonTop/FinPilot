"use client";

import { Plus, RotateCcw } from "lucide-react";
import { useState } from "react";
import { useSearchParams,useRouter } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";
import { categories, categoryLabels, filterTransactions, formatVnd, type Category, type Direction, type Transaction, type TransactionFilters } from "@/lib/finance/transactions";
import { DemoEntry, LedgerStatus } from "./ledger-mode";
import { useLedger } from "./ledger-provider";
import { fieldStyle, primaryAction, secondaryAction } from "./styles";
import { TransactionForm } from "./transaction-form";
import { TransactionList } from "./transaction-list";

type Dialog = { type: "new" } | { type: "reset" } | { type: "edit" | "delete"; entry: Transaction };

export function TransactionsView() {
  const ledger = useLedger();
  return (
    <>
      <header className="mb-6 workspace-intro">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Giao dịch</h1>
        <p className="mt-2 text-sm text-muted-foreground">Ghi lại khoản thu, khoản chi và tìm giao dịch theo danh mục.</p>
      </header>
      {ledger.mode === "guest" ? (
        <Card className="space-y-4 p-5 sm:p-7">
          <h2 className="text-lg font-semibold">Mở sổ giao dịch</h2>
          <p className="text-sm text-muted-foreground">Thử với dữ liệu mẫu hoặc đăng nhập để dùng sổ cá nhân.</p>
          <DemoEntry />
        </Card>
      ) : <>
        <LedgerStatus />
        {ledger.entries !== null && <LedgerTable key={ledger.mode + ":" + ledger.ownerId} entries={ledger.entries} />}
      </>}
    </>
  );
}

function LedgerTable({ entries }: { entries: Transaction[] }) {
  const ledger = useLedger();
  const [filters, setFilters] = useState<TransactionFilters>({});
  const search=useSearchParams();
  const router=useRouter();
  const requested=ledger.mode==="account"?search.get("add"):null;
  const initial=requested==="opening"&&!entries.some(entry=>entry.openingBalance)?requested:
    requested==="income"||requested==="bill"||requested==="expense"?requested:undefined;
  const [dialog, setDialog] = useState<Dialog | null>(initial?{type:"new"}:null);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const visible = filterTransactions(entries, filters);
  const listCategories = filters.direction ? categories[filters.direction] : categoryLabels;
  const isConfirmation = dialog?.type === "delete" || dialog?.type === "reset";

  function open(next: Dialog) {
    setFeedback("");
    setError("");
    setDialog(next);
  }

  async function confirm() {
    if (!dialog || !isConfirmation || confirming) return;
    setConfirming(true);
    setError("");
    const result = dialog.type === "delete" ? await ledger.remove(dialog.entry.id) : ledger.resetDemo();
    setConfirming(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setFeedback(dialog.type === "delete" ? "Đã xóa giao dịch." : "Đã khôi phục dữ liệu mẫu.");
    setDialog(null);
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <button type="button" className={primaryAction} disabled={ledger.busy} onClick={() => open({ type: "new" })}>
          <Plus aria-hidden="true" className="size-4" /> Thêm giao dịch
        </button>
        {ledger.mode === "demo" && (
          <button type="button" className={secondaryAction} onClick={() => open({ type: "reset" })}>
            <RotateCcw aria-hidden="true" className="size-4" /> Đặt lại dữ liệu mẫu
          </button>
        )}
      </div>

      <Card className="p-4 sm:p-6">
        <button type="button" aria-expanded={filtersExpanded} aria-controls="transaction-filters"
          className="mb-2 min-h-11 text-sm font-medium text-primary sm:hidden" onClick={() => setFiltersExpanded(!filtersExpanded)}>
          {filtersExpanded ? "Ẩn bộ lọc giao dịch" : "Hiện bộ lọc giao dịch"}
        </button>
        <div id="transaction-filters" className={(filtersExpanded ? "grid" : "hidden sm:grid") + " grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-[1.4fr_1fr_1fr_1fr]"}>
          <label className="min-w-0 text-sm font-medium">
            Tìm giao dịch
            <input type="search" value={filters.query ?? ""} placeholder="Nội dung hoặc danh mục" className={fieldStyle} onChange={event => setFilters({ ...filters, query: event.target.value })} />
          </label>
          <label className="min-w-0 text-sm font-medium">
            Loại giao dịch
            <select value={filters.direction ?? ""} className={fieldStyle} onChange={event => setFilters({ ...filters, direction: (event.target.value || undefined) as Direction | undefined, category: undefined })}>
              <option value="">Tất cả</option><option value="income">Khoản thu</option><option value="expense">Khoản chi</option>
            </select>
          </label>
          <label className="min-w-0 text-sm font-medium">
            Danh mục
            <select value={filters.category ?? ""} className={fieldStyle} onChange={event => setFilters({ ...filters, category: (event.target.value || undefined) as Category | undefined })}>
              <option value="">Tất cả</option>
              {Object.entries(listCategories).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="min-w-0 text-sm font-medium">
            Sắp xếp
            <select value={filters.sort ?? "newest"} className={fieldStyle} onChange={event => setFilters({ ...filters, sort: event.target.value as TransactionFilters["sort"] })}>
              <option value="newest">Mới nhất</option><option value="oldest">Cũ nhất</option><option value="highest">Số tiền cao nhất</option>
            </select>
          </label>
        </div>

        <div className="mt-5 border-t pt-4">
          <p className="text-sm text-muted-foreground" aria-live="polite">{visible.length} / {entries.length} giao dịch</p>
          {feedback && <p role="status" className="mt-2 text-sm font-medium text-primary">{feedback}</p>}
          {visible.length ? (
            <TransactionList
              entries={visible} disabled={ledger.busy} lockedOpening={ledger.mode==="demo"}
              edit={entry => open({ type: "edit", entry })}
              remove={entry => open({ type: "delete", entry })}
            />
          ) : <p className="mt-3 py-4 text-sm text-muted-foreground">{entries.length ? "Không có giao dịch phù hợp với bộ lọc." : "Sổ chưa có giao dịch. Thêm khoản thu hoặc khoản chi đầu tiên."}</p>}
        </div>
      </Card>

      {(dialog?.type === "new" || dialog?.type === "edit") && (
        <TransactionForm
          entry={dialog.type === "edit" ? dialog.entry : undefined}
          initial={dialog.type==="new"?initial:undefined}
          openingAvailable={ledger.mode==="account"&&!entries.some(entry=>entry.openingBalance)}
          close={() => {
            setDialog(null);
            if(requested)router.replace("/transactions?mode=account");
          }}
          save={async (data, id) => {
            const result = await ledger.save(data, id);
            if (result.ok) setFeedback(id ? "Đã cập nhật giao dịch." : "Đã thêm giao dịch.");
            return result;
          }}
        />
      )}

      {isConfirmation && (
        <Modal title={dialog.type === "delete" ? "Xóa giao dịch?" : "Đặt lại dữ liệu mẫu?"} onDismiss={() => setDialog(null)} busy={confirming}>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {dialog.type === "delete"
              ? "Giao dịch " + (dialog.entry.description || categoryLabels[dialog.entry.category]) + " (" + formatVnd(dialog.entry.amountVnd) + ") sẽ bị xóa."
              : "Các giao dịch mẫu của trình duyệt này sẽ được thay bằng bộ giao dịch ban đầu."}
          </p>
          {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <button type="button" className={secondaryAction} disabled={confirming} onClick={() => setDialog(null)}>Hủy</button>
            <button type="button" className="min-h-11 cursor-pointer rounded-lg bg-destructive px-4 py-2 text-sm font-semibold text-[#351018] hover:bg-destructive/90 disabled:opacity-60" disabled={confirming} onClick={() => void confirm()}>
              {confirming ? "Đang xử lý…" : dialog.type === "delete" ? "Xóa giao dịch" : "Đặt lại dữ liệu"}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
