CREATE TABLE IF NOT EXISTS schema_migrations (
  id TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS scenarios (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  listing_title TEXT NOT NULL,
  condition TEXT NOT NULL,
  description TEXT NOT NULL,
  persona TEXT NOT NULL,
  config JSONB NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE scenarios
  ADD COLUMN IF NOT EXISTS asking_price_pkr INTEGER,
  ADD COLUMN IF NOT EXISTS floor_price_pkr INTEGER,
  ADD COLUMN IF NOT EXISTS display_prices JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS category TEXT,
  ADD COLUMN IF NOT EXISTS defects JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS missing_accessories JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS image_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS image_url TEXT NULL,
  ADD COLUMN IF NOT EXISTS seller_name TEXT,
  ADD COLUMN IF NOT EXISTS seller_joined TEXT,
  ADD COLUMN IF NOT EXISTS created_by_user_id TEXT NULL,
  ADD COLUMN IF NOT EXISTS is_custom BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS negotiation_sessions (
  id UUID PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  scenario_id TEXT NOT NULL REFERENCES scenarios(id),
  status TEXT NOT NULL,
  list_price INTEGER NOT NULL,
  reservation_price INTEGER NOT NULL,
  current_ask INTEGER NOT NULL,
  flexibility_bps INTEGER NOT NULL,
  patience INTEGER NOT NULL DEFAULT 100,
  max_rounds INTEGER NOT NULL DEFAULT 6,
  current_round INTEGER NOT NULL DEFAULT 0,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  last_turn_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ,
  final_offer INTEGER,
  deal_score INTEGER,
  process_score INTEGER,
  final_result JSONB,
  CONSTRAINT chk_reservation_positive CHECK (reservation_price > 0),
  CONSTRAINT chk_reservation_below_list CHECK (reservation_price < list_price),
  CONSTRAINT chk_ask_above_reservation CHECK (current_ask >= reservation_price),
  CONSTRAINT chk_list_positive CHECK (list_price > 0),
  CONSTRAINT chk_patience_range CHECK (patience BETWEEN 0 AND 100),
  CONSTRAINT chk_current_round_range CHECK (current_round BETWEEN 0 AND 6),
  CONSTRAINT chk_max_rounds CHECK (max_rounds = 6),
  CONSTRAINT chk_status_valid CHECK (status IN ('active', 'deal', 'walked_away', 'expired'))
);

ALTER TABLE negotiation_sessions
  ADD COLUMN IF NOT EXISTS timed_challenge BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS display_currency TEXT NOT NULL DEFAULT 'PKR',
  ADD COLUMN IF NOT EXISTS fx_rate_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE TABLE IF NOT EXISTS rounds (
  id UUID PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES negotiation_sessions(id) ON DELETE CASCADE,
  round_number INTEGER NOT NULL,
  request_id UUID NOT NULL,
  offer_amount INTEGER NOT NULL,
  tactic TEXT NOT NULL,
  classification TEXT NOT NULL,
  seller_response TEXT NOT NULL,
  counteroffer INTEGER,
  patience_after INTEGER NOT NULL,
  ask_after INTEGER NOT NULL,
  event_flags JSONB NOT NULL DEFAULT '{}'::jsonb,
  response_json JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_round_number_range CHECK (round_number BETWEEN 1 AND 6),
  CONSTRAINT chk_offer_positive CHECK (offer_amount > 0),
  CONSTRAINT chk_tactic_valid CHECK (tactic IN ('none', 'justify_value', 'split_difference', 'walk_away_bluff', 'cite_flaw')),
  CONSTRAINT uq_session_round UNIQUE (session_id, round_number),
  CONSTRAINT uq_session_request UNIQUE (session_id, request_id)
);

ALTER TABLE rounds DROP CONSTRAINT IF EXISTS chk_tactic_valid;
ALTER TABLE rounds ADD CONSTRAINT chk_tactic_valid
  CHECK (tactic IN ('none', 'justify_value', 'split_difference', 'walk_away_bluff', 'cite_flaw'));

ALTER TABLE "user"
  ADD COLUMN IF NOT EXISTS country TEXT,
  ADD COLUMN IF NOT EXISTS currency TEXT NOT NULL DEFAULT 'PKR';

CREATE INDEX IF NOT EXISTS idx_negotiation_sessions_user_started
  ON negotiation_sessions (user_id, started_at DESC);

CREATE INDEX IF NOT EXISTS idx_rounds_session_round
  ON rounds (session_id, round_number);

CREATE INDEX IF NOT EXISTS idx_scenarios_active
  ON scenarios (active);

CREATE INDEX IF NOT EXISTS idx_scenarios_custom_owner
  ON scenarios (is_custom, created_by_user_id);
