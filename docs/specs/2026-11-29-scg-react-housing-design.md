# Design Specification: SCG Thung Song Workforce Housing Portal (`apps/housing-mockup` — React + TypeScript + White-Red Theme)

**วันที่:** 2026-11-29  
**เป้าหมาย:** ยกระดับต้นแบบใน `D:\THE LAST PROJECT\apps\housing-mockup` จาก Vanilla HTML/JS มาใช้ **React + Vite + TypeScript + Tailwind CSS** พร้อมปรับเอกลักษณ์แบรนด์เป็น **ขาว-แดง SCG (`#FFFFFF` + `#C8102E`)** และแยกหน้าจอเข้าสู่ระบบรวมถึง Portal ตามบทบาทให้ดูเหมือนระบบองค์กรที่ใช้งานจริง แต่ยังสลับบทบาทได้ทันทีเพื่อความรวดเร็วในการนำเสนอและเก็บความต้องการ

**เอกสารอ้างอิงขอบเขต:**
- `docs/proposal/Proposal-MK-extracted.txt` (16 ฟังก์ชัน, 41 คะแนน — ฉบับปัจจุบัน)
- `docs/requirements/client-interview-gap-analysis.md`
- `docs/specs/2026-11-24-housing-mockup-design.md` (ฐานข้อมูลตัวอย่างและตรรกะเดิม)

---

## 1. ขอบเขตการทำงานและข้อห้าม (Scope & Constraints)

### คงขอบเขตครบ 16 ฟังก์ชัน (41 คะแนน)
- **ระบบที่ 1 (SW01–SW04, AI01–AI05):** บัญชี/สิทธิ์ 3 บทบาท (`ADMIN`, `RESIDENT`, `VIEWER`), ทะเบียนบ้านพักเดี่ยวและหอพัก (แยกสถานะการพัก 2 แกนออกจากสถานะซ่อมบำรุง), โควตาแยกบ้าน/ห้อง/คน (แยกแผนกต้นทางสิทธิ์ vs สังกัดปัจจุบัน), แผนผังที่พัก SVG คงที่และ 3 มิติพร้อมมุมมองรายการและชั้นข้อมูล **แผนที่ความถี่งานซ่อม (Heatmap)** กรองตามช่วงเวลาและหมวดหมู่, Clustering 4 กลุ่มรูปแบบการพักอาศัย, ตารางคะแนนความเข้ากันได้, คำนวณแนะนำสูงสุด 3 ทางเลือกพร้อมคำอธิบายและความเป็นธรรมจากข้อมูลจริง, วินิจฉัยเคสไม่ผ่านเงื่อนไข, และยืนยันการจัดสรรในธุรกรรมเดียว (รองรับจำลองจองซ้อน)
- **ระบบที่ 2 (SW05–SW07, AI06, IN01–IN03):** รับแจ้งซ่อมภาษาไทยธรรมชาติพร้อมตัด PII ก่อนวิเคราะห์, แก้ไข 4 ช่องก่อนส่ง (ประเภท/ตำแหน่ง/ความเร่งด่วน/สรุปอาการ), โหมดสำรองกรอกแบบฟอร์มเองเมื่อ LLM ขัดข้อง, ติดตามงานซ่อม (รับเรื่อง → กำลังดำเนินการ → เสร็จสิ้น พร้อมสาขาพักรอดำเนินการที่บังคับระบุเหตุผล), จัดลำดับเคสอันตรายขึ้นบนสุด, รายการตรวจบำรุงรักษาเชิงป้องกัน (คำนวณวันสิ้นเดือน + ป้องกันปิดซ้ำ + ปรับวันพร้อมเหตุผล), และบันทึก/ตัวอย่างอีเมลแจ้งเตือนเคสอันตรายทันที + สรุปรายวันพร้อมรหัสกันส่งซ้ำ

