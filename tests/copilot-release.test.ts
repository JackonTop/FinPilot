import assert from "node:assert/strict";
import test from "node:test";
import { demoQuestions, eligibleForCopilot, isAllowedDemoReviewer, parseDemoQuestion } from "../src/lib/copilot/release";

test("demo resolves only server-owned presets and rejects arbitrary payload fields", () => {
  const body = { mode: "demo", consent: true, adult: true, preset: 2 };
  assert.equal(parseDemoQuestion(body), demoQuestions[2]);
  for (const preset of [-1, 7, 1.5, "2", null]) {
    assert.equal(parseDemoQuestion({ ...body, preset }), null);
  }
  assert.equal(parseDemoQuestion({ ...body, turns: [] }), null);
  assert.equal(parseDemoQuestion({ ...body, note: "external text" }), null);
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
