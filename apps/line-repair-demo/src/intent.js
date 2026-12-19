const EXPLICIT_REPAIR_PREFIX = "#แจ้งซ่อม";
const TECH_LINK_PREFIXES = ["#ผูกช่าง", "#เปลี่ยนช่าง", "#สวมบทช่าง"];
const TECH_UNLINK_COMMANDS = ["#ปลดช่าง", "#ยกเลิกช่าง"];
const TECH_LIST_COMMANDS = ["รายชื่อช่าง", "ช่างทั้งหมด", "เช็คช่าง", "เช็กช่าง"];
const PROFILE_UPDATE_PREFIXES = ["เปลี่ยนที่พัก", "แก้ที่พัก", "ตั้งที่พัก"];
const PROFILE_CHECK_COMMANDS = ["ข้อมูลฉัน", "ที่พักฉัน", "เช็คข้อมูล"];

function stripPrefixBody(text, prefix) {
  return text
    .slice(prefix.length)
    .replace(/^[:：\s]+/, "")
    .trim();
}

export function parseCommand(text) {
  const trimmed = (text || "").trim();
  if (!trimmed) return { kind: "empty", body: "" };

  if (trimmed.startsWith(EXPLICIT_REPAIR_PREFIX)) {
    return { kind: "explicit_repair", body: stripPrefixBody(trimmed, EXPLICIT_REPAIR_PREFIX) };
  }

  for (const prefix of TECH_LINK_PREFIXES) {
    if (trimmed.startsWith(prefix)) {
      return { kind: "link_technician", body: stripPrefixBody(trimmed, prefix) };
    }
  }

  if (TECH_UNLINK_COMMANDS.includes(trimmed)) {
    return { kind: "unlink_technician", body: "" };
  }

  if (TECH_LIST_COMMANDS.includes(trimmed)) {
    return { kind: "list_technicians", body: "" };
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

export function isRepairTrigger(text) {
  const { kind } = parseCommand(text);
  return kind === "explicit_repair";
}