### ขอบเขตที่ต้องไม่เพิ่ม (Strict Out-of-Scope)
- ไม่มีบัญชีและหน้าจอสำหรับช่างซ่อมบำรุง
- ไม่มีการแนบภาพ/เสียงในคำร้องแจ้งซ่อม และไม่มีขั้นตอนอนุมัติหลายระดับ
- ไม่มีการตรวจหากลุ่มปัญหาซ่อมที่เกิดซ้ำเชิง AI/NLP (Recurring Clustering), พยากรณ์ความเสียหาย, IoT, ระบบค่าเช่า/ค่าน้ำค่าไฟ/ชำระเงิน, HR/SSO จริง หรือเครื่องมือวาด/แก้ไขแผนผัง GIS (ส่วน Heatmap ความถี่งานซ่อมเป็นชั้นข้อมูลสรุปจำนวนครั้งสะสมบนแผนผังภายใต้ SW04)
- **ข้อมูลตัวอย่าง:** คงป้ายกำกับที่เหมาะสมในมุม Profile / Footer ว่าข้อมูลทั้งหมดเป็นข้อมูลจำลองเพื่อการสาธิต ไม่ใช่ผลวัดจริงจากโรงงาน

---

## 2. อัตลักษณ์สี ขาว-แดง SCG และความปลอดภัยของงานซ่อมด่วน

ออกแบบเพื่อไม่ให้สีแดงแบรนด์ SCG กลืนกับสีแจ้งเตือนเคสอันตราย:

| บทบาทสี (Semantic Role) | ค่าสี Token | การใช้งาน |
|---|---|---|
| **พื้นหลังแอป (App Canvas)** | `#F6F7F9` (`--bg-app`) | พื้นหลังนุ่มตาตัดกับการ์ดสีขาวบริสุทธิ์ |
| **พื้นผิวการ์ด / แถบเมนู (Surface)** | `#FFFFFF` (`--bg-surface`), ขอบ `#E2E8F0` | การ์ด ตาราง Sidebar และ Top Header สีขาวสะอาด |
| **สีหลักองค์กร SCG Red** | โลโก้ทางการ `#ED1C24`, ปุ่ม/ลิงก์โต้ตอบ `#C8102E` (`--scg-red`), Hover `#A30D24`, อ่อน `#FEF2F2` | ตราสัญลักษณ์ SCG ทางการจาก `scg.com`, ปุ่มกระทำหลัก (Contrast ขาวบนแดง `> 5.6:1` ผ่าน WCAG AA), Active Sidebar Border (`border-l-4 #C8102E`) |
| **โลโก้องค์กร SCG ทางการ** | `public/assets/scg-logo.svg` (`static.scg.com/uploads/assets/frontend/images/logo.svg`) | วางบนพื้นสีขาวบริสุทธิ์ (`#FFFFFF`) เสมอเพื่อความคมชัดของกรอบหกเหลี่ยมช้างเผือกสีขาวและตัวอักษร `SCG` สีแดง และสร้าง SVG favicon ย่อส่วน (`scg-mark.svg`) |
| **สีรอง Charcoal Slate** | `#1E293B` (`--charcoal`), Hover `#0F172A` | ปุ่มรองเชิงโต้ตอบ (`btn-dark`), ข้อความหัวข้อ, ไอคอนหลัก ลดอาการล้าตาจากสีแดงล้วน |
| **ตัวอักษรปกติและรอง** | `#0F172A` (หลัก) / `#475569` (รอง) | ผ่านเกณฑ์ Contrast WCAG AA `>= 4.5:1` ทุกจุด (ห้ามใช้ `#94A3B8`/`text-slate-400` บนพื้นขาว) |
| **เคสอันตรายเร่งด่วน (HAZARDOUS)** | พื้น `#FFF7ED` → `#FEF2F2`, ขอบซ้ายหนา `4px #C2410C`/`#B91C1C` + ไอคอนเตือนสามเหลี่ยม/ไฟ | แยกออกจากปุ่ม SCG Red ทั่วไปชัดเจนด้วยไอคอน `! / AlertTriangle` + แถบเตือนส้ม-แดงเข้ม + คำว่า `อันตรายเร่งด่วน` |
| **สถานะการพัก (2 แกน บนแผนผัง/ป้าย)** | ว่าง: เขียว `#15803D`/`#DCFCE7`, มีผู้พัก: เทา-น้ำเงินเหล็กเข้ม `#334155`/`#E2E8F0`, จอง: ม่วงพลัม `#6D28D9`/`#EDE9FE` | คงรูปแบบสี + ข้อความ + สัญลักษณ์ (`!`, `ด`, `ซ`) ชัดบนโปรเจกเตอร์และผู้ตาบอดสี |

