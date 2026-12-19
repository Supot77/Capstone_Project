import test from "node:test";
import assert from "node:assert/strict";
import { maskPII } from "../src/pii.js";
import {
  buildRepairDraftFlex,
  buildTechnicianAlertFlex,
  buildConfirmedText,
  buildTechnicianListText,
} from "../src/flex.js";
import { dispatchRepairToTechnician } from "../src/dispatch.js";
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

test("parseCommand parses technician role-switching and list commands", () => {
  assert.deepEqual(parseCommand("#ผูกช่าง ช่างช้อป"), {
    kind: "link_technician",
    body: "ช่างช้อป",
  });
  assert.deepEqual(parseCommand("#เปลี่ยนช่าง: ช่างกลอง"), {
    kind: "link_technician",
    body: "ช่างกลอง",
  });
  assert.deepEqual(parseCommand("#ปลดช่าง"), {
    kind: "unlink_technician",
    body: "",
  });
  assert.deepEqual(parseCommand("รายชื่อช่าง"), {
    kind: "list_technicians",
    body: "",
  });
});

test("buildTechnicianAlertFlex uses green, yellow, and red headers by urgency/danger", () => {
  const normalFlex = buildTechnicianAlertFlex(
    {
      ticket_code: "REP-20261219-1111",
      category: "ระบบเครือข่าย",
      location: "หอพักชาย ห้อง 204",
      urgency: "ปกติ",
      summary: "Wi-Fi หลุดทั้งชั้น",
      masked_text: "Wi-Fi หลุดทั้งชั้น",
      is_dangerous: false,
      confirmed_at: "2026-12-19T07:00:00.000Z",
    },
    { name: "ช่างกลอง", specialty: "ระบบเครือข่าย" }
  );
  assert.equal(normalFlex.type, "flex");
  assert.equal(normalFlex.contents.header.backgroundColor, "#16A34A");
  assert.equal(normalFlex.contents.header.contents[0].color, "#FFFFFF");
  assert.equal(normalFlex.contents.header.contents[0].size, "lg");
  assert.equal(normalFlex.contents.header.contents[1].text, "รหัส: REP-20261219-1111");
  assert.deepEqual(
    normalFlex.contents.body.contents
      .filter((c) => c.type === "box")
      .map((c) => c.contents[0].text),
    ["ตำแหน่ง", "สรุปอาการ", "ความเร่งด่วน", "ผู้รับผิดชอบ", "ประเภท", "ยืนยันเมื่อ"]
  );
  assert.equal(normalFlex.contents.body.contents[0].contents[0].size, "md");
  assert.equal(normalFlex.contents.body.contents[0].contents[1].size, "lg");
  assert.equal(normalFlex.contents.body.contents[1].contents[0].size, "md");
  assert.equal(normalFlex.contents.body.contents[1].contents[1].size, "lg");
  assert.equal(normalFlex.contents.body.contents[2].contents[0].size, "md");
  assert.equal(normalFlex.contents.body.contents[2].contents[1].size, "lg");
  assert.equal(normalFlex.contents.body.contents[2].contents[1].color, "#15803D");
  assert.equal(normalFlex.contents.body.contents[4].contents[1].size, "sm");
  assert.equal(normalFlex.contents.body.contents[5].contents[1].size, "sm");
  assert.equal(normalFlex.contents.body.contents[6].contents[1].size, "sm");
  assert.equal(normalFlex.contents.footer.contents[0].type, "text");

  const urgentFlex = buildTechnicianAlertFlex(
    {
      ticket_code: "REP-20261219-1515",
      category: "ประปา",
      location: "บ้าน 60/1",
      urgency: "ด่วน",
      summary: "น้ำรั่วหนักต้องการซ่อมวันนี้",
      masked_text: "น้ำรั่วหนักต้องการซ่อมวันนี้",
      is_dangerous: false,
      confirmed_at: "2026-12-19T07:00:00.000Z",
    },
    { name: "ช่างเฮิร์บ", specialty: "ประปา" }
  );
  assert.equal(urgentFlex.contents.header.backgroundColor, "#EAB308");
  assert.equal(urgentFlex.contents.header.contents[0].color, "#0F172A");
  assert.equal(urgentFlex.contents.body.contents[2].contents[1].color, "#B45309");

  const dangerFlex = buildTechnicianAlertFlex(
    {
      ticket_code: "REP-20261219-2222",
      category: "ไฟฟ้า",
      location: "บ้าน 15/2",
      urgency: "อันตรายเร่งด่วน",
      summary: "ไฟฟ้ารั่ว",
      masked_text: "ไฟฟ้ารั่ว",
      is_dangerous: true,
      confirmed_at: "2026-12-19T07:00:00.000Z",
    },
    { name: "ช่างช้อป", specialty: "ไฟฟ้า" }
  );
  assert.equal(dangerFlex.contents.header.backgroundColor, "#DC2626");
  assert.equal(dangerFlex.contents.header.contents[0].color, "#FFFFFF");
  assert.equal(dangerFlex.contents.body.contents[2].contents[1].color, "#DC2626");
  assert.match(dangerFlex.altText, /REP-20261219-2222/);

  // Urgency string alone also triggers red header
  const urgencyOnlyDanger = buildTechnicianAlertFlex(
    {
      ticket_code: "REP-20261219-3333",
      category: "ไฟฟ้า",
      location: "บ้าน 15/2",
      urgency: "อันตรายเร่งด่วน",
      summary: "ปลั๊กไหม้",
      masked_text: "ปลั๊กไหม้",
      is_dangerous: false,
    },
    { name: "ช่างช้อป", specialty: "ไฟฟ้า" }
  );
  assert.equal(urgencyOnlyDanger.contents.header.backgroundColor, "#DC2626");
});

