import assert from "node:assert/strict";
import test from "node:test";
import { demoQuestions, confirmedCopilotOwner, parseDemoQuestion, parseReviewPurchase } from "../src/lib/copilot/release";

test("demo resolves only server-owned presets and rejects arbitrary payload fields", () => {
  const body = { mode: "demo", consent: true, preset: 2 };
  assert.equal(parseDemoQuestion(body), demoQuestions[2]);
  for (const preset of [-1, 7, 1.5, "2", null]) {
    assert.equal(parseDemoQuestion({ ...body, preset }), null);
  }
  for (const field of ["turns", "adult", "dateOfBirth", "eligibility", "expectedOwner", "email"]) {
    assert.equal(parseDemoQuestion({ ...body, [field]: "unexpected" }), null);
  }
  assert.equal(parseDemoQuestion({ ...body, consent: false }), null);
  assert.equal(parseDemoQuestion({ ...body, mode: "account" }), null);
  assert.equal(parseReviewPurchase({ mode: "demo", purchase: { amountVnd: 500_000 } }), null);
});

test("ordinary confirmed Supabase accounts use Copilot without age metadata or a reviewer list", () => {
  const user = { id: "qa-account", email_confirmed_at: "2026-12-02T08:00:00Z" };
  assert.equal(confirmedCopilotOwner(user), user.id);
  assert.equal(confirmedCopilotOwner({ id: user.id }), null);
  assert.equal(confirmedCopilotOwner(null), null);
});

test("synthetic purchase questions accept bounded amounts and exact calendar dates", async () => {
  const { parseReviewPurchaseQuestion, parseReviewPurchase } = await import("../src/lib/copilot/release");
  assert.deepEqual(parseReviewPurchaseQuestion("Mình mua laptop 5 triệu ngày 05/01/2027 được không?"), { amountVnd: 5_000_000, date: "2027-01-05" });
  assert.deepEqual(parseReviewPurchaseQuestion("Ngày mai mua tai nghe 500k được không?"), { amountVnd: 500_000 });
  for (const input of ["Tuần sau mua tai nghe 500k được không?", "Mua tai nghe -500k được không?", "Mua tai nghe - 500k được không?", "Mua món đồ 500k ngày 29/02/2027?", "Mua đồ 5 triệu và 4 triệu?", "Mua đồ 25 triệu? linh@example.com", "Mua gì?"]) {
    assert.equal(parseReviewPurchaseQuestion(input), null);
  }
  assert.equal(parseReviewPurchase({mode:"demo",consent:true,purchase:{amountVnd:1.5}}), null);
  assert.equal(parseReviewPurchase({mode:"demo",consent:true,purchase:{amountVnd:500_000,note:"personal"}}), null);
  assert.equal(parseReviewPurchase({mode:"demo",consent:true,purchase:{amountVnd:500_000},turns:[]}), null);
});
