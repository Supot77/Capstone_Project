# AGENTS.md — AI Agent Onboarding & Project Rules

This file is the portable entry point for any AI coding assistant (Codex, Antigravity, Claude Code, Cursor, Gemini CLI, etc.) working in this repository on **any teammate's machine**. All paths below are **relative to the repository root**.

---

## 1. Fast Start & Code vs Docs Navigation (Token-Saving)

1. Match your task in the **Token-Saving File Router** below — open **only** the listed files (do **not** scan `docs/` blindly).
2. **Code (`apps/`, `scripts/`):** Call the `codegraph_explore` MCP tool first (when available — `.codegraph/` is local-only and gitignored) to trace flow, callers, blast radius, and test coverage before multi-file grep/read loops. Use direct file reads only for known small files/line ranges or non-code files (`.json`, `.sql`). On a new machine, run `codegraph init --yes` at the repo root (and `codegraph sync` when stale).
3. **Documents (`docs/`, `README.md`, `presentations/`):** CodeGraph indexes code only — not `.md`/`.docx`/`.pdf`. Navigate through [README.md](README.md), [00-Home.md](00-Home.md), and the category hubs in `docs/_moc/`.
4. Inspect `git status` and avoid modifying unmodified historical references or unrelated files.
5. Verify your change with the relevant test/build command in **Section 4**, then update linked docs if behavior or scope changed.

### Token-Saving File Router (Read Only What You Need)

Hubs: [README](README.md) · [00-Home](00-Home.md) · [MOC-Proposal](docs/_moc/MOC-Proposal.md) · [MOC-Requirements](docs/_moc/MOC-Requirements.md) · [MOC-Specs](docs/_moc/MOC-Specs.md) · [MOC-Meetings](docs/_moc/MOC-Meetings.md) · [MOC-Handbook](docs/_moc/MOC-Handbook.md)

| Task | Read First (Minimum Files) | Skip Unless Specifically Needed |
| :--- | :--- | :--- |
| React housing UI / rules (`housing-mockup`) | `codegraph_explore` + [apps/housing-mockup/README.md](apps/housing-mockup/README.md), [2026-11-29-scg-react-housing-design.md](docs/specs/2026-11-29-scg-react-housing-design.md) | `docs/handbook/`, `docs/archive/`, `apps/housing-mockup-vanilla-baseline/` |
| LINE + Gemini + Supabase bot (`line-repair-demo`) | `codegraph_explore` + [apps/line-repair-demo/README.md](apps/line-repair-demo/README.md), [src/dispatch.js](apps/line-repair-demo/src/dispatch.js), [schema.sql](apps/line-repair-demo/supabase/schema.sql) | `apps/housing-mockup/`, `docs/proposal/` |
| Proposal wording / scores / scope check | [MOC-Proposal](docs/_moc/MOC-Proposal.md), [Proposal-MK-extracted.txt](docs/proposal/Proposal-MK-extracted.txt) (verify Thai names in `.docx`) | `docs/archive/drafts/`, `summary-reports/` PDFs |
| 2026-12-01 meeting changes vs proposal | [MOC-Requirements](docs/_moc/MOC-Requirements.md), [diff-and-confirmations.md](docs/requirements/2026-12-01-meeting-requirements-diff-and-confirmations.md) | Raw ASR transcripts (74–77 KB each) unless verifying a quote |
| ER / Class / Sequence / Flow diagrams | [MOC-Meetings](docs/_moc/MOC-Meetings.md), grep headings in [blueprint.md](docs/diagrams/2026-12-16-system-er-class-sequence-blueprint.md) (88 KB) | Loading full blueprint or binary PNG/PDFs unless editing visuals |
| draw.io Fusion automation | [drawio-fusion-guide.md](docs/diagrams/drawio-fusion-guide.md), [.agents/skills/drawio-fusion/SKILL.md](.agents/skills/drawio-fusion/SKILL.md) | Legacy Python scripts in `scripts/` |
| Learning / K-Means / CP-SAT / LLM eval notes | [MOC-Handbook](docs/_moc/MOC-Handbook.md), **one** chapter in `docs/handbook/source/` (31–37 KB) | `docs/handbook/handbook.md` (289 KB combined file) & `.docx` |
| Team hub Google Apps Script | [apps/capstone-team-hub/Code.gs](apps/capstone-team-hub/Code.gs), [Index.html](apps/capstone-team-hub/Index.html) | Rest of `apps/` and `docs/` |

