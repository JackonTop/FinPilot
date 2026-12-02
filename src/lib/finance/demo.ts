import { isDate, validateTransaction, type Transaction, type TransactionInput } from "./transactions";

export const demoStorageKey = "finpilot.demo.ledger.v1";
const openingDescription = "Số dư đầu kỳ (dữ liệu mẫu)";

export function parseDemoLedger(stored: string): Transaction[] {
  const parsed: unknown = JSON.parse(stored);
  if (!Array.isArray(parsed)) throw new Error("Invalid demo ledger");
  const ids = new Set<string>();
  let hasOpening = false;
  return parsed.map(entry => {
    const result = validateTransaction(entry);
    if (!result.ok || typeof entry.id !== "string" || !entry.id || ids.has(entry.id)) throw new Error("Invalid demo transaction");
    ids.add(entry.id);
    const data = result.data;
    if (entry.openingBalance === true) {
      if (hasOpening || entry.id !== "sample-opening-" + data.date || data.direction !== "income" ||
          data.category !== "other_income" || data.description !== openingDescription) throw new Error("Invalid demo opening balance");
      hasOpening = true;
      return { ...data, id: entry.id, openingBalance: true };
    }
    return { ...data, id: entry.id };
  });
}

const typicalMonth = [
  [1, "income", 9_000_000, "salary", "Lương tháng"],
  [2, "expense", 3_200_000, "housing", "Tiền thuê phòng"],
  [4, "expense", 360_000, "food", "Đi chợ cuối tuần"],
  [6, "expense", 180_000, "transport", "Nạp thẻ xe buýt"],
  [9, "expense", 420_000, "bills", "Điện, nước và internet"],
  [11, "expense", 290_000, "education", "Khóa học tiếng Anh"],
  [13, "expense", 240_000, "food", "Ăn trưa cùng đồng nghiệp"],
  [18, "expense", 520_000, "shopping", "Đồ dùng cá nhân"],
  [22, "expense", 170_000, "entertainment", "Vé xem phim"],
  [25, "expense", 125_000, "health", "Thuốc và vitamin"],
  [27, "expense", 310_000, "food", "Mua đồ ăn trong tuần"],
] as const satisfies readonly (readonly [number, TransactionInput["direction"], number, TransactionInput["category"], string])[];

export function makeDemoLedger(today: string): Transaction[] {
  if (!isDate(today)) throw new RangeError("Invalid demo date");
  const [year, month] = today.split("-").map(Number);
  const monthly = [3, 2, 1, 0].flatMap(offset => {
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
  const openingDate = new Date(Date.UTC(year, month - 4, 1)).toISOString().slice(0, 10);
  const freelanceDate = new Date(Date.UTC(year, month - 3, 19)).toISOString().slice(0, 10);
  return [{ id:"sample-opening-"+openingDate, date:openingDate, amountVnd:4_800_000, direction:"income", category:"other_income",
    description:openingDescription, openingBalance:true },
    ...monthly, ...weekend, {id:"sample-freelance-"+freelanceDate,date:freelanceDate,amountVnd:1_200_000,direction:"income",category:"freelance",description:"Thiết kế banner"},
    { id: "sample-course-fee-" + today.slice(0, 7), date: today.slice(0, 7) + "-01",
    amountVnd: 12_000_000, direction: "expense", category: "education", description: "Học phí học kỳ" }];

}
