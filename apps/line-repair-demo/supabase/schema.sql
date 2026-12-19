-- Run this in Supabase -> SQL Editor
CREATE TABLE IF NOT EXISTS repairs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_code TEXT UNIQUE NOT NULL,         -- e.g. REP-20261218-A1B2
  line_group_id TEXT,                      -- Group ID (null if sent in 1-on-1 chat)
  line_user_id TEXT NOT NULL,              -- LINE userId of reporter
  masked_text TEXT NOT NULL,               -- Text after PII masking
  category TEXT NOT NULL,                  -- ไฟฟ้า | ประปา | โครงสร้าง | แอร์ | อื่นๆ
  location TEXT NOT NULL,                  -- House / dorm / room
  urgency TEXT NOT NULL,                   -- ปกติ | ด่วน | อันตรายเร่งด่วน
  summary TEXT NOT NULL,                   -- Short symptom summary
  is_dangerous BOOLEAN DEFAULT FALSE,      -- Danger flag for priority triage
  status TEXT NOT NULL DEFAULT 'DRAFT',    -- DRAFT -> OPEN -> IN_PROGRESS -> DONE (or CANCELLED)
  created_at TIMESTAMPTZ DEFAULT NOW(),
  confirmed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_repairs_status_danger
  ON repairs (status, is_dangerous DESC, created_at DESC);

-- Resident memory table: remembers each LINE user's house/dorm room
-- and holds a pending repair description during first-time onboarding.
CREATE TABLE IF NOT EXISTS residents (
  line_user_id TEXT PRIMARY KEY,
  display_name TEXT,
  default_location TEXT,
  pending_repair_text TEXT,
  pending_group_id TEXT,
  pending_updated_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);


-- 1) สร้างตารางช่าง (Technicians)
CREATE TABLE IF NOT EXISTS public.technicians (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,                    -- เช่น ช่างช้อป, ช่างเฮิร์บ, ช่างกลอง, ช่างเน็ค
  specialty TEXT NOT NULL CHECK (
    specialty IN ('ไฟฟ้า', 'ประปา', 'ระบบเครือข่าย', 'โครงสร้าง', 'แอร์', 'อื่นๆ')
  ),
  line_user_id TEXT,                            -- LINE userId ของช่าง (เติมทีหลังได้; ไม่ใส่ UNIQUE เผื่อใช้ไอดีตัวเองทดสอบหลายช่าง)
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index สำหรับค้นหาช่างที่รับงานตามหมวดหมู่
CREATE INDEX IF NOT EXISTS idx_technicians_active_specialty
  ON public.technicians (specialty, is_active)
  WHERE is_active = TRUE;

-- เปิด RLS (บอทใช้ service_role จึงยังอ่าน/เขียนได้ปกติ)
ALTER TABLE public.technicians ENABLE ROW LEVEL SECURITY;

-- 2) ใส่ข้อมูลช่างเริ่มต้น 4 คน ตามที่อาจารย์กำหนด
INSERT INTO public.technicians (name, specialty)
VALUES
  ('ช่างช้อป', 'ไฟฟ้า'),
  ('ช่างเฮิร์บ', 'ประปา'),
  ('ช่างกลอง', 'ระบบเครือข่าย'),
  ('ช่างเน็ค', 'โครงสร้าง')
ON CONFLICT (name) DO NOTHING;

-- 3) เพิ่มคอลัมน์ใน public.repairs (ไม่กระทบข้อมูล 4 แถวเดิม)
ALTER TABLE public.repairs
  ADD COLUMN IF NOT EXISTS assigned_technician_id UUID
    REFERENCES public.technicians(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS notified_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS notify_status TEXT CHECK (
    notify_status IN ('PENDING', 'SENT', 'FAILED', 'UNASSIGNED')
  );

-- Index บน Foreign Key (best practice ของ Postgres)
CREATE INDEX IF NOT EXISTS idx_repairs_assigned_technician_id
  ON public.repairs (assigned_technician_id)
  WHERE assigned_technician_id IS NOT NULL;

-- (แนะนำ) เปิด RLS บน repairs ด้วยเพื่อปิดแจ้งเตือน Critical ที่พบก่อนหน้า
-- ALTER TABLE public.repairs ENABLE ROW LEVEL SECURITY;

-- 4) ตรวจสอบผลลัพธ์หลังรัน
SELECT name, specialty, line_user_id, is_active
FROM public.technicians
ORDER BY created_at;


ALTER TABLE "public"."repairs" ENABLE ROW LEVEL SECURITY;