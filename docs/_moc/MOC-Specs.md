---
title: MOC - สเปกออกแบบและแอปต้นแบบ (Specs & Apps)
type: moc
category: specs
updated: 2026-12-19
tags:
  - moc
  - specs
  - apps
---

# 🛠️ MOC: สเปกออกแบบและแอปต้นแบบ (Specs & Apps)

กลับไปที่ [AGENTS.md](../../AGENTS.md) · [README.md](../../README.md) · [00-Home](../../00-Home.md)

> [!TIP] ประหยัด Token สำหรับ AI
> แตะโค้ดไหนให้อ่านเฉพาะ `README.md` ของแอปนั้นกับไฟล์หลักที่ลิงก์ไว้ด้านล่าง ไม่ต้องอ่าน `docs/specs/2026-11-24-*` (เวอร์ชัน Vanilla เก่า) เว้นแต่ต้องการเทียบประวัติ

---

## 1. แอปต้นแบบและเครื่องมือทีม — เรียงใหม่ → เก่า (`apps/`)

### 1.1 [`2026-12-18`] บอทแจ้งซ่อมผ่าน LINE (`apps/line-repair-demo/` — `ACTIVE`)
- **คู่มือและตั้งค่า Supabase/Env:** [apps/line-repair-demo/README.md](../../apps/line-repair-demo/README.md) · [.env.example](../../apps/line-repair-demo/.env.example) · [schema.sql](../../apps/line-repair-demo/supabase/schema.sql)
- **โมดูลหลัก (`src/`):** [server.js](../../apps/line-repair-demo/src/server.js) · [gemini.js](../../apps/line-repair-demo/src/gemini.js) (default `gemini-3.5-flash-lite`) · [db.js](../../apps/line-repair-demo/src/db.js) · [intent.js](../../apps/line-repair-demo/src/intent.js) · [pii.js](../../apps/line-repair-demo/src/pii.js) · [flex.js](../../apps/line-repair-demo/src/flex.js)
- **Offline tests:** [demo.test.js](../../apps/line-repair-demo/tests/demo.test.js) (`npm test`)

### 1.2 [`2026-11-30`] เว็บต้นแบบระบบบริหารจัดการที่พัก (`apps/housing-mockup/` — `ACTIVE`)
- **คู่มือรันและทดสอบ:** [apps/housing-mockup/README.md](../../apps/housing-mockup/README.md)
- **Entry & Router:** [App.tsx](../../apps/housing-mockup/src/App.tsx) · [HousingContext.tsx](../../apps/housing-mockup/src/context/HousingContext.tsx)
- **Domain Rules & Simulators:** [housingRules.ts](../../apps/housing-mockup/src/domain/housingRules.ts) · [nlpSimulator.ts](../../apps/housing-mockup/src/domain/nlpSimulator.ts) · [repairAnalytics.ts](../../apps/housing-mockup/src/domain/repairAnalytics.ts) · [types.ts](../../apps/housing-mockup/src/domain/types.ts)
- **หน้าจอหลัก:** [LoginPage](../../apps/housing-mockup/src/pages/LoginPage.tsx) · [OverviewPage](../../apps/housing-mockup/src/pages/OverviewPage.tsx) · [AllocationPage](../../apps/housing-mockup/src/pages/AllocationPage.tsx) · [MapPage](../../apps/housing-mockup/src/pages/MapPage.tsx) · [RepairQueuePage](../../apps/housing-mockup/src/pages/RepairQueuePage.tsx) · [RepairSubmitPage](../../apps/housing-mockup/src/pages/RepairSubmitPage.tsx) · [PreventivePage](../../apps/housing-mockup/src/pages/PreventivePage.tsx)

> [!NOTE] ขอบเขตข้อมูลใน Mockup
> ข้อมูลทั้งหมดใน `apps/housing-mockup/public/data/*.json` เป็นข้อมูลสังเคราะห์สำหรับสาธิตและสัมภาษณ์ลูกค้า ไม่ใช่ข้อมูลจริงของโรงงาน

### 1.3 [`2026-11-27`] ต้นแบบเดิม Vanilla HTML/JS (`apps/housing-mockup-vanilla-baseline/` — `LOCAL-ONLY / LEGACY`)
- สำรองไว้ในเครื่องก่อนย้ายมา React/Vite (ถูกกันใน `.gitignore` เพื่อไม่ให้รก repo) — ไม่ใช่ frontend หลัก

### 1.4 [`2026-11-23`] ศูนย์กลางทีมโครงงาน (`apps/capstone-team-hub/`)
- Google Apps Script สำหรับจัดการลิงก์ งาน และไฟล์แนบของทีม: [Code.gs](../../apps/capstone-team-hub/Code.gs) · [Index.html](../../apps/capstone-team-hub/Index.html)

---

## 2. Design Specifications & Implementation Plans — เรียงใหม่ → เก่า (`docs/specs/`)

| วันที่ | สถานะ | เอกสาร |
| :---: | :---: | :--- |
| `2026-11-29` | **`ACTIVE`** | React + Vite + TypeScript + White-Red SCG Theme: [Design Spec](../specs/2026-11-29-scg-react-housing-design.md) · [Implementation Plan](../specs/2026-11-29-scg-react-housing-plan.md) |
| `2026-11-24` | `LEGACY` | Vanilla HTML/CSS/JS Baseline: [Design Spec](../specs/2026-11-24-housing-mockup-design.md) · [Implementation Plan](../specs/2026-11-24-housing-mockup.md) |

---

## 🔗 เชื่อมโยงหมวดที่เกี่ยวข้อง

- [MOC - ความต้องการระบบ (Requirements)](MOC-Requirements.md)
- [MOC - บันทึกประชุมและแผนภาพ (Meetings)](MOC-Meetings.md)
- [MOC - คู่มือเรียนรู้และสไลด์ (Handbook)](MOC-Handbook.md)
