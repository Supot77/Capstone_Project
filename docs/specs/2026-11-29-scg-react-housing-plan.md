# Implementation Plan: SCG Thung Song Workforce Housing Portal (React + Vite + TypeScript + Tailwind CSS)

**Spec Reference:** `docs/specs/2026-11-29-scg-react-housing-design.md`  
**Target Directory:** `D:\THE LAST PROJECT\apps\housing-mockup`  
**Safe Baseline Backup:** `D:\THE LAST PROJECT\apps\housing-mockup-vanilla-baseline`

## Tasks

1. **Baseline Backup & Project Scaffold**
   - Copy current vanilla `apps/housing-mockup` to `apps/housing-mockup-vanilla-baseline`.
   - Move `data/*.json` into `public/data/*.json` and copy verified official SCG SVG logo to `public/assets/scg-logo.svg` + `public/assets/scg-mark.svg`.
   - Create `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, and `src/index.css` (SCG White-Red tokens, WCAG AA contrast, 44px touch targets, print & reduced-motion rules).
   - Run `npm install`.

2. **Typed Domain Core & Unit Tests (Vitest)**
   - Port pure rules into `src/domain/types.ts`, `src/domain/housingRules.ts`, `src/domain/nlpSimulator.ts`, `src/domain/formatters.ts`.
   - Add demo auth credential verification (`authenticateAccount`) + RBAC portal guards alongside all 9 original domain tests in `src/domain/housingRules.test.ts`.
   - Verify `npm test` passes 100%.

3. **Shared Context, Reusable UI Kit & 3 Distinct Layouts**
   - Implement `src/context/HousingContext.tsx` (`localStorage` persistence for both housing data and active auth session, cross-view mutations, toast queue, and confirmation dialogs).
   - Build reusable components: `ScgLogo`, `AccountMenu` (discreet 1-click role switcher + reset + logout), `GlobalSearch`, `NotificationBell`, `StatusBadges`, `AccessibleModal`, `ToastBanner`, `RepairStepper`.
   - Build 3 distinct role layouts: `ResidentLayout` (clean horizontal self-service portal), `AdminLayout` (White + SCG Red left-sidebar ops console), `ExecutiveLayout` (read-only reporting portal with PDPA masking & print support).

4. **Authentication & Core Portal Landing Pages**
   - `LoginPage` (`#/login`): SCG White-Red split login screen with Employee ID + Password (show/hide toggle, paste-safe, inline validation) + 1-click quick presentation sign-in cards.
   - `OverviewPage` (`#/admin`): clickable KPI cards, safety-distinct hazardous alert bar, pending allocation & repair queues, separated House vs. Dorm quota progress bars.
   - `ResidentHomePage` (`#/resident` & `#/resident/housing`): employee personal unit card (`D1-203`), repair status KPIs, emergency security info.
   - `ExecutiveSummaryPage` (`#/executive`): management KPIs, read-only department quota utilization, masked repair summary, print action.

5. **Operational & Maintenance Feature Pages**
   - `MapPage` (shared by Admin with mutation controls & Executive read-only): interactive fixed SVG/3D map with SCG-cohesive status palette + Repair-Frequency Heatmap layer (period/category filter, unit repair count summary) + List view toggle + floor focus zoom + neighbor panel + Major Repair confirmation modal.
   - `AllocationPage`: 3-option comparison, dynamic shift fairness calculation, quota-full warning pills, infeasible constraint diagnostics, race-conflict simulation modal.
   - `RegistryPage` (Admin 3 tabs / Executive read-only): Quotas & Origin/Current transfer modal, Unit registry with Thai IME-safe search + Check-in (gender policy validated) / Check-out / History modal, Lifestyle clusters & compatibility matrix.
   - `RepairSubmitPage`: 2-step Thai natural-language extraction + PII masking preview + 4 editable fields + real-time synced `#hazard-alert-box` + manual outage fallback + unsaved clear confirmation.
   - `RepairQueuePage`: priority-sorted queue, 3-step linear stepper + conditional `ON_HOLD` amber branch, Thai IME-safe search, category filter, 4-status update modal with mandatory hold reason.
   - `PreventivePage`: monthly EOM checklist with live next-due preview, duplicate completion guard, due-date adjustment modal with reason, live email log previews.
   - Wire `src/App.tsx` with `HashRouter` + strict role route guards.

6. **Verification & Visual QA**
   - Run `npm test` (Vitest) and `npm run build` (TypeScript + Vite offline bundle).
   - Launch Vite preview / built `dist/` server and run automated Headless Chrome CDP verification across Login, Resident, Admin, Executive portals on `1440×900` and `375×812`.
   - Visually inspect captured screenshots via `read_file` to verify SCG White-Red balance, official logo clarity, zero contrast/44px/overflow defects, and update `apps/housing-mockup/README.md`.
