# ระบบบริหารจัดการที่พักอาศัยสวัสดิการพนักงานด้วยปัญญาประดิษฐ์ (SCG ทุ่งสง)

**AI-Driven Workforce Housing Management: Fair, Explainable Allocation and Safety-Aware Maintenance Request Triage**

โครงงานปริญญานิพนธ์ (Capstone Project) กรณีศึกษา **บริษัท ปูนซีเมนต์ไทย (ทุ่งสง) จำกัด (SCG Thung Song)** พัฒนาแพลตฟอร์มบริหารจัดการที่พักอาศัยสวัสดิการพนักงาน (บ้านเดี่ยวและหอพัก) โดยใช้ปัญญาประดิษฐ์ 2 ส่วนหลัก:

1. **การจัดสรรที่พักอย่างเป็นธรรมและอธิบายได้** — ใช้ Household Clustering ร่วมกับ Multi-objective Optimization ภายใต้ข้อจำกัดโควตา ความจุ สิทธิ์ และความเข้ากันได้ของหน่วยข้างเคียง พร้อมเหตุผลประกอบ **ให้ผู้ดูแลยืนยันก่อนบันทึกจริง**
2. **การรับแจ้งซ่อมด้วยภาษาไทยธรรมชาติและการจัดลำดับตามความปลอดภัย** — ใช้ LLM ที่มีอยู่แล้ว (ไม่ฝึกสอนใหม่) สกัดหมวดหมู่ สถานที่ ความเร่งด่วน และอาการ ให้ผู้พักตรวจแก้ก่อนส่ง จัดลำดับเคสอันตรายขึ้นก่อน พร้อมแผนตรวจบำรุงรักษาเชิงป้องกันและงานส่งอีเมลอัตโนมัติ

> **สถานะข้อมูลและขอบเขต:** ข้อเสนอโครงการฉบับทำงานปัจจุบันมี **16 ฟังก์ชัน (41 คะแนน)** และเพิ่มชั้นข้อมูลแผนที่ความถี่งานซ่อม (Heatmap) ตามทิศทางทีม (รออาจารย์ที่ปรึกษารับรองอย่างเป็นทางการ) ตัวชี้วัดและเกณฑ์ประเมินทั้งหมดในเอกสารข้อเสนอเป็น **แผนการดำเนินงาน (Planned Scope / Planned Evaluation)** ยังไม่ใช่ผลวัดจากระบบผลิตจริง และข้อมูลใน `apps/housing-mockup/` เป็นข้อมูลจำลองเพื่อการสาธิตเท่านั้น

---

## เริ่มต้นใช้งานอย่างรวดเร็ว (Quick Start สำหรับเพื่อนร่วมทีม)

### สิ่งที่ต้องมีในเครื่อง
- **Git**
- **Node.js >= 20** (สำหรับรันทั้ง `housing-mockup` และ `line-repair-demo`)
- *(ไม่บังคับ)* **Python 3.10+** (ใช้เฉพาะเวลาต้องการรันสคริปต์สร้าง/ตรวจเอกสารใน `scripts/`)
- *(ไม่บังคับ)* **Obsidian** (เปิดโฟลเดอร์โปรเจกต์นี้เป็น Vault แล้วเริ่มที่ [00-Home.md](00-Home.md))

### 1) โคลนโปรเจกต์
```text
git clone https://github.com/Supot77/Capstone_Project.git
cd Capstone_Project
```

### 2) รันบอทแจ้งซ่อมผ่าน LINE (`apps/line-repair-demo` — อัปเดตล่าสุด `2026-12-18`)
Node.js + Express + `@line/bot-sdk` + Gemini (`@google/genai`) + Supabase PostgreSQL

**ทดสอบในเครื่องแบบไม่ต้องต่อ API จริง:**
```text
cd apps/line-repair-demo
npm install
npm test
```

