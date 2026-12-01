# ระบบบริหารจัดการที่พักอาศัยสวัสดิการพนักงานด้วยปัญญาประดิษฐ์ (SCG ทุ่งสง)

**AI-Driven Workforce Housing Management: Fair, Explainable Allocation and Safety-Aware Maintenance Request Triage**

โครงงานปริญญานิพนธ์ (Capstone Project) กรณีศึกษา **บริษัท ปูนซีเมนต์ไทย (ทุ่งสง) จำกัด (SCG Thung Song)** พัฒนาแพลตฟอร์มบริหารจัดการที่พักอาศัยสวัสดิการพนักงาน (บ้านเดี่ยวและหอพัก) ร่วมกับปัญญาประดิษฐ์ 2 ส่วนหลัก ได้แก่:
1. **การจัดสรรที่พักอย่างเป็นธรรมและอธิบายได้** — ใช้การจัดกลุ่มรูปแบบการใช้ชีวิต (Household Clustering) ร่วมกับการหาค่าเหมาะที่สุดแบบหลายวัตถุประสงค์ (Multi-objective Optimization) ภายใต้ข้อจำกัดโควตา ความจุ สิทธิ์ และความเข้ากันได้ของหน่วยข้างเคียง โดยผู้ดูแลยืนยันก่อนบันทึก
2. **การรับแจ้งซ่อมด้วยภาษาไทยธรรมชาติและการจัดลำดับตามความปลอดภัย** — ใช้ LLM ที่มีอยู่ (ไม่ฝึกสอนใหม่) สกัดประเภทปัญหา สถานที่ ความเร่งด่วน และรายละเอียด ให้ผู้พักตรวจสอบก่อนส่ง จัดลำดับเคสอันตรายขึ้นก่อน พร้อมรายการตรวจบำรุงรักษาเชิงป้องกันและงานส่งอีเมลอัตโนมัติ

> **หมายเหตุเรื่องขอบเขตและสถานะข้อมูล:** รายละเอียดขอบเขต 16 ฟังก์ชัน (41 คะแนน) และเกณฑ์การประเมินในเอกสารข้อเสนอโครงการเป็นข้อกำหนดที่เสนอสำหรับโครงงาน (Planned Scope / Planned Evaluation) ยังไม่ใช่ผลวัดจากระบบผลิตจริง ข้อมูลตัวอย่างใน `apps/housing-mockup/` เป็นข้อมูลสังเคราะห์เพื่อการสาธิตและสัมภาษณ์ลูกค้าเท่านั้น

---

## ข้อมูลโครงงานและทีมพัฒนา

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
├── README.md                 # ภาพรวมโครงงานและสารบัญโฟลเดอร์
├── AGENTS.md                 # แนวทางหลักของโครงงานและข้อกำหนดสำหรับ AI Agent
├── .gitignore                # รายการไฟล์ชั่วคราว ไฟล์เสียงดิบ และไฟล์ซิปที่ไม่อัปขึ้น Git
├── .agents/                  # Agent skills ประจำโปรเจกต์
├── apps/                     # ซอฟต์แวร์และเว็บต้นแบบ
│   ├── housing-mockup/       # เว็บต้นแบบจำลอง SCG ทุ่งสง (HTML/CSS/JS + JSON + Tests)
│   └── capstone-team-hub/    # เว็บศูนย์กลางจัดการงานและไฟล์ของทีม (Google Apps Script)
├── docs/                     # เอกสารโครงงานทั้งหมด
│   ├── proposal/             # ข้อเสนอโครงการฉบับปัจจุบัน (DOCX, PDF, TXT)
│   ├── requirements/         # วิเคราะห์ช่องโหว่ คำถามสัมภาษณ์ลูกค้า สรุปกลุ่มผู้ใช้ และเทมเพลต
│   ├── specs/                # Design Specification และแผนพัฒนาเว็บต้นแบบ
│   ├── evidence/             # หลักฐานการเก็บความต้องการและการประชุมอ้างอิงใหม่
│   ├── feedback/             # สรุปคำแนะนำอาจารย์ฉบับแรก และบทถอดเสียงฉบับเรียบเรียง
│   ├── handbook/             # คู่มือเตรียมความรู้และฝึกพัฒนาโครงการ (Word + Markdown)
│   ├── diagrams/             # แผนภาพสถาปัตยกรรมและ Activity Diagrams (draw.io, PNG, SVG)
│   └── archive/              # ต้นฉบับอาจารย์ (version-01-MK-edits), ฉบับร่างเก่า และข้อมูลอ้างอิงเดิม
├── presentations/            # สไลด์นำเสนอและสื่อประกอบ
│   ├── final/                # สไลด์ฉบับสมบูรณ์ (Sky Blue TH/EN Final, v4, PDF)
│   ├── drafts/               # สไลด์เวอร์ชันก่อนหน้า (v2, v3 และภาพ preview)
│   └── reference/            # Reference slides, ภาพประกอบ, และแพ็กเกจ slide skill
├── recordings/               # บทถอดเสียงจากการประชุมและคำแนะนำอาจารย์ (ไฟล์เสียงดิบเก็บไว้ในเครื่อง)
│   ├── advisor-review/       # ไฟล์ ASR ของการตรวจคำแนะนำฉบับแรก
│   └── hr-meeting/           # บทถอดเสียงการประชุมอ้างอิงเดิม
└── scripts/                  # สคริปต์ Python/PowerShell สำหรับจัดทำและตรวจสอบเอกสาร/แผนภาพ
```

---

## การใช้งานเว็บต้นแบบและเครื่องมือใน `apps/`

### 1. เว็บต้นแบบระบบบริหารจัดการที่พัก ([apps/housing-mockup](apps/housing-mockup/))
สร้างด้วย HTML5, Tailwind CSS (CDN + CSS สำรองออฟไลน์), Vanilla JavaScript และข้อมูลจำลอง JSON

- **เปิดใช้งานผ่าน Python HTTP Server:**
  ```powershell
  cd apps/housing-mockup
  python -m http.server 8080
  ```
  แล้วเปิดเบราว์เซอร์ไปที่ `http://localhost:8080` (หรือเปิดด้วย VS Code Live Server — ดูรายละเอียดเพิ่มเติมใน [apps/housing-mockup/README.md](apps/housing-mockup/README.md))
