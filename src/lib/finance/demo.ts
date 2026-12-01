import { isDate, type Transaction, type TransactionInput } from "./transactions";

export const demoStorageKey = "finpilot.demo.ledger.v1";

const typicalMonth = [
  [1, "income", 9_000_000, "salary", "Lương tháng"],
  [2, "expense", 3_200_000, "housing", "Tiền thuê phòng"],
  [4, "expense", 360_000, "food", "Đi chợ cuối tuần"],
  [6, "expense", 180_000, "transport", "Nạp thẻ xe buýt"],
  [9, "expense", 420_000, "bills", "Điện, nước và internet"],
  [11, "expense", 290_000, "education", "Khóa học tiếng Anh"],
  [13, "expense", 240_000, "food", "Ăn trưa cùng đồng nghiệp"],
  [16, "income", 1_200_000, "freelance", "Thiết kế banner"],
  [18, "expense", 520_000, "shopping", "Đồ dùng cá nhân"],
  [22, "expense", 170_000, "entertainment", "Vé xem phim"],
  [25, "expense", 125_000, "health", "Thuốc và vitamin"],
  [27, "expense", 310_000, "food", "Mua đồ ăn trong tuần"],
] as const satisfies readonly (readonly [number, TransactionInput["direction"], number, TransactionInput["category"], string])[];

export function makeDemoLedger(today: string): Transaction[] {
  if (!isDate(today)) throw new RangeError("Invalid demo date");
  const [year, month] = today.split("-").map(Number);
  const monthly = [2, 1, 0].flatMap(offset => {
    const monthKey = new Date(Date.UTC(year, month - 1 - offset, 1)).toISOString().slice(0, 7);
    return typicalMonth.flatMap(([day, direction, amount, category, description], index) => {
      const date = monthKey + "-" + String(day).padStart(2, "0");
      if (date > today) return [];
      const amountVnd = amount + (offset && category === "food" ? offset * 25_000 : 0);
      return [{ id: "sample-" + monthKey + "-" + index, date, direction, amountVnd, category, description }];
    });
  });
  const weekend: Transaction[] = [];
  for (let offset = 0; offset < 56; offset++) {
    const date = new Date(today + "T00:00:00Z");
    date.setUTCDate(date.getUTCDate() - offset);
    if (date.getUTCDay() !== 6) continue;
    const day = date.toISOString().slice(0, 10);
    weekend.push({ id: "sample-weekend-" + day, date: day, amountVnd: 285_000 + (offset % 3) * 45_000,
      direction: "expense", category: "food", description: "Ăn ngoài cuối tuần" });
  }
  return [...monthly, ...weekend, { id: "sample-course-fee-" + today.slice(0, 7), date: today.slice(0, 7) + "-01",
    amountVnd: 12_000_000, direction: "expense", category: "education", description: "Học phí học kỳ" }];

}
