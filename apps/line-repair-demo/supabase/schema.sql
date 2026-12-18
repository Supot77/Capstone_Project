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
