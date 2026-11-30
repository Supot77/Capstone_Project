# SCG Thung Song Housing Mockup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a complete, clickable, non-framework interactive mockup (`housing-mockup/`) for both SCG Thung Song Workforce Housing subsystems so the advisor and capstone team can demonstrate workflows and conduct client interviews via VS Code Live Server.

**Architecture:** Multi-View Single-Shell web app (`index.html` + Tailwind CDN + custom CSS + modular ES Modules + external JSON datasets in `data/`) sharing persistent state in `localStorage` (`scg_housing_mockup_v1`) with pure domain logic extracted into `domain.js` and `nlp-simulator.js` so core rules are verified with `node --test`.

**Tech Stack:** HTML5, Tailwind CSS (CDN), Vanilla CSS (`css/styles.css`), Vanilla JavaScript ES Modules (`js/*.js`), JSON (`data/*.json`), Node.js `node --test` for domain logic verification, Python `http.server` / Live Server for local static hosting.

**Spec:** [2026-11-24-housing-mockup-design.md](../../docs/superpowers/specs/2026-11-24-housing-mockup-design.md)

## Global Constraints

- Scope must match the 16-function, 41-point proposal (`Doc/Proposal-MK-extracted.txt`).
- Explicitly exclude out-of-scope features: no technician account/view, no photo/audio repair attachments, no multi-level approvals, no recurring problem cluster detection (AI/NLP), no rental/utility billing, no HR/SSO, no GIS/map editor. (A statistical repair-frequency Heatmap layer on the fixed SVG map is included under SW04.)
- All user-facing UI labels, buttons, statuses, and explanations must be clear, standard Thai suited for non-tech-savvy working adults (minimum 15px readable body text, min-height 42px buttons, clear verb labels, no AI jargon or icon-only primary navigation).
- Every page and interactive state must convey status by text/icon + color (never color alone) and explicitly label all numbers/results as mockup data (`ข้อมูลตัวอย่างเพื่อการสาธิต`).
- Role-based access control (Admin / Resident / Management & Oversight [`VIEWER`]) must enforce visibility and mutation limits strictly across views.

---

## File Structure

- `housing-mockup/index.html` — App Shell (skip link, role bar, left navigation sidebar, main workspace, modal/toast slots, `file://` warning banner).
- `housing-mockup/css/styles.css` — Thai font setup (`Noto Sans Thai`, `Sarabun`, system Thai fallbacks), corporate light tokens, button ergonomics, two-axis badges, SVG site plan styles, focus rings, reduced-motion guard.
- `housing-mockup/data/units.json` — Single houses (Zones A & B) and Dormitory Buildings (Dorm 1 Men, Dorm 2 Women, Floors 1–3) with SVG coordinates, capacities, distances to plant, adjacent unit graphs, and two-axis statuses.
- `housing-mockup/data/households.json` — Current residents, pending allocation requests (including an infeasible case), 4 lifestyle cluster profiles, and cluster compatibility matrix.
- `housing-mockup/data/quotas.json` — Departmental quotas (houses, dorm rooms, headcount) and origin-vs-current department transfer logs.
- `housing-mockup/data/repairs.json` — Initial repair requests (`HAZARDOUS`, `URGENT`, `NORMAL`), masked text, AI-extracted vs user-edited fields, and 4-status history.
- `housing-mockup/data/inspections.json` — Preventive checklists (including a `2026-01-31` monthly end-of-month edge-case item).
- `housing-mockup/data/emails.json` — Initial hazardous instant alerts and daily digest previews with idempotency keys.
- `housing-mockup/js/domain.js` — Pure, testable functions: RBAC permission checks, end-of-month clamping date math, inspection duplicate-close guard, repair sorting & status transition validation, capacity/overlap & single-transaction allocation checks, quota balance calculation, and idempotency key generation.
- `housing-mockup/js/nlp-simulator.js` — Pure Thai PII masking + 4-field natural-language extraction (`category`, `locationInUnit`, `urgency`, `summary`) with 4 realistic presets.
- `housing-mockup/js/store.js` — Loads JSON fixtures, persists state in `localStorage`, wraps `domain.js` mutations, handles race-condition demo simulation, and notifies subscribers.
- `housing-mockup/js/ui-helpers.js` — Safe DOM escaping, Thai date formatting, status badge renderers, accessible modal/drawer/toast controllers, role notice banner.
- `housing-mockup/js/hub.js` — Landing screen presenting System 1 and System 2 entry cards tailored to the active role.
- `housing-mockup/js/map-view.js` — Interactive Fixed SVG Site Map + filters + side detail panel (two-axis statuses, neighbors, maintenance log, allocation highlight).
- `housing-mockup/js/allocation-view.js` — Request queue, lifestyle group preview, 3-option recommendation comparison with natural-language explanations & fairness metrics, infeasible diagnosis view, and single-transaction confirm modal with concurrency conflict simulation.
- `housing-mockup/js/master-data-view.js` — Tabs for Unit Registry & Check-in/Check-out History, Departmental Quotas (origin vs current dept), and Lifestyle Compatibility Matrix.
- `housing-mockup/js/repair-submit-view.js` — Natural-language Thai repair form, 4 one-click sample chips, PII masking preview, 4-field editable confirmation card, Hazardous banner, and LLM outage fallback toggle.
- `housing-mockup/js/repair-manage-view.js` — Role-filtered repair queue (Hazardous sorted first), 4-status workflow (`รับเรื่อง` -> `กำลังดำเนินการ` -> `รอดำเนินการ` [requires reason] -> `เสร็จสิ้น`), audit log viewer.
- `housing-mockup/js/preventive-view.js` — Preventive checklist table, completion modal with live next-due preview (EOM rule), and live email alert/digest preview table.
- `housing-mockup/js/app.js` — Application bootstrap, role switcher, sidebar generator, route controller, reset demo trigger, and `file://` check.
- `housing-mockup/tests/core-logic.test.mjs` — Node test suite covering `domain.js` and `nlp-simulator.js`.
- `housing-mockup/README.md` — Thai setup & walkthrough guide for VS Code Live Server and client interview scenarios.

