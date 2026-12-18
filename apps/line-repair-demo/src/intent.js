const EXPLICIT_REPAIR_PREFIXES = ["#แจ้งซ่อม", "แจ้งซ่อม"];
const PROFILE_UPDATE_PREFIXES = ["เปลี่ยนที่พัก", "แก้ที่พัก", "ตั้งที่พัก"];
const PROFILE_CHECK_COMMANDS = ["ข้อมูลฉัน", "ที่พักฉัน", "เช็คข้อมูล"];

const REPAIR_KEYWORDS = [
  "ซ่อม", "เสีย", "พัง", "รั่ว", "ซึม", "ตัน", "แตก", "ร้าว", "ดับ",
  "ช็อต", "ไหม้", "เหม็น", "หยด", "หลุด", "หลวม", "ฝืด", "ค้าง",
  "ไม่เย็น", "ไม่ติด", "ไม่ไหล", "ไฟตก", "ไฟดูด", "น้ำท่วม", "เปรี๊ยะ",
  "แอร์", "ก๊อก", "ท่อ", "ส้วม", "ชักโครก", "อ่างล้าง", "ปลั๊ก",
  "สวิตช์", "เบรกเกอร์", "คัทเอาท์", "หลอดไฟ", "ประตู", "ลูกบิด", "กลอน",
  "หน้าต่าง", "มุ้งลวด", "หลังคา", "ฝ้า", "เพดาน", "ปั๊มน้ำ",
  "เครื่องทำน้ำอุ่น", "พัดลม", "แก๊ส", "ปลวก"
];

export function parseCommand(text) {
  const trimmed = (text || "").trim();
  if (!trimmed) return { kind: "empty", body: "" };

  for (const prefix of EXPLICIT_REPAIR_PREFIXES) {
    if (trimmed.startsWith(prefix)) {
      return { kind: "explicit_repair", body: trimmed.slice(prefix.length).trim() };
    }
  }

  for (const prefix of PROFILE_UPDATE_PREFIXES) {
    if (trimmed.startsWith(prefix)) {
      return { kind: "update_location", body: trimmed.slice(prefix.length).trim() };
    }
  }

  if (PROFILE_CHECK_COMMANDS.includes(trimmed)) {
    return { kind: "check_profile", body: "" };
  }

  return { kind: "natural", body: trimmed };
}

export function shouldInspectGroupMessage(text) {
  const { kind, body } = parseCommand(text);
  if (kind !== "natural") return true;
  if (!body || body.length < 4) return false;
  return REPAIR_KEYWORDS.some((kw) => body.includes(kw));
}
