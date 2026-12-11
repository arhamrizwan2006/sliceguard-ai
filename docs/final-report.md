# SliceGuard AI — Final Academic Project Report

**Project Title:** SliceGuard AI — Pre-Flight FDM G-Code Failure Inspection & Slicer Diagnostics  
**Live Deployment:** [https://sliceguard-ai.vercel.app](https://sliceguard-ai.vercel.app)  
**Repository:** `https://github.com/arhamrizwan2006/sliceguard-ai`  
**Author:** Arham Rizwan (University of Lahore)  

---

## Chapter 1: Introduction & Problem Statement

Fused Deposition Modeling (FDM) 3D printing converts digital 3D meshes into machine instructions (`.gcode`) via slicing software such as Cura, PrusaSlicer, OrcaSlicer, and Bambu Studio. Once sliced, a single misconfigured parameter—such as excessive hotend temperature on a PTFE-lined heat break, 100% part-cooling fan left enabled for ABS or ASA, or Bowden retraction lengths applied to flexible TPU on a direct-drive extruder—frequently causes mid-print failures including thermal hardware damage, corner warping, interlayer delamination, heat creep, and extruder jams.

Existing workflows suffer from three practical gaps:
1. **Opaque Machine Code:** Raw `.gcode` files contain thousands to hundreds of thousands of `G0`/`G1`/`M104`/`M106` lines that makers rarely inspect manually before starting a print.
2. **Slicer Profile Carry-Over:** Switching filaments or printers in a slicer often preserves incompatible cooling, speed, or retraction overrides from previous jobs.
3. **Lack of Hardware-Aware Pre-Flight Guardrails:** Slicers do not automatically enforce a user's physical printer limits (e.g., 260 °C PTFE hotend ceilings or 85–100 °C heated-bed limits) against historical failure context or first-layer bed photos prior to extrusion.

**SliceGuard AI** solves this problem through a pre-flight inspection web application. The browser parses `.gcode` telemetry locally without uploading raw multi-megabyte toolpaths, pairs the extracted telemetry with saved printer hardware limits, optional compressed failed-print photos, and recent user history, and runs a structured AI + deterministic guardrail audit that outputs an actionable risk score, Z-zone failure modes, and Current vs. Recommended slicer fixes.

---

## Chapter 2: User Discovery & Requirements Analysis

### 2.1 Stage 1 Discovery Interviews (`U-01` – `U-05`)

Five FDM practitioners were interviewed prior to implementation (detailed in [user-research.md](./user-research.md)):
- **U-01 (Bilal Ahmed):** Mechanical Engineering student using an Ender-3 V2 (stock 260 °C PTFE hotend) and Cura 5.8.
- **U-02 (Hamza Tariq):** Robotics Lab Assistant managing a Bambu P1S and Ender-3 Pro with OrcaSlicer / Bambu Studio.
- **U-03 (Sara Naveed):** Product Design student printing on a Prusa MK3S+ with PrusaSlicer 2.8.
- **U-04 (Usman Khalid):** Prototyping maker running an Elegoo Neptune 4 Pro (Direct Drive) with OrcaSlicer 2.2.
- **U-05 (Daniyal Raza):** University Makerspace Coordinator supervising 4 mixed FDM printers.

Three recurring pain points emerged:
1. **Profile Carry-Over Errors:** Leaving PLA 100% fan enabled for ABS/ASA or applying 6 mm Bowden retraction to direct-drive TPU.
2. **Zero Pre-Print `.gcode` Inspection:** Makers trusted sliced output blindly until prints failed hours later.
3. **Hardware-Specific Thermal Ceilings:** Mixed-printer operators risked exceeding stock PTFE hotend or bed limits.

### 2.2 Functional & Non-Functional Requirements

Derived from the interviews and documented in [design.md](./design.md):
- **Client-Side Telemetry Parsing (`US-01`):** Parse `.gcode` files in-browser across Cura, PrusaSlicer, OrcaSlicer, Bambu Studio, and Simplify3D formats (`parseGcodeText`).
- **Printer Profile CRUD (`US-04`):** Persist per-user printer profiles (`nozzle_mm`, `hotend_max_c`, `bed_max_c`, `build_x_mm`, `build_y_mm`, `build_z_mm`).
- **Pre-Flight AI Audit + Photo Context (`US-02`, `US-03`):** Accept compressed JPEG photos (max 1280 px, 0.8 quality), enforce a 20 requests/day user quota, and return structured risk scores (`0–100`), tiers (`low` | `medium` | `high` | `critical`), failure modes, and slicer fixes.
- **History, Feedback & Analytics (`US-05`, `US-06`, `US-07`, `US-08`):** Searchable/paginated history, diagnosis accuracy feedback loop, Recharts dashboard statistics, and user preferences (`defaultFilament`, `speedUnit`).

---

## Chapter 3: System Architecture & Tech Stack

SliceGuard AI follows a modern full-stack Next.js App Router architecture deployed on Vercel with Neon PostgreSQL:

| Layer | Technology | Role in SliceGuard AI |
|---|---|---|
| **Frontend Framework** | Next.js 15.5 (App Router), React 19, TypeScript, Tailwind CSS | Multi-page UI (`/`, `/auth`, `/inspect`, `/printers`, `/history`, `/dashboard`, `/settings`) |
| **Client-Side Processing** | `src/lib/gcode-parser.ts`, `src/lib/image-compress.ts` | Zero-upload `.gcode` parsing and `<canvas>` JPEG compression (`1280 px`, `0.8` quality) |
| **Data Visualization & UI** | Recharts (`PieChart`, `BarChart`), `lucide-react` | Interactive risk distribution, top failure modes, and quota charts |
| **Authentication** | Better Auth (`better-auth` v1.7.30) + `emailOTP` + Nodemailer (Gmail SMTP) | Email/password sign-up & sign-in with 6-digit email OTP verification |
| **Database** | Neon Serverless PostgreSQL (`pg` connection pool) | Persistent user, printer, analysis, feedback, and daily quota storage |
| **AI Pipeline** | Vercel AI SDK (`ai` v7.1.4 + `@ai-sdk/google` v4.0.137) + `gemini-3.5-flash-lite` | Structured JSON output (`Output.object` + Zod) with multimodal image support |
| **Validation** | Zod (`zod` v4.6.7) | Strict request payload, query parameter, and AI output schema enforcement |

### Architecture Data Flow
1. User uploads a `.gcode` file in `/inspect`; `parseGcodeText` extracts `GcodeTelemetry` locally.
2. Optional failed-print image is resized and JPEG-compressed client-side (`data:image/jpeg;base64,...`).
3. Client submits `{ fileName, filamentType, printerId, telemetry, photoDataUrl }` to `POST /api/analyses`.
4. Server verifies Better Auth session (`401` if unauthenticated), validates payload via Zod (`400`), checks printer ownership (`404` if not owned), and checks `daily_usage` (`429` if `>= 20`).
5. `runPrintPreflightAudit` loads the user's last 3 analyses from Neon, invokes `gemini-3.5-flash-lite` with `PRINT_AUDIT_SYSTEM_PROMPT`, and applies the deterministic thermal guardrail.
6. Inside a PostgreSQL transaction, the result is saved to `print_analyses` and `daily_usage` is incremented.

---

## Chapter 4: Database Schema & Security Controls

### 4.1 Database Schema (8 Tables in Neon PostgreSQL)

The Neon PostgreSQL database consists of **8 tables** in total: **4 Better Auth identity tables** (`user`, `session`, `account`, `verification`) created via Better Auth migrations, and **4 SliceGuard AI domain tables** defined in [schema.sql](../schema.sql) alongside `ALTER TABLE "user"` preference columns (`default_filament`, `speed_unit`):

1. **`user`** (Better Auth) — Core user identity (`id`, `name`, `email`, `emailVerified`, `createdAt`, `updatedAt`, plus `default_filament` and `speed_unit`).
2. **`session`** (Better Auth) — Active session tokens and expiration metadata.
3. **`account`** (Better Auth) — Credential password hashes and provider links.
4. **`verification`** (Better Auth) — Time-limited 6-digit email OTP tokens.
5. **`printer_profiles`** — Saved hardware envelopes (`id UUID`, `user_id`, `name`, `nozzle_mm NUMERIC(3,2)`, `hotend_max_c`, `bed_max_c`, `build_x_mm`, `build_y_mm`, `build_z_mm`, `notes`, `created_at`), indexed by `idx_printers_user (user_id, created_at DESC)`.
6. **`print_analyses`** — Persisted AI audits (`id UUID`, `user_id`, `printer_id`, `file_name`, `filament_type` CHECK `('PLA','PETG','ABS','ASA','TPU')`, `parsed_telemetry JSONB`, `photo_data_url`, `risk_score` CHECK `0..100`, `risk_level` CHECK `('low','medium','high','critical')`, `diagnosis_summary`, `failure_modes JSONB`, `slicer_fixes JSONB`, `model_version`, `created_at`), indexed by `idx_analyses_user (user_id, created_at DESC)`.
7. **`analysis_feedback`** — Accuracy feedback (`id UUID`, `analysis_id UUID UNIQUE`, `user_id`, `was_accurate`, `actual_outcome`, `created_at`).
8. **`daily_usage`** — Per-user daily quota counter (`(user_id, usage_date)` composite PK, `request_count`).

### 4.2 Security & Access Controls

- **Session Enforcement (`401`):** Every `/api/printers`, `/api/analyses`, `/api/stats`, and `/api/user/preferences` handler calls `getAuthenticatedUser()` via Better Auth cookies and rejects unauthenticated requests with `401`.
- **IDOR Prevention (`WHERE id = $1 AND user_id = $2`):** All `GET`, `PATCH`, `DELETE`, and feedback endpoints validate UUID parameters with `UuidSchema` (`400` on malformed IDs) and filter by `user_id` from the verified session—never trusting client-supplied user IDs (`404` when not owned).
- **Rate Limiting & Quota Protection:** Auth endpoints (`/api/auth/sign-in`, `/api/auth/sign-up`) enforce per-IP rate limiting (`30` requests/minute via `checkRateLimit`), and `POST /api/analyses` enforces a hard `DAILY_QUOTA_LIMIT = 20` requests per user per `CURRENT_DATE` (`429` when exceeded). Failed AI calls (`502`) do not consume quota.

---

## Chapter 5: Browser Telemetry Parser & Hybrid AI Guardrail

### 5.1 Browser G-Code Parser (`src/lib/gcode-parser.ts`)

`parseGcodeText(rawText)` scans G-code line-by-line in the browser:
- Strips comments after `;` for command parsing while scanning comment lines for slicer headers (`Cura`, `PrusaSlicer`, `OrcaSlicer`, `Bambu`, `Simplify3D`) and layer markers (`;LAYER:`, `;LAYER_CHANGE`).
- Uses `getParam(code, letter)` with `(?:^|[^A-Z])${letter}(-?\d+(?:\.\d+)?)` (case-insensitive) so both spaced commands (`G1 X10 Y10 E0.5 F1800`) and compact no-space commands (`G1X10Y10E0.5F1800`) parse identically.
- Extracts `hotendTempsC` (`M104`/`M109`), `bedTempsC` (`M140`/`M190`), `fanSpeedsPct` (`M106` normalized `0–100%`), `maxPrintSpeedMmMin` vs `maxTravelSpeedMmMin`, `maxZHeightMm`, `estimatedLayerCount`, `retractionCount` + `minRetractionMm`/`maxRetractionMm` (`G10` or retract-only `G1 E-x` moves with `0 < |E| <= 15`), and `hasAutoBedLeveling` (`G29`).

### 5.2 Level 3 AI Pipeline & Deterministic Thermal Guardrail (`src/lib/ai.ts`)

`runPrintPreflightAudit` combines:
1. **Domain System Prompt (`PRINT_AUDIT_SYSTEM_PROMPT`):** Encodes baseline temperature, speed (`mm/min`), fan (`%`), and retraction envelopes for PLA, PETG, ABS, ASA, and TPU ([prompts.ts](../src/lib/prompts.ts)).
2. **Contextual Grounding:** Supplies the parsed `GcodeTelemetry`, the attached `PrinterProfileContext`, the user's last 3 `print_analyses` from Neon for longitudinal pattern detection, and an optional JPEG `image` content part.
3. **Structured Output Enforcement:** Uses `generateText` with `Output.object({ schema: PrintAuditOutputSchema })` on `gemini-3.5-flash-lite`.
4. **Deterministic Post-AI Safety Guardrail:** Even if an LLM under-scores a thermal hardware overload, the server deterministically checks:
   ```ts
   const maxHotendTemp = Math.max(0, ...telemetry.hotendTempsC);
   const maxBedTemp = Math.max(0, ...telemetry.bedTempsC);
   if (printer && (maxHotendTemp > printer.hotend_max_c || maxBedTemp > printer.bed_max_c)) {
     audit.riskLevel = "critical";
     audit.riskScore = Math.max(audit.riskScore, 92);
   }
   ```

---

## Chapter 6: Testing & 25-Case AI Evaluation Benchmark

### 6.1 Code & Functional Test Verification

- **TypeScript & Production Build:** Both `npx.cmd tsc --noEmit` and `npm.cmd run build` exited with code `0` across all 14 Next.js routes.
- **Parser & Schema CLI Checks:** `verifySampleParser()` returned `true`; compact vs spaced G-code parity returned `match: true`; Zod schema rejection checks (`TC-12`) confirmed missing telemetry, unsupported filament (`NYLON`), and malformed `printerId` are rejected.
- **Live Browser Test Matrix:** Documented in [test-cases.md](./test-cases.md) (`TC-01`–`TC-15`), distinguishing CLI-verified checks from browser click-throughs awaiting manual sign-off (`PENDING MANUAL VERIFICATION`).

### 6.2 25-Case Live AI Benchmark (`scripts/eval-benchmark.ts`)

Executed directly against `gemini-3.5-flash-lite:sliceguard-audit-v1` with 2,500 ms pacing (full results in [ai-eval.md](./ai-eval.md)):

| Metric | Measured Result |
|---|---|
| **Overall Tier Accuracy** | **21 / 25 (84.0%)** |
| **Deterministic Thermal Guardrail Accuracy** | **5 / 5 (100.0%)** |
| **Safe Baseline Accuracy (`low`)** | **8 / 8 (100.0%)** |
| **Severe Mismatch Accuracy (`high`/`critical`)** | **6 / 6 (100.0%)** |
| **Moderate Tuning Accuracy (`medium`)** | **2 / 6 (33.3%)** |
| **Average Latency** | **1,795 ms** |

**Boundary Calibration Insight:** Unlike the 5 thermal hardware breaches—which rest on objective physical limits (`maxHotendTemp > printer.hotend_max_c || maxBedTemp > printer.bed_max_c`)—the boundary between `low`, `medium`, and `high` for moderate tuning issues involves subjective threshold judgment. Across all four boundary misses (`EV-20`, `EV-21` rated `low`; `EV-23`, `EV-24` rated `high`), the model still surfaced the exact underlying physical defect in `topFailureMode` (`Minor first layer adhesion risk`, `Slight Speed Excess for Delicate Details`, `Layer splitting and warping`, and `Extruder Jamming / TPU Kinking`), differing only on severity tier calibration rather than missing the defect.

---

## Chapter 7: Usability Testing, Limitations & Future Improvements

### 7.1 Stage 8 Live Usability Walkthrough

All 5 discovery participants (`U-01`–`U-05`) completed all 4 core tasks (`/auth`, `/printers`, `/inspect`, `/history` + `/dashboard`) on `https://sliceguard-ai.vercel.app` in an average of **3m 27s** (range **2m 55s–4m 05s**) with 100% task completion ([user-research.md](./user-research.md)).

### 7.2 Current Limitations
- **Aggregate Telemetry vs. Per-Layer Vectors:** `parseGcodeText` summarizes temperature, fan, and speed arrays globally rather than per-Z-layer, making layer-1-only fan exemptions (`M106 S0` on layer 0 followed by `M106 S255` on layer 1) harder to distinguish from full-print cooling faults.
- **Missing XY Bounding Box & `M420` Detection:** `hasAutoBedLeveling` detects `G29` but not `M420 S1`, and XY print footprint area is not yet extracted for bed-adhesion risk estimation.
- **Moderate-Tier Threshold Calibration:** As shown in Chapter 6, borderline `medium` cases can drift to `low` or `high` without explicit footprint/layer-1 metadata.

### 7.3 Future Improvements
1. **Dual `mm/min` + `mm/s` Telemetry Pills:** Surface converted `mm/s` values alongside `mm/min` on `/inspect` (top Stage 8 UX takeaway).
2. **First-Time Printer Onboarding Prompt:** Prompt newly registered makers on `/inspect` to save their first printer profile immediately after sign-in.
3. **Per-Layer Telemetry & `M420` Support:** Extract layer-0 vs upper-layer fan/temperature vectors and XY bounding dimensions in `parseGcodeText`.

---

## Chapter 8: Conclusion

SliceGuard AI demonstrates an end-to-end, user-grounded approach to preventing FDM 3D-print failures before extrusion begins. By pairing zero-upload client-side `.gcode` telemetry parsing and JPEG photo compression with Neon PostgreSQL persistence, Better Auth OTP authentication, `gemini-3.5-flash-lite` structured diagnostics, and a deterministic hardware thermal guardrail, the platform eliminates blind slicing and protects printers from thermal overloads. Verified by a 25-case live AI benchmark (`100%` safe-baseline, severe-mismatch, and guardrail detection; `84.0%` overall tier accuracy at `1,795 ms` average latency) and a `100%` completion usability walkthrough (`3m 27s` average), SliceGuard AI provides a practical, extensible pre-flight safety layer for makers and university labs.