**Large-file token traps (search by heading/keyword — do not read whole file):**
- `docs/handbook/handbook.md` (289 KB) → open a single file in `docs/handbook/source/` instead.
- `docs/diagrams/2026-12-16-system-er-class-sequence-blueprint.md` (88 KB) → grep section heading first.
- `docs/evidence/2026-12-01-project-requirements/*.md` & `*.txt` (74–77 KB each) → read `docs/requirements/2026-12-01-meeting-*.md` first.
- Binary `.docx`, `.pdf`, `.pptx`, `*.jsonl`, `*.srt`, `node_modules/`, `dist/`, `tmp/`, `.codegraph/`.

---

## 2. Project Identity & Scope Source of Truth

**Project:** SCG Thung Song Workforce Housing Capstone  
**Thai Title:** ระบบบริหารจัดการที่พักอาศัยสวัสดิการพนักงานด้วยปัญญาประดิษฐ์ เพื่อการจัดสรรที่พักและการจัดลำดับงานซ่อม  
**English Title:** AI-Driven Workforce Housing Management: Fair, Explainable Allocation and Safety-Aware Maintenance Request Triage  
**Advisors:** ผศ.ดร.มัลลิกา เกลี้ยงเคล้า (main), ผศ.ดร.กรัณรัตน์ ธรรมรักษ์ (co-advisor)

### Authoritative Document Precedence

| Status | Path | Usage Rule |
| :--- | :--- | :--- |
| **Preserve unmodified** | `docs/archive/Proposal-AI-Driven-Workforce-Housing-Management-version-01-MK-edits.docx` | Original teacher reference. Never edit. |
| **Historical signed baseline** | `docs/proposal/Proposal-AI-Driven-Workforce-Housing-Management-MK_261019_093214.pdf` | 2026-10-19 signed PDF (16 functions, 41 points, **without** heatmap). Keep unmodified. |
| **Active working proposal** | `docs/proposal/Proposal-AI-Driven-Workforce-Housing-Management-MK.docx` | Current direction (16 functions, 41 points + repair-frequency Heatmap added per user direction). Plain-text helper: `docs/proposal/Proposal-MK-extracted.txt`. |
| **Earlier revision context** | `docs/archive/Proposal-AI-Driven-Workforce-Housing-Management-aligned.docx` & `docs/archive/README.md` | Read `docs/archive/README.md` before planning or changing scope. |
| **Stakeholder input (unconfirmed)** | `docs/requirements/2026-12-01-meeting-requirements-diff-and-confirmations.md` & `docs/evidence/2026-12-01-project-requirements/` | First SCG requirements meeting transcript (ASR, first 40 min). Proposed changes (e.g., technician accounts, LINE group intake, HR approval flow, repair costs) are **not approved scope** until advisor + SCG sign off. |

### Non-Negotiable Project Direction

Carry these rules through requirements, architecture, tasks, code, evaluation, and docs:

1. **Housing domain:** Cover both houses and dormitory rooms, approved capacities, households, occupancy history, departmental quotas and rights, location, and adjacency.
2. **Allocation AI:** Combine household **Clustering** with **Multi-objective Optimization**, constraint validation, compatibility, fairness, and human-readable explanations. An administrator **must confirm recommendations** before persisting allocation changes.
3. **Maintenance LLM triage:** Use **existing LLMs** (no fine-tuning from scratch) to extract structured fields from informal Thai repair text. Residents review extracted fields, administrators prioritize dangerous cases, and manual form reporting remains available as fallback. Evaluation plan compares **>= 3 LLMs** with **zero-shot and few-shot** prompting on roughly **200–300 labeled examples**, including **dangerous-case recall**.
4. **Maps, maintenance & automation:** Include map views (including a repair-frequency **Heatmap** summary layer in the active working proposal), maintenance status/history, preventive inspection schedules, and scheduled email summaries.
   - **Still excluded in the working proposal** (until formal advisor sign-off changes scope): recurring-repair NLP clustering, GIS editing, IoT/sensors, and technician accounts.
5. **Do NOT reinstate:** deleted reduced-scope proposals, clustering-only allocation scope, the old **33-point** total, or the old **632-hour** estimate.

### Evidence & Honesty Guardrails