test("buildConfirmedText appends dispatch status messages when provided", () => {
  const repair = {
    ticket_code: "REP-20261219-AAAA",
    category: "ไฟฟ้า",
    location: "บ้าน 15/2",
    summary: "ปลั๊กช็อต",
    is_dangerous: true,
  };
  const tech = { name: "ช่างช้อป", specialty: "ไฟฟ้า" };

  assert.match(buildConfirmedText(repair, { status: "SENT", technician: tech }), /ช่างช้อป/);
  assert.match(buildConfirmedText(repair, { status: "PENDING", technician: tech }), /PENDING/);
  assert.match(buildConfirmedText(repair, { status: "FAILED", technician: tech }), /FAILED/);
  assert.match(
    buildConfirmedText({ ...repair, category: "แอร์" }, { status: "UNASSIGNED", technician: null }),
    /UNASSIGNED/
  );
});

test("buildTechnicianListText masks raw LINE user IDs and marks caller", () => {
  const text = buildTechnicianListText(
    [
      { name: "ช่างช้อป", specialty: "ไฟฟ้า", line_user_id: "U1234567890", is_active: true },
      { name: "ช่างเฮิร์บ", specialty: "ประปา", line_user_id: "U9999999999", is_active: true },
      { name: "ช่างกลอง", specialty: "ระบบเครือข่าย", line_user_id: null, is_active: true },
    ],
    "U1234567890"
  );

  assert.match(text, /ช่างช้อป \(ไฟฟ้า\) — ผูกแล้ว \(คุณ\)/);
  assert.match(text, /ช่างเฮิร์บ \(ประปา\) — ผูกแล้ว/);
  assert.match(text, /ช่างกลอง \(ระบบเครือข่าย\) — ยังไม่ผูก LINE/);
  assert.doesNotMatch(text, /U1234567890/);
  assert.doesNotMatch(text, /U9999999999/);
});

