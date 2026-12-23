import { GoogleGenAI } from "@google/genai";

const REPAIR_SCHEMA = {
  type: "object",
  properties: {
    is_repair_report: {
      type: "boolean",
      description: "true ถ้าข้อความเป็นการแจ้งปัญหา แจ้งซ่อม อุปกรณ์ชำรุด หรือขอความช่วยเหลือเรื่องที่พัก; false ถ้าเป็นคุยเล่น/ทักทาย/ไม่เกี่ยวกับการแจ้งซ่อม",
    },
    category: {
      type: "string",
      enum: ["ไฟฟ้า", "ประปา", "ระบบเครือข่าย", "โครงสร้าง", "แอร์", "อื่นๆ"],
      description: "หมวดหมู่ของงานซ่อมบำรุง",
    },
    location: {
      type: "string",
      description: "ตำแหน่งที่เกิดเหตุ (ใช้ตำแหน่งที่ระบุในข้อความ หรือใช้ตำแหน่งประจำของผู้แจ้งหากในข้อความไม่ได้ระบุ ถ้าไม่มีทั้งคู่ให้ใส่ 'ไม่ระบุตำแหน่ง')",
    },
    extracted_new_location: {
      type: "string",
      description: "ตำแหน่งบ้านเลขที่/หอพัก/ห้อง ที่ผู้แจ้งพิมพ์ระบุมาในข้อความนี้โดยตรง (ใส่ '' ถ้าไม่ได้ระบุในข้อความนี้)",
    },
    extracted_display_name: {
      type: "string",
      description: "ชื่อหรือชื่อเล่นของผู้แจ้งหากแนะนำตัวไว้ในข้อความ (ใส่ '' ถ้าไม่มี)",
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
  required: [
    "is_repair_report",
    "category",
    "location",
    "extracted_new_location",
    "extracted_display_name",
    "urgency",
    "summary",
    "is_dangerous",
  ],
};

const ONBOARDING_SCHEMA = {
  type: "object",
  properties: {
    has_location: {
      type: "boolean",
      description: "true ถ้าผู้แจ้งให้ข้อมูลบ้านเลขที่ หอพัก หรือหมายเลขห้องมาด้วย",
    },
    default_location: {
      type: "string",
      description: "บ้านเลขที่ หอพัก หรือห้องที่สกัดได้ เช่น 'บ้าน 15/2' หรือ 'หอพักชาย ห้อง 204' (ใส่ '' ถ้าไม่มี)",
    },
    display_name: {
      type: "string",
      description: "ชื่อหรือชื่อเล่นของผู้แจ้งถ้ามีระบุ (ใส่ '' ถ้าไม่มี)",
    },
    wants_to_cancel: {
      type: "boolean",
      description: "true ถ้าผู้แจ้งพิมพ์ยกเลิกหรือไม่ต้องการแจ้งซ่อมแล้ว",
    },
  },
  required: ["has_location", "default_location", "display_name", "wants_to_cancel"],
};

const SYSTEM_INSTRUCTION = [
  "คุณคือผู้ช่วยอัจฉริยะรับแจ้งซ่อมสำหรับที่พักอาศัยพนักงาน SCG ทุ่งสง",
  "ผู้พักอาศัยจะพิมพ์ภาษาไทยธรรมชาติแบบคนทั่วไป เช่น 'แอร์ห้องไม่เย็นเลย' หรือ 'ก๊อกน้ำรั่วอีกแล้ว'",
  "หน้าที่ของคุณ:",
  "1) ตัดสินว่าข้อความนี้เป็นการแจ้งซ่อม/แจ้งปัญหาที่พักหรือไม่ (is_repair_report)",
  "   - ตอบ is_repair_report = false ทันที หากเป็นคำทักทาย (เช่น สวัสดี หวัดดี), คุยเล่น/ตลก/สแปม (เช่น กินข้าวยัง 555 ทดสอบ asdf), คำถามทั่วไป/เรื่องอื่นที่ไม่เกี่ยวกับการซ่อมแซมที่พัก (เช่น อากาศวันนี้ ขอสูตรอาหาร ช่วยเขียนโค้ด ถามเรื่องเงินเดือน/ลางาน/นัดประชุม), หรือข้อความที่ไม่มีปัญหา/อาการชำรุดใดๆ",
  "   - ตอบ is_repair_report = true เฉพาะเมื่อมีการแจ้งปัญหา อาการชำรุด เสียหาย หรือขอซ่อมบำรุงที่พักอาศัย/สิ่งอำนวยความสะดวก/ระบบเครือข่าย (แม้จะสั้นหรือยังไม่ระบุห้อง เช่น 'ไฟฟ้ารั่วครับ' 'แอร์ไม่เย็น' 'เน็ตหลุด')",
  "2) สกัดข้อมูล 4 ช่อง (category, location, urgency, summary) และ is_dangerous",
  "3) หากผู้แจ้งไม่ได้ระบุตำแหน่งในข้อความ แต่ระบบแนบ 'ที่พักประจำของผู้แจ้ง' มาให้ ให้ใช้ที่พักประจำนั้นใส่ใน location (และตั้ง extracted_new_location = '')",
  "4) หากในข้อความระบุตำแหน่งใหม่ชัดเจน (เช่น บ้าน 18/1 หรือ ห้องประชุม) ให้ใช้ตำแหน่งใหม่ใน location และใส่ตำแหน่งนั้นใน extracted_new_location ด้วย",
  "5) หมวดหมู่ระบบเครือข่าย ('ระบบเครือข่าย'): Wi-Fi หลุด, เน็ตล่ม, อินเทอร์เน็ตช้า/ใช้งานไม่ได้, สาย LAN ขาด, เราเตอร์/Access Point มีปัญหา",
  "6) เกณฑ์เคสอันตราย (is_dangerous = true, urgency = 'อันตรายเร่งด่วน'): ไฟฟ้าช็อต ไฟรั่ว ประกายไฟ กลิ่นไหม้ แก๊สรั่ว น้ำรั่วโดนปลั๊ก/ตู้ไฟ หรือโครงสร้างแตกร้าวรุนแรง",
].join("\n");

const ONBOARDING_INSTRUCTION = [
  "คุณกำลังช่วยเก็บข้อมูลที่พักประจำของพนักงาน SCG ทุ่งสง ที่เพิ่งแจ้งซ่อมครั้งแรก",
  "จงสกัด 'บ้านเลขที่/หอพัก/ห้อง' (default_location) และ 'ชื่อ' (display_name ถ้ามี) จากข้อความที่พนักงานตอบกลับมา",
  "ถ้าพนักงานพิมพ์ยกเลิก ให้ตั้ง wants_to_cancel = true",
].join("\n");

const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const DEPRECATED_MODEL_RE = /^gemini-(1\.5|2\.0|2\.5)-/i;

export function resolveModel(configuredModel = process.env.GEMINI_MODEL) {
  const normalized = (configuredModel || "").trim().toLowerCase().replace(/\s+/g, "-");
  if (!normalized || DEPRECATED_MODEL_RE.test(normalized)) {
    return DEFAULT_MODEL;
  }
  return normalized;
}

let cachedClient = null;
function getClient() {
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    throw new Error("Missing GEMINI_API_KEY");
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({ apiKey });
  }
  return cachedClient;
}

/**
 * Extract repair fields + intent from natural Thai text, optionally using known resident context.
 */
export async function extractRepairFields(maskedText, residentContext = null) {
  const ai = getClient();
  const model = resolveModel();

  const contextLines = [];
  if (residentContext?.display_name) {
    contextLines.push(`ชื่อผู้แจ้งที่ระบบจำไว้: ${residentContext.display_name}`);
  }
  if (residentContext?.default_location) {
    contextLines.push(`ที่พักประจำของผู้แจ้ง: ${residentContext.default_location}`);
  }

  const promptInput =
    contextLines.length > 0
      ? `[ข้อมูลผู้แจ้ง]\n${contextLines.join("\n")}\n\n[ข้อความแจ้งซ่อม]\n${maskedText}`
      : maskedText;

  const interaction = await ai.interactions.create({
    model,
    system_instruction: SYSTEM_INSTRUCTION,
    input: promptInput,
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

/**
 * Extract resident house/dorm location & name from a first-time user's reply.
 */
export async function extractResidentOnboarding(maskedText) {
  const ai = getClient();
  const model = resolveModel();

  const interaction = await ai.interactions.create({
    model,
    system_instruction: ONBOARDING_INSTRUCTION,
    input: maskedText,
    store: false,
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: ONBOARDING_SCHEMA,
    },
  });

  if (!interaction.output_text) {
    throw new Error("Empty output_text from Gemini onboarding");
  }

  return JSON.parse(interaction.output_text);
}
