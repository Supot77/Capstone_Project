---
title: คู่มือใช้งาน draw.io แบบใหม่ (Fusion UI v33.0.1) สำหรับสร้าง ER / Class / Sequence Diagram
type: knowledge-guide
project: scg-housing-capstone
updated: 2026-12-18
tags:
  - drawio
  - fusion-ui
  - knowledge-base
  - diagramming
  - sequence-diagram
---

# คู่มือใช้งาน draw.io แบบใหม่ (Fusion UI v33.0.1)

> **แหล่งความรู้คู่ขนานสำหรับ Agent:** ทีมได้บันทึกองค์ความรู้นี้เป็น Skill ไว้ที่ [.agents/skills/drawio-fusion/SKILL.md](../../.agents/skills/drawio-fusion/SKILL.md) เพื่อใช้อัตโนมัติในอนาคตเมื่อสั่งงานเกี่ยวกับ `app.diagrams.net` หรือไฟล์ `.drawio`  
> **ตรวจสอบจากหน้าเว็บจริง:** `https://app.diagrams.net/` (`draw.io Version 33.0.1`, โหมด **Fusion UI**, อ้างอิงจากแท็บ `The Last Project Diagram.drawio - Sequence`)

---

## 1. โฉมใหม่ของ draw.io Fusion UI ต่างจากแบบเดิมอย่างไร

draw.io เวอร์ชัน 33.0.1 ใช้หน้าตาแบบ **Fusion** ที่ย่อแถบเมนูยาวด้านบนให้สะอาดและเปิดพื้นที่วาดภาพมากขึ้น โดยจัดโครงสร้างเป็น 6 ส่วนหลัก:

1. **แถบบนซ้าย:** เมนู `File`, ชื่อไฟล์ (คลิกเพื่อ `Rename`) พร้อมสถานะบันทึก (`Last change ... ago`), ปุ่มเปิด/ปิดแถบ Shapes (`Ctrl+Shift+K`), `Undo (Ctrl+Z)`, `Redo (Ctrl+Y)`
2. **แถบเครื่องมือกลาง (Tools pill):** `Select (V)`, `Interact (H)`, `Shape (D)`, `Connector (C)`, `Text (A)`, และปุ่ม **`Insert (+)`**
3. **แถบบนขวา:** `Search (/)`, `Comments`, ปุ่มเปิด/ปิดแถบ Format (`Ctrl+Shift+P`), เมนู **`More (...)`**, และปุ่ม **`Share`** (`Share...`, `Publish...`, `Export...`, `Presentation mode...`, ฯลฯ)
4. **แถบซ้าย (`Shapes`):** ช่อง `Search shapes`, `Scratchpad`, `General` (45 รูปทรง), หมวดที่พับอยู่ (`Misc`, `Advanced`, `Basic`, `Arrows`, `Flowchart`, `Entity relation`, `UML`) และปุ่ม **`Libraries`** ด้านล่าง (เปิดแผงเลือกคลังรูปทรงแบบ inline เช่น `UML 2.5`, `C4`, `Data Flow Diagram`, `BPMN 2.0`)
5. **แถบขวา (`Format`):** แสดงแท็บตามบริบท:
   - **เมื่อยังไม่เลือกวัตถุ:** มีแท็บ **`Page`** และ **`Diagram`** (หัวแถบ `Page v` ใช้สลับไป `Arrange my diagram`, `Find/replace`, `Layers`, `Tags`, `Data`, `Comments`, `Animation`, `Action`, `Generate`, `Show tool rail`)
   - **เมื่อเลือก Shape/Connector:** เปลี่ยนเป็นแท็บ **`Style`**, **`Text`**, **`Arrange`** พร้อมแถบเครื่องมือลอย (`Line`, `Fill`, `Shape`, `Text`, `Arrange`, `More`)
6. **แถบล่าง:** ซ้ายเป็นตัวสลับหน้า (`All pages`, แท็บ `ER`, `Class`, `Sequence`, ปุ่ม `+`) ขวาเป็นตัวคุมการซูม (`Zoom out`, `Zoom (%)`, `Zoom in`, `Fit window` `Ctrl+Shift+H`)

> **สลับกลับแบบเดิมชั่วคราว:** กด `More (...)` -> `Switch to Classic UI` ได้เสมอ และสลับโหมดสีได้ที่ `More (...)` -> `Appearance` (`Light` / `Dark` / `Automatic`)

