/**
 * Build LINE Flex Message bubbles for draft review (4 extracted fields)
 * and confirmed repair tickets.
 */

export function buildRepairDraftFlex(record) {
  const isDanger = Boolean(record.is_dangerous);
  const headerBg = isDanger ? "#DC2626" : "#06C755";
  const headerTitle = isDanger
    ? "⚠️ พบเคสอันตราย — โปรดตรวจสอบ"
    : "🛠️ ตรวจสอบใบแจ้งซ่อม (ร่าง)";

  return {
    type: "flex",
    altText: `${headerTitle}: ${record.summary}`,
    contents: {
      type: "bubble",
      size: "mega",
      header: {
        type: "box",
        layout: "vertical",
        backgroundColor: headerBg,
        paddingAll: "16px",
        contents: [
          {
            type: "text",
            text: headerTitle,
            color: "#FFFFFF",
            weight: "bold",
            size: "md",
            wrap: true,
          },
          {
            type: "text",
            text: `รหัสอ้างอิง: ${record.ticket_code}`,
            color: "#F8FAFC",
            size: "xs",
            margin: "xs",
          },
        ],
      },
      body: {
        type: "box",
        layout: "vertical",
        spacing: "sm",
        paddingAll: "16px",
        contents: [
          buildFieldRow("ประเภท", record.category),
          buildFieldRow("ตำแหน่ง", record.location),
          buildFieldRow(
            "ความเร่งด่วน",
            record.urgency,
            isDanger ? "#DC2626" : "#0F172A"
          ),
          buildFieldRow("สรุปอาการ", record.summary),
          { type: "separator", margin: "md" },
          {
            type: "text",
            text: `ข้อความที่ตัด PII แล้ว:\n${record.masked_text}`,
            size: "xs",
            color: "#64748B",
            wrap: true,
            margin: "md",
          },
        ],
      },
      footer: {
        type: "box",
        layout: "horizontal",
        spacing: "sm",
        paddingAll: "12px",
        contents: [
          {
            type: "button",
            style: "primary",
            color: isDanger ? "#DC2626" : "#06C755",
            action: {
              type: "postback",
              label: "ยืนยันส่งซ่อม",
              data: `action=confirm&id=${record.id}`,
              displayText: `ยืนยันส่งซ่อม ${record.ticket_code}`,
            },
          },
          {
            type: "button",
            style: "secondary",
            action: {
              type: "postback",
              label: "ยกเลิก",
              data: `action=cancel&id=${record.id}`,
              displayText: `ยกเลิก ${record.ticket_code}`,
            },
          },
        ],
      },
    },
  };
}

function getTechnicianAlertTheme(record) {
  if (record.is_dangerous || record.urgency === "อันตรายเร่งด่วน") {
    return {
      headerBg: "#DC2626",
      titleColor: "#FFFFFF",
      subtitleColor: "#FEF2F2",
      valueColor: "#DC2626",
      headerTitle: "🚨 แจ้งเตือนงานซ่อมด่วน (อันตราย)",
    };
  }
  if (record.urgency === "ด่วน") {
    return {
      headerBg: "#EAB308",
      titleColor: "#0F172A",
      subtitleColor: "#1E293B",
      valueColor: "#B45309",
      headerTitle: "⚠️ มีงานซ่อมด่วนมอบหมายให้คุณ",
    };
  }
  return {
    headerBg: "#16A34A",
    titleColor: "#FFFFFF",
    subtitleColor: "#F0FDF4",
    valueColor: "#15803D",
    headerTitle: "🧰 มีงานซ่อมใหม่มอบหมายให้คุณ",
  };
}