- **รันชุดทดสอบอัตโนมัติ (Node.js):**
  ```powershell
  node --test apps/housing-mockup/tests/core-logic.test.mjs
  ```

### 2. ศูนย์กลางทีมโครงงาน ([apps/capstone-team-hub](apps/capstone-team-hub/))
เว็บแอปแบบ Google Apps Script (`Code.gs` + `Index.html`) ผูกกับ Google Sheet (`TeamData`) และ Google Drive สำหรับเก็บลิงก์ งาน และไฟล์แนบของสมาชิกทีม

---

## เอกสารสำคัญที่ควรเริ่มอ่าน

- **ข้อเสนอโครงการฉบับล่าสุด:** [docs/proposal/Proposal-AI-Driven-Workforce-Housing-Management-MK.docx](docs/proposal/Proposal-AI-Driven-Workforce-Housing-Management-MK.docx) และ [PDF](docs/proposal/Proposal-AI-Driven-Workforce-Housing-Management-MK_261019_093214.pdf)
- **วิเคราะห์ช่องโหว่และคำถามสัมภาษณ์ลูกค้า:** [docs/requirements/client-interview-gap-analysis.md](docs/requirements/client-interview-gap-analysis.md)
- **หลักฐานการเก็บความต้องการล่าสุด (2026-12-01):** [docs/evidence/README.md](docs/evidence/README.md)
- **สเปกเว็บต้นแบบ:** [docs/specs/2026-11-24-housing-mockup-design.md](docs/specs/2026-11-24-housing-mockup-design.md)
- **สไลด์นำเสนอฉบับสมบูรณ์:** [presentations/final/README.md](presentations/final/README.md)
- **คู่มือเตรียมความรู้และฝึกพัฒนา:** [docs/handbook/README.md](docs/handbook/README.md)
- **ต้นฉบับอ้างอิงจากอาจารย์ (ห้ามแก้ไข):** [docs/archive/Proposal-AI-Driven-Workforce-Housing-Management-version-01-MK-edits.docx](docs/archive/Proposal-AI-Driven-Workforce-Housing-Management-version-01-MK-edits.docx)

---

## ไฟล์ที่เก็บไว้ในเครื่องเท่านั้น (Gitignored)

เพื่อรักษาขนาด repository ให้กระชับและเหมาะสมกับ GitHub ไฟล์กลุ่มต่อไปนี้ถูกกันไว้ใน `.gitignore` โดยยังเก็บรักษาไว้ครบถ้วนในเครื่อง:
- ไฟล์เสียงบันทึกดิบ (`*.wav`, `*.m4a`) ใน `recordings/` — บน GitHub จะมีเฉพาะบทถอดเสียงและเอกสารสรุป
- โฟลเดอร์ `tmp/` (ไฟล์เรนเดอร์ QA, แคชสไลด์, และ dependency ชั่วคราว)
- ไฟล์บีบอัด (`*.zip`), ไฟล์สำรอง (`*.bak`), และไฟล์ล็อกชั่วคราวของ Microsoft Word (`~$*`)
