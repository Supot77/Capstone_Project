import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });
import express from "express";
import { messagingApi, middleware } from "@line/bot-sdk";
import { maskPII } from "./pii.js";
import { extractRepairFields } from "./gemini.js";
import { createDraftRepair, confirmRepair, cancelRepair } from "./db.js";
import { buildRepairDraftFlex, buildConfirmedText } from "./flex.js";

const PORT = Number(process.env.PORT || 3000);
const TRIGGER_PREFIXES = ["#แจ้งซ่อม", "แจ้งซ่อม"];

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
      return res.status(500).json({ error: "LINE credentials not configured in .env" });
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

function extractRepairCommand(text) {
  const trimmed = (text || "").trim();
  for (const prefix of TRIGGER_PREFIXES) {
    if (trimmed.startsWith(prefix)) {
      return trimmed.slice(prefix.length).trim();
    }
  }
  return null;
}

async function replyText(replyToken, text) {
  await lineClient.replyMessage({
    replyToken,
    messages: [{ type: "text", text }],
  });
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
  const bodyAfterPrefix = extractRepairCommand(event.message.text);
  if (bodyAfterPrefix === null) {
    // Ignore normal chat messages inside LINE groups
    return;
  }

  if (!bodyAfterPrefix) {
    await replyText(
      event.replyToken,
      "กรุณาพิมพ์รายละเอียดอาการและตำแหน่งต่อท้าย เช่น:\n#แจ้งซ่อม บ้าน 15/2 ก๊อกน้ำซึม"
    );
    return;
  }

  const maskedText = maskPII(bodyAfterPrefix);
  const lineUserId = event.source?.userId || "unknown";
  const lineGroupId = event.source?.groupId || event.source?.roomId || null;

  let extracted;
  try {
    extracted = await extractRepairFields(maskedText);
  } catch (err) {
    console.error("Gemini extraction failed:", err);
    await replyText(
      event.replyToken,
      "⚠️ ระบบวิเคราะห์ข้อความชั่วคราวขัดข้อง กรุณาส่งข้อมูลใหม่ในรูปแบบ:\n#แจ้งซ่อม [ตำแหน่ง] [อาการ] [ความเร่งด่วน]"
    );
    return;
  }

  const draft = await createDraftRepair({
    lineGroupId,
    lineUserId,
    maskedText,
    extracted,
  });

  await lineClient.replyMessage({
    replyToken: event.replyToken,
    messages: [buildRepairDraftFlex(draft)],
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
    await replyText(event.replyToken, buildConfirmedText(confirmed));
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
      `ยกเลิกคำร้อง ${cancelled.ticket_code} แล้ว สามารถพิมพ์ #แจ้งซ่อม ใหม่ได้เลยครับ`
    );
  }
}

app.listen(PORT, () => {
  console.log(`LINE repair demo listening on http://localhost:${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
});
