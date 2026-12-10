# SliceGuard AI — Design

## What it is

SliceGuard AI is a pre-flight FDM 3D-print inspector. A user uploads a
G-code file, the browser extracts telemetry from it, and an AI audit
returns a risk score, a diagnosis, the likely failure modes, and the
slicer settings to change — before any filament is wasted.

Target users: FDM printer owners, makers, students, and small print farms
who print in PLA, PETG, ABS, ASA, or TPU and want to catch bad slicer
settings early.

## User stories

### US-01 — Inspect a G-code file
**As a** printer owner, **I want** to upload a `.gcode` file and see its
telemetry at once, **so that** I know what the file actually asks my
printer to do.

Acceptance criteria:
- Drag-and-drop or file picker accepts `.gcode` only; other files show an error.
- `parseGcodeText` runs in the browser; telemetry pills appear before submit.
- Pills show slicer, line count, max Z, layer count, hotend/bed temps,
  print/travel speed, fan speeds, retraction count, and bed leveling.

### US-02 — Get an AI audit
**As a** printer owner, **I want** an AI risk score and slicer fixes for my
file, filament, and printer, **so that** I can fix settings before printing.

Acceptance criteria:
- Filament selector offers PLA, PETG, ABS, ASA, TPU; printer selector lists
  saved printers from `GET /api/printers` (optional).
- `POST /api/analyses` sends `{ fileName, filamentType, printerId, telemetry, photoDataUrl }`.
- On `201`, the page shows a Risk Score badge, Diagnosis Summary, Failure
  Modes with severity and Z-zone, and a Current vs. Recommended fixes table.
- On `429`, the page shows the quota error and does not show a fake result.
- Loading spinner is shown while the audit runs; errors are shown as alerts.

### US-03 — Add an optional failed-print photo
**As a** printer owner, **I want** to attach a photo of a failed print,
**so that** the audit has more context than numbers alone.

Acceptance criteria:
- JPG/PNG/WebP only; the photo is resized in the browser to max 1280 px
  wide and compressed to JPEG quality 0.8 via `src/lib/image-compress.ts`.
- A preview is shown; the photo can be removed before submit.
- The compressed `data:image/jpeg;base64,...` URL is sent as `photoDataUrl`.

### US-04 — Manage printer profiles
**As a** printer owner, **I want** to create, list, edit, and delete printer
profiles, **so that** audits use my real hardware limits.

Acceptance criteria:
- Create uses `POST /api/printers`, edit uses `PATCH /api/printers/[id]`,
  delete uses `DELETE /api/printers/[id]` with a confirmation step.
- Form fields: name, nozzle (mm), hotend max (°C), bed max (°C),
  build X/Y/Z (mm), notes (nullable).
- Loading, empty, and error states are all shown.

### US-05 — Review past inspections
**As a** printer owner, **I want** to search and filter my past inspections,
**so that** I can find what went wrong before.

Acceptance criteria:
- `GET /api/analyses?search=&riskLevel=&page=1&limit=10` drives the list.
- Search by file name, risk-level filter, and pagination (10 per page) work.
- Each item opens a detail modal/drawer with summary, failure modes, and fixes.
- Delete uses `DELETE /api/analyses/[id]` and refreshes the list.

### US-06 — See insights on a dashboard
**As a** printer owner, **I want** a dashboard of my inspections,
**so that** I can see my most common failures and my AI quota.

Acceptance criteria:
- `GET /api/stats` drives the page.
- Shows total inspections, average risk score, daily quota used/limit,
  risk distribution (Pie + Bar), top failure modes (Bar), and feedback
  accuracy % with total feedback count.
- Loading and error states are shown; empty charts show "No data yet."

### US-07 — Give feedback on a diagnosis
**As a** printer owner, **I want** to say whether a diagnosis was accurate,
**so that** the product can learn which audits to trust.

Acceptance criteria:
- After a result, "Was this diagnosis accurate?" offers Yes / No and an
  optional "actual outcome" note.
- Submit calls `POST /api/analyses/[id]/feedback` with
  `{ wasAccurate, actualOutcome }` and shows a saved message.

### US-08 — Set my preferences
**As a** signed-in user, **I want** to see my account and set a default
filament and speed unit, **so that** new inspections start with my defaults.

Acceptance criteria:
- Account name, email, and email-verified state come from the Better Auth session.
- Default filament (PLA/PETG/ABS/ASA/TPU) and speed unit (mm/min / mm/s)
  are saved via `/api/user/preferences` and reloaded on visit.

## Architecture

