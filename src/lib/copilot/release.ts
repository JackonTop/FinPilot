import { isDate, maxVnd, parseTransactionAmount } from "../finance/transactions";

export const demoQuestions = [
  "Ngày mai mình có thể mua món đồ 5.000.000 ₫ không?",
  "Vì sao mình chi nhiều hơn bình thường?",
  "Làm sao tiết kiệm 10.000.000 ₫ trong ba tháng?",
  "Mình có hết tiền trước kỳ lương tiếp theo không?",
  "Mình nên giảm khoản chi nào?",
  "Mình thường chi nhiều nhất vào thứ mấy?",
  "Có những khoản chi nào lặp hằng tháng?",
] as const;

export function resolveDemoQuestion(input: unknown) {
  return typeof input === "number" && Number.isInteger(input) ? demoQuestions[input] ?? null : null;
}

export function confirmedCopilotOwner(user: { id: string; email_confirmed_at?: string } | null) {
  return user?.email_confirmed_at && user.id ? user.id : null;
}

export function parseDemoQuestion(body: Record<string, unknown>) {
  if (body.mode !== "demo" || body.consent !== true) return null;
  if (Object.keys(body).some(key => !["mode", "consent", "preset"].includes(key))) return null;
  return resolveDemoQuestion(body.preset);
}

export type ReviewPurchase = { amountVnd: number; date?: string };

export function parseReviewPurchase(body: Record<string, unknown>): ReviewPurchase | null {
  if (body.mode !== "demo" || body.consent !== true) return null;
  if (Object.keys(body).some(key => !["mode", "consent", "purchase"].includes(key))) return null;
  if (!body.purchase || typeof body.purchase !== "object" || Array.isArray(body.purchase)) return null;
  const { amountVnd, date } = body.purchase as Record<string, unknown>;
  if (Object.keys(body.purchase).some(key => key !== "amountVnd" && key !== "date")) return null;
  if (typeof amountVnd !== "number" || !Number.isSafeInteger(amountVnd) || amountVnd < 1 || amountVnd > maxVnd) return null;
  if (date !== undefined && !isDate(date)) return null;
  return date === undefined ? { amountVnd } : { amountVnd, date };
}

export function parseReviewPurchaseQuestion(input: string): ReviewPurchase | null {
  if (input.length > 160 || !/^[\p{L}\p{M}\d .,/₫?!-]+$/u.test(input) || !/\bmua\b/i.test(input)) return null;
  const dateMatch = /(?:\bngày\s+)?\b(\d{2})\/(\d{2})\/(\d{4})\b/iu.exec(input);
  const date = dateMatch ? [dateMatch[3], dateMatch[2], dateMatch[1]].join("-") : undefined;
  const text = dateMatch ? input.replace(dateMatch[0], "") : input.replace(/\bngày mai\b/iu, "");
  if (/(?<![\p{L}\p{M}])(?:ngày|tháng|tuần|năm|thứ|hôm|mai|mốt|cuối tuần)(?![\p{L}\p{M}])|[-/]\s*\d/iu.test(text)) return null;
  const amounts = [...text.matchAll(/\d+(?:[.,]\d+)*(?:\s*(?:triệu|nghìn|ngàn|tr\b|k\b|đồng|₫))?/giu)];
  if (amounts.length !== 1 || /\bngày\s+\d|\btháng\s+\d|\d\s*[-/]/iu.test(text)) return null;
  const raw = amounts[0][0];
  const short = /^(\d+(?:[.,]\d{1,3})?)\s*(triệu|tr|nghìn|ngàn|k)$/iu.exec(raw);
  const amountVnd = short
    ? Math.round(Number(short[1].replace(",", ".")) * (/^(triệu|tr)$/iu.test(short[2]) ? 1_000_000 : 1_000))
    : parseTransactionAmount(raw.replace(/\s*đồng$/iu, ""));
  return parseReviewPurchase({ mode: "demo", consent: true, purchase: { amountVnd, date } });
}
