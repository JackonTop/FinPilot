import assert from "node:assert/strict";
import { test } from "node:test";
import { getFinancialSummary, getMonthlyCashFlow, getSpendingByCategory } from "../src/lib/finance/calculations";
import { filterTransactions, parseTransactionAmount, validateTransaction, vietnamToday, type Transaction } from "../src/lib/finance/transactions";
import { makeDemoLedger } from "../src/lib/finance/demo";

test("Vietnamese transaction shorthand normalizes exact whole VND and rejects ambiguous amounts", () => {
  for (const [input, expected] of [["45k", 45_000], ["1tr", 1_000_000], ["1.5tr", 1_500_000], [" 1,5TR ", 1_500_000], ["45000", 45_000], ["1.500", 1_500], ["8.000.000 ₫", 8_000_000], ["8 000 000", 8_000_000]] as const) {
    assert.equal(parseTransactionAmount(input), expected);
  }
  for (const input of ["8.00.000", "1,5", "-45k", "1.0001k", "0", "1e3", "2000000tr", "0.0000001tr"]) {
    assert.equal(parseTransactionAmount(input), null);
  }
});

const row = (date: string, amountVnd: number, direction: Transaction["direction"], category: Transaction["category"] = direction === "income" ? "salary" : "food"): Transaction => ({
  id: date, date, amountVnd, direction, category, description: "Cà phê",
});

test("separates opening balance, period totals and future records", () => {
  const entries = [
    row("2026-10-31", 300, "income"), row("2026-11-01", 1000, "income"),
    row("2026-11-01", 150, "expense"), row("2026-11-03", 250, "expense", "transport"),
    row("2026-11-30", 5000, "expense"),
  ];
  const period = { from: "2026-11-01", through: "2026-11-29" };
  assert.deepEqual(getFinancialSummary(entries, period, 800), {
    openingBalanceVnd: 300, currentBalanceVnd: 900, incomeVnd: 1000, expensesVnd: 400,
    savingsRate: 0.6, budgetUtilization: 0.5,
    dailySpending: [{ date: "2026-11-01", amountVnd: 150 }, { date: "2026-11-03", amountVnd: 250 }],
  });
  assert.deepEqual(getSpendingByCategory(entries, period), [
    { category: "transport", amountVnd: 250 }, { category: "food", amountVnd: 150 },
  ]);
  assert.deepEqual(getMonthlyCashFlow(entries, "2026-11-29", 3), [
    { month: "2026-09", incomeVnd: 0, expensesVnd: 0 },
    { month: "2026-10", incomeVnd: 300, expensesVnd: 0 },
    { month: "2026-11", incomeVnd: 1000, expensesVnd: 400 },
  ]);
});

test("empty, zero-income and negative balance results remain meaningful", () => {
  const period = { from: "2026-11-01", through: "2026-11-29" };
  const empty = getFinancialSummary([], period);
  assert.equal(empty.currentBalanceVnd, 0);
  assert.equal(empty.budgetUtilization, null);
  const negative = getFinancialSummary([row("2026-11-02", 50, "expense")], period);
  assert.equal(negative.savingsRate, null);
  assert.equal(negative.currentBalanceVnd, -50);
  assert.throws(() => getFinancialSummary([], { from: "2026-11-30", through: "2026-11-29" }));
  assert.throws(() => getFinancialSummary([row("2026-11-02", -50, "expense")], period));
});

test("checks aggregate overflow and keeps money in whole VND", () => {
  const period = { from: "2026-11-01", through: "2026-11-29" };
  const largeEntries = Array.from({ length: 9008 }, () => row("2026-11-02", 1_000_000_000_000, "income"));
  assert.throws(() => getFinancialSummary(largeEntries, period), RangeError);
  assert.equal(validateTransaction(row("2026-11-02", 1.5, "expense")).ok, false);
});

test("validates actual dates, matching categories, input types, and Vietnam's day boundary", () => {
  assert.equal(validateTransaction(row("2026-02-29", 50, "expense")).ok, false);
  assert.equal(validateTransaction(row("2028-02-29", 50, "expense")).ok, true);
  assert.equal(validateTransaction(row("2026-11-02", 0, "income")).ok, false);
  assert.equal(validateTransaction(row("2026-11-02", 50, "income", "food")).ok, false);
  assert.equal(validateTransaction({ ...row("2026-11-02", 50, "income"), description: 12 }).ok, false);
  assert.equal(vietnamToday(new Date("2026-11-30T17:00:00Z")), "2026-12-01");
});

test("searches without Vietnamese accents and sorts within selected filters", () => {
  const entries = [row("2026-11-05", 20, "expense"), row("2026-11-01", 100, "expense"), row("2026-11-03", 10, "income")];
  const result = filterTransactions(entries, { query: "ca phe", direction: "expense", category: "food", sort: "highest" });
  assert.deepEqual(result.map(entry => entry.amountVnd), [100, 20]);
});

test("demo data is deterministic, valid, unique and never dated after the session starts", () => {
  const today = "2026-12-01";
  const entries = makeDemoLedger(today);
  assert.deepEqual(makeDemoLedger(today), entries);
  assert.ok(entries.length >= 20);
  assert.equal(new Set(entries.map(entry => entry.id)).size, entries.length);
  assert.ok(entries.every(entry => entry.date <= today && validateTransaction(entry).ok));
});
