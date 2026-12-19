---
title: MOC - บันทึกประชุม หลักฐาน และแผนภาพ (Meetings & Evidence)
type: moc
category: meetings
updated: 2026-12-19
tags:
  - moc
  - meetings
  - evidence
  - diagrams
---

# 🎙️ MOC: บันทึกประชุม หลักฐาน และแผนภาพ (Meetings, Evidence & Diagrams)

กลับไปที่ [AGENTS.md](../../AGENTS.md) · [README.md](../../README.md) · [00-Home](../../00-Home.md)

> [!TIP] ประหยัด Token สำหรับ AI
> บทถอดเสียง ASR มีขนาดใหญ่ (74–77 KB/ไฟล์) และ Blueprint ER/Class/Sequence ยาว 88 KB — ให้ค้นหาตามหัวข้อหรืออ่านสรุปใน [MOC-Requirements](MOC-Requirements.md) ก่อนเปิดทั้งไฟล์

---

## 1. แผนภาพระบบและ Workflow — เรียงใหม่ → เก่า (`docs/diagrams/`)

| วันที่ | แผนภาพ / คู่มือ |
| :---: | :--- |
| `2026-12-18` | **คู่มือใช้ draw.io Fusion:** [drawio-fusion-guide.md](../diagrams/drawio-fusion-guide.md) · [drawio-fusion SKILL](../../.agents/skills/drawio-fusion/SKILL.md) |
| `2026-12-16` | **Blueprint ครบทั้งระบบ (ER 30 ตาราง + Domain/System Class + Sequence F1–F4):** [2026-12-16-system-er-class-sequence-blueprint.md](../diagrams/2026-12-16-system-er-class-sequence-blueprint.md) (88 KB) |
| `2026-12-08` | **ชุดตรวจอาจารย์ (`advisor-review-2026-12-08/`):** [system-flow-diagrams.html](../diagrams/advisor-review-2026-12-08/system-flow-diagrams.html) · [แผนผังระบบจัดการที่พักอาศัย.pdf](../diagrams/advisor-review-2026-12-08/%E0%B9%81%E0%B8%9C%E0%B8%99%E0%B8%9C%E0%B8%B1%E0%B8%87%E0%B8%A3%E0%B8%B0%E0%B8%9A%E0%B8%9A%E0%B8%88%E0%B8%B1%E0%B8%94%E0%B8%81%E0%B8%B2%E0%B8%A3%E0%B8%97%E0%B8%B5%E0%B9%88%E0%B8%9E%E0%B8%B1%E0%B8%81%E0%B8%AD%E0%B8%B2%E0%B8%A8%E0%B8%B1%E0%B8%A2.pdf) · [เปรียบเทียบรูปแบบ 4 แบบ (HTML)](../diagrams/advisor-review-2026-12-08/diagram-styles-comparison.html) ([PDF](../diagrams/advisor-review-2026-12-08/diagram-styles-comparison.pdf) · [PNG](../diagrams/advisor-review-2026-12-08/diagram-styles-comparison.png)) |
| `2026-12-01` | **Workflow จากประชุม 2026-12-01:** [2026-12-01-housing-workflow.png](../diagrams/2026-12-01-housing-workflow.png) (อัปเดตไฟล์ `2026-12-04`) |
| `2026-10-17` | **ชุด 6 แผนภาพรวม:** [workforce-housing-six-diagrams.drawio](../diagrams/workforce-housing-six-diagrams.drawio) · [attached-diagrams/README.md](../diagrams/attached-diagrams/README.md) |
| `2026-10-14` | **สถาปัตยกรรมระบบ:** [PNG](../diagrams/workforce-housing-architecture.png) · [SVG](../diagrams/workforce-housing-architecture.svg) · [draw.io](../diagrams/workforce-housing-architecture.drawio) |
| `2026-10-14` | **Activity Diagram — จัดสรรที่พัก:** [PNG](../diagrams/housing-allocation-activity.png) · [SVG](../diagrams/housing-allocation-activity.svg) · [draw.io](../diagrams/housing-allocation-activity.drawio) |
| `2026-10-14` | **Activity Diagram — แจ้งซ่อมด้วย LLM:** [PNG](../diagrams/maintenance-llm-activity.png) · [SVG](../diagrams/maintenance-llm-activity.svg) · [draw.io](../diagrams/maintenance-llm-activity.drawio) |

---

## 2. หลักฐานการประชุมและคำแนะนำอาจารย์ — เรียงใหม่ → เก่า

