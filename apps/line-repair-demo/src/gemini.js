import { GoogleGenAI } from "@google/genai";

const REPAIR_SCHEMA = {
  type: "object",
  properties: {
    category: {
      type: "string",
      enum: ["ไฟฟ้า", "ประปา", "โครงสร้าง", "แอร์", "อื่นๆ"],
      description: "หมวดหมู่ของงานซ่อมบำรุง",
    },
    location: {
      type: "string",
      description: "บ้านเลขที่ หอพัก ชั้น หรือห้องที่เกิดเหตุ (ถ้าไม่ระบุให้ใส่ 'ไม่ระบุตำแหน่ง')",
    },
    urgency: {
      type: "string",
      enum: ["ปกติ", "ด่วน", "อันตรายเร่งด่วน"],
      description: "ระดับความเร่งด่วนของอาการ",
    },
    summary: {
      type: "string",
      description: "สรุปอาการเสียสั้น กระชับ เข้าใจง่าย เป็นภาษาไทย",
    },
    is_dangerous: {
      type: "boolean",
      description: "true เมื่อเกี่ยวกับไฟฟ้าช็อต ประกายไฟ กลิ่นไหม้ แก๊สรั่ว น้ำรั่วใกล้อุปกรณ์ไฟฟ้า หรือโครงสร้างเสี่ยงถล่ม",
    },
  },
  required: ["category", "location", "urgency", "summary", "is_dangerous"],
};

const SYSTEM_INSTRUCTION = [
  "คุณคือผู้ช่วยสกัดข้อมูลใบแจ้งซ่อมสำหรับที่พักอาศัยพนักงาน SCG ทุ่งสง",
  "จงสกัดข้อมูลจากข้อความภาษาไทยที่ไม่เป็นทางการให้ออกมาเป็น JSON ตามสคีมาที่กำหนดเท่านั้น",
  "เกณฑ์เคสอันตราย (is_dangerous = true, urgency = 'อันตรายเร่งด่วน'): ไฟฟ้าช็อต ไฟรั่ว ประกายไฟ กลิ่นไหม้ แก๊สรั่ว น้ำรั่วโดนปลั๊ก/ตู้ไฟ หรือโครงสร้างแตกร้าวรุนแรง",
  "ห้ามแต่งเติมข้อมูลตำแหน่งที่ไม่มีในข้อความ ถ้าไม่พบตำแหน่งให้ใส่ 'ไม่ระบุตำแหน่ง'",
].join("\n");

let cachedClient = null;
function getClient() {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("Missing GEMINI_API_KEY");
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  }
  return cachedClient;
}

/**
 * Extract 4 structured repair fields + danger flag from masked Thai text.
 * Returns null on failure so the webhook can reply with a manual fallback prompt.
 */
export async function extractRepairFields(maskedText) {
  const ai = getClient();
  const model = process.env.GEMINI_MODEL || "gemini-4-hydrogen";

  const interaction = await ai.interactions.create({
    model,
    system_instruction: SYSTEM_INSTRUCTION,
    input: maskedText,
    store: false,
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: REPAIR_SCHEMA,
    },
  });

  if (!interaction.output_text) {
    throw new Error("Empty output_text from Gemini");
  }

  return JSON.parse(interaction.output_text);
}