---

### Task 1: Mockup JSON Datasets (`housing-mockup/data/*.json`)

**Files:**
- Create: `housing-mockup/data/units.json`
- Create: `housing-mockup/data/households.json`
- Create: `housing-mockup/data/quotas.json`
- Create: `housing-mockup/data/repairs.json`
- Create: `housing-mockup/data/inspections.json`
- Create: `housing-mockup/data/emails.json`

**Interfaces:**
- Produces deterministic relational IDs shared across datasets:
  - Units: `A-101`..`A-104`, `B-101`..`B-104` (Single Houses), `D1-101`..`D1-302` (Men's Dorm), `D2-101`..`D2-302` (Women's Dorm).
  - Resident Demo Identity: `คุณสมชาย ใจดี` (`HH-010`, assigned to `D1-203`, `originDepartment: "PROD"`, `shift: "NIGHT"`).
  - Departments: `PROD` (ฝ่ายผลิต), `MAINT` (ฝ่ายซ่อมบำรุง), `QC` (ฝ่ายควบคุมคุณภาพ), `LOG` (ฝ่ายจัดส่งและคลังสินค้า).

- [ ] **Step 1: Create `units.json`, `households.json`, and `quotas.json`** with realistic SCG Thung Song capacities, adjacency pairs (`WALL_SHARED`, `FLOOR_ABOVE`, `FENCE_NEXT`, `ACROSS_STREET`), 4 lifestyle clusters (`C1` กะดึกพักผ่อนกลางวัน, `C2` ครอบครัวมีเด็กเล็ก, `C3` พนักงานโสดกะเช้า-สงบ, `C4` ผู้พักอาศัยมีสัตว์เลี้ยง), compatibility matrix, and 4 pending requests including one infeasible request (`REQ-04`: pet owner requesting when single-house pet-allowed quota is full).
- [ ] **Step 2: Create `repairs.json`, `inspections.json`, and `emails.json`** covering all 3 urgency levels (`HAZARDOUS`, `URGENT`, `NORMAL`), all 4 statuses (`RECEIVED`, `IN_PROGRESS`, `ON_HOLD`, `COMPLETED`), a `2026-01-31` monthly inspection edge-case (`INS-05`), and sample instant + daily summary emails.
- [ ] **Step 3: Validate JSON syntax and referential integrity via Python script**

Run:
```powershell
python -c "import json, glob; files = glob.glob('housing-mockup/data/*.json'); data = {f.split('\\')[-1]: json.load(open(f, encoding='utf-8')) for f in files}; print('Loaded:', list(data.keys()))"
```
Expected: All 6 JSON files parse cleanly without error.

