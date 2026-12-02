import Link from "next/link";
import { ArrowUpRight, ChartNoAxesCombined } from "lucide-react";
import { Card } from "@/components/ui/card";
import { analyzeSpending, detectBehavior } from "@/lib/finance/intelligence";
import { forecastCashFlow } from "@/lib/finance/predictive";
import { categoryLabels, formatDate, formatVnd, type Transaction } from "@/lib/finance/transactions";
import { ledgerHref, useLedger } from "./ledger-provider";

const periodLabel = (from: string, through: string) => formatDate(from) + " – " + formatDate(through);

function buildInsights(entries: Transaction[], today: string) {
  const insights: { title: string; detail: string; period: string; action: string; href: "/transactions" | "/forecast"; risk?: boolean }[] = [];
  const { current, previous, comparison } = analyzeSpending(entries, today);
  if (comparison) {
    const { expenseDeltaVnd, recent, prior, outlier } = comparison;
    const period = periodLabel(current.from, current.through) + " so với " + periodLabel(previous.from, previous.through);
    if (recent.expensesVnd || prior.expensesVnd) {
      const direction = expenseDeltaVnd > 0 ? "tăng" : "giảm";
      insights.push({ title: expenseDeltaVnd ? "Chi tiêu " + direction + " " + formatVnd(Math.abs(expenseDeltaVnd)) : "Chi tiêu giữ nguyên",
        detail: formatVnd(recent.expensesVnd) + " so với " + formatVnd(prior.expensesVnd) + " trong hai kỳ cùng số ngày.",
        action: "Đối chiếu giao dịch trong kỳ", href: "/transactions", period });
    }
    if (outlier) insights.push({ title: (outlier.previousVnd === 0 ? "Khoản chi mới lớn · " : "Mức tăng đáng chú ý · ") + categoryLabels[outlier.category],
      detail: formatVnd(outlier.previousVnd) + " → " + formatVnd(outlier.currentVnd) + ", tăng " + formatVnd(outlier.deltaVnd) + ".",
      action: "Kiểm tra khoản chi trong danh mục", href: "/transactions", period });
  }
  const forecast = forecastCashFlow(entries, { asOf: today, days: 30 });
  if (forecast.status === "ready" && forecast.shortageDate && (!forecast.lowConfidence || forecast.startingVnd < 0)) {
    insights.unshift({ title: forecast.startingVnd < 0 ? "Số dư ghi nhận đang âm" : "Có thể thiếu tiền từ " + formatDate(forecast.shortageDate),
      detail: forecast.startingVnd < 0 ? "Số dư hiện tại " + formatVnd(forecast.startingVnd) + "." :
        "Mức thấp nhất dự kiến " + formatVnd(forecast.lowest.balanceVnd) + " vào " + formatDate(forecast.lowest.date) + ".",
      action: "Xem ngày thiếu tiền để cân nhắc dời khoản chi", href: "/forecast",
      period: periodLabel(today, forecast.points.at(-1)!.date), risk: true });
  }
  const { period, weekday } = detectBehavior(entries, today);
  if (weekday) insights.push({ title: "Mẫu chi lặp · " + weekday.label,
    detail: "Bình quân " + formatVnd(weekday.averageVnd) + " mỗi ngày lịch, có chi trong " + weekday.observed + "/" + weekday.opportunities + " ngày cùng thứ.",
    action: "Xem lại các khoản chi vào ngày này", href: "/transactions", period: periodLabel(period.from, period.through) });
  return insights;
}

export function FinancialInsights({ entries, today }: { entries: Transaction[]; today: string }) {
  const { mode } = useLedger();
  let insights: ReturnType<typeof buildInsights> | undefined;
  try { insights = buildInsights(entries, today); } catch { /* Keep other dashboard panels available. */ }
  return <Card className="p-5 sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-x-3">
      <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight"><ChartNoAxesCombined aria-hidden="true" className="size-4 text-primary"/>Nhận định tài chính</h2>
      <Link href={ledgerHref("/forecast", mode)} className="inline-flex min-h-11 items-center gap-1 text-xs font-medium text-primary">Xem dự báo <ArrowUpRight aria-hidden="true" className="size-3"/></Link>
    </div>
    {insights?.length ? <ul className="divide-y">{insights.map(item => <li key={item.title} className="py-3 last:pb-0">
      <p className={"text-sm font-semibold " + (item.risk ? "text-warning" : "")}>{item.title}</p>
      <p className="mt-1 text-sm text-muted-foreground">{item.detail}</p>
      <p className="mt-1 text-xs text-muted-foreground">{item.period}</p>
      <Link href={ledgerHref(item.href, mode)} className="mt-1 inline-flex min-h-11 items-center gap-1 text-xs font-medium text-primary">{item.action} <ArrowUpRight aria-hidden="true" className="size-3"/></Link>
    </li>)}</ul> : <p className="text-sm text-muted-foreground">{insights ? "Chưa đủ lịch sử để xác định xu hướng, mẫu chi tiêu hoặc rủi ro dòng tiền." : "Chưa thể phân tích sổ giao dịch này."}</p>}
  </Card>;
}
