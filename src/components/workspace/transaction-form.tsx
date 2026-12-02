"use client";

import { useState, type FormEvent } from "react";
import { Modal } from "@/components/ui/modal";
import { categories, formatVnd, parseTransactionAmount, validateTransaction, vietnamToday, type Direction, type Result, type Transaction, type TransactionInput } from "@/lib/finance/transactions";
import { fieldStyle, primaryAction, secondaryAction } from "./styles";

export function TransactionForm({ entry, openingAvailable = false, initial, close, save }: {
  entry?: Transaction;
  openingAvailable?: boolean;
  initial?: "opening" | "income" | "bill" | "expense";
  close(): void;
  save(input: TransactionInput, id?: string): Promise<Result<Transaction>>;
}) {
  const [direction, setDirection] = useState<Direction>(entry?.direction ?? (initial==="income"?"income":"expense"));
  const [category, setCategory] = useState<string>(entry?.category ?? (initial==="income"?"salary":initial==="bill"?"bills":"food"));
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [opening,setOpening]=useState(Boolean(entry?.openingBalance)||initial==="opening");
  const [amount, setAmount] = useState(entry ? String(entry.amountVnd) : "");
  const parsedAmount = parseTransactionAmount(amount);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    const parsed = validateTransaction({
      direction:opening?"income":direction, category:opening?"other_income":category,
      amountVnd: parsedAmount,
      date: form.get("date"), description: opening?"Số dư đầu kỳ":form.get("description"),
      frequency:opening?undefined:form.get("frequency")||undefined,
      openingBalance:opening?true:undefined,
    });
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }

    setPending(true);
    setError("");
    const result = await save(parsed.data, entry?.id);
    setPending(false);
    if (!result.ok) setError(result.error);
    else close();
  }

  return (
    <Modal title={entry ? "Sửa giao dịch" : "Thêm giao dịch"} onDismiss={close} busy={pending}>
      <form onSubmit={submit} className="space-y-4">
        <fieldset disabled={pending} className="grid gap-4 sm:grid-cols-2">
          {(openingAvailable||entry?.openingBalance)&&<label className="flex min-h-11 items-center gap-2 text-sm font-medium sm:col-span-2">
            <input type="checkbox" checked={opening} onChange={event=>setOpening(event.target.checked)} className="accent-primary"/>
            Số dư đầu kỳ
          </label>}
          {!opening&&<><label className="text-sm font-medium">
            Loại giao dịch
            <select className={fieldStyle} value={direction} onChange={event => {
              const next = event.target.value as Direction;
              setDirection(next);
              setCategory(Object.keys(categories[next])[0]);
            }}>
              <option value="expense">Khoản chi</option><option value="income">Khoản thu</option>
            </select>
          </label>
          <label className="text-sm font-medium">
            Danh mục
            <select className={fieldStyle} value={category} onChange={event => setCategory(event.target.value)}>
              {Object.entries(categories[direction]).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium sm:col-span-2">Tần suất
            <select name="frequency" className={fieldStyle} defaultValue={entry?.frequency??(initial==="income"||initial==="bill"?"monthly":"")}>
              <option value="">Tự nhận biết</option><option value="monthly">Hằng tháng</option><option value="oneOff">Một lần</option>
            </select>
          </label></>}
          <label className="text-sm font-medium">
            Số tiền (VND)
            <input className={fieldStyle} name="amount" inputMode="text" autoComplete="off" maxLength={24}
              value={amount} onChange={event => setAmount(event.target.value)} onBlur={()=>{if(parsedAmount!==null)setAmount(parsedAmount.toLocaleString("vi-VN"));}} aria-describedby="transaction-amount-preview" required />
            <span id="transaction-amount-preview" className="mt-1 block text-xs text-muted-foreground" aria-live="polite">
              {parsedAmount === null ? "Ví dụ 8.000.000, 45k hoặc 1,5tr." : formatVnd(parsedAmount)}
            </span>
          </label>
          <label className="min-w-0 text-sm font-medium">
            Ngày giao dịch
            <input className={fieldStyle} name="date" type="date" min="1900-01-01" max="9999-12-31" defaultValue={entry?.date ?? vietnamToday()} required />
          </label>
          {!opening&&<label className="text-sm font-medium sm:col-span-2">
            Nội dung
            <input className={fieldStyle} name="description" maxLength={480} defaultValue={entry?.description} placeholder="Ví dụ: Tiền thuê phòng" />
          </label>}
        </fieldset>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" onClick={close} className={secondaryAction} disabled={pending}>Hủy</button>
          <button type="submit" className={primaryAction} disabled={pending}>{pending ? "Đang lưu…" : "Lưu giao dịch"}</button>
        </div>
      </form>
    </Modal>
  );
}
