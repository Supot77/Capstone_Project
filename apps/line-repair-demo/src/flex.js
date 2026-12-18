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

export function buildConfirmedText(record) {
  const badge = record.is_dangerous ? "🚨 [เคสอันตรายเร่งด่วน]" : "✅ [บันทึกสำเร็จ]";
  return (
    `${badge}\n` +
    `เลขที่ใบแจ้งซ่อม: ${record.ticket_code}\n` +
    `ประเภท: ${record.category}\n` +
    `ตำแหน่ง: ${record.location}\n` +
    `อาการ: ${record.summary}\n` +
    `สถานะ: OPEN (เข้าคิวผู้ดูแลระบบแล้ว)`
  );
}

function buildFieldRow(label, value, valueColor = "#0F172A") {
  return {
    type: "box",
    layout: "baseline",
    spacing: "sm",
    contents: [
      {
        type: "text",
        text: label,
        color: "#64748B",
        size: "sm",
        flex: 2,
      },
      {
        type: "text",
        text: String(value || "-"),
        color: valueColor,
        weight: "bold",
        size: "sm",
        flex: 5,
        wrap: true,
      },
    ],
  };
}
