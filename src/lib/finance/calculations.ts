import { isDate, validateTransaction, type Category, type Transaction } from "./transactions";

export type FinancialPeriod = { from: string; through: string };
export type DailySpending = { date: string; amountVnd: number };
export type CategorySpending = { category: Category; amountVnd: number };
export type MonthlyCashFlow = { month: string; incomeVnd: number; expensesVnd: number };
export type FinancialSummary = {
  openingBalanceVnd: number;
  currentBalanceVnd: number;
  incomeVnd: number;
  expensesVnd: number;
  savingsRate: number | null;
  budgetUtilization: number | null;
  dailySpending: DailySpending[];
};

function assertPeriod({ from, through }: FinancialPeriod) {
  if (!isDate(from) || !isDate(through) || from > through) throw new RangeError("Invalid financial period");
}

export function addVnd(left: number, right: number) {
  const total = left + right;
  if (!Number.isSafeInteger(total)) throw new RangeError("VND total is outside the safe integer range");
  return total;
}

function assertTransaction(entry: Transaction) {
  if (!validateTransaction(entry).ok) throw new RangeError("Invalid transaction");
}

export function getFinancialSummary(entries: readonly Transaction[], period: FinancialPeriod, budgetVnd?: number): FinancialSummary {
  assertPeriod(period);
  if (budgetVnd !== undefined && (!Number.isSafeInteger(budgetVnd) || budgetVnd <= 0)) throw new RangeError("Invalid budget");
  let priorIncome = 0;
  let priorExpenses = 0;
  let incomeVnd = 0;
  let expensesVnd = 0;
  const daily = new Map<string, number>();

  for (const entry of entries) {
    assertTransaction(entry);
    if (entry.date > period.through) continue;
    if (entry.openingBalance || entry.date < period.from) {
      if (entry.direction === "income") priorIncome = addVnd(priorIncome, entry.amountVnd);
      else priorExpenses = addVnd(priorExpenses, entry.amountVnd);
    } else if (entry.direction === "income") {
      incomeVnd = addVnd(incomeVnd, entry.amountVnd);
    } else {
      expensesVnd = addVnd(expensesVnd, entry.amountVnd);
      daily.set(entry.date, addVnd(daily.get(entry.date) ?? 0, entry.amountVnd));
    }
  }

  const openingBalanceVnd = priorIncome - priorExpenses;
  const net = incomeVnd - expensesVnd;
  return {
    openingBalanceVnd,
    currentBalanceVnd: addVnd(openingBalanceVnd, net),
    incomeVnd,
    expensesVnd,
    savingsRate: incomeVnd ? net / incomeVnd : null,
    budgetUtilization: budgetVnd === undefined ? null : expensesVnd / budgetVnd,
    dailySpending: [...daily].sort(([a], [b]) => a.localeCompare(b)).map(([date, amountVnd]) => ({ date, amountVnd })),
  };
}

export function getSpendingByCategory(entries: readonly Transaction[], period: FinancialPeriod): CategorySpending[] {
  assertPeriod(period);
  const spending = new Map<Category, number>();
  for (const entry of entries) {
    assertTransaction(entry);
    if (entry.openingBalance || entry.direction !== "expense" || entry.date < period.from || entry.date > period.through) continue;
    spending.set(entry.category, addVnd(spending.get(entry.category) ?? 0, entry.amountVnd));
  }
  return [...spending].map(([category, amountVnd]) => ({ category, amountVnd }))
    .sort((a, b) => b.amountVnd - a.amountVnd || a.category.localeCompare(b.category));
}

export function getMonthlyCashFlow(entries: readonly Transaction[], asOf: string, months = 6): MonthlyCashFlow[] {
  if (!isDate(asOf) || !Number.isInteger(months) || months < 1 || months > 120) throw new RangeError("Invalid cash flow range");
  const [year, month] = asOf.split("-").map(Number);
  const flow = new Map<string, MonthlyCashFlow>();
  for (let offset = months - 1; offset >= 0; offset--) {
    const monthKey = new Date(Date.UTC(year, month - 1 - offset, 1)).toISOString().slice(0, 7);
    flow.set(monthKey, { month: monthKey, incomeVnd: 0, expensesVnd: 0 });
  }
  for (const entry of entries) {
    assertTransaction(entry);
    if (entry.openingBalance || entry.date > asOf) continue;
    const total = flow.get(entry.date.slice(0, 7));
    if (!total) continue;
    if (entry.direction === "income") total.incomeVnd = addVnd(total.incomeVnd, entry.amountVnd);
    else total.expensesVnd = addVnd(total.expensesVnd, entry.amountVnd);
  }
  return [...flow.values()];
}