---

### Task 2: Pure Domain Logic & Thai NLP Simulator (`domain.js`, `nlp-simulator.js`, and TDD Tests)

**Files:**
- Create: `housing-mockup/tests/core-logic.test.mjs`
- Create: `housing-mockup/js/domain.js`
- Create: `housing-mockup/js/nlp-simulator.js`

**Interfaces:**
- `canAccessView(role, viewId): boolean`
- `canMutate(role): boolean`
- `calculateNextDueDate(completedIsoDate, intervalMonths): string` (clamps Jan 31 + 1 month -> Feb 28/29)
- `isDuplicateInspectionCompletion(inspection, completedIsoDate): boolean`
- `sortRepairsByPriority(repairs): Array` (`HAZARDOUS` -> `URGENT` -> `NORMAL`, then newest first)
- `validateRepairTransition(nextStatus, holdReason): { ok: boolean, error?: string }`
- `maskThaiPii(rawText): { maskedText: string, maskedCount: number }`
- `extractRepairFields(rawText): { category, locationInUnit, urgency, summary, maskedText, maskedCount }`
- `validateAllocationTransaction({ unit, household, quotas, simulateConflict }): { ok: boolean, reason?: string }`
- `buildAllocationOptions({ request, units, households, quotas, clusters, compatibilityMatrix }): { feasible: boolean, options: Array, reasons: Array }`
- `buildIdempotencyKey(eventType, refId, isoDate): string`

- [ ] **Step 1: Write failing unit tests in `housing-mockup/tests/core-logic.test.mjs`** covering RBAC, EOM inspection dates (`2026-01-31` -> `2026-02-28`, `2024-01-31` -> `2024-02-29`), duplicate close guard, repair priority sorting + `ON_HOLD` reason validation, PII masking + hazardous detection (`ไฟแลบ`, `แก๊สรั่ว`), single-transaction race conflict rejection, and infeasible diagnosis.
- [ ] **Step 2: Run `node --test housing-mockup/tests/core-logic.test.mjs`** — verify it fails because `domain.js` and `nlp-simulator.js` do not exist yet.
- [ ] **Step 3: Implement `housing-mockup/js/domain.js` and `housing-mockup/js/nlp-simulator.js`** cleanly with zero external dependencies.
- [ ] **Step 4: Run `node --test housing-mockup/tests/core-logic.test.mjs`** — verify all assertions pass.

---

### Task 3: Store, UI Helpers, App Shell, and Styling (`store.js`, `ui-helpers.js`, `index.html`, `css/styles.css`, `app.js`, `hub.js`)

**Files:**
- Create: `housing-mockup/js/store.js`
- Create: `housing-mockup/js/ui-helpers.js`
- Create: `housing-mockup/js/hub.js`
- Create: `housing-mockup/js/app.js`
- Create: `housing-mockup/index.html`
- Create: `housing-mockup/css/styles.css`

**Interfaces:**
- `store` singleton exposing `init()`, `getState()`, `subscribe(fn)`, `setRole(role)`, `navigate(viewId, params)`, `confirmAllocation(requestId, unitId, simulateConflict)`, `submitRepair(payload)`, `updateRepairStatus(repairId, nextStatus, holdReason)`, `completeInspection(inspectionId, completedDate, note)`, `adjustInspectionDate(inspectionId, newDueDate, reason)`, `addCheckInOrOut(...)`, `resetDemo()`.
- UI Helpers exposing `formatThaiDate(iso)`, `escapeHtml(str)`, `renderTwoAxisBadges(unit)`, `openModal(...)`, `closeModal()`, `showToast(...)`.

- [ ] **Step 1: Implement `store.js` and `ui-helpers.js`** with `localStorage` persistence (`scg_housing_mockup_v1`), transaction locking, and automatic hazardous email trigger.
- [ ] **Step 2: Create `css/styles.css` and `index.html`** with accessible Thai typography, clean corporate light palette (`#F8FAFC` background, `#1E40AF` primary navy, `#B91C1C` SCG danger/brand accent), skip link, role switcher, left sidebar, demo reset button, and modal/toast containers.
- [ ] **Step 3: Implement `hub.js` and `app.js`** enforcing role-aware navigation and `file://` helpful error notice if opened without Live Server.
- [ ] **Step 4: Verify module syntax in Node and inspect `index.html` links** cleanly.