---

## 2. ช่องทางสร้างแผนภาพใน `Insert (+)` แบบใหม่

กดปุ่ม **`+` (Insert)** ที่แถบกลาง จะแบ่งเป็น 2 กลุ่ม:

- **Add:** `Shape...`, `Sticky note (S)`, `Draw (X)`, `Image...`, `Table`, `Link... (L)`, `Self-arranging container`, `Custom shape...`, `Polygon...`
- **Create from (สร้างแผนภาพจากข้อมูล/โค้ด/คำสั่ง):**
  1. **`Mermaid, PlantUML or SQL`** *(แนะนำสำหรับ ER / Class / Sequence)*
     - **Mermaid:** เลือก Format = **`Diagram`** (ค่าเริ่มต้น) เพื่อแปลงเป็น Shape และเส้นเชื่อมที่แก้ไขต่อได้จริงใน draw.io (มีตัวอย่าง 12 แบบ รวมถึง `Sequence`, `Class`, `Entity relation`, `Flowchart`, `Architecture`) หรือเลือก `Image` หากต้องการภาพนิ่ง
     - **PlantUML:** รองรับ `@startuml ... @enduml` พร้อม `skinparam` มีตัวอย่าง 8 แบบ (`Sequence`, `Use case`, `Class`, `Activity`, `Component`, `State`, `Mindmap`, `Gantt`) แปลงเป็น `Diagram` หรือ `Image` ได้
     - **SQL:** วางคำสั่ง `CREATE TABLE ...` เพื่อสร้างตาราง ER แบบแก้ไขได้ทันที (มีตัวอย่าง 3 แบบ: `Online shop`, `Blog`, `School`)
  2. **`Generate...`**
     - เปิดแผง AI Chat ทางด้านขวา (แทนที่ Format ชั่วคราว กด `Back to Format` เพื่อกลับ)
     - พิมพ์คำอธิบายหรือกด `Attach (+)` เพื่อแนบ `File`, `Page` ปัจจุบัน หรือ `Selection` ให้ AI ช่วยสร้างหรือปรับแก้แผนภาพ
  3. **`Text or outline`** ("From text")
     - วางรายการแบบย่อหน้า เลือก **Type** ได้ 11 แบบ (`List`, `Table`, `Diagram`, `Circle`, `Horizontal/Vertical flow`, `Vertical/Horizontal/Radial/Balloon tree`, `Mindmap`) โดยติ๊ก `Editable` ไว้เป็นค่าเริ่มต้น
  4. **`Spreadsheet (CSV)`**
     - นำเข้าข้อมูลตารางพร้อม directive `# label:`, `# style:`, `# parentstyle:`, `# namespace:`, `# connect:` (มีตัวอย่าง `Org chart` และ `Process`)
  5. **`Template...`** — เทมเพลตสำเร็จรูปกว่า 400 แบบ

---

## 3. เครื่องมือจัดระเบียบและแต่งสไตล์อัตโนมัติ (Smart Arrange & Theme)

### จัดวางอัตโนมัติ (`More (...) -> Arrange`)
- **`Arrange my diagram...`** และ **`Tidy up...`** เปิดแผงขวา **Arrange my diagram**:
  - ตรวจจับการซ้อนทับและเส้นตัดกันใน Selection (เช่น `6 shapes overlap` หรือ `No crossings or overlaps`)
  - การ์ด **`Tidy up`** (`Suggested`) แสดงจำนวน shape ที่จะขยับล่วงหน้า พร้อมปุ่ม `Details`
  - มี **11 รูปแบบเลย์เอาต์**: `Flow, top to bottom`, `Flow, left to right`, `Tree, top to bottom`, `Tree, left to right`, `Org chart`, `Radial tree`, `Mindmap`, `Balloon tree`, `Spread out`, `Circle`, `Connectors only`
  - ปรับระยะห่างได้ 3 ระดับ: `Compact`, `Normal`, `Airy`
- **`Layout settings...`** ปรับละเอียดได้ถึงระยะห่าง (`Between shapes`, `Between levels`), ทิศทาง (`↓ → ↑ ←`), รูปแบบเส้น (`Right angles | Straight | Keep existing style`), มุมโค้ง (`Sharp | Rounded | Curved`), `Resize shapes to fit their labels` และ `Edit as JSON`
- **`Layout`** มี `Run last layout (Ctrl+Alt+T)`, `Orthogonal routing...`, `Parallels...`

