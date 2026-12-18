import test from "node:test";
import assert from "node:assert/strict";
import { maskPII } from "../src/pii.js";
import { buildRepairDraftFlex, buildConfirmedText } from "../src/flex.js";

test("maskPII redacts Thai phone numbers, citizen IDs, and emails", () => {
  const input =
    "บ้าน 15/2 ก๊อกน้ำซึม ติดต่อ 081-234-5678 หรือ 0891234567 บัตร 1-2345-67890-12-3 อีเมล test@scg.com";
  const result = maskPII(input);

  assert.doesNotMatch(result, /081-234-5678/);
  assert.doesNotMatch(result, /0891234567/);
  assert.doesNotMatch(result, /1-2345-67890-12-3/);
  assert.doesNotMatch(result, /test@scg\.com/);
  assert.match(result, /\[REDACTED_PHONE\]/);
  assert.match(result, /\[REDACTED_ID\]/);
  assert.match(result, /\[REDACTED_EMAIL\]/);
});

test("buildRepairDraftFlex uses red header for dangerous cases", () => {
  const flex = buildRepairDraftFlex({
    id: "11111111-1111-1111-1111-111111111111",
    ticket_code: "REP-20261218-ABCD",
    category: "ไฟฟ้า",
    location: "หอพักชาย ห้อง 204",
    urgency: "อันตรายเร่งด่วน",
    summary: "ปลั๊กไฟมีเสียงเปรี๊ยะและกลิ่นไหม้",
    masked_text: "หอพักชาย ห้อง 204 ปลั๊กไฟมีเสียงเปรี๊ยะๆ กับกลิ่นไหม้",
    is_dangerous: true,
  });

  assert.equal(flex.type, "flex");
  assert.equal(flex.contents.header.backgroundColor, "#DC2626");
  assert.equal(
    flex.contents.footer.contents[0].action.data,
    "action=confirm&id=11111111-1111-1111-1111-111111111111"
  );
});

test("buildConfirmedText includes ticket code and OPEN status", () => {
  const text = buildConfirmedText({
    ticket_code: "REP-20261218-ABCD",
    category: "ประปา",
    location: "บ้าน 15/2",
    summary: "ก๊อกน้ำซึม",
    is_dangerous: false,
  });

  assert.match(text, /REP-20261218-ABCD/);
  assert.match(text, /OPEN/);
});