---

### Task 4: System 1 Views — Interactive Site Map, 3-Option Allocation & Fairness, Master Data & Quotas

**Files:**
- Create: `housing-mockup/js/map-view.js`
- Create: `housing-mockup/js/allocation-view.js`
- Create: `housing-mockup/js/master-data-view.js`

- [ ] **Step 1: Implement `map-view.js`** with 4 summary KPIs, zone/department/occupancy/repair filters, Fixed Interactive SVG Site Map (Single Houses Zone A & B + Dorm 1 & Dorm 2 stacked floors), two-axis visual badges (fill/border = occupancy, corner warning dot + icon = repair urgency), clickable unit drawer showing capacity, resident shift, adjacent units + compatibility explanation, repair log, and highlight support from allocation options.
- [ ] **Step 2: Implement `allocation-view.js`** with pending request queue, lifestyle group summary card, 3-option comparison cards (Compatibility-First / Minimal Relocation / Commute & Quota Balance), natural-language XAI explanations, department/shift fairness disparity card, infeasible diagnosis explanation for `REQ-04`, "ดูตำแหน่งบนแผนผัง" jump button, and single-transaction confirmation modal with simulated concurrency conflict checkbox.
- [ ] **Step 3: Implement `master-data-view.js`** with 3 tabs: (1) ทะเบียนที่พักและประวัติเข้าอยู่-ย้ายออก (plus check-in modal checking capacity & overlap), (2) โควตาตามแผนก (showing houses/rooms/headcount and origin vs current department transfer records), (3) เกณฑ์กลุ่มรูปแบบการพักอาศัย (4 clusters & compatibility matrix table). Respect Management / Oversight (`role === 'VIEWER'`) privacy restriction (hiding personal resident names/details).

---

### Task 5: System 2 Views — Natural-Language Repair Request, 4-Status Queue, Preventive Checklist & Emails

**Files:**
- Create: `housing-mockup/js/repair-submit-view.js`
- Create: `housing-mockup/js/repair-manage-view.js`
- Create: `housing-mockup/js/preventive-view.js`
- Create: `housing-mockup/README.md`

- [ ] **Step 1: Implement `repair-submit-view.js`** with unit selector (locked to `D1-203` for Resident, selectable for Admin), 4 one-click Thai sample buttons, natural-language textarea, "ส่งข้อความให้ระบบช่วยถอดข้อมูล" flow showing masked text + 4 editable fields + Hazardous emergency alert banner, "จำลองกรณีระบบช่วยถอดข้อความขัดข้อง" switch revealing direct manual form, and "ยืนยันส่งคำร้อง" saving both `aiOriginal` and `userFinal` + creating instant hazardous email when applicable.
- [ ] **Step 2: Implement `repair-manage-view.js`** with role filtering (Resident sees own unit only; Admin sees all sorted Hazardous first), 4-status progression controls (`รับเรื่อง` → `กำลังดำเนินการ` → `รอดำเนินการ` [mandatory reason] → `เสร็จสิ้น`), and timestamped audit trail.
- [ ] **Step 3: Implement `preventive-view.js`** with monthly checklist table, "บันทึกผลตรวจรอบนี้" modal showing live EOM next-due preview and duplicate-close protection, manual date adjustment with reason, and live email preview/log panel (instant hazardous alert + daily summary digest with idempotency keys).
- [ ] **Step 4: Write `housing-mockup/README.md`** in natural Thai explaining Live Server launch steps and the 5-minute client walkthrough script.

---

### Task 6: Comprehensive Verification (Unit Tests + Live HTTP Server + End-to-End UI Check)

**Files:**
- Modify (only if defects found during verification)

- [ ] **Step 1: Run full `node --test housing-mockup/tests/core-logic.test.mjs`** and verify 100% pass.
- [ ] **Step 2: Start local Python static server** serving `housing-mockup/` and run automated browser / DOM / HTTP verification across every JSON file, view render, RBAC role switch, allocation transaction, NLP extraction, fallback switch, repair status transition, EOM inspection math, and demo reset.
- [ ] **Step 3: Perform visual & Thai language QA** confirming no overlapping text, readable sizing, clear standard Thai button labels, and zero out-of-scope features.