### แต่งธีมทั้งหน้าอย่างรวดเร็ว (`Diagram` tab และ `Page` tab)
- **`Page` tab -> `Automatic default style`:** เปิดไว้เพื่อให้ shape ที่สร้างใหม่ได้โทนสีอ่อนแยกตามประเภทอัตโนมัติ
- **`Diagram` tab:**
  - *Style:* เปิด/ปิด `Rounded`, `Sketch`, `Shadow`
  - *Automatic:* `Style my diagram automatically`, `Keep my colors`
  - *Theme:* `Calm`, `Default`, `Tonal`, `Warm`, `Outline`, `Contrast`, `Night`, `Bold`, `Mono`
  - *Classic colors:* `Sand`, `Teal`, `Navy`, `Sage`, `Cream`, `Blush`, `Aqua`, `Coral`, `Apricot`, `Sky`

---

## 4. แนวทางประยุกต์ใช้กับ `The Last Project Diagram.drawio` (ER / Class / Sequence)

อ้างอิงโครงสร้างต้นแบบใน [2026-12-16-system-er-class-sequence-blueprint.md](2026-12-16-system-er-class-sequence-blueprint.md):

1. **นำเข้า Sequence / Class Diagram จาก Blueprint อย่างรวดเร็ว:**
   - คัดลอกบล็อก Mermaid (`sequenceDiagram` หรือ `classDiagram`) จากเอกสาร Blueprint ทีละ Flow (เพื่อให้ขนาดรูปไม่แน่นเกินไป)
   - ใช้ `Insert (+) -> Mermaid, PlantUML or SQL` -> เลือก `Mermaid` -> ตรวจให้แน่ใจว่า Format เป็น **`Diagram`** -> กด `Preview` -> กด `Insert`
2. **เติมรายละเอียด Sequence Diagram ด้วยคลัง `UML` / `UML 2.5`:**
   - ในหมวด `UML` (65 รูปทรง) มีรูปทรง Sequence ครบชุด: `Lifeline`, `Actor Lifeline`, `Boundary Lifeline`, `Entity Lifeline`, `Control Lifeline`, `Frame`, `Destruction`, `Activation Bar`, `Found Message`, `Synchronous Invocation`, `Self Call`, `Callback`, `Message`, `Return`
   - หากต้องการรูปทรงเพิ่ม เปิด `Libraries -> Software -> UML 2.5` (155 รูปทรง) หรือค้นคำว่า `lifeline` ใน `Search shapes`
3. **ข้อควรระวังเมื่อทำใน Dark Mode และการ Export:**
   - Fusion Dark Mode แสดงสีปรับอัตโนมัติ (`Adaptive colors`) และเก็บค่าสีฐานไว้ในช่อง `Fill color (light)` / `Font color (light)`
   - ก่อน Export เป็น PNG/PDF สำหรับรายงานหรือสไลด์ แนะนำสลับ `More (...) -> Appearance -> Light` เพื่อเช็กความคมชัดและพื้นหลังจริง
   - แท็บ `ER` ปัจจุบันจัดวางแบบ Chen (89 shapes, `Monospace 12 px`, `Grid 10 pt`, `Page view: ON`) หากต้องการทดลองใช้ `Tidy up` ควรทำซ้ำหน้า (`Page Options -> Duplicate page`) ก่อนเพื่อกันการจัดตำแหน่งเดิมเคลื่อน

---

## 5. เกร็ดสำหรับแก้ไข XML โดยตรง (`Edit diagram...`)

- เข้าได้ที่ `More (...) -> Edit -> Edit diagram...` (รองรับโครงสร้าง `<mxGraphModel><root>...</root></mxGraphModel>` ของหน้านั้น ๆ)
- ใน Fusion v33.0.1 หน้าต่างนี้ใช้ตัวแก้ไขแบบ virtualized (CodeMirror 6) หากคัดลอกโค้ดจากหน้าจอให้ใช้ปุ่ม **`Copy`** ในหน้าต่างนั้นโดยตรง หรือนำเข้าไฟล์ `.drawio` ทั้งชุดผ่าน `File -> Import from`
