import test from "node:test";
import assert from "node:assert/strict";
import { maskPII } from "../src/pii.js";
import { buildRepairDraftFlex, buildConfirmedText } from "../src/flex.js";
import { parseCommand, isRepairTrigger } from "../src/intent.js";
import { resolveModel } from "../src/gemini.js";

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
  // Keep housing location intact
  assert.match(result, /บ้าน 15\/2/);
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

test("isRepairTrigger requires #แจ้งซ่อม and flexibly handles spacing or colons", () => {
  assert.equal(isRepairTrigger("สวัสดีครับทุกคน"), false);
  assert.equal(isRepairTrigger("แอร์ห้องไม่เย็นเลยครับ"), false);
  assert.equal(isRepairTrigger("แจ้งซ่อม ก๊อกน้ำซึม"), false);
  assert.equal(isRepairTrigger("#แจ้งซ่อม แอร์ห้องไม่เย็นเลยครับ"), true);
  assert.equal(isRepairTrigger("#แจ้งซ่อม: ปลั๊กไฟมีกลิ่นไหม้"), true);
  assert.equal(isRepairTrigger("#แจ้งซ่อม\nก๊อกน้ำซึมอีกแล้ว"), true);
});

test("parseCommand strips #แจ้งซ่อม prefix and parses profile commands", () => {
  assert.deepEqual(parseCommand("#แจ้งซ่อม: แอร์ไม่เย็น"), {
    kind: "explicit_repair",
    body: "แอร์ไม่เย็น",
  });
  assert.deepEqual(parseCommand("เปลี่ยนที่พัก บ้าน 18/1"), {
    kind: "update_location",
    body: "บ้าน 18/1",
  });
  assert.deepEqual(parseCommand("ข้อมูลฉัน"), {
    kind: "check_profile",
    body: "",
  });
  assert.deepEqual(parseCommand("บ้าน 15/2 ชื่อสมชาย"), {
    kind: "natural",
    body: "บ้าน 15/2 ชื่อสมชาย",
  });
});

test("resolveModel upgrades deprecated models and normalizes display names", () => {
  assert.equal(resolveModel(""), "gemini-3.5-flash-lite");
  assert.equal(resolveModel("gemini-2.5-flash"), "gemini-3.5-flash-lite");
  assert.equal(resolveModel("gemini-2.0-flash"), "gemini-3.5-flash-lite");
  assert.equal(resolveModel("Gemini 3.5 Flash Lite"), "gemini-3.5-flash-lite");
  assert.equal(resolveModel("Gemini 4 Hydrogen"), "gemini-4-hydrogen");
});
