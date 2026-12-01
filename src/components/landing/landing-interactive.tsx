"use client";

import { useId, useState } from "react";
import { ForecastChart } from "@/components/workspace/predictive-view";
import { forecastCashFlow, horizons, shiftDay, simulatePurchase, type Horizon } from "@/lib/finance/predictive";
import { formatDate, formatVnd, type Transaction } from "@/lib/finance/transactions";

type Sample = { entries: Transaction[]; today: string };

export function ForecastPreview({ entries, today }: Sample) {
  const [days, setDays] = useState<Horizon>(30);
  const forecast = forecastCashFlow(entries, { asOf: today, days });
  return <div className="marketing-console">
    <div className="marketing-console-bar">
      <span>Dữ liệu mẫu</span>
      <div role="group" aria-label="Thời hạn dự báo" className="marketing-options">
        {horizons.map(day => <button key={day} type="button" aria-pressed={day === days} onClick={() => setDays(day)}>{day} ngày</button>)}
      </div>
    </div>
    {forecast.status === "ready" ? <>
      <div aria-live="polite" className="marketing-stats">
        <div><span>Số dư cuối kỳ</span><strong>{formatVnd(forecast.points.at(-1)!.balanceVnd)}</strong></div>
        <div><span>Mức thấp nhất · {formatDate(forecast.lowest.date)}</span><strong>{formatVnd(forecast.lowest.balanceVnd)}</strong></div>
      </div>
      <ForecastChart baseline={forecast.points}/>
    </> : <p className="p-5">Cần thêm lịch sử giao dịch để dự báo.</p>}
  </div>;
}

const dates = [{ label: "Ngày mai", offset: 1 }, { label: "Sau 2 tuần", offset: 14 }] as const;

export function PurchasePreview({ entries, today }: Sample) {
  const [offset, setOffset] = useState<number>(1);
  const optionId = useId();
  const date = shiftDay(today, offset);
  const result = simulatePurchase(entries, { asOf: today, days: 30, name: "Laptop học tập", date, amountVnd: 12_000_000 });
  return <div className="marketing-console">
    <div className="marketing-console-bar"><span>Dữ liệu mẫu</span><strong>Laptop học tập · {formatVnd(12_000_000)}</strong></div>
    <div className="flex flex-wrap items-center gap-3 px-4 pt-4 sm:px-6">
      <label htmlFor={optionId} className="text-sm">Ngày dự định mua</label>
      <select id={optionId} value={offset} onChange={e => setOffset(Number(e.target.value))} className="min-h-11 rounded-lg border border-input bg-card px-3 text-sm">
        {dates.map(({offset, label}) => <option key={offset} value={offset}>{label} · {formatDate(shiftDay(today, offset))}</option>)}
      </select>
    </div>
    {result.status === "ready" ? <>
      <div aria-live="polite" className="marketing-stats">
        <div><span>Trước khi mua</span><strong>{formatVnd(result.beforeVnd)}</strong></div>
        <div><span>Sau khi mua</span><strong>{formatVnd(result.afterVnd)}</strong></div>
        <p className={result.shortageDate ? "text-warning" : "text-primary"}>{result.shortageDate ? "Có thể thiếu tiền từ " + formatDate(result.shortageDate) : "Chưa thấy số dư âm trong 30 ngày dự báo."}</p>
      </div>
      <ForecastChart baseline={result.baseline.points} scenario={result.points}/>
    </> : <p className="p-5">Cần thêm lịch sử giao dịch để mô phỏng.</p>}
  </div>;
}