| วันที่ | เอกสาร / หลักฐาน |
| :---: | :--- |
| `2026-12-18` | **บันทึกโน้ตสั้นตอนประชุม (`2026-12-01`):** [รายละเอียดที่จด.txt](../evidence/2026-12-01-project-requirements/%E0%B8%A3%E0%B8%B2%E0%B8%A2%E0%B8%A5%E0%B8%B0%E0%B9%80%E0%B8%AD%E0%B8%B5%E0%B8%A2%E0%B8%94%E0%B8%97%E0%B8%B5%E0%B9%88%E0%B8%88%E0%B8%94.txt) |
| `2026-12-01` | **การประชุมเก็บความต้องการรอบที่ 1 (40 นาทีแรก):** [ดัชนีหลักฐานและข้อจำกัด ASR (`docs/evidence/README.md`)](../evidence/README.md) · [บทถอดเสียง MD](../evidence/2026-12-01-project-requirements/Project%20Requirements%20_1-20261201_130223-Meeting%20Recording.first40m.md) · สรุปที่เชื่อมโยง: [minutes](../requirements/2026-12-01-meeting-minutes-and-requirements-summary.md) / [diff](../requirements/2026-12-01-meeting-requirements-diff-and-confirmations.md) *(ไฟล์วิดีโอ/เสียงดิบเก็บเฉพาะเครื่องใน `recordings/new-meeting/`)* |
| `2026-11-26` | **สรุปคำแนะนำอาจารย์ฉบับแรก (`docs/feedback/`):** [บทถอดเสียงฉบับเรียบเรียง](../feedback/%E0%B8%81%E0%B8%B2%E0%B8%A3%E0%B8%9E%E0%B8%B1%E0%B8%92%E0%B8%99%E0%B8%B2%E0%B8%A3%E0%B8%B0%E0%B8%9A%E0%B8%9A%E0%B8%9A%E0%B8%A3%E0%B8%B4%E0%B8%AB%E0%B8%B2%E0%B8%A3%E0%B8%88%E0%B8%B1%E0%B8%94%E0%B8%81%E0%B8%B2%E0%B8%A3%E0%B9%81%E0%B8%A5%E0%B8%B0%E0%B9%81%E0%B8%88%E0%B9%89%E0%B8%87%E0%B8%8B%E0%B9%88%E0%B8%AD%E0%B8%A1%E0%B8%9A%E0%B9%89%E0%B8%B2%E0%B8%99%E0%B8%9E%E0%B8%B1%E0%B8%81.cleaned.md) · [DOCX สรุปคำแนะนำ](../feedback/%E0%B8%AA%E0%B8%A3%E0%B8%B8%E0%B8%9B%E0%B8%84%E0%B8%B3%E0%B9%81%E0%B8%99%E0%B8%B0%E0%B8%99%E0%B8%B3%E0%B8%81%E0%B8%B2%E0%B8%A3%E0%B9%81%E0%B8%81%E0%B9%89%E0%B9%84%E0%B8%82%E0%B8%89%E0%B8%9A%E0%B8%B1%E0%B8%9A%E0%B9%81%E0%B8%A3%E0%B8%81_%E0%B8%A3%E0%B8%B0%E0%B8%9A%E0%B8%9A%E0%B8%9A%E0%B8%A3%E0%B8%B4%E0%B8%AB%E0%B8%B2%E0%B8%A3%E0%B8%88%E0%B8%B1%E0%B8%94%E0%B8%81%E0%B8%B2%E0%B8%A3%E0%B9%81%E0%B8%A5%E0%B8%B0%E0%B9%81%E0%B8%88%E0%B9%89%E0%B8%87%E0%B8%8B%E0%B9%88%E0%B8%AD%E0%B8%A1%E0%B8%9A%E0%B9%89%E0%B8%B2%E0%B8%99%E0%B8%9E%E0%B8%B1%E0%B8%81.docx) |
| เดิม | **ดัชนีไฟล์เสียงและบทถอดเสียง (`recordings/`):** [recordings/README.md](../../recordings/README.md) · [บทถอดเสียงตรวจรอบแรก](../../recordings/advisor-review/%E0%B8%81%E0%B8%B2%E0%B8%A3%E0%B8%9E%E0%B8%B1%E0%B8%92%E0%B8%99%E0%B8%B2%E0%B8%A3%E0%B8%B0%E0%B8%9A%E0%B8%9A%E0%B8%9A%E0%B8%A3%E0%B8%B4%E0%B8%AB%E0%B8%B2%E0%B8%A3%E0%B8%88%E0%B8%B1%E0%B8%94%E0%B8%81%E0%B8%B2%E0%B8%A3%E0%B9%81%E0%B8%A5%E0%B8%B0%E0%B9%81%E0%B8%88%E0%B9%89%E0%B8%87%E0%B8%8B%E0%B9%88%E0%B8%AD%E0%B8%A1%E0%B8%9A%E0%B9%89%E0%B8%B2%E0%B8%99%E0%B8%9E%E0%B8%B1%E0%B8%81.md) · [บทถอดเสียง HR เดิม](../../recordings/hr-meeting/audio1017483693.transcript.large-v3-turbo.md) |

---

## 🔗 เชื่อมโยงหมวดที่เกี่ยวข้อง

- [MOC - ความต้องการระบบ (Requirements)](MOC-Requirements.md)
- [MOC - ข้อเสนอโครงการ (Proposal)](MOC-Proposal.md)
- [MOC - สเปกและต้นแบบ (Specs & Apps)](MOC-Specs.md)