---

## 3. การแยกหน้าตาให้เหมือนระบบจริง (Authentication & Multi-Portal Separation)

เลิกใช้แถบปุ่ม `"โหมดสาธิต: [ผู้ดูแล] [พนักงาน] [ผู้ดูรายงาน]"` ที่วางค้างบนหน้าทำงานหลัก แล้วแยกประสบการณ์ออกเป็น 4 ส่วนชัดเจนผ่าน `react-router-dom` (`HashRouter`):

### 3.1 หน้าเข้าสู่ระบบกลาง (`#/login`)
- **โครงสร้างหน้า:** Split Corporate Portal (`Desktop 2 คอลัมน์`, `Mobile 1 คอลัมน์`)
  - ด้านซ้าย/บน (Brand Panel ขาว-แดง): ตรา **SCG ทุ่งสง**, ชื่อระบบเต็ม, ภาพรวมบริการสำหรับพนักงานและฝ่ายสวัสดิการ
  - ด้านขวา (Sign-In Card): ฟอร์มกรอก `รหัสพนักงาน / บัญชีผู้ใช้` และ `รหัสผ่าน` พร้อมปุ่มแสดง/ซ่อนรหัสผ่าน, รองรับ Paste, ข้อความตรวจผิดพลาดแบบ Inline (`role="alert"`) และลิงก์ติดต่อฝ่ายสวัสดิการ
- **แผงเข้าสู่ระบบด่วนสำหรับผู้นำเสนอ (Collapsible / Bottom Strip on Login):** การ์ด 3 บัญชีพร้อม 1-click **"เข้าสู่ระบบด้วยบัญชีนี้ทันที"** (`สุภาพร นาคพันธ์ - ผู้ดูแลบ้านพัก`, `สมชาย ใจดี - พนักงานห้อง D1-203`, `วิชัย สุขสม - ผู้บริหาร/ผู้ดูรายงาน`) เพื่อความเร็วขณะคุยกับลูกค้าโดยไม่เสียความสมจริง

### 3.2 Portal ที่ 1: พอร์ทัลพนักงานผู้พักอาศัย (`#/resident/*` — `ResidentLayout`)
- **ลักษณะเหมือนระบบจริง:** ใช้ **Top Navigation Shell (ไม่มี Left Admin Sidebar)** โลโก้ SCG + เมนู 4 รายการเฉพาะพนักงาน (`หน้าหลัก`, `ที่พักของฉัน`, `แจ้งซ่อมออนไลน์`, `คำร้องของฉัน`), ไม่มีตัวเลขโควตาแผนก, ไม่มีช่องค้นหาห้องอื่น, และด้านล่างแสดงข้อมูลติดต่อ **ป้อม รปภ. / เหตุฉุกเฉิน 24 ชม.**
- **สิทธิ์:** เห็นเฉพาะข้อมูลห้อง `D1-203` และคำร้องของตนเองเท่านั้น พยายามเข้า `#/admin/*` จะถูก Route Guard ป้องกันและพาไปหน้าแจ้งสิทธิ์ไม่เพียงพอหรือเด้งกลับ `#/resident`

