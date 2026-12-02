import assert from "node:assert/strict";
import test from "node:test";
import { demoQuestions, eligibleForCopilot, eligibleForPublicCopilot, isAllowedDemoReviewer, parseDemoQuestion } from "../src/lib/copilot/release";

test("demo resolves only server-owned presets and rejects arbitrary payload fields", () => {
  const body = { mode: "demo", consent: true, adult: true, preset: 2 };
  assert.equal(parseDemoQuestion(body), demoQuestions[2]);
  for (const preset of [-1, 7, 1.5, "2", null]) {
    assert.equal(parseDemoQuestion({ ...body, preset }), null);
  }
  assert.equal(parseDemoQuestion({ ...body, turns: [] }), null);
  assert.equal(parseDemoQuestion({ ...body, note: "external text" }), null);
  assert.equal(parseDemoQuestion({ ...body, dateOfBirth: "2000-01-01" }), null);
  assert.equal(parseDemoQuestion({ ...body, eligibility: true }), null);
});

test("hosted Copilot requires age attestation, operator approval and verified Vietnam country", () => {
  assert.equal(eligibleForCopilot(true, true, true, "VN"), true);
  assert.equal(eligibleForCopilot(true, false, false, null), true);
  assert.equal(eligibleForCopilot("true", true, true, "VN"), false);
  assert.equal(eligibleForCopilot(true, true, false, "VN"), false);
  assert.equal(eligibleForCopilot(true, true, true, "GB"), false);
  assert.equal(eligibleForCopilot(true, true, true, null), false);
});

test("reviewer allowlist matches an exact verified user ID and defaults to denial", () => {
  const id = "061d3865-202a-46e1-936d-688f1a950780";
  const other = "061d3865-202a-46e1-936d-688f1a950781";
  assert.equal(isAllowedDemoReviewer(id, ` ${other}, ${id.toUpperCase()} `), true);
  assert.equal(isAllowedDemoReviewer(id, undefined), false);
  assert.equal(isAllowedDemoReviewer(undefined, id), false);
  assert.equal(isAllowedDemoReviewer(other, id), false);
  assert.equal(isAllowedDemoReviewer(id, `prefix-${id}`), false);
});

test("public eligibility requires confirmed identity, trusted unexpired adult verification, region and consent", () => {
  const verified = { email_confirmed_at: "confirmed", app_metadata: { copilot_adult_verified_until: 5000 } };
  assert.equal(eligibleForPublicCopilot(verified, true, "VN", 1000), true);
  assert.equal(eligibleForPublicCopilot(null, true, "VN", 1000), false);
  assert.equal(eligibleForPublicCopilot({ app_metadata: verified.app_metadata }, true, "VN", 1000), false);
  assert.equal(eligibleForPublicCopilot({ ...verified, app_metadata: {} }, true, "VN", 1000), false);
  assert.equal(eligibleForPublicCopilot(verified, true, "VN", 5000), false);
  assert.equal(eligibleForPublicCopilot(verified, false, "VN", 1000), false);
  assert.equal(eligibleForPublicCopilot(verified, true, null, 1000), false);
  const selfDeclared = {
    email_confirmed_at: "confirmed",
    app_metadata: { copilot_adult_self_declared: true, copilot_adult_verified_until: "5000" },
    user_metadata: { copilot_adult_verified_until: 5000, date_of_birth: "2000-01-01" },
  };
  assert.equal(eligibleForPublicCopilot(selfDeclared, true, "VN", 1000), false);
});

test("restricted Cloudflare review requires explicit loopback production preview", async () => {
  const { cloudflareReviewRequested, isLocalCloudflareReview } = await import("../src/lib/copilot/release");
  const env = { NODE_ENV: "production", FINPILOT_PREVIEW: "1", FINPILOT_CLOUDFLARE_REVIEW_ENABLED: "true", FINPILOT_AUTH_ORIGIN: "http://localhost:38810" };
  assert.equal(cloudflareReviewRequested(env), true);
  assert.equal(isLocalCloudflareReview("localhost:38810", env), true);
  assert.equal(isLocalCloudflareReview("localhost.evil.test:38810", env), false);
  assert.equal(isLocalCloudflareReview("localhost:38811", env), false);
  assert.equal(isLocalCloudflareReview("localhost:38810", { ...env, VERCEL: "1" }), false);
  assert.equal(isLocalCloudflareReview("localhost:38810", { ...env, FINPILOT_PREVIEW: undefined }), false);
});

test("synthetic purchase questions accept bounded amounts and exact calendar dates", async () => {
  const { parseReviewPurchaseQuestion, parseReviewPurchase } = await import("../src/lib/copilot/release");
  assert.deepEqual(parseReviewPurchaseQuestion("Mình mua laptop 5 triệu ngày 05/01/2027 được không?"), { amountVnd: 5_000_000, date: "2027-01-05" });
  assert.deepEqual(parseReviewPurchaseQuestion("Ngày mai mua tai nghe 500k được không?"), { amountVnd: 500_000 });
  for (const input of ["Mua món đồ 500k ngày 29/02/2027?", "Mua đồ 5 triệu và 4 triệu?", "Mua đồ 25 triệu? linh@example.com", "Mua gì?"]) {
    assert.equal(parseReviewPurchaseQuestion(input), null);
  }
  assert.equal(parseReviewPurchase({mode:"demo",adult:true,consent:true,purchase:{amountVnd:1.5}}), null);
  assert.equal(parseReviewPurchase({mode:"demo",adult:true,consent:true,purchase:{amountVnd:500_000,note:"personal"}}), null);
  assert.equal(parseReviewPurchase({mode:"demo",adult:true,consent:true,purchase:{amountVnd:500_000},turns:[]}), null);
});
