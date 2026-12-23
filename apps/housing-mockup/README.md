# SCG Thung Song Workforce Housing Management Portal (Mockup)

Interactive React + Vite + TypeScript + Tailwind CSS v4 frontend prototype for the **SCG Thung Song Workforce Housing Allocation & Maintenance Management** capstone project (aligned with the 16-function / 41-point scope in `docs/proposal/Proposal-MK-extracted.txt`).

## Visual Identity & Portal Architecture
- **SCG White & Red Corporate Theme:** Crisp off-white canvas (`#F6F7F9`), pure white cards/navigation (`#FFFFFF`), official SCG SVG logo (`public/assets/scg-logo.svg`, `#ED1C24` on white surfaces), accessible SCG interactive red (`#C8102E`, WCAG AA > 5.6:1), Charcoal (`#1E293B`), and visually distinct Orange-Crimson safety alerts for `HAZARDOUS` repairs.
- **3 Completely Separated Portals + Authentic SCG Login Gate (`#/login`):**
  1. **Housing Admin Portal (`#/admin/*`):** Persistent white sidebar, global search, notification bell, interactive 3D real-site housing map (`src/domain/siteLayout.ts` + calibrated Google Maps satellite overlay `public/assets/scg-thungsong-housing-sat.jpg` with live compass, dynamic scale bar, opacity/layer toggles, 2D SVG & list toggles), 3-option explainable allocation solver + race-conflict transaction check, unit/quota registry, Thai NLP repair submission & 4-status workflow, monthly EOM preventive checklist, and live automated email logs.
  2. **Employee Self-Service Portal (`#/resident/*`):** Clean horizontal top-bar portal scoped strictly to the employee's room (`D1-203`) with Thai NLP repair submission, real-time hazard alerts, and personal ticket tracking (zero neighbor or admin clutter).
  3. **HR Head Portal (`#/hr-head/*`, `SCG-TS-0015` — คุณสมศรี วัฒนกุล):** Dedicated approver role separated from the read-only Executive persona. Displays the 8-step pre-move-in workflow with live approval controls strictly for **Steps 3 (Special Model)**, **4 (Room Selection from AI)**, and **6 (JR Budget > X THB)**, plus 3D map Step-4 drawer and read-only overview context.
  4. **Executive Portal (`#/executive/*`, `SCG-TS-0012` — คุณวิชัย สุขสม):** Read-only oversight portal (zero approve/edit buttons) with unmasked resident details. Lands directly on the full-screen upgraded 3D Village Digital Twin (`#/executive`), with 1-click navigation to the **8-Step Pre-Move-In Workflow tracker (`#/executive/workflow`)**, standalone 4-tab Executive Summary (`#/executive/summary`), Registry (`#/executive/quotas`), and Maintenance reports (`#/executive/maintenance`).
- **Fast Demo Switching:** Click the top-right user profile menu (`AccountMenu`) in any portal to switch roles in 1 click, reset sample data, or sign out back to `#/login`.

## Demo Login Accounts
| Role | Portal Path | Employee ID | Password | User |
| :--- | :--- | :--- | :--- | :--- |
| เจ้าหน้าที่ผู้ดูแลบ้านพัก (Admin) | `#/admin` | `SCG-TS-0101` | `scg2026` | คุณสุภาพร นาคพันธ์ |
| พนักงานผู้พักอาศัย (Resident) | `#/resident` | `SCG-TS-1255` | `scg2026` | นายสมชาย ใจดี (ห้อง D1-203) |
| หัวหน้า HR / ผู้อนุมัติในระบบ (HR Head) | `#/hr-head` | `SCG-TS-0015` | `scg2026` | คุณสมศรี วัฒนกุล |
| ผู้บริหาร / ดูภาพรวมอย่างเดียว (Executive) | `#/executive` | `SCG-TS-0012` | `scg2026` | คุณวิชัย สุขสม |

## Scripts
```powershell
# Install dependencies
npm install

# Run local development server (http://localhost:5173)
npm run dev

# Run Vitest domain unit tests
npm test

# Type-check & build offline-ready production bundle (dist/)
npm run build

# Preview production build
npm run preview
```

## Notes
- The original pre-migration Vanilla HTML/JS prototype is preserved untouched at `apps/housing-mockup-vanilla-baseline/`.
- All data in `public/data/*.json` are synthetic demonstration fixtures persisted in browser `localStorage` (`scg_housing_portal_data_v2`).