- **Do not fabricate facts:** Never invent metrics, completion %, owners, dates, URLs, company rules, or evaluation results.
- **Label status accurately:** Separate **Observed Facts / Code Behavior**, **Synthetic Mockup Data** (`apps/housing-mockup/public/data/*.json`), **Planned Scope / Planned Evaluation** (proposed scores, schedules, and benchmarks), and **Unconfirmed Stakeholder Input** (2026-12-01 meeting ASR).
- **Thai text verification:** Verify Thai proper names, role titles, and exact wording against the authoritative `.docx` (`Proposal-AI-Driven-Workforce-Housing-Management-MK.docx`), not PDF text extracts alone (PDF extraction can misencode Thai glyphs).
- **ASR transcripts:** Treat transcripts under `docs/evidence/` and `recordings/` as raw ASR unless explicitly marked cleaned; never guess garbled proper nouns.

---

## 3. Repository Map

| Path | Updated | What lives here | Status / Notes |
| :--- | :---: | :--- | :--- |
| `apps/line-repair-demo/` | `2026-12-20` | LINE group/1-1 repair reporting webhook (**Node.js >= 20, Express, `@line/bot-sdk`, `@google/genai`, `@supabase/supabase-js`**) incl. technician routing (`src/dispatch.js`) & role switching | Active integration demo; requires `.env.local` for live APIs (unit tests run offline) |
| `apps/housing-mockup/` | `2026-12-20` | Interactive 3-portal web prototype (**React 19 + Vite 6 + TypeScript + Tailwind CSS v4 + Three.js + Vitest**) incl. 3D village map (`siteLayout.ts`, `VillageMap3D.tsx`) | Active prototype; synthetic JSON fixtures persisted in browser `localStorage` (`scg_housing_portal_data_v2`) |
| `apps/housing-mockup-vanilla-baseline/` | `2026-11-27` | Pre-migration Vanilla HTML/JS prototype | **Gitignored** local backup; do not treat as active frontend |
| `apps/capstone-team-hub/` | `2026-11-23` | Team hub web app (**Google Apps Script**: `Code.gs` + `Index.html`) | Container-bound to Google Sheet (`TeamData`) + Google Drive |
| `docs/diagrams/` | `2026-12-20` | Architecture, activity, flow, ER/Class/Seq blueprint, draw.io Fusion guide, 3D site plan HTML/report | Editable `.drawio` sources live here |
| `docs/proposal/` | `2026-12-13` | Active proposal (`.docx`), signed 2026-10-19 PDF, newer unconfirmed drafts (`MK-edit`, `Merge`), guides, summary reports | Check `MOC-Proposal.md` for active baseline vs newer drafts |
| `docs/evidence/` | `2026-12-18` | ASR transcripts, metadata, and meeting notes | Read-only evidence; preserve intact |
| `docs/requirements/` | `2026-12-07` | 2026-12-01 meeting summary & diff, gap analysis, interview questions | Stakeholder analysis |
| `docs/specs/` | `2026-11-30` | Design specs & implementation plans (`2026-11-29` React active; `2026-11-24` Vanilla legacy) | Read before major UI refactors |
| `docs/handbook/` | `2026-11-30` | 24-chapter learning handbook (Markdown + Word, created `2026-10-19`) | Educational examples only, not company rules |
| `docs/feedback/` | `2026-11-26` | First advisor review summary & cleaned transcript | Reference feedback |
| `docs/_moc/` & `00-Home.md` | `2026-12-19` | Obsidian vault home & chronologically sorted Maps of Content | Navigation layer (`.obsidian/workspace*.json` is gitignored) |
| `docs/archive/` | `2026-11-26` | Original teacher `.docx`, aligned 43-pt proposal, old backups, revision log | Preserve unmodified |
| `presentations/` | `2026-12-07` | `drafts/` workshop guides (`2026-12-07`) & old decks, `final/` Sky Blue/v4 decks (`2026-11-27`), `reference/` | Preserve `reference/` |
| `recordings/` | — | Transcripts tracked; raw audio/video (`*.wav`, `*.m4a`, `*.mp3`, `*.mp4`) **gitignored** | Preserve local media and transcripts |
| `scripts/` | — | Legacy Python/PowerShell doc & diagram generation scripts | Many scripts still reference old `Doc/` / `tools/` paths — update path constants before re-running |
| `.agents/skills/` | — | Project-local agent skills (`drawio-fusion`, `transcribe-anything`, `vanilla-thai-ui-and-cdp-verify`) | Load the relevant `SKILL.md` only when doing that task |

---

## 4. Build, Test & Run Commands (Cross-Platform)