test("dispatchRepairToTechnician routes OPEN tickets accurately and handles edge cases", async () => {
  const makeHarness = ({ repair, tech, pushError = null }) => {
    const pushes = [];
    const updates = [];
    const deps = {
      getRepairById: async () => repair,
      findActiveTechnicianBySpecialty: async (cat) => (tech && tech.specialty === cat ? tech : null),
      updateRepairNotification: async (payload) => {
        updates.push(payload);
        return payload;
      },
      pushMessage: async (req) => {
        if (pushError) throw pushError;
        pushes.push(req);
      },
      buildAlertMessage: buildTechnicianAlertFlex,
      now: () => "2026-12-19T15:00:00.000Z",
      logger: { error: () => {} },
    };
    return { deps, pushes, updates };
  };

  // 1) Matched & linked -> SENT
  const sentH = makeHarness({
    repair: {
      id: "r1",
      ticket_code: "REP-1",
      status: "OPEN",
      category: "ระบบเครือข่าย",
      location: "หอ 14",
      urgency: "ปกติ",
      summary: "Wi-Fi หลุด",
      masked_text: "Wi-Fi หลุด",
      is_dangerous: false,
    },
    tech: { id: "t-net", name: "ช่างกลอง", specialty: "ระบบเครือข่าย", line_user_id: "U-TEST-1" },
  });
  const sentRes = await dispatchRepairToTechnician("r1", sentH.deps);
  assert.equal(sentRes.status, "SENT");
  assert.equal(sentH.pushes.length, 1);
  assert.equal(sentH.pushes[0].to, "U-TEST-1");
  assert.equal(sentH.updates[0].notifyStatus, "SENT");
  assert.equal(sentH.updates[0].technicianId, "t-net");
  assert.equal(sentH.updates[0].notifiedAt, "2026-12-19T15:00:00.000Z");

  // 2) No matching technician (แอร์) -> UNASSIGNED
  const unassignedH = makeHarness({
    repair: { id: "r2", status: "OPEN", category: "แอร์" },
    tech: { id: "t-elec", name: "ช่างช้อป", specialty: "ไฟฟ้า", line_user_id: "U-TEST-1" },
  });
  const unassignedRes = await dispatchRepairToTechnician("r2", unassignedH.deps);
  assert.equal(unassignedRes.status, "UNASSIGNED");
  assert.equal(unassignedH.pushes.length, 0);
  assert.equal(unassignedH.updates[0].notifyStatus, "UNASSIGNED");
  assert.equal(unassignedH.updates[0].technicianId, null);

  // 3) Matched technician without line_user_id -> PENDING
  const pendingH = makeHarness({
    repair: { id: "r3", status: "OPEN", category: "ประปา" },
    tech: { id: "t-plumb", name: "ช่างเฮิร์บ", specialty: "ประปา", line_user_id: null },
  });
  const pendingRes = await dispatchRepairToTechnician("r3", pendingH.deps);
  assert.equal(pendingRes.status, "PENDING");
  assert.equal(pendingH.pushes.length, 0);
  assert.equal(pendingH.updates[0].notifyStatus, "PENDING");
  assert.equal(pendingH.updates[0].technicianId, "t-plumb");

  // 4) Push error -> FAILED without throwing
  const failH = makeHarness({
    repair: {
      id: "r4",
      ticket_code: "REP-4",
      status: "OPEN",
      category: "ไฟฟ้า",
      location: "บ้าน 15/2",
      urgency: "อันตรายเร่งด่วน",
      summary: "ไฟรั่ว",
      masked_text: "ไฟรั่ว",
      is_dangerous: true,
    },
    tech: { id: "t-elec", name: "ช่างช้อป", specialty: "ไฟฟ้า", line_user_id: "U-TEST-1" },
    pushError: new Error("Monthly push limit reached"),
  });
  const failRes = await dispatchRepairToTechnician("r4", failH.deps);
  assert.equal(failRes.status, "FAILED");
  assert.equal(failH.updates[0].notifyStatus, "FAILED");
  assert.equal(failH.updates[0].notifiedAt, null);

  // 5) CANCELLED ticket -> SKIPPED_NOT_OPEN (no push, no update)
  const cancelH = makeHarness({
    repair: { id: "r5", status: "CANCELLED", category: "ไฟฟ้า" },
    tech: { id: "t-elec", name: "ช่างช้อป", specialty: "ไฟฟ้า", line_user_id: "U-TEST-1" },
  });
  const cancelRes = await dispatchRepairToTechnician("r5", cancelH.deps);
  assert.equal(cancelRes.status, "SKIPPED_NOT_OPEN");
  assert.equal(cancelH.pushes.length, 0);
  assert.equal(cancelH.updates.length, 0);
});
