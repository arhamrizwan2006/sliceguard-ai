# SliceGuard AI — Test Cases & Evidence Audit

Run order: `TC-01`–`TC-10` functional, `TC-11`–`TC-12` validation & limits, `TC-13`–`TC-15` security/IDOR.

> **Evidence Policy:** Cases are marked `VERIFIED (AUTOMATED / CLI)` only where an actual command or script was executed in this environment with observed output. All end-to-end browser click-throughs on [https://sliceguard-ai.vercel.app](https://sliceguard-ai.vercel.app) are marked `PENDING MANUAL VERIFICATION` with step-by-step instructions.

## Audit Summary

| ID | Title | Status | Automated / Code Evidence |
|---|---|---|---|
| `TC-01` | Upload G-code, see telemetry | `PARTIAL — PARSER VERIFIED (CLI) / UI PENDING MANUAL VERIFICATION` | `npx.cmd tsx -e "import { verifySampleParser } from './src/lib/__tests__/gcode-parser.sample'; ..."` → `verifySampleParser: true`; compact `G1X10Y10E0.5F1800` parity verified via Sucrase check; UI in [inspect/page.tsx](../src/app/inspect/page.tsx) |
| `TC-02` | Run an AI audit | `PARTIAL — PIPELINE VERIFIED (CLI) / UI PENDING MANUAL VERIFICATION` | `npx.cmd tsx scripts/eval-benchmark.ts` executed 25 real `gemini-3.5-flash-lite` audits (`21/25` = `84.0%`, `5/5` guardrail, `1,795 ms` avg); HTTP/UI flow in [analyses/route.ts](../src/app/api/analyses/route.ts) & [inspect/page.tsx](../src/app/inspect/page.tsx) |
| `TC-03` | Audit without a printer | `PENDING MANUAL VERIFICATION` | Nullable `printerId` supported in [validators.ts](../src/lib/validators.ts) & [ai.ts](../src/lib/ai.ts); live UI check pending |
| `TC-04` | Create a printer | `PENDING MANUAL VERIFICATION` | Schema & `POST /api/printers` compiled (`tsc` + `next build` exit `0`) in [printers/route.ts](../src/app/api/printers/route.ts); live UI check pending |
| `TC-05` | Edit and delete a printer | `PENDING MANUAL VERIFICATION` | `PATCH`/`DELETE` scoped by `user_id` compiled in [printers/[id]/route.ts](../src/app/api/printers/[id]/route.ts); live UI check pending |
| `TC-06` | History search, filter, and pagination | `PENDING MANUAL VERIFICATION` | `GET /api/analyses` parameterized search/filter/pagination compiled in [analyses/route.ts](../src/app/api/analyses/route.ts); live UI check pending |
| `TC-07` | History detail and delete | `PENDING MANUAL VERIFICATION` | `GET`/`DELETE /api/analyses/[id]` compiled in [analyses/[id]/route.ts](../src/app/api/analyses/[id]/route.ts); live UI check pending |
| `TC-08` | Dashboard stats | `PENDING MANUAL VERIFICATION` | `GET /api/stats` & Recharts UI compiled (`npm.cmd run build` exit `0`) in [stats/route.ts](../src/app/api/stats/route.ts) & [dashboard/page.tsx](../src/app/dashboard/page.tsx); live check pending |
| `TC-09` | Feedback form | `PENDING MANUAL VERIFICATION` | `POST /api/analyses/[id]/feedback` upsert compiled in [feedback/route.ts](../src/app/api/analyses/[id]/feedback/route.ts); live UI check pending |
| `TC-10` | Settings and photo compression | `PENDING MANUAL VERIFICATION` | `GET`/`PATCH`/`POST /api/user/preferences` & [image-compress.ts](../src/lib/image-compress.ts) compiled (`tsc` + `next build` exit `0`); live browser canvas check pending |
| `TC-11` | Daily AI quota (`429`) | `PENDING MANUAL VERIFICATION` | `DAILY_QUOTA_LIMIT = 20` check implemented in [analyses/route.ts](../src/app/api/analyses/route.ts); live 21st-request `429` trigger pending |
| `TC-12` | Invalid analysis payload (`400`) | `PARTIAL — SCHEMA VERIFIED (CLI) / HTTP PENDING MANUAL VERIFICATION` | `npx.cmd tsx` check on `CreateAnalysisInputSchema.safeParse(...)` returned `{ missingTelemetryRejected: true, invalidFilamentRejected: true, invalidPrinterIdRejected: true }`; live HTTP `400` check pending |
| `TC-13` | Unauthenticated API call (`401`) | `PENDING MANUAL VERIFICATION` | `getAuthenticatedUser()` `401` guard present in all routes under `src/app/api/`; live unauthenticated HTTP test pending |
| `TC-14` | Another user's printer (`401`/`404`) | `PENDING MANUAL VERIFICATION` | `WHERE id = $1 AND user_id = $2` ownership filter present in [printers/[id]/route.ts](../src/app/api/printers/[id]/route.ts); live cross-user HTTP check pending |
| `TC-15` | Another user's analysis & feedback (`401`/`404`) | `PENDING MANUAL VERIFICATION` | `WHERE id = $1 AND user_id = $2` ownership filters present in [analyses/[id]/route.ts](../src/app/api/analyses/[id]/route.ts) & [feedback/route.ts](../src/app/api/analyses/[id]/feedback/route.ts); live cross-user HTTP check pending |

---

## Detailed Test Cases & Manual Verification Steps

### Functional (`TC-01` – `TC-10`)

#### `TC-01` — Upload G-code, see telemetry
- **Status:** `PARTIAL — PARSER VERIFIED (CLI) / UI PENDING MANUAL VERIFICATION`
- **Automated Evidence:**
  - `npx.cmd tsx -e "import { verifySampleParser } from './src/lib/__tests__/gcode-parser.sample'; console.log('verifySampleParser:', verifySampleParser());"` → `verifySampleParser: true`.
  - Compact no-space G-code parity (`G1X10Y10E0.5F1800` vs spaced `G1 X10 Y10 E0.5 F1800`) verified via Node/Sucrase execution → `match: true`.
- **Manual Browser Verification (`PENDING MANUAL VERIFICATION`):**
  1. Open `https://sliceguard-ai.vercel.app/inspect` in Chrome while signed in.
  2. Save `SAMPLE_GCODE` from `src/lib/__tests__/gcode-parser.sample.ts` as `sample.gcode` and drag/drop it into the upload zone.
  3. Confirm telemetry pills appear immediately before submit: Slicer `Cura_SteamEngine 5.8.0`, Lines `22`, Max Z `0.6 mm`, Layers `3`, Hotend `245 °C`, Bed `100 °C`, Print speed `3000 mm/min`, Travel speed `6000 mm/min`, Fan `50, 100%`, Retractions `3`, Bed leveling `Yes (G29)`.

#### `TC-02` — Run an AI audit
- **Status:** `PARTIAL — PIPELINE VERIFIED (CLI) / UI PENDING MANUAL VERIFICATION`
- **Automated Evidence:**
  - `npx.cmd tsx scripts/eval-benchmark.ts` ran `parseGcodeText` + `runPrintPreflightAudit` across 25 cases against `gemini-3.5-flash-lite:sliceguard-audit-v1` (`21/25` tier accuracy, `5/5` deterministic guardrail accuracy, `1,795 ms` avg latency).
- **Manual Browser Verification (`PENDING MANUAL VERIFICATION`):**
  1. On `/inspect` with `sample.gcode` loaded, select filament `PLA` and a saved printer profile (e.g., `hotend_max_c: 260`).
  2. Click **Run AI audit**.
  3. Confirm the loading spinner displays, `POST /api/analyses` returns `201`, and the Risk Score badge, Diagnosis Summary, Failure Modes list, and Current vs. Recommended slicer fixes table render.

#### `TC-03` — Audit without a printer
- **Status:** `PENDING MANUAL VERIFICATION`
- **Steps in Chrome:**
  1. On `/inspect`, upload a `.gcode` file and leave the printer dropdown set to **No printer selected**.
  2. Click **Run AI audit**.
  3. Confirm `201` succeeds and the diagnosis evaluates general filament safety without claiming an attached printer's custom limits.

#### `TC-04` — Create a printer
- **Status:** `PENDING MANUAL VERIFICATION`
- **Steps in Chrome:**
  1. Open `https://sliceguard-ai.vercel.app/printers`.
  2. Fill Name `Test Printer`, Nozzle `0.4`, Hotend max `260`, Bed max `100`, Build X/Y/Z `220`/`220`/`250`, and click **Add printer**.
  3. Confirm `POST /api/printers` returns `201`, the printer card appears in the list, and it appears in the `/inspect` printer dropdown.

#### `TC-05` — Edit and delete a printer
- **Status:** `PENDING MANUAL VERIFICATION`
- **Steps in Chrome:**
  1. On `/printers`, click **Edit** on `Test Printer`, change Nozzle to `0.6`, and click **Save changes**.
  2. Confirm `PATCH /api/printers/[id]` updates the card to `0.6 mm nozzle`.
  3. Click **Delete**, then click **Confirm delete**; confirm `DELETE /api/printers/[id]` removes the card.

#### `TC-06` — History search, filter, and pagination
- **Status:** `PENDING MANUAL VERIFICATION`
- **Steps in Chrome:**
  1. Ensure >10 analyses exist under the signed-in account, then open `https://sliceguard-ai.vercel.app/history`.
  2. Test pagination (**Next** / **Previous**), search by file name, and filter by risk level (e.g., `high` or `critical`).
  3. Confirm `GET /api/analyses?search=&riskLevel=&page=&limit=10` updates the displayed items and page indicator.

#### `TC-07` — History detail and delete
- **Status:** `PENDING MANUAL VERIFICATION`
- **Steps in Chrome:**
  1. On `/history`, click **View details** on an inspection card.
  2. Confirm the modal shows diagnosis summary, failure modes, and slicer fixes.
  3. Click **Delete this analysis** and confirm the item disappears and total count drops by 1.

#### `TC-08` — Dashboard stats
- **Status:** `PENDING MANUAL VERIFICATION`
- **Steps in Chrome:**
  1. Open `https://sliceguard-ai.vercel.app/dashboard` after running at least 3 analyses and submitting 1 feedback response.
  2. Confirm Total inspections, Average risk score, Daily AI quota progress bar (`X / 20`), Feedback accuracy %, Risk distribution Pie + Bar charts (no clipped top slice label), and Top failure modes Bar chart render without console errors.

#### `TC-09` — Feedback form
- **Status:** `PENDING MANUAL VERIFICATION`
- **Steps in Chrome:**
  1. After running an audit on `/inspect`, select **Yes, accurate**, enter an optional outcome note, and click **Send feedback**.
  2. Confirm `"Thanks — your feedback was saved."` appears and `/dashboard` feedback count increments by 1.

#### `TC-10` — Settings and photo compression
- **Status:** `PENDING MANUAL VERIFICATION`
- **Steps in Chrome:**
  1. Open `https://sliceguard-ai.vercel.app/settings`, change Default filament to `PETG` and Speed unit to `mm/s`, click **Save preferences**, reload the page, and confirm values persist.
  2. On `/inspect`, attach a >1280 px PNG or JPG failed-print photo and confirm the preview shows `"compressed to max 1280 px, JPEG 0.8"` and submits cleanly.

---

### Validation & Limits (`TC-11` – `TC-12`)

#### `TC-11` — Daily AI quota (`429`)
- **Status:** `PENDING MANUAL VERIFICATION`
- **Steps in Chrome / DevTools:**
  1. On a test account with 20 analyses recorded in `daily_usage` for `CURRENT_DATE`, submit a 21st analysis on `/inspect`.
  2. Confirm `POST /api/analyses` returns `429` (`Daily analysis limit (20/day) reached.`) and the UI shows the alert banner without rendering a fake result card.

#### `TC-12` — Invalid analysis payload (`400`)
- **Status:** `PARTIAL — SCHEMA VERIFIED (CLI) / HTTP PENDING MANUAL VERIFICATION`
- **Automated Evidence:**
  - Executed `CreateAnalysisInputSchema.safeParse(...)` via `npx.cmd tsx`:
    - Missing `telemetry` → rejected (`missingTelemetryRejected: true`)
    - Unsupported `filamentType: "NYLON"` → rejected (`invalidFilamentRejected: true`)
    - Malformed `printerId: "non-existent-id"` → rejected (`invalidPrinterIdRejected: true`)
- **Manual HTTP Verification (`PENDING MANUAL VERIFICATION`):**
  1. While signed in, run `fetch('/api/analyses', { method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({ fileName: 'bad.gcode', filamentType: 'NYLON' }) })` in Chrome DevTools Console.
  2. Confirm HTTP `400` is returned and no row is inserted.

---

### Security & IDOR (`TC-13` – `TC-15`)

#### `TC-13` — Unauthenticated API call (`401`)
- **Status:** `PENDING MANUAL VERIFICATION`
- **Steps in Chrome / Incognito:**
  1. Open an Incognito window (signed out) at `https://sliceguard-ai.vercel.app`.
  2. Run `await Promise.all(['/api/printers', '/api/stats', '/api/analyses'].map(u => fetch(u).then(r => [u, r.status])))` in DevTools Console.
  3. Confirm every endpoint returns `401`.

#### `TC-14` — Another user's printer (`401`/`404`)
- **Status:** `PENDING MANUAL VERIFICATION`
- **Steps in Chrome:**
  1. Sign in as User A, create a printer, and copy its UUID.
  2. Sign in as User B in a separate browser profile/Incognito window and call `GET`, `PATCH`, and `DELETE` on `/api/printers/<User-A-UUID>`.
  3. Confirm every call returns `404` and User A's printer remains intact.

#### `TC-15` — Another user's analysis & feedback (`401`/`404`)
- **Status:** `PENDING MANUAL VERIFICATION`
- **Steps in Chrome:**
  1. Sign in as User A, create an analysis, and copy its UUID.
  2. Sign in as User B and call `GET /api/analyses?search=<User-A-file>`, `GET /api/analyses/<User-A-UUID>`, `DELETE /api/analyses/<User-A-UUID>`, and `POST /api/analyses/<User-A-UUID>/feedback`.
  3. Confirm User A's analysis does not appear in search results, all ID-targeted calls return `404`, and User A's record and feedback remain untouched.