Run commands one per line (works in Bash, Zsh, **and** Windows PowerShell 5.1, where `&&` is unsupported).

### A. `apps/line-repair-demo/` (Node + Express + Gemini + LINE + Supabase)

Prerequisites: **Node.js >= 20**. Copy `.env.example` to `.env.local` for live integration (never commit `.env.local`).

```text
cd apps/line-repair-demo
npm install
npm test                 # Offline Node test runner (node --test tests/*.test.js)
npm run dev              # Watch mode: node --watch src/server.js (default PORT=3000)
npm start                # Production start: node src/server.js
```

Required environment variable names (see `apps/line-repair-demo/.env.example`):
- `PORT` (default `3000`)
- `LINE_CHANNEL_SECRET`, `LINE_CHANNEL_ACCESS_TOKEN`
- `GEMINI_API_KEY`, `GEMINI_MODEL` (code default in `src/gemini.js`: `gemini-3.5-flash-lite`; deprecated `gemini-1.5/2.0/2.5-*` names auto-fallback to `gemini-3.5-flash-lite`)
- `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`

Quick notes when editing `apps/line-repair-demo/`:
- Database setup: run `apps/line-repair-demo/supabase/schema.sql` in Supabase SQL Editor (idempotent `CREATE TABLE IF NOT EXISTS` for `repairs`, `residents`, and `technicians`).
- `POST /webhook` **must** run `@line/bot-sdk` `middleware` before any global `express.json()` so raw body signature verification works.
- `GET /health` reports `{ ok, model, configured: { line, gemini, supabase } }` without exposing secrets.
- Always run PII masking (`src/pii.js`) before sending user text to Gemini.
- Technician routing & alert Flex cards live in `src/dispatch.js` and `src/flex.js`.

### B. `apps/housing-mockup/` (React + Vite + Vitest)

Prerequisites: **Node.js >= 20** (tested locally with Node 24; Vite 6 + Vitest 3).

```text
cd apps/housing-mockup
npm install
npm run dev              # Local dev server: http://localhost:5173
npm test                 # Vitest unit/component tests (tests/layer1..5 + src/domain/*.test.ts)
npm run test:typecheck   # Type-check test files (tsc -p tsconfig.test.json --noEmit)
npm run build            # Type-check app + Vite production build -> dist/
npm run preview          # Preview dist/ at http://localhost:4173
```

Demo login accounts (synthetic fixtures only, see `apps/housing-mockup/README.md`):
- Admin (`#/admin`): `SCG-TS-0101` / `scg2026`
- Resident (`#/resident`): `SCG-TS-1255` / `scg2026`
- Executive (`#/executive`): `SCG-TS-0012` / `scg2026`

---

## 5. Portability, Safety & Hygiene Rules

- **No hardcoded machine paths:** Resolve paths relative to repository root or script `__file__`; never hardcode drive letters or user home folders.
- **Quote paths with spaces:** Always double-quote filesystem paths in CLI commands.
- **Python environments:** If running Python scripts, check the environment that actually has required packages (e.g., `python-docx`); do not create disposable `.venv/` folders inside `tmp/`, `dist/`, or repo root.
- **Scratch & QA output:** Put all temporary renders, caches, screenshots, `.chart-data-*` files, and QA scripts inside `tmp/` (gitignored) — never at the repository root.
- **Secrets & ignored files:** Never read, print, log, or commit `.env`, `.env.local`, `*.pem`, `*.key`, `.codegraph/`, or raw media (`*.wav`, `*.m4a`, `*.mp3`, `*.mp4`).
- **Preserve archives & references:** Do not delete or rewrite files under `recordings/`, `docs/archive/`, `docs/evidence/`, or `presentations/reference/` unless explicitly asked.
- **Doc sync:** After changing app behavior, APIs, env vars, or project scope, update the relevant `README.md`, spec, or MOC so teammates stay aligned.

---

## 6. Project-Local Skills (`.agents/skills/`)

- `.agents/skills/drawio-fusion/SKILL.md` — Editing/automating draw.io v33+ Fusion diagrams.
- `.agents/skills/transcribe-anything/SKILL.md` — Audio/video transcription workflows.
- `.agents/skills/vanilla-thai-ui-and-cdp-verify/SKILL.md` — Applies to the **legacy vanilla baseline** (`apps/housing-mockup-vanilla-baseline/`), **not** the React/Vite app in `apps/housing-mockup/`.