**รันเซิร์ฟเวอร์เชื่อมต่อจริง (LINE + Gemini + Supabase):**
1. คัดลอก `apps/line-repair-demo/.env.example` เป็น `apps/line-repair-demo/.env.local` แล้วกรอกค่า:
   - `LINE_CHANNEL_SECRET`, `LINE_CHANNEL_ACCESS_TOKEN`
   - `GEMINI_API_KEY`, `GEMINI_MODEL` (ค่าเริ่มต้นในโค้ด `src/gemini.js`: `gemini-3.5-flash-lite`)
   - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`
2. นำไฟล์ [apps/line-repair-demo/supabase/schema.sql](apps/line-repair-demo/supabase/schema.sql) ไปรันใน **Supabase → SQL Editor** (ใช้ `CREATE TABLE IF NOT EXISTS` รันซ้ำได้)
3. รันเซิร์ฟเวอร์:
```text
npm run dev
```
4. เปิด `http://localhost:3000/health` เพื่อเช็กสถานะการตั้งค่า (`configured.line`, `configured.gemini`, `configured.supabase`) โดยไม่เปิดเผยคีย์ลับ

ดูรายละเอียดเพิ่มเติมได้ที่ [apps/line-repair-demo/README.md](apps/line-repair-demo/README.md)

### 3) รันเว็บต้นแบบระบบบ้านพัก (`apps/housing-mockup` — `2026-11-30`)
React 19 + Vite 6 + TypeScript + Tailwind CSS v4 + Three.js + Vitest (ข้อมูลจำลอง เก็บใน `localStorage` ไม่ต้องตั้งค่าฐานข้อมูล)

```text
cd apps/housing-mockup
npm install
npm run dev
```
เปิดเบราว์เซอร์ที่ `http://localhost:5173` (รองรับทุก OS และ PowerShell 5.1)

คำสั่งตรวจสอบและทดสอบ:
```text
npm test                 # รันชุดทดสอบ Vitest
npm run test:typecheck   # ตรวจ TypeScript ของไฟล์ทดสอบ
npm run build            # ตรวจ TypeScript และ build ลง dist/
npm run preview          # ดูตัวอย่าง build ที่ http://localhost:4173
```

บัญชีทดลองใช้งาน (ข้อมูลจำลอง):

| บทบาท | หน้า | รหัสพนักงาน | รหัสผ่าน |
| :--- | :--- | :--- | :--- |
| เจ้าหน้าที่ผู้ดูแลบ้านพัก (Admin) | `#/admin` | `SCG-TS-0101` | `scg2026` |
| พนักงานผู้พักอาศัย (Resident) | `#/resident` | `SCG-TS-1255` | `scg2026` |
| ผู้บริหาร / กำกับดูแล (Executive) | `#/executive` | `SCG-TS-0012` | `scg2026` |

ดูรายละเอียดเพิ่มเติมได้ที่ [apps/housing-mockup/README.md](apps/housing-mockup/README.md)

### 4) ศูนย์กลางทีม (`apps/capstone-team-hub` — `2026-11-23`)
เว็บแอปแบบ **Google Apps Script** (`Code.gs` + `Index.html`) ผูกกับ Google Sheet (`TeamData`) และ Google Drive (`Capstone Team Files`) สำหรับเก็บลิงก์ งาน และไฟล์แนบของทีม

---

## ให้ AI Agent ช่วยทำงานต่อได้ทันที

โปรเจกต์นี้เตรียมไฟล์ **[AGENTS.md](AGENTS.md)** ไว้สำหรับ AI Coding Assistant ทุกตัว (Codex, Antigravity, Claude Code, Cursor, Gemini CLI ฯลฯ) เมื่อเพื่อนโคลน repo ไปเปิดใช้งาน สามารถสั่งสั้น ๆ ได้เลย เช่น:

> *"อ่าน `AGENTS.md` ก่อน แล้วช่วยทำงานต่อใน `apps/housing-mockup` เรื่อง..."*

`AGENTS.md` รวมข้อกำหนดขอบเขต เอกสารอ้างอิงลำดับความสำคัญ คำสั่งรัน/ทดสอบที่ไม่ผูกติดเครื่องใดเครื่องหนึ่ง และข้อควรระวังไว้ครบแล้ว

---

## ทีมพัฒนาและอาจารย์ที่ปรึกษา

- **อาจารย์ที่ปรึกษา:** ผศ.ดร.มัลลิกา เกลี้ยงเคล้า
- **อาจารย์ที่ปรึกษาร่วม:** ผศ.ดร.กรัณรัตน์ ธรรมรักษ์