### 3.3 Portal ที่ 2: ระบบปฏิบัติการผู้ดูแลบ้านพัก (`#/admin/*` — `AdminLayout`)
- **ลักษณะเหมือนระบบจริง:** **Enterprise Left Sidebar (สีขาว + เส้นเน้นซ้าย `#C8102E`) + Top Utility Header** พร้อม Global Search Bar, กระดิ่งแจ้งเตือนด่วน, และเมนูโปรไฟล์ผู้ดูแล
- **หน้าย่อยแยกเป็นสัดส่วน (7 Pages):**
  1. `ภาพรวมปฏิบัติงาน` (`/admin`): KPI คลิกเจาะลึก, แถบด่วนเคสอันตราย, 2 คิวงานหลัก (จัดสรร + แจ้งซ่อม), กราฟโควตาแยกบ้านเดี่ยว/หอพัก
  2. `แผนผังที่พัก` (`/admin/map`): SVG ผังหมู่บ้านพักและหอพัก 1–2 (สลับมุมมองแผนผัง/รายการได้), ซูมโฟกัสโซน/ชั้น, ดูเพื่อนบ้านข้างเคียง, ตั้งสถานะชำรุดหนักพร้อม Modal ยืนยันและระบุสาเหตุ
  3. `จัดสรรที่พัก` (`/admin/allocation`): คิวคำขอ, กล่องสรุปโปรไฟล์/กลุ่ม/โควตา, ปุ่มคำนวณ 3 ทางเลือกพร้อมคำอธิบายและความเป็นธรรมจากข้อมูลจริง, วินิจฉัยเคสไม่ผ่าน, Modal ยืนยันพร้อมจำลองการจองตัดหน้า
  4. `ทะเบียนที่พักและโควตา` (`/admin/registry`): 3 แท็บ (โควตาแยกแผนกต้นทาง + บันทึกโอนย้าย, ทะเบียน 24 หน่วย + บันทึกเข้าพัก/ย้ายออก + ประวัติ, กลุ่มการใช้ชีวิตและเมทริกซ์ความเข้ากันได้)
  5. `รายการงานซ่อม` (`/admin/repairs`): คิวเรียงเคสอันตรายบนสุด, Stepper 3 ขั้นหลัก + สาขาพักรอ (`ON_HOLD`), กรอง/ค้นหาไม่กระตุก Thai IME, Modal อัปเดต 4 สถานะ
  6. `รับแจ้งซ่อมแทนพนักงาน` (`/admin/repairs/new`): แจ้งซ่อมภาษาธรรมชาติ (ตัด PII + 4 ช่องแก้ไขได้) + สวิตช์กรอกแบบฟอร์มเอง + แถบเตือนความปลอดภัยซิงก์ตามความเร่งด่วนทันที
  7. `ตรวจตามรอบและอีเมล` (`/admin/preventive`): ตารางตรวจบำรุงรักษา (คำนวณ EOM + กันปิดซ้ำ + ปรับวันพร้อมเหตุผล) และบันทึก/ตัวอย่างอีเมล

### 3.4 Portal ที่ 3: ศูนย์รายงานผู้บริหาร (`#/executive/*` — `ExecutiveLayout`)
- **ลักษณะเหมือนระบบจริง:** Clean Read-Only Management Portal (**Top Bar + แถบเมนูแนวนอนเฉพาะรายงาน**) ได้แก่ `สรุปผู้บริหาร` (`/executive`), `รายงานโควตาแผนก` (`/executive/quotas`), `แผนผังสถานะที่พัก` (`/executive/map`), `รายงานซ่อมและตรวจตามรอบ` (`/executive/maintenance`) พร้อมปุ่มพิมพ์รายงานทุกหน้า, ปิดปุ่มแก้ไขทั้งหมด, และ **ซ่อนชื่อ/รหัสพนักงานรายบุคคลตามหลัก PDPA**

### 3.5 การสลับบทบาททันทีจากทุกหน้า (Presentation Speed Requirement)
- ปุ่มสลับบทบาทถูกย้ายออกจากหน้าหลักไปอยู่ใน **Account Profile Popover (มุมขวาบน)** ภายใต้ส่วน **"สลับบัญชีทันที (สำหรับนำเสนอ)"** พร้อมตัวเลือก 3 บัญชี, ปุ่ม **คืนค่าข้อมูลตัวอย่างเริ่มต้น**, และปุ่ม **ออกจากระบบ** (กลับไปหน้า `#/login`) ทำให้ผู้บรรยายสลับมุมมองระหว่าง Admin / Resident / Executive ได้ใน **2 คลิก** จากทุกหน้า โดยที่ UI ปกติของแต่ละบทบาทสะอาดสมจริง 100%

---

## 4. สถาปัตยกรรมซอฟต์แวร์ (React + Vite + TypeScript)

