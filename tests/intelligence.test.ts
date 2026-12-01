import assert from "node:assert/strict";
import { test } from "node:test";
import { analyzeSpending, detectBehavior } from "../src/lib/finance/intelligence";
import { forecastCashFlow, monthlyRecurringPatterns } from "../src/lib/finance/predictive";
import { makeDemoLedger } from "../src/lib/finance/demo";
import type { Transaction } from "../src/lib/finance/transactions";

const expense = (date: string, amountVnd = 100_000, description = "Ăn trưa"): Transaction =>
  ({ id: date + description, date, amountVnd, direction: "expense", category: "food", description });
test("month comparison aligns shorter leap month and excludes unmatched and future dates", () => {
  const result = analyzeSpending([expense("2024-02-01"), expense("2024-03-02", 300_000),
    expense("2024-03-30", 900_000), expense("2024-04-01")], "2024-03-31");
  assert.equal(result.current.through, "2024-03-29");
  assert.equal(result.previous.through, "2024-02-29");
  assert.equal(result.comparison?.expenseDeltaVnd, 200_000);
  assert.deepEqual(result.comparison?.outlier, { category: "food", previousVnd: 100_000, currentVnd: 300_000, deltaVnd: 200_000 });
  assert.equal(analyzeSpending([expense("2024-03-01")], "2024-03-31").comparison, null);
});
test("weekday averages include zero-spend dates and a single transaction cannot establish a pattern", () => {
  const rows = [expense("2026-10-24"), expense("2026-10-31"), expense("2026-11-07"), expense("2026-11-09"), expense("2026-11-10")];
  assert.equal(detectBehavior(rows.slice(0, 1), "2026-11-30").weekday, null);
  const result = detectBehavior(rows, "2026-11-30");
  assert.equal(result.weekday?.label, "Thứ Bảy");
  assert.equal(result.weekday?.observed, 3);
  assert.equal(result.weekday?.opportunities, 6);
  assert.equal(result.weekday?.averageVnd, 50_000);
});
test("monthly inference separates scheduled dates, rejects duplicates and excludes future rows", () => {
  const rows = [expense("2026-09-15"), expense("2026-10-15"), expense("2026-11-15"), expense("2026-12-15")];
  const patterns = monthlyRecurringPatterns([...rows].reverse(), "2026-11-30");
  assert.equal(patterns[0]?.observations, 3);
  assert.equal(patterns[0]?.latest.date, "2026-11-15");
  assert.equal(monthlyRecurringPatterns([rows[1], rows[2], expense("2026-11-16")], "2026-11-30").length, 0);
  assert.equal(monthlyRecurringPatterns(rows.slice(0, 1), "2026-11-30").length, 0);
});
test("current demo has evidence for behavior, change and recurring items without future ledger rows", () => {
  const today = "2026-12-01";
  const rows = makeDemoLedger(today);
  assert.ok(rows.every(row => row.date <= today));
  assert.ok(detectBehavior(rows, today).weekday);
  assert.ok(monthlyRecurringPatterns(rows, today).length >= 2);
  assert.ok(analyzeSpending(rows, "2026-11-30").comparison);
});

test("month-end salary keeps its anchor across February and duplicate older rows are order independent", () => {
  const salary = (date: string): Transaction => ({...expense(date),direction:"income",category:"salary"});
  const forecast = forecastCashFlow(["2023-12-31","2024-01-31","2024-02-29"].map(salary),{asOf:"2024-03-01",days:60});
  assert.equal(forecast.status==="ready"&&forecast.nextSalaryDate,"2024-03-31");
  const ambiguous = [expense("2026-09-15"),{...expense("2026-09-15",300_000),id:"repeat"},expense("2026-10-15"),expense("2026-11-15")];
  const detected=monthlyRecurringPatterns(ambiguous,"2026-11-30");
  assert.equal(detected[0]?.observations,2);
  assert.deepEqual(detected,monthlyRecurringPatterns([...ambiguous].reverse(),"2026-11-30"));
});
