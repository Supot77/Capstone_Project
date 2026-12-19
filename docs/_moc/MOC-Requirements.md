---
title: MOC - ความต้องการระบบและรายการรอยืนยัน (Requirements)
type: moc
category: requirements
updated: 2026-12-19
tags:
  - moc
  - requirements
---

# 📋 MOC: ความต้องการระบบและรายการรอยืนยัน (Requirements)

กลับไปที่ [AGENTS.md](../../AGENTS.md) · [README.md](../../README.md) · [00-Home](../../00-Home.md)

> [!TIP] ประหยัด Token สำหรับ AI
> เริ่มจากไฟล์ `.md` ด้านล่าง (`diff-and-confirmations` 57 KB / `meeting-minutes` 63 KB) แทนการอ่านบทถอดเสียง ASR ดิบ (74–77 KB) หรือไฟล์ `.docx`/`.pdf`

> [!NOTE] สถานะข้อมูลจากการประชุม 2026-12-01
> ความต้องการ `REQ-01` ถึง `REQ-14` และรายการตัดออก (`OUT-01`, `OUT-02`) จากการประชุมรอบที่ 1 เป็น **ข้อมูลนำเข้าจากผู้มีส่วนได้ส่วนเสีย** ที่ต้องยืนยันร่วมกับอาจารย์ที่ปรึกษาและฝั่ง SCG ก่อนปรับข้อเสนอโครงการอย่างเป็นทางการ

---

## 1. เอกสารสรุปจากการประชุมรอบที่ 1 — เรียงใหม่ → เก่า

| วันที่แก้ไข | เอกสาร |
| :---: | :--- |
| `2026-12-07` / `2026-12-01` | **วิเคราะห์ความแตกต่างเทียบข้อเสนอเดิมและรายการรอยืนยัน:** [Markdown](../requirements/2026-12-01-meeting-requirements-diff-and-confirmations.md) · [PDF (`2026-12-07`)](../requirements/%E0%B8%A7%E0%B8%B4%E0%B9%80%E0%B8%84%E0%B8%A3%E0%B8%B2%E0%B8%B0%E0%B8%AB%E0%B9%8C%E0%B8%84%E0%B8%A7%E0%B8%B2%E0%B8%A1%E0%B9%81%E0%B8%95%E0%B8%81%E0%B8%95%E0%B9%88%E0%B8%B2%E0%B8%87%E0%B9%81%E0%B8%A5%E0%B8%B0%E0%B8%A3%E0%B8%B2%E0%B8%A2%E0%B8%81%E0%B8%B2%E0%B8%A3%E0%B8%A3%E0%B8%AD%E0%B8%A2%E0%B8%B7%E0%B8%99%E0%B8%A2%E0%B8%B1%E0%B8%99_%E0%B9%80%E0%B8%97%E0%B8%B5%E0%B8%A2%E0%B8%9A%E0%B8%82%E0%B9%89%E0%B8%AD%E0%B9%80%E0%B8%AA%E0%B8%99%E0%B8%AD%E0%B9%82%E0%B8%84%E0%B8%A3%E0%B8%87%E0%B8%81%E0%B8%B2%E0%B8%A3_SCG%E0%B8%97%E0%B8%B8%E0%B9%88%E0%B8%87%E0%B8%AA%E0%B8%87_2026-12-01.pdf) · [DOCX](../requirements/%E0%B8%A7%E0%B8%B4%E0%B9%80%E0%B8%84%E0%B8%A3%E0%B8%B2%E0%B8%B0%E0%B8%AB%E0%B9%8C%E0%B8%84%E0%B8%A7%E0%B8%B2%E0%B8%A1%E0%B9%81%E0%B8%95%E0%B8%81%E0%B8%95%E0%B9%88%E0%B8%B2%E0%B8%87%E0%B9%81%E0%B8%A5%E0%B8%B0%E0%B8%A3%E0%B8%B2%E0%B8%A2%E0%B8%81%E0%B8%B2%E0%B8%A3%E0%B8%A3%E0%B8%AD%E0%B8%A2%E0%B8%B7%E0%B8%99%E0%B8%A2%E0%B8%B1%E0%B8%99_%E0%B9%80%E0%B8%97%E0%B8%B5%E0%B8%A2%E0%B8%9A%E0%B8%82%E0%B9%89%E0%B8%AD%E0%B9%80%E0%B8%AA%E0%B8%99%E0%B8%AD%E0%B9%82%E0%B8%84%E0%B8%A3%E0%B8%87%E0%B8%81%E0%B8%B2%E0%B8%A3_SCG%E0%B8%97%E0%B8%B8%E0%B9%88%E0%B8%87%E0%B8%AA%E0%B8%87_2026-12-01.docx) |
| `2026-12-05` | **รายงานการประชุมและสรุปความต้องการ (`1.1–3.6`):** [Markdown](../requirements/2026-12-01-meeting-minutes-and-requirements-summary.md) · [DOCX](../requirements/%E0%B8%A3%E0%B8%B2%E0%B8%A2%E0%B8%87%E0%B8%B2%E0%B8%99%E0%B8%81%E0%B8%B2%E0%B8%A3%E0%B8%9B%E0%B8%A3%E0%B8%B0%E0%B8%8A%E0%B8%B8%E0%B8%A1%E0%B9%81%E0%B8%A5%E0%B8%B0%E0%B8%AA%E0%B8%A3%E0%B8%B8%E0%B8%9B%E0%B8%84%E0%B8%A7%E0%B8%B2%E0%B8%A1%E0%B8%95%E0%B9%89%E0%B8%AD%E0%B8%87%E0%B8%81%E0%B8%B2%E0%B8%A3_%E0%B8%A3%E0%B8%B0%E0%B8%9A%E0%B8%9A%E0%B8%9A%E0%B9%89%E0%B8%B2%E0%B8%99%E0%B8%9E%E0%B8%B1%E0%B8%81_SCG%E0%B8%97%E0%B8%B8%E0%B9%88%E0%B8%87%E0%B8%AA%E0%B8%87_2026-12-01.docx) |
| `2026-12-05` | **เอกสารสรุปความต้องการสำหรับผู้บริหาร/ฝั่ง SCG:** [requirements-summary.pdf](../requirements/requirements-summary.pdf) |