```text
apps/housing-mockup/
├── index.html
├── package.json                  # react, react-dom, react-router-dom, lucide-react, tailwindcss, vite, vitest
├── vite.config.ts                # build offline-friendly bundle + relative base './'
├── tsconfig.json
├── public/
│   ├── assets/
│   │   ├── scg-logo.svg          # โลโก้ SCG ทางการ (static.scg.com) วางบนพื้นขาวเสมอ
│   │   └── scg-mark.svg          # ตราสัญลักษณ์ช้างเผือกหกเหลี่ยมสำหรับ Favicon
│   └── data/                     # ย้าย/คงไฟล์ JSON ตัวอย่างทั้ง 6 ไฟล์
├── src/
│   ├── main.tsx
│   ├── App.tsx                   # HashRouter + Role Route Guards + Portal Routing
│   ├── index.css                 # SCG Red/White tokens, 44px ergonomics, print styles, reduced-motion
│   ├── domain/
│   │   ├── types.ts              # Strict TypeScript models (Unit, Household, Repair, Inspection, UserSession...)
│   │   ├── housingRules.ts       # Pure logic: RBAC, EOM calc, priority sort, quota usage, 3-option optimizer, fairness
│   │   ├── nlpSimulator.ts       # Pure Thai PII masking + 4-field extraction + manual fallback defaults
│   │   └── housingRules.test.ts  # Vitest unit tests (ครอบคลุม 9+ กรณีเดิม + Auth/Role separation)
│   ├── context/
│   │   └── HousingContext.tsx    # Shared React state + localStorage persistence + cross-view actions + toast/modal
│   ├── components/
│   │   ├── ScgLogo.tsx           # ตรา SCG & ชื่อองค์กร (ขาว-แดง)
│   │   ├── AccountMenu.tsx       # โปรไฟล์ผู้ใช้ + สลับบทบาทด่วน 1 คลิก + Reset Demo + Logout
│   │   ├── GlobalSearch.tsx      # ช่องค้นหาด่วนแยกสิทธิ์ตาม Portal
│   │   ├── NotificationBell.tsx  # กระดิ่งแจ้งเตือนคลิกเจาะตรงรายการ
│   │   ├── StatusBadges.tsx      # ป้าย 2 แกน, ความเร่งด่วน, สถานะงานซ่อม
│   │   ├── AccessibleModal.tsx   # Modal โฟกัสช่องแรกอัตโนมัติ + Trap Tab + Esc + คืนโฟกัสปลอดภัย
│   │   ├── ToastBanner.tsx       # Toast ล่างกลาง/บนที่ไม่บังปุ่มกระทำหลัก
│   │   └── RepairStepper.tsx     # Stepper 3 ขั้นหลัก + สาขาพักรอ (ON_HOLD)
│   ├── layouts/
│   │   ├── ResidentLayout.tsx    # พอร์ทัลพนักงาน (Top nav สะอาดตา เฉพาะเรื่องห้องพักของตน)
│   │   ├── AdminLayout.tsx       # คอนโซลผู้ดูแล (Left sidebar ขาว-แดง + Top bar)
│   │   └── ExecutiveLayout.tsx   # ศูนย์รายงานผู้บริหาร (Read-only + Print-ready + PDPA Mask)
│   └── pages/
│       ├── LoginPage.tsx         # หน้า Login SCG จริง + Quick-Sign-In Cards
│       ├── OverviewPage.tsx      # หน้าภาพรวม Admin (KPIs, 2 Queues, แยกกราฟโควตาบ้าน/หอพัก)
│       ├── ExecutiveSummaryPage.tsx # หน้าสรุปสำหรับผู้บริหาร
│       ├── ResidentHomePage.tsx  # หน้าหลักพนักงานผู้พักอาศัย + ข้อมูลห้อง D1-203
│       ├── MapPage.tsx           # แผนผัง SVG คงที่ + List toggle + Floor focus + Major-repair modal
│       ├── AllocationPage.tsx    # แนะนำ 3 ทางเลือก + คำนวณความเป็นธรรม + Race check modal
│       ├── RegistryPage.tsx      # ทะเบียนที่พัก 3 แท็บ (โควตา/ย้ายแผนก, ห้องพัก/เข้า-ออก, Clusters)
│       ├── RepairSubmitPage.tsx  # แจ้งซ่อมภาษาธรรมชาติ + แก้ 4 ช่อง + สลับกรอกเอง + แถบเตือนอันตรายสด
│       ├── RepairQueuePage.tsx   # คิวงานซ่อม + ค้นหา React-safe ไม่พัง Thai IME + Modal 4 สถานะ
│       └── PreventivePage.tsx    # รอบตรวจบำรุงรักษา (EOM) + บันทึก/ตัวอย่างอีเมล
└── (สำรองชุด Vanilla เดิมไว้ชั่วคราวที่ `apps/housing-mockup-vanilla-baseline/` ระหว่างย้ายระบบตามกติกา Safe Upgrades และตรวจสอบก่อนส่งมอบ)
```

