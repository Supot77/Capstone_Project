import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });
import express from "express";
import { messagingApi, middleware } from "@line/bot-sdk";
import { maskPII } from "./pii.js";
import { extractRepairFields, extractResidentOnboarding, resolveModel } from "./gemini.js";
import {
  getResident,
  upsertResidentProfile,
  setPendingRepair,
  clearPendingRepair,
  createDraftRepair,
  confirmRepair,
  cancelRepair,
  getRepairById,
  listTechnicians,
  findActiveTechnicianBySpecialty,
  switchTechnicianRole,
  unlinkTechnicianLineUser,
  updateRepairNotification,
} from "./db.js";
import { dispatchRepairToTechnician } from "./dispatch.js";
import { parseCommand, isRepairTrigger } from "./intent.js";
import {
  buildRepairDraftFlex,
  buildTechnicianAlertFlex,
  buildConfirmedText,
  buildTechnicianListText,
} from "./flex.js";

const PORT = Number(process.env.PORT || 3000);
const PENDING_TTL_MS = 30 * 60 * 1000;
const IRRELEVANT_MESSAGE_TEXT = "ไม่เกี่ยวข้อง ไม่สามารถดำเนินการได้";

const lineConfig = {
  channelSecret: process.env.LINE_CHANNEL_SECRET || "",
  channelAccessToken: process.env.LINE_CHANNEL_ACCESS_TOKEN || "",
};

const lineClient = new messagingApi.MessagingApiClient({
  channelAccessToken: lineConfig.channelAccessToken,
});

const app = express();

app.get("/", (_req, res) => {
  res.json({ ok: true, service: "line-repair-demo", webhook: "/webhook", health: "/health" });
});

app.get("/health", (_req, res) => {
  res.json({
    ok: true,
    model: resolveModel(),
    configured: {
      line: Boolean(process.env.LINE_CHANNEL_SECRET && process.env.LINE_CHANNEL_ACCESS_TOKEN),
      gemini: Boolean(process.env.GEMINI_API_KEY),
      supabase: Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY),
    },
  });
});

// IMPORTANT: LINE middleware must run before any global express.json() parser
// so it can read the raw request body to verify x-line-signature.
app.post(
  "/webhook",
  (req, res, next) => {
    if (!lineConfig.channelSecret || !lineConfig.channelAccessToken) {
      return res.status(500).json({ error: "LINE credentials not configured" });
    }
    return middleware({ channelSecret: lineConfig.channelSecret })(req, res, next);
  },
  async (req, res) => {
    const events = req.body?.events || [];
    try {
      await Promise.all(events.map(handleEvent));
      res.status(200).json({ ok: true });
    } catch (err) {
      console.error("Webhook error:", err);
      res.status(500).json({ error: "Internal server error" });
    }
  }
);

async function replyText(replyToken, text) {
  await lineClient.replyMessage({
    replyToken,
    messages: [{ type: "text", text }],
  });
}

function isFreshPending(resident, lineGroupId) {
  if (!resident?.pending_repair_text || !resident?.pending_updated_at) return false;
  if ((resident.pending_group_id || null) !== (lineGroupId || null)) return false;
  const ageMs = Date.now() - new Date(resident.pending_updated_at).getTime();
  return ageMs >= 0 && ageMs <= PENDING_TTL_MS;
}

async function handleEvent(event) {
  if (event.type === "message" && event.message?.type === "text") {
    return handleTextMessage(event);
  }
  if (event.type === "postback") {
    return handlePostback(event);
  }
  return null;
}

