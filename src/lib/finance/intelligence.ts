import { addVnd, getFinancialSummary, getSpendingByCategory, type FinancialPeriod } from "./calculations";
import { shiftDay, shiftMonth } from "./predictive";
import type { Transaction } from "./transactions";

export function alignedMonths(asOf: string) {
  const previousEnd = shiftDay(asOf.slice(0, 7) + "-01", -1);
  const days = Math.min(Number(asOf.slice(-2)), Number(previousEnd.slice(-2)));
  return {
    current: { from: asOf.slice(0, 7) + "-01", through: asOf.slice(0, 8) + String(days).padStart(2, "0") },
    previous: { from: previousEnd.slice(0, 7) + "-01", through: shiftMonth(asOf, -1) },
  };
}

export function analyzeSpending(entries: readonly Transaction[], asOf: string) {
  const { current, previous } = alignedMonths(asOf);
  return compareSpendingPeriods(entries, current, previous);
}

export function isSpendingOutlier({previousVnd,deltaVnd}:{previousVnd:number;deltaVnd:number}) {
  return previousVnd===0 ? deltaVnd>=500_000 : deltaVnd>=100_000 && deltaVnd/previousVnd>=0.5;
}

export function compareSpendingPeriods(entries:readonly Transaction[],current:FinancialPeriod,previous:FinancialPeriod,baseline:readonly Transaction[]=entries) {
  const periods={current,previous};
  // The ledger cannot prove coverage, but entries beginning after the comparison
  // window cannot establish its baseline.
  if (!baseline.some(entry => entry.date <= previous.from)) return { ...periods, comparison: null };
  const recent = getFinancialSummary(entries, current);
  const prior = getFinancialSummary(entries, previous);
  const currentCategories = getSpendingByCategory(entries, current);
  const priorCategories = getSpendingByCategory(entries, previous);
  const categories = new Set([...currentCategories, ...priorCategories].map(entry => entry.category));
  const changes = [...categories].map(category => {
    const currentVnd = currentCategories.find(entry => entry.category === category)?.amountVnd ?? 0;
    const previousVnd = priorCategories.find(entry => entry.category === category)?.amountVnd ?? 0;
    return { category, previousVnd, currentVnd, deltaVnd: currentVnd - previousVnd };
  }).sort((a, b) => b.deltaVnd - a.deltaVnd || a.category.localeCompare(b.category));
  const outlier = changes.find(isSpendingOutlier) ?? null;
  return { ...periods, comparison: { recent, prior, changes, outlier,
    expenseDeltaVnd: recent.expensesVnd - prior.expensesVnd,
    incomeDeltaVnd: recent.incomeVnd - prior.incomeVnd } };
}

const weekdays = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
const parts = ["Đầu tháng (1–10)", "Giữa tháng (11–20)", "Cuối tháng (21 trở đi)"];
const weekdayIndex = (date: string) => new Date(date + "T00:00:00Z").getUTCDay();
const monthPart = (date: string) => Math.min(2, Math.floor((Number(date.slice(-2)) - 1) / 10));

export function detectBehavior(entries: readonly Transaction[], asOf: string) {
  const floor = shiftDay(asOf, -55);
  const from = entries.reduce((earliest, entry) => entry.date < earliest ? entry.date : earliest, asOf);
  const period = { from: from < floor ? floor : from, through: asOf };
  const daily = new Map<string, number>();
  for (const entry of entries) {
    if (entry.direction !== "expense" || entry.date < period.from || entry.date > asOf) continue;
    daily.set(entry.date, addVnd(daily.get(entry.date) ?? 0, entry.amountVnd));
  }
  function rank(labels: string[], bucket: (date: string) => number, repeatAcrossMonths = false) {
    const groups = labels.map(label => ({ label, total: 0, maximum: 0, observed: 0, opportunities: 0, months: new Set<string>() }));
    for (let day = period.from; day <= asOf; day = shiftDay(day, 1)) {
      const item = groups[bucket(day)];
      item.opportunities++;
      const value = daily.get(day);
      if (value === undefined) continue;
      item.total = addVnd(item.total, value);
      item.maximum = Math.max(item.maximum, value);
      item.observed++;
      item.months.add(day.slice(0, 7));
    }
    const ranked = groups.filter(group => group.observed >= 2 && group.maximum / group.total <= 0.6 &&
      (!repeatAcrossMonths || group.months.size >= 2)).map(group => ({ ...group, averageVnd: Math.round(group.total / (group.opportunities || 1)) }))
      .sort((a, b) => b.averageVnd - a.averageVnd);
    const [top, second] = ranked;
    if (!top || top.averageVnd === second?.averageVnd) return null;
    return { label: top.label, observed: top.observed, opportunities: top.opportunities, averageVnd: top.averageVnd };
  }
  const usable = daily.size >= 4 && period.from <= shiftDay(asOf, -27);
  return { period, spendingDays: daily.size,
    weekday: usable ? rank(weekdays, weekdayIndex) : null,
    monthPart: usable ? rank(parts, monthPart, true) : null };
}