---

## 5. แผนการรักษาคุณภาพและ UX/UI Guardrails ระหว่างย้ายเฟรมเวิร์ก

1. **ความเข้ากันได้แบบ Offline:** Vite bundle รวม CSS/JS/Icons ทั้งหมดไว้ในเครื่อง (ไม่ต้องพึ่ง `cdn.tailwindcss.com` อีกต่อไป!) พร้อมฟอนต์ Fallback Windows ภาษาไทย (`Noto Sans Thai`, `Leelawadee UI`, `Tahoma`) จึงเปิดพรีเซนต์ในโรงงานโดยไม่มีอินเทอร์เน็ตได้สมบูรณ์
2. **Thai IME & React Input Stability:** ช่องค้นหาใน React ผูก `useDeferredValue` หรือคุม controlled value ด้วย `compositionstart`/`compositionend` อย่างถูกต้อง เพื่อไม่ให้การกรองรายการทำลายสระ/วรรณยุกต์ภาษาไทยขณะพิมพ์
3. **เกณฑ์ Accessibility & Touch Target (`44px`):** ปุ่ม, Select, Input, Summary เปิดประวัติ, และตัวเลือกใน Modal สูงอย่างน้อย `44px` ทั้งหมด, `scroll-padding-top` กัน Sticky Header บัง, และรองรับคีย์บอร์ด (`Tab`, `Esc`, `role="alert"`, `aria-invalid`, `aria-current="page"`)
4. **ความปลอดภัยระหว่างย้ายฐานโค้ด (Safe Baseline Isolation):** คัดลอกชุด Vanilla เดิมใน `apps/housing-mockup/` ไปเก็บที่ `apps/housing-mockup-vanilla-baseline/` ก่อนเริ่มเขียนโค้ด React ลงใน `apps/housing-mockup/` เพื่อให้มีจุดย้อนกลับที่สมบูรณ์ตลอดการทดสอบ (หลังย้ายและผ่าน E2E ครบสามารถลบหรือเก็บตามผู้ใช้สั่ง)
5. **การทดสอบอัตโนมัติหลังสร้างเสร็จ:**
   - **Vitest Unit Tests:** รันทดสอบกฎธุรกิจทั้งหมด (9 กรณีเดิม + Auth/Route Guard + Dynamic Fairness)
   - **Production Build Check:** รัน `npm run build` ยืนยัน zero TypeScript/Vite bundle errors และไฟล์ทำงานได้จาก `vite preview`
   - **Headless Chrome CDP E2E & Visual Review:** ทดสอบจริงทั้ง Login → Resident Portal → Quick Switch ไป Admin Portal → Map/Allocation/Repair/Preventive → Quick Switch ไป Executive Portal บนความละเอียด `1440×900` และ `375×812` พร้อมเปิดดูภาพแคปเจอร์ยืนยันความสวยงามสีขาว-แดง SCG ทุกหน้าจอ


---

### อัปเดตเพิ่มเติม (2026-11-30): กราฟสรุปสถิติงานซ่อมรายเดือน / รายปี และแยกตามประเภท (`RepairAnalyticsPanel`)