---

## 2. การวิเคราะห์ช่องโหว่ คำถามสัมภาษณ์ และบทบาทผู้ใช้ — เรียงใหม่ → เก่า

| วันที่แก้ไข | เอกสาร |
| :---: | :--- |
| `2026-11-30` | **วิเคราะห์ช่องโหว่และชุดคำถามสัมภาษณ์ลูกค้า (Gap Analysis):** [client-interview-gap-analysis.md](../requirements/client-interview-gap-analysis.md) · [DOCX ฉบับรวม](../requirements/%E0%B8%A3%E0%B8%A7%E0%B8%A1%E0%B8%A7%E0%B8%B4%E0%B9%80%E0%B8%84%E0%B8%A3%E0%B8%B2%E0%B8%B0%E0%B8%AB%E0%B9%8C%E0%B8%8A%E0%B9%88%E0%B8%AD%E0%B8%87%E0%B9%82%E0%B8%AB%E0%B8%A7%E0%B9%88%E0%B9%81%E0%B8%A5%E0%B8%B0%E0%B8%8A%E0%B8%B8%E0%B8%94%E0%B8%84%E0%B8%B3%E0%B8%96%E0%B8%B2%E0%B8%A1%E0%B8%AA%E0%B8%B1%E0%B8%A1%E0%B8%A0%E0%B8%B2%E0%B8%A9%E0%B8%93%E0%B9%8C%E0%B8%A5%E0%B8%B9%E0%B8%81%E0%B8%84%E0%B9%89%E0%B8%B2_SCG%E0%B8%97%E0%B8%B8%E0%B9%88%E0%B8%87%E0%B8%AA%E0%B8%87.docx) |
| `2026-11-30` | **สรุปกลุ่มผู้ใช้และฟังก์ชันการทำงาน (4 กลุ่ม):** [PDF](../requirements/%E0%B8%AA%E0%B8%A3%E0%B8%B8%E0%B8%9B%E0%B8%81%E0%B8%A5%E0%B8%B8%E0%B9%88%E0%B8%A1%E0%B8%9C%E0%B8%B9%E0%B9%89%E0%B9%83%E0%B8%8A%E0%B9%89%E0%B9%81%E0%B8%A5%E0%B8%B0%E0%B8%9F%E0%B8%B1%E0%B8%87%E0%B8%81%E0%B9%8C%E0%B8%8A%E0%B8%B1%E0%B8%99%E0%B8%81%E0%B8%B2%E0%B8%A3%E0%B8%97%E0%B8%B3%E0%B8%87%E0%B8%B2%E0%B8%99_%E0%B8%A3%E0%B8%B0%E0%B8%9A%E0%B8%9A%E0%B8%9A%E0%B8%A3%E0%B8%B4%E0%B8%AB%E0%B8%B2%E0%B8%A3%E0%B8%88%E0%B8%B1%E0%B8%94%E0%B8%81%E0%B8%B2%E0%B8%A3%E0%B8%97%E0%B8%B5%E0%B9%88%E0%B8%9E%E0%B8%B1%E0%B8%81%E0%B8%AD%E0%B8%B2%E0%B8%A8%E0%B8%B1%E0%B8%A2_SCG%E0%B8%97%E0%B8%B8%E0%B9%88%E0%B8%87%E0%B8%AA%E0%B8%87.pdf) · [DOCX](../requirements/%E0%B8%AA%E0%B8%A3%E0%B8%B8%E0%B8%9B%E0%B8%81%E0%B8%A5%E0%B8%B8%E0%B9%88%E0%B8%A1%E0%B8%9C%E0%B8%B9%E0%B9%89%E0%B9%83%E0%B8%8A%E0%B9%89%E0%B9%81%E0%B8%A5%E0%B8%B0%E0%B8%9F%E0%B8%B1%E0%B8%87%E0%B8%81%E0%B9%8C%E0%B8%8A%E0%B8%B1%E0%B8%99%E0%B8%81%E0%B8%B2%E0%B8%A3%E0%B8%97%E0%B8%B3%E0%B8%87%E0%B8%B2%E0%B8%99_%E0%B8%A3%E0%B8%B0%E0%B8%9A%E0%B8%9A%E0%B8%9A%E0%B8%A3%E0%B8%B4%E0%B8%AB%E0%B8%B2%E0%B8%A3%E0%B8%88%E0%B8%B1%E0%B8%94%E0%B8%81%E0%B8%B2%E0%B8%A3%E0%B8%97%E0%B8%B5%E0%B9%88%E0%B8%9E%E0%B8%B1%E0%B8%81%E0%B8%AD%E0%B8%B2%E0%B8%A8%E0%B8%B1%E0%B8%A2_SCG%E0%B8%97%E0%B8%B8%E0%B9%88%E0%B8%87%E0%B8%AA%E0%B8%87.docx) |
| `2026-11-29` | **เทมเพลตสัมภาษณ์แบบ Storyboard:** [storyboard-interview-template.html](../requirements/storyboard-interview-template.html) |
| `2026-11-27` | **เทมเพลตรายละเอียดโครงงานส่งพี่ธีร์:** [TXT](../requirements/%E0%B9%80%E0%B8%97%E0%B8%A1%E0%B9%80%E0%B8%9E%E0%B8%A5%E0%B8%95%E0%B8%A3%E0%B8%B2%E0%B8%A2%E0%B8%A5%E0%B8%B0%E0%B9%80%E0%B8%AD%E0%B8%B5%E0%B8%A2%E0%B8%94%E0%B9%82%E0%B8%84%E0%B8%A3%E0%B8%87%E0%B8%87%E0%B8%B2%E0%B8%99%E0%B8%AA%E0%B9%88%E0%B8%87%E0%B8%9E%E0%B8%B5%E0%B9%88%E0%B8%98%E0%B8%B5%E0%B8%A3%E0%B9%8C.txt) |
| `2026-11-25` | **คำถามกลุ่มจัดการบ้านพัก (ฉบับแรก):** [PDF](../requirements/%E0%B8%84%E0%B8%B3%E0%B8%96%E0%B8%B2%E0%B8%A1%E0%B8%81%E0%B8%A5%E0%B8%B8%E0%B9%88%E0%B8%A1%E0%B8%88%E0%B8%B1%E0%B8%94%E0%B8%81%E0%B8%B2%E0%B8%A3%E0%B8%9A%E0%B9%89%E0%B8%B2%E0%B8%99%E0%B8%9E%E0%B8%B1%E0%B8%81.pdf) |

---

## 🔗 เชื่อมโยงหมวดที่เกี่ยวข้อง

- [MOC - ข้อเสนอโครงการ (Proposal)](MOC-Proposal.md)
- [MOC - บันทึกประชุมและหลักฐาน (Meetings)](MOC-Meetings.md)
- [MOC - สเปกและต้นแบบ (Specs & Apps)](MOC-Specs.md)