export function buildTechnicianAlertFlex(record, technician) {
  const theme = getTechnicianAlertTheme(record);
  const confirmedText = record.confirmed_at
    ? new Date(record.confirmed_at).toLocaleString("th-TH", {
        timeZone: "Asia/Bangkok",
        dateStyle: "short",
        timeStyle: "short",
      })
    : "-";
  const rawAlt = `${theme.headerTitle} [${record.ticket_code}] ${record.location}: ${record.summary}`;
  const altText = rawAlt.length > 380 ? `${rawAlt.slice(0, 377)}...` : rawAlt;

  return {
    type: "flex",
    altText,
    contents: {
      type: "bubble",
      size: "mega",
      header: {
        type: "box",
        layout: "vertical",
        backgroundColor: theme.headerBg,
        paddingAll: "16px",
        contents: [
          {
            type: "text",
            text: theme.headerTitle,
            color: theme.titleColor,
            weight: "bold",
            size: "lg",
            wrap: true,
          },
          {
            type: "text",
            text: `รหัส: ${record.ticket_code}`,
            color: theme.subtitleColor,
            size: "xs",
            margin: "xs",
            wrap: true,
          },
        ],
      },
      body: {
        type: "box",
        layout: "vertical",
        spacing: "sm",
        paddingAll: "16px",
        contents: [
          buildFieldRow("ตำแหน่ง", record.location, "#0F172A", {
            labelSize: "md",
            valueSize: "lg",
            labelFlex: 3,
            valueFlex: 5,
          }),
          buildFieldRow("สรุปอาการ", record.summary, "#0F172A", {
            labelSize: "md",
            valueSize: "lg",
            labelFlex: 3,
            valueFlex: 5,
          }),
          buildFieldRow("ความเร่งด่วน", record.urgency, theme.valueColor, {
            labelSize: "md",
            valueSize: "lg",
            labelFlex: 3,
            valueFlex: 5,
          }),
          { type: "separator", margin: "md" },
          buildFieldRow("ผู้รับผิดชอบ", `${technician.name} (${technician.specialty})`, "#0F172A", {
            labelFlex: 3,
            valueFlex: 5,
          }),
          buildFieldRow("ประเภท", record.category, "#0F172A", {
            labelFlex: 3,
            valueFlex: 5,
          }),
          buildFieldRow("ยืนยันเมื่อ", confirmedText, "#0F172A", {
            labelFlex: 3,
            valueFlex: 5,
          }),
          { type: "separator", margin: "md" },
          {
            type: "text",
            text: `ข้อความที่ตัด PII แล้ว:\n${record.masked_text}`,
            size: "xs",
            color: "#64748B",
            wrap: true,
            margin: "md",
          },
        ],
      },
      footer: {
        type: "box",
        layout: "vertical",
        paddingAll: "12px",
        contents: [
          {
            type: "text",
            text: "ข้อมูลดึงจากฐานข้อมูล repairs (สถานะ: OPEN)",
            size: "xs",
            color: "#64748B",
            align: "center",
            wrap: true,
          },
        ],
      },
    },
  };
}

export function buildConfirmedText(record, dispatchInfo = null) {
  const badge = record.is_dangerous ? "🚨 [เคสอันตรายเร่งด่วน]" : "✅ [บันทึกสำเร็จ]";
  let text =
    `${badge}\n` +
    `เลขที่ใบแจ้งซ่อม: ${record.ticket_code}\n` +
    `ประเภท: ${record.category}\n` +
    `ตำแหน่ง: ${record.location}\n` +
    `อาการ: ${record.summary}\n` +
    `สถานะ: OPEN (เข้าคิวผู้ดูแลระบบแล้ว)`;

  if (!dispatchInfo) return text;

  const tech = dispatchInfo.technician;
  switch (dispatchInfo.status) {
    case "SENT":
      text += `\nการจ่ายงาน: แจ้งเตือน ${tech.name} (${tech.specialty}) ทางแชทส่วนตัวแล้ว ✅`;
      break;
    case "PENDING":
      text += `\nการจ่ายงาน: มอบหมาย ${tech.name} (${tech.specialty}) แล้ว แต่ยังไม่ได้ผูก LINE ช่าง (สถานะ: PENDING)`;
      break;
    case "FAILED":
      text += `\nการจ่ายงาน: มอบหมาย ${tech.name} (${tech.specialty}) แล้ว แต่ส่งแจ้งเตือนไม่สำเร็จ (สถานะ: FAILED — ตรวจสอบการเพิ่มเพื่อน/โควตา LINE OA)`;
      break;
    case "UNASSIGNED":
      text += `\nการจ่ายงาน: ยังไม่มีช่างประจำหมวด "${record.category}" (สถานะ: UNASSIGNED — รอผู้ดูแลระบบตรวจสอบ)`;
      break;
    default:
      text += `\nการจ่ายงาน: ระบบส่งแจ้งเตือนช่างขัดข้องชั่วคราว กรุณาตรวจสอบคิวผู้ดูแลระบบ`;
      break;
  }

  return text;
}

export function buildTechnicianListText(technicians, callerLineUserId = null) {
  if (!technicians?.length) {
    return "ยังไม่มีรายชื่อช่างในระบบครับ";
  }

  const lines = technicians.map((t) => {
    let bindLabel = "ยังไม่ผูก LINE";
    if (t.line_user_id) {
      bindLabel = callerLineUserId && t.line_user_id === callerLineUserId ? "ผูกแล้ว (คุณ)" : "ผูกแล้ว";
    }
    const activeSuffix = t.is_active ? "" : " [ปิดรับงาน]";
    return `• ${t.name} (${t.specialty}) — ${bindLabel}${activeSuffix}`;
  });

  return (
    "🧰 รายชื่อช่างในระบบ:\n" +
    lines.join("\n") +
    "\n\nสลับบทบาททดสอบ: #ผูกช่าง <ชื่อช่าง>\nปลดบทบาท: #ปลดช่าง"
  );
}

function buildFieldRow(
  label,
  value,
  valueColor = "#0F172A",
  { size = "sm", labelSize = size, valueSize = size, labelFlex = 2, valueFlex = 5 } = {}
) {
  return {
    type: "box",
    layout: "baseline",
    spacing: "sm",
    contents: [
      {
        type: "text",
        text: label,
        color: "#64748B",
        size: labelSize,
        flex: labelFlex,
      },
      {
        type: "text",
        text: String(value || "-"),
        color: valueColor,
        weight: "bold",
        size: valueSize,
        flex: valueFlex,
        wrap: true,
      },
    ],
  };
}
