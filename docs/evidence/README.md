# หลักฐานประกอบการอ้างอิงโครงงาน (Project Evidence)

โฟลเดอร์นี้รวบรวมหลักฐานจากการเก็บความต้องการ (Requirements Gathering) และการประชุมกับผู้เกี่ยวข้องเพื่อใช้อ้างอิงในการออกแบบ พัฒนา และปรับขอบเขตโครงงาน

## รายการหลักฐาน

### 1. [2026-12-01-project-requirements/](2026-12-01-project-requirements/) — การประชุมเก็บ Project Requirements รอบที่ 1 (40 นาทีแรก)
- **ไฟล์สื่อต้นฉบับ (เก็บไว้ในเครื่องตาม `.gitignore`):**
  - วิดีโอเต็ม: `recordings/new-meeting/Project Requirements _1-20261201_130223-Meeting Recording.mp4` (`01:25:20` / `5120.00s`)
  - เสียงที่ตัด 40 นาทีแรก: `recordings/new-meeting/Project Requirements _1-20261201_130223-Meeting Recording.first40m.wav` (`00:40:00` / `2400.00s`, 16 kHz mono WAV)
- **ไฟล์หลักฐานบทถอดเสียง (ในโฟลเดอร์นี้):**
  - [Markdown (มี Timestamp)](2026-12-01-project-requirements/Project%20Requirements%20_1-20261201_130223-Meeting%20Recording.first40m.md)
  - [Plain Text](2026-12-01-project-requirements/Project%20Requirements%20_1-20261201_130223-Meeting%20Recording.first40m.txt)
  - [SRT Subtitles](2026-12-01-project-requirements/Project%20Requirements%20_1-20261201_130223-Meeting%20Recording.first40m.srt)
  - [Segments JSONL](2026-12-01-project-requirements/Project%20Requirements%20_1-20261201_130223-Meeting%20Recording.first40m.segments.jsonl)
  - [Metadata JSON](2026-12-01-project-requirements/Project%20Requirements%20_1-20261201_130223-Meeting%20Recording.first40m.metadata.json)
  - [Repairs JSON](2026-12-01-project-requirements/Project%20Requirements%20_1-20261201_130223-Meeting%20Recording.first40m.repairs.json)
- **ข้อมูลการถอดเสียง (ASR):** `faster-whisper` (`Pathumma-whisper-th-large-v3`, `cuda`, `float16`), `language: "th"`, `94` segments (`flagged_count: 0`, `repaired_count: 0`, `monotonic_timestamps_ok: true`, `remaining_repetition_loops: 0`, จบที่ `2399.82s`)

#### ขอบเขตและข้อจำกัดในการอ้างอิง (Verification Boundaries)
- **ช่วงเนื้อหา:** นาที `00:00:00 – 00:38:24` เป็นการหารือความต้องการของระบบบริหารจัดการบ้านพักอาศัยพนักงานและแจ้งซ่อม ส่วนนาที `00:38:24 – 00:40:00` เริ่มเปลี่ยนเข้าสู่หัวข้อของกลุ่มที่ 2 (ระบบ e-Training) และช่วง `00:40:00 – 01:25:20` ยังไม่ได้ถอดเสียง
- **สถานะข้อความ:** เป็นบทถอดเสียงดิบจาก ASR (ยังไม่ผ่านการตรวจแก้คำเฉพาะ ชื่อบุคคล ตำแหน่ง หรือคำศัพท์เทคนิคด้วยมือ และมีอักขระ `\ufffd` ท้าย segment 4 จุดจากรอยต่อ BPE)
- **การนำไปใช้ปรับขอบเขต:** ความเห็นหรือความต้องการที่พูดคุยในคลิปเป็นข้อมูลนำเข้าจากผู้มีส่วนได้ส่วนเสีย การเปลี่ยนแปลงขอบเขตโครงงานอย่างเป็นทางการต้องยืนยันร่วมกับทีมและอาจารย์ที่ปรึกษาก่อนปรับข้อเสนอโครงการ ([docs/proposal/Proposal-AI-Driven-Workforce-Housing-Management-MK.docx](../proposal/Proposal-AI-Driven-Workforce-Housing-Management-MK.docx))