1. **ขอบเขตและกติกาที่คงไว้ (`SW01`, `SW04` และ Proposal 6.3)**
   - **คำนวณเชิงสถิติล้วน**: นับยอดจาก `repairs.json` และรายการแจ้งซ่อมใหม่ใน State ปัจจุบันผ่าน Pure functions ใน `apps/housing-mockup/src/domain/repairAnalytics.ts` (re-export ใน `housingRules.ts`) — **ไม่มี** AI จัดกลุ่มปัญหาซ้ำ, พยากรณ์ความเสียหาย, ระบบ GIS หรือบัญชีช่างซ่อม
   - **บังคับสิทธิ์และ PDPA (`SW01`)**: แสดงเฉพาะ `ADMIN` และ `VIEWER` (ผู้บริหารซ่อนชื่อ-รหัสพนักงานผู้พักอาศัยทุกจุด), ฝั่ง `RESIDENT` ยังคงเข้าไม่ถึงหน้าวิเคราะห์รวม
   - **การเข้าถึง (Accessibility & Responsive)**: แสดงตัวเลขจำนวนครั้ง/สัดส่วน `%`/ป้ายระดับชัดเจนร่วมกับสี, ปุ่มและตัวกรองทุกชิ้นสูงอย่างน้อย `44px`, รองรับ Desktop (`1440×900`) และ Mobile (`375×812`)
2. **จุดที่เพิ่มในระบบ Mockup**
   - `public/data/repairs.json`: เพิ่มประวัติย้อนหลังที่ปิดงานแล้ว (`COMPLETED`) ปี 2567–2568 (`REP-044`..`REP-055` รวมเป็น 55 รายการ) เพื่อใช้เปรียบเทียบรายปี 2567–2569 และให้เห็นหมวดที่ระบบรองรับแต่ยังไม่พบงานจริง (`0 ครั้ง`) ในบางปี โดยไม่กระทบข้อมูลเคสเปิดค้างและเกณฑ์ Heatmap ช่วง `30D`/`90D`/`1Y`
   - `src/components/SummaryCharts.tsx` (`StackedColumnChart`) และ `src/components/RepairAnalyticsPanel.tsx`: สลับ `รายเดือน` (12 เดือน ม.ค.–ธ.ค.) / `รายปี` (เทียบ YoY), กรองปีและประเภทที่พัก (`บ้านเดี่ยว`/`หอพัก`), สลับสีแท่ง (`ตามสถานะ/เร่งด่วน` หรือ `บ้านเดี่ยว/หอพัก`), และสลับมุมมองประเภทงานซ่อมระหว่าง `ทุกหมวดที่ระบบรองรับ (6 หมวด + หมวดเพิ่มเติมจริง)` กับ `เฉพาะที่ซ่อมจริง`
   - วางใช้งานครบ 4 จุดตามบทบาท:
     - `/executive` ([ExecutiveSummaryPage.tsx](apps/housing-mockup/src/pages/ExecutiveSummaryPage.tsx)): การ์ดสรุปย่อในโหมด `แบบการ์ด` + กราฟเต็มในโหมด `ดูเป็นกราฟ`
     - `/executive/maintenance` ([PreventivePage.tsx](apps/housing-mockup/src/pages/PreventivePage.tsx)): แท็บใหม่ `กราฟสรุปสถิติงานซ่อม` (`?tab=analytics`) พร้อมคลิกเจาะต่อไปยังรายการซ่อมแบบ PDPA-safe
     - `/admin` ([OverviewPage.tsx](apps/housing-mockup/src/pages/OverviewPage.tsx)): แสดงกราฟเต็มในโหมด `ดูเป็นกราฟ`
     - `/admin/repairs` ([RepairQueuePage.tsx](apps/housing-mockup/src/pages/RepairQueuePage.tsx)): ปุ่ม `ดูกราฟสถิติ` แบบพับเก็บเป็นค่าเริ่มต้น เพื่อไม่ดันคิวงานซ่อมประจำวัน
3. **ขอบเขตการทวนสอบ**
   - Unit tests (`src/domain/repairAnalytics.test.ts` ร่วมกับ `npm test`: 7 ไฟล์ 41 เคส), `tsc --noEmit && vite build`, และ Headless Chrome CDP E2E (`1440×900`, `375×812`, Role Guard `RESIDENT`, PDPA `VIEWER`, และอัปเดตสดเมื่อส่งใบแจ้งซ่อมใหม่)