| ลำดับ | รหัสนักศึกษา | ชื่อ-นามสกุล | บทบาททางเทคนิคหลัก |
| :---: | :---: | :--- | :--- |
| 1 | 67125013 | นายสุพจน์ บำรุง | อัลกอริทึมจัดสรรหลายวัตถุประสงค์ ความเป็นธรรม โควตา และการเชื่อมและทดสอบระบบ |
| 2 | 67116368 | นายธนกฤต ทิพยฤกษ์ | แจ้งซ่อมด้วย LLM และการประเมินเปรียบเทียบ การจัดกลุ่ม Clustering และแผนผังที่พัก |
| 3 | 67118687 | นายวรวิริยะ นวลนก | ฐานข้อมูลที่พัก บัญชีผู้ใช้ รายการตรวจ งานส่งอีเมล เตรียมข้อมูล และติดตั้งระบบ |

---

## โครงสร้างโฟลเดอร์ (Repository Structure)

```text
Capstone_Project/
├── README.md                  # คู่มือเริ่มต้นและภาพรวมโปรเจกต์ (ไฟล์นี้)
├── AGENTS.md                  # กฎและบริบทโปรเจกต์สำหรับ AI Agent (ใช้ได้ทุกเครื่อง)
├── 00-Home.md                 # หน้าหลักสำหรับเปิดเป็น Obsidian Vault
├── .obsidian/                 # ตั้งค่า Obsidian Vault (ไม่ติดตาม workspace.json รายเครื่อง)
├── .gitignore                 # กันไฟล์เสียงดิบ .env node_modules dist tmp ฯลฯ
├── .agents/skills/            # Agent skills ประจำโปรเจกต์ (draw.io, ถอดเสียง, UI เก่า)
├── apps/
│   ├── housing-mockup/        # เว็บต้นแบบ 3 พอร์ทัล (React 19 + Vite + TS + Tailwind v4 + Three.js + Vitest)
│   ├── line-repair-demo/      # บอทแจ้งซ่อม LINE + Gemini + Supabase (Express + Node >= 20)
│   ├── capstone-team-hub/     # ศูนย์กลางจัดการงาน/ไฟล์ทีม (Google Apps Script)
│   └── housing-mockup-vanilla-baseline/  # ต้นแบบเดิม (เก็บในเครื่อง / gitignored)
├── docs/
│   ├── _moc/                  # สารบัญหมวดหมู่ (Maps of Content) สำหรับ Obsidian
│   ├── proposal/              # ข้อเสนอโครงการฉบับทำงาน, PDF ลงนาม 261019, extract, guides, summary-reports
│   ├── requirements/          # วิเคราะห์ช่องโหว่ คำถามสัมภาษณ์ และสรุปประชุมเก็บความต้องการ 2026-12-01
│   ├── specs/                 # Design Specification และแผนพัฒนาเว็บต้นแบบ
│   ├── evidence/              # หลักฐานบทถอดเสียง ASR จากการประชุม
│   ├── feedback/              # สรุปคำแนะนำอาจารย์ฉบับแรก
│   ├── handbook/              # คู่มือเตรียมความรู้และฝึกพัฒนา 24 บท (Markdown + Word)
│   ├── diagrams/              # แผนภาพสถาปัตยกรรม Activity/Flow (draw.io, PNG, SVG, HTML, PDF)
│   └── archive/               # ต้นฉบับอาจารย์ (ห้ามแก้), ฉบับร่างเก่า, และประวัติการแก้ไข
├── presentations/
│   ├── final/                 # สไลด์ฉบับสมบูรณ์ (TH/EN Sky Blue, v4, PDF)
│   ├── drafts/                # สไลด์ฉบับร่างและคู่มือทดลองเชิงปฏิบัติ
│   └── reference/             # สไลด์อ้างอิงและทรัพยากรออกแบบ
├── recordings/                # บทถอดเสียงที่ติดตามใน Git (ไฟล์เสียง/วิดีโอดิบถูก gitignored)
└── scripts/                   # สคริปต์ Python/PowerShell เดิมสำหรับสร้างเอกสารและแผนภาพ
```

---

## เอกสารสำคัญที่ควรเริ่มอ่าน (เรียงใหม่ → เก่า)

