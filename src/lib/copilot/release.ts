export const demoQuestions = [
  "Tháng này mình có thể mua món đồ 5.000.000 ₫ không?",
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

export function eligibleForCopilot(ageConfirmed: unknown, hosted: boolean, approved: boolean, country: string | null) {
  return ageConfirmed === true && (!hosted || (approved && country === "VN"));
}

export function parseDemoQuestion(body: Record<string, unknown>) {
  const permitted = ["mode", "adult", "consent", "preset"];
  if (Object.keys(body).some((key) => !permitted.includes(key))) return null;
  return resolveDemoQuestion(body.preset);
}

const reviewerId = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

export function isAllowedDemoReviewer(userId: string | undefined, allowlist: string | undefined) {
  return Boolean(userId && reviewerId.test(userId) && allowlist?.split(",").some(
    (id) => id.trim().toLowerCase() === userId.toLowerCase(),
  ));
}