async function handleTextMessage(event) {
  const lineUserId = event.source?.userId || "unknown";
  const lineGroupId = event.source?.groupId || event.source?.roomId || null;
  const isGroup = Boolean(lineGroupId);

  const maskedText = maskPII(event.message.text);
  const cmd = parseCommand(maskedText);

  if (cmd.kind === "empty") return;

  // 1) Explicit technician role-switching commands (demo helper)
  if (cmd.kind === "list_technicians") {
    const technicians = await listTechnicians();
    await replyText(event.replyToken, buildTechnicianListText(technicians, lineUserId));
    return;
  }

  if (cmd.kind === "unlink_technician") {
    if (lineUserId === "unknown") {
      await replyText(event.replyToken, "ไม่พบข้อมูลผู้ใช้ LINE สำหรับปลดบทบาทช่างครับ");
      return;
    }
    const removed = await unlinkTechnicianLineUser(lineUserId);
    if (!removed.length) {
      await replyText(event.replyToken, "บัญชีของคุณยังไม่ได้ผูกกับบทบาทช่างใดครับ");
      return;
    }
    const names = removed.map((t) => `${t.name} (${t.specialty})`).join(", ");
    await replyText(event.replyToken, `✅ ปลดบทบาทช่างออกจากบัญชีของคุณแล้ว: ${names}`);
    return;
  }

  if (cmd.kind === "link_technician") {
    if (lineUserId === "unknown") {
      await replyText(event.replyToken, "ไม่พบข้อมูลผู้ใช้ LINE สำหรับผูกบทบาทช่างครับ");
      return;
    }
    if (!cmd.body) {
      const technicians = await listTechnicians();
      await replyText(
        event.replyToken,
        `กรุณาระบุชื่อช่างต่อท้าย เช่น #ผูกช่าง ช่างช้อป\n\n${buildTechnicianListText(technicians, lineUserId)}`
      );
      return;
    }
    const result = await switchTechnicianRole({ name: cmd.body, lineUserId });
    if (!result.ok) {
      if (result.reason === "inactive") {
        await replyText(
          event.replyToken,
          `ช่าง "${result.technician.name}" ถูกปิดรับงานอยู่ (is_active = false) จึงไม่สามารถผูกได้ครับ`
        );
        return;
      }
      await replyText(
        event.replyToken,
        `ไม่พบชื่อช่าง "${cmd.body}" ในระบบครับ\n\n${buildTechnicianListText(result.technicians, lineUserId)}`
      );
      return;
    }

    const tech = result.technician;
    let message;
    if (result.alreadySameRole) {
      message = `ℹ️ บัญชีของคุณผูกเป็น "${tech.name}" (${tech.specialty}) อยู่แล้วครับ`;
    } else if (result.previousRoles.length > 0) {
      const prevNames = result.previousRoles.map((t) => t.name).join(", ");
      message = `✅ สลับบทบาทของคุณจาก "${prevNames}" → "${tech.name}" (${tech.specialty}) เรียบร้อยแล้ว`;
    } else {
      message = `✅ ผูกบัญชีของคุณเป็น "${tech.name}" (${tech.specialty}) เรียบร้อยแล้ว`;
    }
    if (result.replacedOtherUser) {
      message += "\n(แทนที่บัญชี LINE เดิมที่ผูกชื่อนี้ไว้)";
    }
    message += `\nครั้งต่อไปเมื่อมีการยืนยันงานหมวด "${tech.specialty}" ระบบจะ Push แจ้งเตือนเข้าแชทส่วนตัวของคุณครับ`;
    await replyText(event.replyToken, message);
    return;
  }

  // 2) Explicit profile commands
  if (cmd.kind === "check_profile") {
    const resident = await getResident(lineUserId);
    if (!resident?.default_location) {
      await replyText(
        event.replyToken,
        "ยังไม่มีข้อมูลที่พักประจำของคุณในระบบครับ สามารถพิมพ์แจ้งซ่อมพร้อมระบุบ้านเลขที่/ห้อง หรือพิมพ์ 'เปลี่ยนที่พัก บ้าน 15/2' ได้เลยครับ"
      );
      return;
    }
    await replyText(
      event.replyToken,
      `📋 ข้อมูลที่คุณบันทึกไว้:\n• ชื่อ: ${resident.display_name || "ไม่ระบุ"}\n• ที่พักประจำ: ${resident.default_location}\n\n(หากย้ายห้องสามารถพิมพ์: เปลี่ยนที่พัก <บ้าน/ห้องใหม่>)`
    );
    return;
  }

  if (cmd.kind === "update_location") {
    if (!cmd.body) {
      await replyText(event.replyToken, "กรุณาระบุที่พักใหม่ต่อท้าย เช่น:\nเปลี่ยนที่พัก บ้าน 18/1");
      return;
    }
    const parsed = await extractResidentOnboarding(cmd.body);
    const newLoc = parsed.default_location || cmd.body;
    const updated = await upsertResidentProfile({
      lineUserId,
      displayName: parsed.display_name || undefined,
      defaultLocation: newLoc,
    });
    await replyText(
      event.replyToken,
      `✅ บันทึกที่พักประจำเรียบร้อยแล้ว: ${updated.default_location}\nครั้งต่อไปพิมพ์แจ้งแค่อาการเสียได้เลยครับ!`
    );
    return;
  }

  // 2) Load resident memory & check if waiting for first-time onboarding answer
  let resident = await getResident(lineUserId);

  if (cmd.kind === "natural" && isFreshPending(resident, lineGroupId)) {
    const onboarding = await extractResidentOnboarding(maskedText);
    if (onboarding.wants_to_cancel) {
      await clearPendingRepair(lineUserId);
      await replyText(event.replyToken, "ยกเลิกคำร้องที่ค้างไว้เรียบร้อยครับ");
      return;
    }
    if (onboarding.has_location && onboarding.default_location) {
      const pendingText = resident.pending_repair_text;
      resident = await upsertResidentProfile({
        lineUserId,
        displayName: onboarding.display_name || resident.display_name || undefined,
        defaultLocation: onboarding.default_location,
      });
      await createAndReplyDraft({
        replyToken: event.replyToken,
        lineGroupId,
        lineUserId,
        maskedText: pendingText,
        resident,
        isGroup,
        introNote: `จำที่พัก "${resident.default_location}" ไว้ให้เรียบร้อยแล้วครับ ครั้งหน้าพิมพ์ #แจ้งซ่อม ตามด้วยอาการได้เลย`,
      });
      return;
    }
    // If they didn't provide a location yet in 1-on-1 chat, prompt gently once
    if (!isGroup) {
      await replyText(
        event.replyToken,
        'รบกวนขอ "บ้านเลขที่ หรือ หอพักและเลขห้อง" ของคุณสักนิดนะครับ เช่น บ้าน 15/2 หรือ หอพักชาย ห้อง 204 (หรือพิมพ์ ยกเลิก)'
      );
      return;
    }
  }

  // 3) Require #แจ้งซ่อม trigger in groups/rooms; allow natural text in 1-on-1 chats
  if (isGroup && !isRepairTrigger(maskedText)) {
    return;
  }

  if (cmd.kind === "explicit_repair" && !cmd.body) {
    await replyText(
      event.replyToken,
      "พิมพ์อาการเสียต่อท้าย #แจ้งซ่อม ได้เลยครับ เช่น:\n#แจ้งซ่อม แอร์ไม่เย็นเลย\n#แจ้งซ่อม บ้าน 15/2 ก๊อกน้ำซึม"
    );
    return;
  }

  const textToAnalyze = cmd.kind === "explicit_repair" ? cmd.body : maskedText;

  await createAndReplyDraft({
    replyToken: event.replyToken,
    lineGroupId,
    lineUserId,
    maskedText: textToAnalyze,
    resident,
    isGroup,
  });
}