- **คู่มือ AI และขอบเขตห้ามเปลี่ยน:** [AGENTS.md](AGENTS.md) (`2026-12-19`)
- **หน้าหลัก Obsidian Vault (รวมสารบัญ MOC):** [00-Home.md](00-Home.md) (`2026-12-19`)
- **คู่มือ draw.io Fusion & Blueprint ER/Class/Sequence:** [MOC-Meetings](docs/_moc/MOC-Meetings.md) (`2026-12-18` / `2026-12-16`)
- **ฉบับร่างข้อเสนอล่าสุดหลังประชุม (รอยืนยัน):** ดู [MOC-Proposal](docs/_moc/MOC-Proposal.md) (`2026-12-13` / `2026-12-09`)
- **รายงานประชุมเก็บความต้องการและรายการรอยืนยัน (`2026-12-01`):** [MOC-Requirements](docs/_moc/MOC-Requirements.md) · [หลักฐาน ASR (`docs/evidence/README.md`)](docs/evidence/README.md)
- **ข้อเสนอโครงการฉบับทำงานปัจจุบัน (`ACTIVE`):** [Proposal-AI-Driven-Workforce-Housing-Management-MK.docx](docs/proposal/Proposal-AI-Driven-Workforce-Housing-Management-MK.docx) (`2026-11-30`)
- **วิเคราะห์ช่องโหว่และคำถามสัมภาษณ์ลูกค้า:** [client-interview-gap-analysis.md](docs/requirements/client-interview-gap-analysis.md) (`2026-11-30`)
- **สเปกเว็บต้นแบบ React (`ACTIVE`):** [2026-11-29-scg-react-housing-design.md](docs/specs/2026-11-29-scg-react-housing-design.md) (`2026-11-29`)
- **สไลด์นำเสนอฉบับสมบูรณ์:** [presentations/final/README.md](presentations/final/README.md) (`2026-11-27`)
- **คู่มือเตรียมความรู้และฝึกพัฒนา:** [docs/handbook/README.md](docs/handbook/README.md) (จัดทำ `2026-10-19`, ปรับ `2026-11-30`)
- **ประวัติการปรับขอบเขตทั้งหมด:** [docs/archive/README.md](docs/archive/README.md) (`2026-10-19`)
- **ข้อเสนอโครงการฉบับลงนามอ้างอิง (`READ-ONLY`):** [Proposal-AI-Driven-Workforce-Housing-Management-MK_261019_093214.pdf](docs/proposal/Proposal-AI-Driven-Workforce-Housing-Management-MK_261019_093214.pdf) (`2026-10-19`)
- **ต้นฉบับอ้างอิงจากอาจารย์ (`READ-ONLY`):** [Proposal-AI-Driven-Workforce-Housing-Management-version-01-MK-edits.docx](docs/archive/Proposal-AI-Driven-Workforce-Housing-Management-version-01-MK-edits.docx) (`2026-10-13`)

> **หมายเหตุสำหรับเพื่อนที่เพิ่งโคลน Git:** เอกสารบางไฟล์ล่าสุด (เช่น รายงานประชุม `2026-12-01`, แผนภาพ `advisor-review-2026-12-08/`, และ `00-Home.md`) จะปรากฏในเครื่องของเพื่อนก็ต่อเมื่อผู้จัดทำ `git commit` และ `git push` ขึ้น GitHub แล้ว

---

## ไฟล์ที่เก็บเฉพาะในเครื่อง (Gitignored)

- **คีย์ลับและค่าตัวแปร:** `.env`, `.env.*`, `*.pem`, `*.key` (ใช้ `.env.example` เป็นต้นแบบ)
- **Dependencies & Build:** `node_modules/`, `dist/`, `.venv/`, `.venv*/`, `__pycache__/`
- **สื่อบันทึกดิบ:** `*.wav`, `*.m4a`, `*.mp3`, `*.mp4`, `*.mov`, `*.avi` (บน Git จะเก็บเฉพาะบทถอดเสียงและไฟล์สรุป)
- **ไฟล์ชั่วคราวและสำรอง:** `tmp/`, `.chart-data-*/`, `*.zip`, `*.bak`, `~$*`, `.obsidian/workspace*.json`
- **ต้นแบบเดิมก่อนย้ายมา React:** `apps/housing-mockup-vanilla-baseline/`
