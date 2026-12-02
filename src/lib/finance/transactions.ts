export const categories = {
  income: {
    salary: "Lương", freelance: "Làm thêm", support: "Trợ cấp", other_income: "Thu nhập khác",
  },
  expense: {
    food: "Ăn uống", housing: "Nhà ở", transport: "Di chuyển", education: "Học tập",
    shopping: "Mua sắm", entertainment: "Giải trí", health: "Sức khỏe",
    bills: "Hóa đơn", other_expense: "Chi phí khác",
  },
} as const;

export type Direction = keyof typeof categories;
export type Category = keyof typeof categories.income | keyof typeof categories.expense;
export type TransactionFrequency = "monthly" | "oneOff";
export type TransactionInput = {
  frequency?: TransactionFrequency;
  openingBalance?: true;
  direction: Direction;
  amountVnd: number;
  date: string;
  category: Category;
  description: string;
};
export type Transaction = TransactionInput & { id: string };
export type TransactionFilters = {
  query?: string;
  direction?: Direction;
  category?: Category;
  sort?: "newest" | "oldest" | "highest";
};
export type Result<T> = { ok: true; data: T } | { ok: false; error: string };

export const categoryLabels: Record<Category, string> = { ...categories.income, ...categories.expense };
export const maxVnd = 1_000_000_000_000;
export const formatVnd = new Intl.NumberFormat("vi-VN", {
  style: "currency", currency: "VND", maximumFractionDigits: 0,
}).format;

export function parseTransactionAmount(input: unknown): number | null {
  if (typeof input !== "string") return null;
  const value = input.trim().toLowerCase();
  let amount: number;
  if (/^\d{1,13}$/.test(value)) {
    amount = Number(value);
  } else if (/^(?:\d{1,3}(?:\.\d{3})+|\d{1,3}(?:[ \u00a0\u202f]\d{3})+|\d+)\s*₫?$/.test(value)) {
    amount = Number(value.replace(/[.\s₫]/g, ""));
  } else {
    const parts = /^(\d{1,13})(?:[.,](\d{1,6}))?\s*(k|tr)$/.exec(value);
    if (!parts) return null;
    const [, whole, fraction = "", suffix] = parts;
    const scale = suffix === "k" ? 3 : 6;
    if (fraction.length > scale) return null;
    amount = Number(whole + fraction.padEnd(scale, "0"));
  }
  return Number.isSafeInteger(amount) && amount >= 1 && amount <= maxVnd ? amount : null;
}

const dayFormatter = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit",
});

export function vietnamToday(now = new Date()) {
  return dayFormatter.format(now);
}

export function isDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value < "1900-01-01") return false;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function formatDate(value: string) {
  const [year, month, day] = value.split("-");
  return [day, month, year].join("/");
}

export function validateTransaction(input: unknown): Result<TransactionInput> {
  if (!input || typeof input !== "object") return { ok: false, error: "Dữ liệu giao dịch không hợp lệ." };
  const { direction, amountVnd, date, category, description, frequency, openingBalance } = input as Record<string, unknown>;
  if (direction !== "income" && direction !== "expense") return { ok: false, error: "Chọn khoản thu hoặc khoản chi." };
  if (typeof amountVnd !== "number" || !Number.isSafeInteger(amountVnd) || amountVnd < 1 || amountVnd > maxVnd) {
    return { ok: false, error: "Số tiền phải là số nguyên từ 1 đến 1.000.000.000.000 ₫." };
  }
  if (!isDate(date)) return { ok: false, error: "Ngày giao dịch không hợp lệ." };
  if (typeof category !== "string" || !Object.hasOwn(categories[direction], category)) {
    return { ok: false, error: "Chọn danh mục phù hợp với loại giao dịch." };
  }
  if (typeof description !== "string" || [...description].length > 240 || description.includes("\u0000")) {
    return { ok: false, error: "Nội dung giao dịch phải có tối đa 240 ký tự hợp lệ." };
  }
  if (frequency != null && frequency !== "monthly" && frequency !== "oneOff") {
    return { ok: false, error: "Chọn cách giao dịch xuất hiện trong dự báo." };
  }
  if (openingBalance != null && (openingBalance !== true || direction !== "income" || category !== "other_income" || frequency != null)) {
    return { ok: false, error: "Số dư đầu kỳ phải là khoản thu không lặp." };
  }
  return { ok: true, data: { direction, amountVnd, date, category: category as Category, description: description.trim(),
    ...(frequency ? { frequency } : {}), ...(openingBalance ? { openingBalance } : {}),
  } };
}

function normalizeSearch(value: string) {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replaceAll("đ", "d").trim();
}

export function filterTransactions(entries: readonly Transaction[], filters: TransactionFilters = {}) {
  const query = normalizeSearch(filters.query ?? "");
  return entries.filter(entry =>
    (!filters.direction || filters.direction === entry.direction) &&
    (!filters.category || filters.category === entry.category) &&
    (!query || normalizeSearch(entry.description + " " + categoryLabels[entry.category]).includes(query)),
  ).sort((a, b) => {
    const recent = b.date.localeCompare(a.date) || b.id.localeCompare(a.id);
    if (filters.sort === "oldest") return -recent;
    if (filters.sort === "highest") return b.amountVnd - a.amountVnd || recent;
    return recent;
  });
}