async function createAndReplyDraft({
  replyToken,
  lineGroupId,
  lineUserId,
  maskedText,
  resident,
  isGroup = false,
  introNote = "",
}) {
  let extracted;
  try {
    extracted = await extractRepairFields(maskedText, resident);
  } catch (err) {
    console.error("Gemini extraction failed:", err);
    await replyText(
      replyToken,
      "⚠️ ระบบวิเคราะห์ข้อความชั่วคราวขัดข้อง กรุณาส่งใหม่อีกครั้งนะครับ"
    );
    return;
  }

  // Reject irrelevant / non-repair messages (including #แจ้งซ่อม with non-repair content)
  if (!extracted.is_repair_report) {
    await replyText(replyToken, IRRELEVANT_MESSAGE_TEXT);
    return;
  }

  const hasSavedLocation = Boolean(resident?.default_location);
  const newLocation = (extracted.extracted_new_location || "").trim();
  const newName = (extracted.extracted_display_name || "").trim();

  // First-time user who hasn't told us their house/room yet AND didn't mention it in this message
  if (!hasSavedLocation && (!newLocation || extracted.location === "ไม่ระบุตำแหน่ง")) {
    await setPendingRepair({
      lineUserId,
      pendingRepairText: maskedText,
      pendingGroupId: lineGroupId,
    });
    await replyText(
      replyToken,
      "รับทราบเรื่องเบื้องต้นแล้วครับ 👍\n" +
        'เนื่องจากคุณเพิ่งแจ้งครั้งแรก รบกวนบอก "บ้านเลขที่ / หอพักและเลขห้อง" ของคุณหน่อยครับ (เช่น บ้าน 15/2 หรือ หอพักชาย ห้อง 204)\n' +
        "ระบบจะจำไว้ให้ ครั้งต่อไปพิมพ์แค่อาการได้เลยครับ"
    );
    return;
  }

  // First-time user who DID include location in their first message -> save profile automatically
  let note = introNote;
  if (!hasSavedLocation && newLocation) {
    await upsertResidentProfile({
      lineUserId,
      displayName: newName || undefined,
      defaultLocation: newLocation,
    });
    note = `บันทึกที่พัก "${newLocation}" ไว้ให้แล้วครับ ครั้งหน้าพิมพ์แค่อาการได้เลย`;
  } else if (hasSavedLocation && newName && !resident.display_name) {
    await upsertResidentProfile({
      lineUserId,
      displayName: newName,
      defaultLocation: resident.default_location,
    });
  }

  // Safety fallback if Gemini left location blank for a known resident
  if (
    (!extracted.location || extracted.location === "ไม่ระบุตำแหน่ง") &&
    resident?.default_location
  ) {
    extracted.location = resident.default_location;
  }

  const draft = await createDraftRepair({
    lineGroupId,
    lineUserId,
    maskedText,
    extracted,
  });

  const messages = [];
  if (note) {
    messages.push({ type: "text", text: `💡 ${note}` });
  }
  messages.push(buildRepairDraftFlex(draft));

  await lineClient.replyMessage({
    replyToken,
    messages,
  });
}

