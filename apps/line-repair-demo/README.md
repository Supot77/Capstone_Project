# LINE Repair Reporting Demo (`line-repair-demo`)

โปรเจกต์ตัวอย่างสำหรับทดสอบระบบแจ้งซ่อมผ่าน **กลุ่ม LINE** แบบใช้งานจริง:
- **LINE Messaging API** (`@line/bot-sdk`): ตรวจ Signature, รับข้อความ `#แจ้งซ่อม ...` ในกลุ่ม, ตอบ Flex Message ให้ตรวจสอบ 4 ช่องก่อนยืนยัน
- **Gemini API** (`@google/genai` + `gemini-4-hydrogen`): สกัด JSON 4 ช่อง (`category`, `location`, `urgency`, `summary`) + `is_dangerous`
- **PII Masking** (`src/pii.js`): ตัดเบอร์โทร เลขบัตร 13 หลัก และอีเมลก่อนส่งเข้า Gemini
- **Supabase PostgreSQL** (`@supabase/supabase-js`): บันทึก `DRAFT` → กดปุ่มยืนยันแล้วเปลี่ยนเป็น `OPEN`

---

## ขั้นตอนการใช้งาน

### 1. สร้างตารางใน Supabase
1. เปิด **Supabase → SQL Editor**
2. นำคำสั่งใน [`supabase/schema.sql`](./supabase/schema.sql) ไปวางและกด **Run**

### 2. ตั้งค่าไฟล์ `.env`
คัดลอก `.env.example` เป็น `.env` แล้วใส่คีย์ทั้ง 5 ตัว:
```powershell
Copy-Item .env.example .env
```
- `LINE_CHANNEL_SECRET` และ `LINE_CHANNEL_ACCESS_TOKEN` จาก LINE Developers
- `GEMINI_API_KEY` จาก Google AI Studio
- `SUPABASE_URL` และ `SUPABASE_SERVICE_ROLE_KEY` จาก Supabase (`Project Settings → API`)

### 3. รัน Server
```powershell
npm run dev
```
เช็คสถานะได้ที่ `http://localhost:3000/health`

### 4. เปิด HTTPS Tunnel และผูก Webhook
เปิด Terminal อีกหน้าต่างแล้วรัน (เลือกอย่างใดอย่างหนึ่ง):
```powershell
cloudflared tunnel --url http://localhost:3000
# หรือ
ngrok http 3000
```
นำ URL ที่ได้ + `/webhook` ไปใส่ใน **LINE Developers → Messaging API → Webhook URL** แล้วกด **Verify** และเปิด **Use webhook**

### 5. ทดสอบในกลุ่ม LINE
เชิญบอทเข้ากลุ่ม แล้วลองพิมพ์:
- เคสปกติ: `#แจ้งซ่อม บ้าน 15/2 ก๊อกน้ำอ่างล้างจานซึม ติดต่อ 081-234-5678`
- เคสอันตราย: `#แจ้งซ่อม หอพักชาย ห้อง 204 ปลั๊กไฟมีเสียงเปรี๊ยะๆ กับกลิ่นไหม้`
