"use client";

import { useState, type FormEvent } from "react";
import { Modal } from "@/components/ui/modal";
import { categories, maxVnd, validateTransaction, vietnamToday, type Direction, type Result, type Transaction, type TransactionInput } from "@/lib/finance/transactions";
import { fieldStyle, primaryAction, secondaryAction } from "./styles";

export function TransactionForm({ entry, close, save }: {
  entry?: Transaction;
  close(): void;
  save(input: TransactionInput, id?: string): Promise<Result<Transaction>>;
}) {
  const [direction, setDirection] = useState<Direction>(entry?.direction ?? "expense");
  const [category, setCategory] = useState<string>(entry?.category ?? "food");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    const rawAmount = form.get("amount");
    const parsed = validateTransaction({
      direction, category,
      amountVnd: typeof rawAmount === "string" && /^\d+$/.test(rawAmount.trim()) ? Number(rawAmount) : NaN,
      date: form.get("date"), description: form.get("description"),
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
          <label className="text-sm font-medium">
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
          <label className="text-sm font-medium">
            Số tiền (VND)
            <input className={fieldStyle} name="amount" inputMode="numeric" maxLength={String(maxVnd).length} defaultValue={entry?.amountVnd} required />
          </label>
          <label className="min-w-0 text-sm font-medium">
            Ngày giao dịch
            <input className={fieldStyle} name="date" type="date" min="1900-01-01" max="9999-12-31" defaultValue={entry?.date ?? vietnamToday()} required />
          </label>
          <label className="text-sm font-medium sm:col-span-2">
            Nội dung
            <input className={fieldStyle} name="description" maxLength={480} defaultValue={entry?.description} placeholder="Ví dụ: Tiền thuê phòng" />
          </label>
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