async function handlePostback(event) {
  const params = new URLSearchParams(event.postback?.data || "");
  const action = params.get("action");
  const id = params.get("id");

  if (!id || !["confirm", "cancel"].includes(action)) {
    return;
  }

  if (action === "confirm") {
    const confirmed = await confirmRepair(id);
    if (!confirmed) {
      await replyText(event.replyToken, "รายการนี้ถูกยืนยันหรือยกเลิกไปแล้วครับ");
      return;
    }

    let dispatchInfo = { status: "ERROR", technician: null };
    try {
      dispatchInfo = await dispatchRepairToTechnician(confirmed.id, {
        getRepairById,
        findActiveTechnicianBySpecialty,
        updateRepairNotification,
        pushMessage: (req) => lineClient.pushMessage(req),
        buildAlertMessage: buildTechnicianAlertFlex,
      });
    } catch (err) {
      console.error("Dispatch error:", err);
    }

    await replyText(event.replyToken, buildConfirmedText(confirmed, dispatchInfo));
    return;
  }

  if (action === "cancel") {
    const cancelled = await cancelRepair(id);
    if (!cancelled) {
      await replyText(event.replyToken, "รายการนี้ถูกดำเนินการไปแล้วครับ");
      return;
    }
    await replyText(
      event.replyToken,
      `ยกเลิกคำร้อง ${cancelled.ticket_code} แล้ว สามารถพิมพ์แจ้งใหม่ได้เลยครับ`
    );
  }
}

app.listen(PORT, () => {
  console.log(`LINE repair demo listening on http://localhost:${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
});
