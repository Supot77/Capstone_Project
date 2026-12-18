const EXPLICIT_REPAIR_PREFIX = "#แจ้งซ่อม";
const PROFILE_UPDATE_PREFIXES = ["เปลี่ยนที่พัก", "แก้ที่พัก", "ตั้งที่พัก"];
const PROFILE_CHECK_COMMANDS = ["ข้อมูลฉัน", "ที่พักฉัน", "เช็คข้อมูล"];

export function parseCommand(text) {
  const trimmed = (text || "").trim();
  if (!trimmed) return { kind: "empty", body: "" };

  if (trimmed.startsWith(EXPLICIT_REPAIR_PREFIX)) {
    const body = trimmed
      .slice(EXPLICIT_REPAIR_PREFIX.length)
      .replace(/^[:：\s]+/, "")
      .trim();
    return { kind: "explicit_repair", body };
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