```mermaid
flowchart LR
  User["User (browser, 360px–desktop)"]
  UI["Next.js App Router UI\n/ /inspect /printers /history\n/dashboard /settings"]
  Parser["Client G-code parser\nsrc/lib/gcode-parser.ts"]
  Compress["Client image compress\nsrc/lib/image-compress.ts"]
  API["Next.js API routes\n/api/printers /api/analyses\n/api/stats /api/user/preferences"]
  Auth["Better Auth\nemail + OTP"]
  AI["AI audit (Gemini)\nsrc/lib/ai.ts + prompts"]
  DB[("Neon PostgreSQL\nprinters, analyses,\nfeedback, user")]

  User --> UI
  UI --> Parser
  UI --> Compress
  UI --> API
  API --> Auth
  API --> AI
  API --> DB
```

Flow (Level 3 AI pipeline, 7 steps):
1. Upload — `.gcode` is read in the browser.
2. Parse — `parseGcodeText` extracts telemetry client-side.
3. Compress — optional photo is resized to 1280 px, JPEG 0.8.
4. Submit — telemetry + filament + printer + photo go to `POST /api/analyses`.
5. Validate — server validates the payload and the owner (see `src/lib/validators.ts`).
6. Audit — the AI prompt (`src/lib/prompts.ts`, v2) returns risk, diagnosis,
   failure modes, and slicer fixes.
7. Store + feedback — the analysis is saved in Neon; the user can later
   confirm or correct it via `/feedback`, which feeds `GET /api/stats`.

## Neon PostgreSQL schema

The tables below are the SliceGuard tables. Better Auth owns the `user`,
`session`, `account`, and `verification` tables. All SliceGuard rows belong
to one user (`user_id`) and are never returned to another user.

```sql
CREATE TABLE IF NOT EXISTS printers (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  nozzle_mm NUMERIC NOT NULL,
  hotend_max_c INTEGER NOT NULL,
  bed_max_c INTEGER NOT NULL,
  build_x_mm NUMERIC NOT NULL,
  build_y_mm NUMERIC NOT NULL,
  build_z_mm NUMERIC NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS analyses (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  printer_id TEXT REFERENCES printers(id) ON DELETE SET NULL,
  file_name TEXT NOT NULL,
  filament_type TEXT NOT NULL CHECK (filament_type IN ('PLA','PETG','ABS','ASA','TPU')),
  telemetry JSONB NOT NULL,
  photo_data_url TEXT,
  risk_score INTEGER NOT NULL,
  risk_level TEXT NOT NULL,
  diagnosis_summary TEXT NOT NULL,
  failure_modes JSONB NOT NULL DEFAULT '[]'::jsonb,
  slicer_fixes JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS analysis_feedback (
  id TEXT PRIMARY KEY,
  analysis_id TEXT NOT NULL REFERENCES analyses(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  was_accurate BOOLEAN NOT NULL,
  actual_outcome TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_preferences (
  user_id TEXT PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
  default_filament TEXT NOT NULL DEFAULT 'PLA',
  speed_unit TEXT NOT NULL DEFAULT 'mm/min',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_analyses_user_created
  ON analyses (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analyses_user_risk
  ON analyses (user_id, risk_level);
CREATE INDEX IF NOT EXISTS idx_printers_user
  ON printers (user_id);
```

Notes:
- `telemetry` stores the full `GcodeTelemetry` object from the client parser.
- `failure_modes` / `slicer_fixes` store the AI audit JSON, so the history
  page can render a result without re-running the AI.
- Daily AI quota is enforced per user per day in the analyses route
  (see `docs/test-cases.md`, TC-11).

## API route table

| Method | Route | Body / query | Returns |
|---|---|---|---|
| GET | `/api/printers` | — | `{ printers: Printer[] }` |
| POST | `/api/printers` | `{ name, nozzleMm, hotendMaxC, bedMaxC, buildXMm, buildYMm, buildZMm, notes }` | Created printer |
| PATCH | `/api/printers/[id]` | Same body as POST | Updated printer |
| DELETE | `/api/printers/[id]` | — | Deleted printer |
| POST | `/api/analyses` | `{ fileName, filamentType, printerId, telemetry, photoDataUrl }` | `201 { analysis, remainingQuota }`, or `429 { error }` |
| GET | `/api/analyses` | `?search=&riskLevel=&page=1&limit=10` | `{ items, total, page, totalPages }` |
| DELETE | `/api/analyses/[id]` | — | Deleted analysis |
| POST | `/api/analyses/[id]/feedback` | `{ wasAccurate, actualOutcome }` | Saved feedback |
| GET | `/api/stats` | — | `{ totalAnalyses, avgRiskScore, dailyQuotaUsed, dailyQuotaLimit, riskDistribution, topFailureModes, feedbackAccuracyPct, totalFeedbackCount }` |
| GET/POST | `/api/user/preferences` | `{ defaultFilament, speedUnit }` | Saved preferences |
| ALL | `/api/auth/[...all]` | Better Auth | Session / OTP |

Auth: all SliceGuard API routes require a signed-in, email-verified user.
A request for another user's printer or analysis returns `401` / `404`
(see `docs/test-cases.md`, TC-13–TC-15). The UI never sends another
user's id — ownership is checked server-side.
