-- SliceGuard AI PostgreSQL Schema (Neon)
-- Preserves Better Auth's existing "user", "session", "account", and "verification" tables.

ALTER TABLE "user"
  ADD COLUMN IF NOT EXISTS default_filament TEXT NOT NULL DEFAULT 'PLA',
  ADD COLUMN IF NOT EXISTS speed_unit TEXT NOT NULL DEFAULT 'mm/min',
  ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'user';

CREATE TABLE IF NOT EXISTS printer_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  nozzle_mm NUMERIC(3,2) NOT NULL DEFAULT 0.40,
  hotend_max_c INTEGER NOT NULL DEFAULT 260,
  bed_max_c INTEGER NOT NULL DEFAULT 100,
  build_x_mm INTEGER NOT NULL DEFAULT 220,
  build_y_mm INTEGER NOT NULL DEFAULT 220,
  build_z_mm INTEGER NOT NULL DEFAULT 250,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS print_analyses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  printer_id UUID REFERENCES printer_profiles(id) ON DELETE SET NULL,
  file_name TEXT NOT NULL,
  filament_type TEXT NOT NULL CHECK (filament_type IN ('PLA','PETG','ABS','ASA','TPU')),
  parsed_telemetry JSONB NOT NULL,
  photo_data_url TEXT,
  risk_score INTEGER NOT NULL CHECK (risk_score BETWEEN 0 AND 100),
  risk_level TEXT NOT NULL CHECK (risk_level IN ('low','medium','high','critical')),
  diagnosis_summary TEXT NOT NULL,
  failure_modes JSONB NOT NULL,
  slicer_fixes JSONB NOT NULL,
  model_version TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS analysis_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  analysis_id UUID UNIQUE NOT NULL REFERENCES print_analyses(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  was_accurate BOOLEAN NOT NULL,
  actual_outcome TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS daily_usage (
  user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  usage_date DATE NOT NULL DEFAULT CURRENT_DATE,
  request_count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, usage_date)
);

CREATE INDEX IF NOT EXISTS idx_printers_user
  ON printer_profiles (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_analyses_user
  ON print_analyses (user_id, created_at DESC);
