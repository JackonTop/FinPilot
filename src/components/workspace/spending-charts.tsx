"use client";

import { Bar, BarChart, CartesianGrid, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card } from "@/components/ui/card";
import type { CategorySpending, MonthlyCashFlow } from "@/lib/finance/calculations";
import { categoryLabels, formatVnd } from "@/lib/finance/transactions";

const palette = ["var(--emerald)", "#41a979", "#a4d9b7", "#e3a244", "#789e91", "#516e65", "#a9b59b", "#d8c492", "#91b9b6"];
const compact = new Intl.NumberFormat("vi-VN", { notation: "compact", maximumFractionDigits: 1 });

export function SpendingCharts({ spending, spendingLabel, monthly }: { spending: CategorySpending[]; spendingLabel:string; monthly: MonthlyCashFlow[] }) {
  const slices = spending.map((entry, index) => ({ ...entry, name: categoryLabels[entry.category], fill: palette[index] }));
  const hasCashFlow = monthly.some(month => month.incomeVnd || month.expensesVnd);

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
      <Card className="order-2 min-w-0 px-4 py-5 sm:px-6">
        <h2 className="text-lg font-semibold tracking-tight">Chi tiêu theo danh mục</h2>
        <p className="mt-1 text-xs text-muted-foreground">{spendingLabel}</p>
        {!slices.length ? <p className="mt-4 text-sm text-muted-foreground">Chưa có khoản chi trong kỳ đang xem.</p> : <>
          <div className="h-40 min-w-0">
            <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 240, height: 160 }}>
              <PieChart accessibilityLayer={false}>
                <Pie data={slices} dataKey="amountVnd" innerRadius={43} outerRadius={67} stroke="var(--card)" strokeWidth={2} isAnimationActive={false} />
                <Tooltip formatter={value=>formatVnd(Number(value))}/>
              </PieChart>
            </ResponsiveContainer>
          </div>
          <ul className="grid gap-x-4 gap-y-2 sm:grid-cols-2 xl:grid-cols-1">
            {slices.map(slice => (
              <li key={slice.category} className="flex min-w-0 items-start justify-between gap-2 text-sm">
                <span className="flex items-center gap-2 text-muted-foreground">
                  <span aria-hidden="true" className="size-2.5 shrink-0 rounded-sm" style={{ backgroundColor: slice.fill }} />
                  {slice.name}
                </span>
                <span className="shrink-0 font-medium tabular-nums">{formatVnd(slice.amountVnd)}</span>
              </li>
            ))}
          </ul>
        </>}
      </Card>

      <Card className="min-w-0 px-4 py-5 sm:px-6">
        <h2 className="text-lg font-semibold tracking-tight">Thu nhập và chi tiêu</h2>
        <p className="mt-1 text-xs text-muted-foreground">6 tháng gần nhất · VND</p>
        {hasCashFlow ? <>
          <div className="mt-4 h-52 min-w-0 sm:h-60">
            <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 240, height: 192 }}>
              <BarChart data={monthly} margin={{ top: 8, right: 4, left: 0, bottom: 4 }} >
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis dataKey="month" tickFormatter={value => value.slice(5)} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis width={48} tickFormatter={value => compact.format(value)} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} tickLine={false} axisLine={false} />
                <Tooltip cursor={{fill:"var(--muted)"}} labelFormatter={value=>String(value).slice(5)+"/"+String(value).slice(0,4)} formatter={value=>formatVnd(Number(value))}/>
                <Bar name="Thu nhập" dataKey="incomeVnd" fill="var(--emerald)" radius={[3, 3, 0, 0]} maxBarSize={24} isAnimationActive={false} />
                <Bar name="Chi tiêu" dataKey="expensesVnd" fill="#e3a244" radius={[3, 3, 0, 0]} maxBarSize={24} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex flex-wrap gap-4 text-xs font-medium">
            <span className="inline-flex items-center gap-2"><span aria-hidden="true" className="size-2.5 rounded-sm bg-primary" />Thu nhập</span>
            <span className="inline-flex items-center gap-2"><span aria-hidden="true" className="size-2.5 rounded-sm bg-[#e3a244]" />Chi tiêu</span>
          </div>
          <details className="mt-4 border-t pt-2">
            <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium text-primary">Xem số liệu từng tháng</summary>
            <div className="space-y-3 pb-2">
              {monthly.map(month => <div key={month.month} className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-xs sm:text-sm">
                <span className="row-span-2 font-semibold">{month.month.slice(5)}/{month.month.slice(0, 4)}</span>
                <span className="text-right text-muted-foreground">Thu {formatVnd(month.incomeVnd)}</span>
                <span className="text-right text-muted-foreground">Chi {formatVnd(month.expensesVnd)}</span>
              </div>)}
            </div>
          </details>
        </> : <p className="mt-4 text-sm text-muted-foreground">Chưa có thu nhập hoặc chi tiêu trong 6 tháng gần nhất.</p>}
      </Card>
    </div>
  );
}
