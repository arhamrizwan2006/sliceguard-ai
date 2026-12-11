---
stylesheet: docs/assets/report-print.css
pdf_options:
  format: A4
  margin:
    top: 22mm
    right: 18mm
    bottom: 22mm
    left: 18mm
  printBackground: true
  displayHeaderFooter: true
  headerTemplate: '<div style="width:100%;font-size:8px;color:#64748B;padding:0 18mm;display:flex;justify-content:space-between;font-family:Segoe UI,sans-serif;"><span>SliceGuard AI — Final Academic Project Report</span><span>Pre-Flight G-Code Failure Inspection</span></div>'
  footerTemplate: '<div style="width:100%;font-size:8px;color:#64748B;padding:0 18mm;display:flex;justify-content:space-between;font-family:Segoe UI,sans-serif;"><span>Arham Rizwan • University of Lahore</span><span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>'
---

<div class="cover-page">
<div>
<div class="cover-accent-bar"></div>
<span class="cover-pill">FINAL ACADEMIC PROJECT REPORT</span>
<div class="cover-title">SliceGuard AI</div>
<div class="cover-subtitle">Pre-Flight FDM G-Code Failure Inspection &amp; Hybrid Slicer Diagnostics</div>
<div class="cover-meta-card">
<div class="cover-meta-grid">
<div>
<span class="cover-meta-label">Author</span>
<span class="cover-meta-value">Arham Rizwan</span>
</div>
<div>
<span class="cover-meta-label">Institution</span>
<span class="cover-meta-value">University of Lahore</span>
</div>
<div>
<span class="cover-meta-label">Live Deployment</span>
<span class="cover-meta-value">https://sliceguard-ai.vercel.app</span>
</div>
<div>
<span class="cover-meta-label">Source Repository</span>
<span class="cover-meta-value">https://github.com/arhamrizwan2006/sliceguard-ai</span>
</div>
<div>
<span class="cover-meta-label">AI Inference Model</span>
<span class="cover-meta-value">gemini-3.5-flash-lite (sliceguard-audit-v1)</span>
</div>
<div>
<span class="cover-meta-label">Submission Date</span>
<span class="cover-meta-value">December 2026</span>
</div>
</div>
</div>
<div class="cover-stats-strip">
<div class="cover-stat-box">
<span class="cover-stat-num">21/25 (84.0%)</span>
<span class="cover-stat-label">Benchmark Accuracy</span>
</div>
<div class="cover-stat-box">
<span class="cover-stat-num">5/5 (100%)</span>
<span class="cover-stat-label">Thermal Guardrail</span>
</div>
<div class="cover-stat-box">
<span class="cover-stat-num">1,795 ms</span>
<span class="cover-stat-label">Avg Audit Latency</span>
</div>
<div class="cover-stat-box">
<span class="cover-stat-num">5/5 (100%)</span>
<span class="cover-stat-label">Usability Completion</span>
</div>
</div>
</div>
<div class="cover-footer-note">Full-Stack Next.js 15 • Neon Serverless PostgreSQL • Better Auth OTP • Vercel AI SDK • Recharts Analytics</div>
</div>

<div class="toc-page">
<div class="toc-heading">Table of Contents</div>
<ul class="toc-list">
<li class="toc-item"><div><div class="toc-item-title">Chapter 1: Introduction, Problem Statement &amp; Related Work</div><div class="toc-item-sub">FDM slicing gaps, pre-flight motivation, and comparison against existing alternatives</div></div><span class="toc-badge">Ch. 1</span></li>
<li class="toc-item"><div><div class="toc-item-title">Chapter 2: User Discovery &amp; Requirements Analysis</div><div class="toc-item-sub">Stage 1 discovery interviews (U-01–U-05) and functional/non-functional requirements</div></div><span class="toc-badge">Ch. 2</span></li>
<li class="toc-item"><div><div class="toc-item-title">Chapter 3: System Architecture &amp; Tech Stack</div><div class="toc-item-sub">Next.js 15 App Router, Neon PostgreSQL, Better Auth OTP, and Vercel AI SDK flow</div></div><span class="toc-badge">Ch. 3</span></li>
<li class="toc-item"><div><div class="toc-item-title">Chapter 4: Database Schema &amp; Security Controls</div><div class="toc-item-sub">8-table Neon schema, user_id IDOR scoping, rate limiting, and 20/day quota guard</div></div><span class="toc-badge">Ch. 4</span></li>
<li class="toc-item"><div><div class="toc-item-title">Chapter 5: Browser Telemetry Parser &amp; Hybrid AI Guardrail</div><div class="toc-item-sub">Client-side parseGcodeText engine, Level 3 AI pipeline, and deterministic thermal override</div></div><span class="toc-badge">Ch. 5</span></li>
<li class="toc-item"><div><div class="toc-item-title">Chapter 6: Testing &amp; 25-Case AI Evaluation Benchmark</div><div class="toc-item-sub">TC-01–TC-15 live verification matrix, 25-case benchmark metrics, and boundary analysis</div></div><span class="toc-badge">Ch. 6</span></li>
<li class="toc-item"><div><div class="toc-item-title">Chapter 7: Usability Testing, Implemented UX Upgrades &amp; Limitations</div><div class="toc-item-sub">Stage 8 live walkthrough (3m 27s avg), shipped UX upgrades, and technical limits</div></div><span class="toc-badge">Ch. 7</span></li>
<li class="toc-item"><div><div class="toc-item-title">Chapter 8: Deployment, Environment &amp; Monitoring</div><div class="toc-item-sub">Vercel production hosting, .env isolation, Neon connection pooling, and 20/day quota monitoring</div></div><span class="toc-badge">Ch. 8</span></li>
<li class="toc-item"><div><div class="toc-item-title">Chapter 9: Conclusion &amp; Future Work</div><div class="toc-item-sub">Summary of engineering outcomes and next-iteration roadmap</div></div><span class="toc-badge">Ch. 9</span></li>
<li class="toc-item"><div><div class="toc-item-title">Appendix A: References &amp; AI-Tool Usage Declaration</div><div class="toc-item-sub">Technical citations, AI tool inventory, and signed academic integrity declaration</div></div><span class="toc-badge">App. A</span></li>
</ul>
<div class="callout" style="margin-top: 12pt;"><strong>Verification &amp; Integrity Note:</strong> All metrics, schema definitions, API endpoints, and test outcomes reported in this document reflect measured runs and verified source files in the <code>SliceGuardAI</code> repository as of December 11, 2026.</div>
</div>

<h1 class="chapter-first">Chapter 1: Introduction, Problem Statement &amp; Related Work</h1>

Fused Deposition Modeling (FDM) 3D printing converts digital 3D meshes into machine toolpath instructions (<code>.gcode</code>) via slicing software such as Cura, PrusaSlicer, OrcaSlicer, and Bambu Studio. Once sliced, a single misconfigured parameter—such as excessive hotend temperature on a PTFE-lined heat break, 100% part-cooling fan left enabled for ABS or ASA, or Bowden retraction lengths applied to flexible TPU on a direct-drive extruder—frequently causes mid-print failures including thermal hardware damage, corner warping, interlayer delamination, heat creep, and extruder jams.

Existing maker workflows suffer from three practical gaps:

1. **Opaque Machine Code:** Raw <code>.gcode</code> files contain thousands to hundreds of thousands of <code>G0</code>/<code>G1</code>/<code>M104</code>/<code>M106</code> lines that makers rarely inspect manually before starting a print.
2. **Slicer Profile Carry-Over:** Switching filaments or printers in a slicer often preserves incompatible cooling, speed, or retraction overrides from previous jobs.
3. **Lack of Hardware-Aware Pre-Flight Guardrails:** Slicers do not automatically enforce a user's physical printer limits (e.g., 260 °C PTFE hotend ceilings or 85–100 °C heated-bed limits) against historical failure context or first-layer bed photos prior to extrusion.

<h2>1.1 Related Work &amp; Existing Alternatives Comparison</h2>

To position SliceGuard AI clearly against existing maker tools, Table 1.1 compares standard desktop slicers, camera-based print monitors, generic LLM chat prompting, and SliceGuard AI across timing, hardware safety enforcement, and diagnostic output.

| Solution | Intervention Timing | Hardware Thermal Guardrail | Client-Side `.gcode` Telemetry | Multimodal + User History | Output Format |
|---|---|---|---|---|---|
| **Desktop Slicers** (Cura, OrcaSlicer, PrusaSlicer) | During slicing only | Static profile warnings; easy to override or carry over | Generates raw G-code; no post-slice audit | None | Raw `.gcode` file |
| **Webcam Spaghetti Detectors** (Obico, OctoEverywhere) | **Post-failure / Mid-print** (after waste begins) | No pre-flight `.gcode` ceiling check | None | Camera stream only | Pause / alert notification |
| **Generic ChatGPT Pasting** | Manual pre-print (ad-hoc) | None (probabilistic text; can miss numeric limits) | Fails on multi-MB G-code token limits | No persistent printer DB or past runs | Unstructured prose |
| **SliceGuard AI** (This Work) | **Pre-flight (before extrusion)** | **Deterministic post-AI override** (`hotend_max_c` / `bed_max_c`) | **Yes** (`parseGcodeText` handles spaced &amp; compact G-code locally) | **Yes** (last 3 Neon audits + compressed JPEG photo) | Risk score (`0–100`), Z-zone failure modes &amp; slicer fix table |

<div class="callout">
  <strong>Core Contribution:</strong> <strong>SliceGuard AI</strong> closes the gap between slicing and extrusion—parsing <code>.gcode</code> telemetry locally in the browser, grounding <code>gemini-3.5-flash-lite</code> in saved printer limits and historical runs, and guaranteeing critical thermal catches deterministically before filament is wasted.
</div>

<h1>Chapter 2: User Discovery &amp; Requirements Analysis</h1>

<h2>2.1 Stage 1 Discovery Interviews (U-01 – U-05)</h2>

Five FDM practitioners were interviewed prior to implementation (detailed in <code>docs/user-research.md</code>):

| ID | Participant | Role | Primary Hardware | Primary Slicer |
|---|---|---|---|---|
| **U-01** | Bilal Ahmed | Mechanical Engineering student | Creality Ender-3 V2 (stock 260 °C PTFE hotend) | Cura 5.8 |
| **U-02** | Hamza Tariq | Robotics Lab Assistant | Bambu Lab P1S &amp; Ender-3 Pro | OrcaSlicer / Bambu Studio |
| **U-03** | Sara Naveed | Product Design student | Prusa MK3S+ | PrusaSlicer 2.8 |
| **U-04** | Usman Khalid | Prototyping maker | Elegoo Neptune 4 Pro (Direct Drive) | OrcaSlicer 2.2 |
| **U-05** | Daniyal Raza | University Makerspace Coordinator | 4 mixed FDM printers (Bowden &amp; Direct-Drive) | Mixed slicers |

Three recurring pain points emerged across all five interviews:
1. **Profile Carry-Over Errors:** Leaving PLA 100% fan enabled for ABS/ASA or applying 6 mm Bowden retraction to direct-drive TPU.
2. **Zero Pre-Print <code>.gcode</code> Inspection:** Makers trusted sliced output blindly until prints failed hours later.
3. **Hardware-Specific Thermal Ceilings:** Mixed-printer operators risked exceeding stock PTFE hotend or heated-bed limits.

<h2>2.2 Functional &amp; Non-Functional Requirements</h2>

Derived from the interviews and documented in <code>docs/design.md</code>:
- **Client-Side Telemetry Parsing (<code>US-01</code>):** Parse <code>.gcode</code> files in-browser across Cura, PrusaSlicer, OrcaSlicer, Bambu Studio, and Simplify3D formats (<code>parseGcodeText</code>).
- **Printer Profile CRUD (<code>US-04</code>):** Persist per-user printer profiles (<code>nozzle_mm</code>, <code>hotend_max_c</code>, <code>bed_max_c</code>, <code>build_x_mm</code>, <code>build_y_mm</code>, <code>build_z_mm</code>).
- **Pre-Flight AI Audit + Photo Context (<code>US-02</code>, <code>US-03</code>):** Accept compressed JPEG photos (max 1280 px, 0.8 quality), enforce a 20 requests/day user quota, and return structured risk scores (<code>0–100</code>), tiers (<code>low</code> | <code>medium</code> | <code>high</code> | <code>critical</code>), failure modes, and slicer fixes.
- **History, Feedback &amp; Analytics (<code>US-05</code>, <code>US-06</code>, <code>US-07</code>, <code>US-08</code>):** Searchable/paginated history with sort controls, diagnosis accuracy feedback loop, Recharts dashboard statistics, and persistent user preferences (<code>defaultFilament</code>, <code>speedUnit</code>).

<h1>Chapter 3: System Architecture &amp; Tech Stack</h1>

SliceGuard AI follows a modern full-stack Next.js App Router architecture deployed on Vercel with Neon Serverless PostgreSQL:

| Layer | Technology | Role in SliceGuard AI |
|---|---|---|
| **Frontend Framework** | Next.js 15.5 (App Router), React 19, TypeScript, Tailwind CSS | Multi-page UI (<code>/</code>, <code>/auth</code>, <code>/inspect</code>, <code>/printers</code>, <code>/history</code>, <code>/dashboard</code>, <code>/settings</code>) with frosted translucent sticky navigation bar, staggered hero entrance animations, interactive Live Pre-Flight Audit Preview, session-aware CTAs, and clickable filament specification modals (<code>/inspect?filament=</code> pre-selection) |
| **Client-Side Processing** | <code>src/lib/gcode-parser.ts</code>, <code>src/lib/image-compress.ts</code> | Zero-upload <code>.gcode</code> parsing and <code>&lt;canvas&gt;</code> JPEG compression (<code>1280 px</code>, <code>0.8</code> quality) |
| **Data Visualization &amp; UI** | Recharts (<code>PieChart</code>, <code>BarChart</code>), <code>lucide-react</code> | Interactive donut/bar risk distribution, top failure modes, and quota charts |
| **Authentication** | Better Auth (<code>better-auth</code> v1.7.30) + <code>emailOTP</code> + Nodemailer | Email/password sign-up, 6-digit Gmail OTP verification, and OTP password reset |
| **Database** | Neon Serverless PostgreSQL (<code>pg</code> connection pool) | Persistent user, printer, analysis, feedback, and daily quota storage |
| **AI Pipeline** | Vercel AI SDK (<code>ai</code> v7.1.4 + <code>@ai-sdk/google</code> v4.0.137) + <code>gemini-3.5-flash-lite</code> | Structured JSON output (<code>Output.object</code> + Zod) with multimodal image support |
| **Validation** | Zod (<code>zod</code> v4.6.7) | Strict request payload, query parameter, and AI output schema enforcement |

<h2>3.1 Seven-Step Level 3 AI Pipeline Flow</h2>

1. **Upload:** User drops or selects a <code>.gcode</code> file in <code>/inspect</code>; nothing raw is uploaded to the server.
2. **Parse:** <code>parseGcodeText</code> extracts structured <code>GcodeTelemetry</code> locally in milliseconds.
3. **Compress:** Optional failed-print photo is resized and compressed client-side to JPEG (<code>data:image/jpeg;base64,...</code>).
4. **Submit:** Client sends <code>{ fileName, filamentType, printerId, telemetry, photoDataUrl }</code> to <code>POST /api/analyses</code>.
5. **Validate &amp; Gate:** Server checks Better Auth session (<code>401</code>), validates payload via Zod (<code>400</code>), verifies printer ownership (<code>404</code>), and checks <code>daily_usage</code> (<code>429</code> if <code>&gt;= 20</code>).
6. **Hybrid Audit:** <code>runPrintPreflightAudit</code> loads the user's last 3 analyses from Neon, invokes <code>gemini-3.5-flash-lite</code> with <code>PRINT_AUDIT_SYSTEM_PROMPT</code>, and applies the deterministic thermal guardrail.
7. **Persist &amp; Feedback:** Inside a PostgreSQL transaction, the result is saved to <code>print_analyses</code> and <code>daily_usage</code> is incremented; users can later confirm or correct results via <code>/api/analyses/[id]/feedback</code>.

<h1>Chapter 4: Database Schema &amp; Security Controls</h1>

<h2>4.1 Database Schema (8 Tables in Neon PostgreSQL)</h2>

The Neon PostgreSQL database consists of **8 tables** in total: **4 Better Auth identity tables** (<code>user</code>, <code>session</code>, <code>account</code>, <code>verification</code>) created via Better Auth migrations, and **4 SliceGuard AI domain tables** defined in <code>schema.sql</code> alongside <code>ALTER TABLE "user"</code> preference columns (<code>default_filament</code>, <code>speed_unit</code>):

| Table | Owner | Key Columns &amp; Constraints |
|---|---|---|
| <code>user</code> | Better Auth + Prefs | <code>id</code>, <code>name</code>, <code>email</code>, <code>emailVerified</code>, <code>default_filament</code> (default <code>'PLA'</code>), <code>speed_unit</code> (default <code>'mm/min'</code>) |
| <code>session</code> | Better Auth | Active session tokens, <code>userId</code> FK, expiration timestamps |
| <code>account</code> | Better Auth | Scrypt credential hashes and provider bindings |
| <code>verification</code> | Better Auth | Time-limited 6-digit OTP verification and password-reset tokens |
| <code>printer_profiles</code> | SliceGuard AI | <code>id UUID PK</code>, <code>user_id</code> FK, <code>name</code>, <code>nozzle_mm NUMERIC(3,2)</code>, <code>hotend_max_c</code>, <code>bed_max_c</code>, <code>build_x/y/z_mm</code>, <code>idx_printers_user</code> |
| <code>print_analyses</code> | SliceGuard AI | <code>id UUID PK</code>, <code>user_id</code> FK, <code>printer_id</code> FK, <code>filament_type</code> CHECK, <code>parsed_telemetry JSONB</code>, <code>risk_score</code> (0–100), <code>risk_level</code> CHECK, <code>failure_modes JSONB</code>, <code>slicer_fixes JSONB</code>, <code>idx_analyses_user</code> |
| <code>analysis_feedback</code> | SliceGuard AI | <code>id UUID PK</code>, <code>analysis_id UUID UNIQUE</code> FK, <code>user_id</code> FK, <code>was_accurate BOOLEAN</code>, <code>actual_outcome</code> |
| <code>daily_usage</code> | SliceGuard AI | Composite PK <code>(user_id, usage_date)</code>, <code>request_count INTEGER</code> |

<h2>4.2 Security, Authentication &amp; Access Controls</h2>

- **Session Enforcement (<code>401</code>):** Every <code>/api/printers</code>, <code>/api/analyses</code>, <code>/api/stats</code>, and <code>/api/user/preferences</code> handler calls <code>getAuthenticatedUser()</code> via Better Auth cookies and rejects unauthenticated requests with <code>401</code>.
- **IDOR Prevention (<code>WHERE id = $1 AND user_id = $2</code>):** All <code>GET</code>, <code>PATCH</code>, <code>DELETE</code>, and feedback endpoints validate UUID parameters with <code>UuidSchema</code> (<code>400</code> on malformed IDs) and scope every SQL query by <code>user_id</code> from the verified session—never trusting client-supplied user IDs (<code>404</code> when not owned).
- **Rate Limiting &amp; Quota Protection:** Auth endpoints (<code>/api/auth/sign-in</code>, <code>/api/auth/sign-up</code>) enforce per-IP rate limiting (<code>30</code> requests/minute via <code>checkRateLimit</code>), and <code>POST /api/analyses</code> enforces a hard <code>DAILY_QUOTA_LIMIT = 20</code> requests per user per <code>CURRENT_DATE</code> (<code>429</code> when exceeded). Failed AI calls (<code>502</code>) do not consume quota.
- **Password &amp; Recovery Hygiene:** <code>/auth</code> enforces 8+ character passwords, live confirm-password matching, show/hide eye toggles, and a Gmail OTP-backed password-reset workflow (<code>emailOtp.requestPasswordReset</code> + <code>emailOtp.resetPassword</code>).

<h1>Chapter 5: Browser Telemetry Parser &amp; Hybrid AI Guardrail</h1>

<h2>5.1 Browser G-Code Parser (<code>src/lib/gcode-parser.ts</code>)</h2>

<code>parseGcodeText(rawText)</code> scans G-code line-by-line in the browser:
- Strips comments after <code>;</code> for command parsing while scanning comment lines for slicer headers (<code>Cura</code>, <code>PrusaSlicer</code>, <code>OrcaSlicer</code>, <code>Bambu</code>, <code>Simplify3D</code>) and layer markers (<code>;LAYER:</code>, <code>;LAYER_CHANGE</code>).
- Uses <code>getParam(code, letter)</code> with <code>(?:^|[^A-Z])${letter}(-?\d+(?:\.\d+)?)</code> (case-insensitive) so both spaced commands (<code>G1 X10 Y10 E0.5 F1800</code>) and compact no-space commands (<code>G1X10Y10E0.5F1800</code>) parse identically.
- Extracts <code>hotendTempsC</code> (<code>M104</code>/<code>M109</code>), <code>bedTempsC</code> (<code>M140</code>/<code>M190</code>), <code>fanSpeedsPct</code> (<code>M106</code> normalized <code>0–100%</code>), <code>maxPrintSpeedMmMin</code> vs. <code>maxTravelSpeedMmMin</code>, <code>maxZHeightMm</code>, <code>estimatedLayerCount</code>, <code>retractionCount</code> + <code>minRetractionMm</code>/<code>maxRetractionMm</code> (<code>G10</code> or retract-only <code>G1 E-x</code> moves with <code>0 &lt; |E| &lt;= 15</code>), and <code>hasAutoBedLeveling</code> (<code>G29</code>).

<h2>5.2 Level 3 AI Pipeline &amp; Deterministic Thermal Guardrail (<code>src/lib/ai.ts</code>)</h2>

<code>runPrintPreflightAudit</code> combines:
1. **Domain System Prompt (<code>PRINT_AUDIT_SYSTEM_PROMPT</code>):** Encodes baseline temperature, speed (<code>mm/min</code>), fan (<code>%</code>), and retraction envelopes for PLA, PETG, ABS, ASA, and TPU (<code>src/lib/prompts.ts</code>).
2. **Contextual Grounding:** Supplies the parsed <code>GcodeTelemetry</code>, the attached <code>PrinterProfileContext</code>, the user's last 3 <code>print_analyses</code> from Neon for longitudinal pattern detection, and an optional JPEG <code>image</code> content part.
3. **Structured Output Enforcement:** Uses <code>generateText</code> with <code>Output.object({ schema: PrintAuditOutputSchema })</code> on <code>gemini-3.5-flash-lite</code>.
4. **Deterministic Post-AI Safety Guardrail:** Even if an LLM under-scores a thermal hardware overload, the server deterministically enforces hardware thermal ceilings:

```ts
const maxHotendTemp = Math.max(0, ...telemetry.hotendTempsC);
const maxBedTemp = Math.max(0, ...telemetry.bedTempsC);
if (
  printer &&
  (maxHotendTemp > printer.hotend_max_c || maxBedTemp > printer.bed_max_c)
) {
  audit.riskLevel = "critical";
  audit.riskScore = Math.max(audit.riskScore, 92);
}
```

<h1>Chapter 6: Testing &amp; 25-Case AI Evaluation Benchmark</h1>

<h2>6.1 Code, Build &amp; Live Functional Verification (TC-01 – TC-15)</h2>

- **TypeScript &amp; Production Build:** Both <code>npx.cmd tsc --noEmit</code> and <code>npm.cmd run build</code> exited with code <code>0</code> across all 14 Next.js routes, with zero leaked secrets in tracked files.
- **Parser &amp; Schema CLI Checks:** <code>verifySampleParser()</code> returned <code>true</code>; compact vs. spaced G-code parity returned <code>match: true</code>; Zod schema rejection checks (<code>TC-12</code>) confirmed missing telemetry, unsupported filament (<code>NYLON</code>), and malformed <code>printerId</code> are rejected.
- **Full Functional, Quota &amp; Security Matrix:** All 15 test cases (<code>TC-01</code>–<code>TC-15</code>) are verified **PASS** (<code>15 / 15</code>) against the live deployment at <code>https://sliceguard-ai.vercel.app</code> (verified December 11, 2026; documented in <code>docs/test-cases.md</code>), covering printer CRUD, audit execution with/without printers, history search/filter/sort/pagination, dashboard Recharts analytics, feedback submission, preferences/photo compression, <code>429</code> daily quota enforcement, and <code>401</code>/<code>404</code> IDOR isolation.

<h2>6.2 25-Case Live AI Benchmark (<code>scripts/eval-benchmark.ts</code>)</h2>

Executed directly against <code>gemini-3.5-flash-lite:sliceguard-audit-v1</code> with 2,500 ms sequential pacing across PLA, PETG, ABS, ASA, and TPU (full results in <code>docs/ai-eval.md</code>):

| Metric | Measured Result |
|---|---|
| **Overall Tier Accuracy** | **21 / 25 (84.0%)** |
| **Deterministic Thermal Guardrail Accuracy** | **5 / 5 (100.0%)** |
| **Safe Baseline Accuracy (<code>low</code>)** | **8 / 8 (100.0%)** |
| **Severe Mismatch Accuracy (<code>high</code>/<code>critical</code>)** | **6 / 6 (100.0%)** |
| **Moderate Tuning Accuracy (<code>medium</code>)** | **2 / 6 (33.3%)** |
| **Average Latency** | **1,795 ms** (min 1,358 ms, max 3,362 ms) |

### Confusion Matrix (Expected Tier vs. Predicted Tier)

| Expected \ Predicted | <code>low</code> | <code>medium</code> | <code>high</code> | <code>critical</code> | Total |
|---|---:|---:|---:|---:|---:|
| **<code>low</code> (Safe Baseline)** | 8 | 0 | 0 | 0 | 8 |
| **<code>medium</code> (Moderate Tuning)** | 2 | 2 | 2 | 0 | 6 |
| **<code>high</code> / <code>critical</code> (Severe Mismatch)** | 0 | 0 | 1 | 5 | 6 |
| **<code>critical</code> (Thermal Guardrail)** | 0 | 0 | 0 | 5 | 5 |

<div class="callout">
  <strong>Boundary Calibration Insight:</strong> Unlike the 5 thermal hardware breaches—which rest on objective physical limits (<code>maxHotendTemp &gt; printer.hotend_max_c || maxBedTemp &gt; printer.bed_max_c</code>)—the boundary between <code>low</code>, <code>medium</code>, and <code>high</code> for moderate slicer tuning issues is inherently fuzzier and involves subjective threshold judgment. Across all four boundary misses (<code>EV-20</code>, <code>EV-21</code> rated <code>low</code>; <code>EV-23</code>, <code>EV-24</code> rated <code>high</code>), the model still surfaced the exact underlying physical defect in <code>topFailureMode</code> (first-layer adhesion risk, speed excess, ASA warping, and TPU extruder kinking), differing only on severity tier calibration rather than missing the defect itself.
</div>

<h1>Chapter 7: Usability Testing, Implemented UX Upgrades &amp; Limitations</h1>

<h2>7.1 Stage 8 Live Usability Walkthrough</h2>

All 5 discovery participants (<code>U-01</code>–<code>U-05</code>) completed all 4 core tasks (<code>/auth</code>, <code>/printers</code>, <code>/inspect</code>, <code>/history</code> + <code>/dashboard</code>) on <code>https://sliceguard-ai.vercel.app</code> with **100% completion** in an average of **3m 27s** (range **2m 55s – 4m 05s**, detailed in <code>docs/user-research.md</code>).

<h2>7.2 Post-Walkthrough UX Improvements Implemented</h2>

Following the Stage 8 walkthrough, the two highest-priority participant UX takeaways—along with broader dashboard, history, and auth polish—were implemented directly in the production codebase:

1. **Dual <code>mm/min</code> + <code>mm/s</code> Speed Pills on <code>/inspect</code>:** Print and travel feedrate pills in <code>src/app/inspect/page.tsx</code> now display converted <code>mm/s</code> equivalents beside raw G-code <code>mm/min</code> values (e.g., <code>3000 mm/min (50 mm/s)</code>), eliminating mental unit conversion for slicer users.
2. **First-Run Printer Onboarding Callout on <code>/inspect</code>:** When a signed-in user has zero saved printer profiles, <code>src/app/inspect/page.tsx</code> displays a clean inline callout banner linking directly to <code>/printers</code> so hardware thermal ceilings are configured before the first audit.
3. **Structured <code>/history</code> Audit Log &amp; Non-Overlapping <code>/dashboard</code> Charts:** <code>src/app/history/page.tsx</code> provides a 4-card summary strip, severity quick-filter pills, risk sorting, telemetry chips, and a sectioned detail modal; <code>src/app/dashboard/page.tsx</code> uses a clean donut chart with bottom legend and multi-line Y-axis wrapping (<code>width={195}</code>) for long failure mode names; <code>src/app/auth/page.tsx</code> includes password eye toggles, confirm-password validation, and OTP password reset.
4. **Frosted Navigation, Session-Aware Landing CTAs &amp; Interactive Filament Modals:** <code>src/components/Navbar.tsx</code> renders a semi-translucent frosted sticky header (<code>backdrop-blur-md</code>) across all pages; <code>src/app/page.tsx</code> adds staggered <code>fadeSlideUp</code> entrance animations, an interactive Live Pre-Flight Audit Preview toggle (<code>Safe PLA Benchy</code> vs. <code>Over-Temp 280 °C ABS</code>), session-aware hero CTAs (replacing <code>Sign in / Create account</code> with <code>Open Dashboard</code> + status pill for signed-in users), and clickable <code>PLA</code>/<code>PETG</code>/<code>ABS</code>/<code>ASA</code>/<code>TPU</code> specification modals linking directly to <code>/inspect?filament=&lt;FILAMENT&gt;</code> with automatic pre-selection in <code>src/app/inspect/page.tsx</code>.

<h2>7.3 Current Limitations</h2>

- **Per-Layer Z-Vector Telemetry Parsing:** Currently <code>parseGcodeText</code> aggregates temperatures, fan speeds, and feedrates across the entire file rather than per Z layer, making layer-0 fan-off exemptions (<code>M106 S0</code> on layer 0, <code>M106 S255</code> on layer 1) harder to separate from full-print cooling faults.
- **<code>M420 S1</code> Bed-Mesh Detection:** <code>hasAutoBedLeveling</code> currently detects <code>G29</code> probing commands but does not yet treat stored mesh recall (<code>M420 S1</code>) as active bed leveling.
- **XY Print Footprint Bounding Box Extraction:** Extracting <code>minX</code>/<code>maxX</code>/<code>minY</code>/<code>maxY</code> bounds from <code>G0</code>/<code>G1</code> moves is needed so the AI can distinguish small 20 mm calibration cubes from warp-prone 200 mm ABS/ASA parts when bed leveling is disabled.
- **Synthetic Benchmark Scope:** Expanding the 25-case synthetic suite with real community-submitted failed prints and actual outcome labels from <code>analysis_feedback</code> will strengthen empirical calibration across moderate-tier cases.

<h1>Chapter 8: Deployment, Environment &amp; Monitoring</h1>

<h2>8.1 Vercel Production Deployment</h2>

SliceGuard AI is continuously deployed to Vercel at <code>https://sliceguard-ai.vercel.app</code> directly from the <code>main</code> branch of <code>arhamrizwan2006/sliceguard-ai</code>:
- **Static &amp; Dynamic Route Split:** Static App Router pages (<code>/</code>, <code>/auth</code>, <code>/dashboard</code>, <code>/history</code>, <code>/inspect</code>, <code>/printers</code>, <code>/settings</code>) are pre-rendered as static shells, while all <code>/api/**</code> endpoints run on the Node.js serverless runtime (<code>export const runtime = "nodejs"</code>) to support <code>pg</code> pooling, Nodemailer SMTP sockets, and Vercel AI SDK streaming/generation.
- **Trusted Origins &amp; Secure Cookies:** <code>src/lib/auth.ts</code> dynamically includes <code>BETTER_AUTH_URL</code> and <code>VERCEL_PROJECT_PRODUCTION_URL</code> in <code>trustedOrigins</code> and enables <code>useSecureCookies: true</code> whenever <code>NODE_ENV === "production"</code>.

<h2>8.2 Environment &amp; Secret Isolation</h2>

- **Zero Secret Leakage:** Production credentials live exclusively in Vercel Encrypted Environment Variables and local git-ignored <code>.env.local</code> (excluded by <code>.gitignore</code>). All tracked source files and documentation reference only placeholder keys in <code>.env.example</code>:
  - <code>DATABASE_URL</code> (Neon PostgreSQL pooled connection string)
  - <code>BETTER_AUTH_SECRET</code> &amp; <code>BETTER_AUTH_URL</code> (session signing &amp; callback origin)
  - <code>GMAIL_USER</code> &amp; <code>GMAIL_APP_PASSWORD</code> (Nodemailer SMTP transport for 6-digit OTPs; falls back to console logging in local non-production runs when unset)
  - <code>GOOGLE_GENERATIVE_AI_API_KEY</code> &amp; <code>AI_MODEL</code> (<code>gemini-3.5-flash-lite</code>)
- **Client Bundle Boundary:** Sensitive keys are never prefixed with <code>NEXT_PUBLIC_</code>; browser code only interacts with same-origin <code>/api/**</code> routes authenticated via HTTP-only Better Auth session cookies.

<h2>8.3 Neon Serverless PostgreSQL Connection Pooling</h2>

To prevent connection exhaustion under serverless concurrency while keeping cold-start latency low, <code>src/lib/db.ts</code> configures a bounded singleton <code>pg.Pool</code>:
- **Pool Sizing &amp; Timeouts:** <code>max: 5</code> connections per serverless instance, <code>idleTimeoutMillis: 30_000</code>, and <code>connectionTimeoutMillis: 25_000</code> (multiplexed through Neon's connection pooler).
- **Idle Error Resilience:** Attaches a <code>pool.on("error", ...)</code> listener so Neon closing idle serverless connections never triggers an unhandled Node process crash; in development, the pool instance is cached on <code>globalThis</code> across Next.js hot reloads.

<h2>8.4 Quota Guardrails &amp; Operational Monitoring</h2>

- **Daily AI Quota Enforcement (<code>20/day</code>):** <code>POST /api/analyses</code> queries <code>daily_usage</code> for <code>(user_id, CURRENT_DATE)</code> prior to invoking Gemini, returning HTTP <code>429</code> once <code>request_count &gt;= 20</code>.
- **Fault-Safe Transactional Accounting:** AI upstream errors return HTTP <code>502</code> before any database mutation occurs; successful audits commit both the <code>print_analyses</code> row and the <code>daily_usage</code> increment atomically inside a single <code>BEGIN ... COMMIT</code> transaction.
- **User-Facing Observability:** <code>/dashboard</code> polls <code>GET /api/stats</code> to display live daily quota consumption (<code>X / 20</code> progress bar), average risk score, severity distributions, and <code>analysis_feedback</code> accuracy percentage, while <code>/api/auth/[...all]</code> applies a <code>30 req/min</code> per-IP rate limiter on sign-in and sign-up routes.

<h1>Chapter 9: Conclusion &amp; Future Work</h1>

<h2>9.1 Project Conclusion</h2>

SliceGuard AI demonstrates an end-to-end, user-grounded approach to preventing FDM 3D-print failures before extrusion begins. By pairing zero-upload client-side <code>.gcode</code> telemetry parsing and JPEG photo compression with Neon Serverless PostgreSQL persistence, Better Auth OTP authentication and password recovery, <code>gemini-3.5-flash-lite</code> structured diagnostics, and a deterministic hardware thermal guardrail, the platform eliminates blind slicing and protects printers from thermal overloads. Verified by a 25-case live AI benchmark (<code>100%</code> safe-baseline, severe-mismatch, and guardrail detection; <code>84.0%</code> overall tier accuracy at <code>1,795 ms</code> average latency), a <code>15/15 PASS</code> live verification suite, and a <code>100%</code> completion usability walkthrough (<code>3m 27s</code> average), SliceGuard AI delivers a practical, extensible pre-flight safety layer for makers and university labs.

<h2>9.2 Future Engineering Roadmap</h2>

1. **Per-Layer Z-Vector Telemetry Parsing:** Separate layer-0 cooling exemptions from upper-layer fan faults in <code>parseGcodeText</code>.
2. **<code>M420 S1</code> Mesh Recall &amp; XY Footprint Extraction:** Compute <code>minX</code>/<code>maxX</code>/<code>minY</code>/<code>maxY</code> print footprints and recognize stored bed meshes for tighter warp/adhesion risk scoring.
3. **Feedback-Driven Empirical Calibration:** Use real-world outcomes stored in <code>analysis_feedback</code> to refine moderate-tier risk score thresholds and expand the benchmark suite beyond 25 synthetic cases.

<h1>Appendix A: References &amp; AI-Tool Usage Declaration</h1>

<h2>A.1 Technical References</h2>

1. **Next.js 15 App Router Documentation** — Vercel. Server/Client Components, Route Handlers, and static/dynamic rendering (`https://nextjs.org/docs`).
2. **Better Auth Documentation** — Better Auth (`v1.7.30`). Email/password sessions, `emailOTP` plugin, and database migrations (`https://www.better-auth.com/docs`).
3. **Neon Serverless PostgreSQL** — Neon (`pg` driver pooling &amp; serverless connection management, `https://neon.tech/docs`).
4. **Vercel AI SDK (`ai` &amp; `@ai-sdk/google`)** — Structured output generation (`generateText` + `Output.object` with Zod schemas, `https://ai-sdk.dev/docs`).
5. **Google Gemini 3.5 Flash-Lite** — Google AI for Developers (`gemini-3.5-flash-lite` multimodal text + JPEG inspection, `https://ai.google.dev/`).
6. **Recharts &amp; Zod** — Composable SVG charting (`https://recharts.org`) and TypeScript-first schema validation (`https://zod.dev`).

<h2>A.2 AI-Tool Usage Inventory (Section 19 Academic Integrity)</h2>

| AI Tool | Assisted Tasks | Human-Verified / Human-Engineered Components |
|---|---|---|
| **Google Gemini (<code>gemini-3.5-flash-lite</code>)** | Runtime LLM inference for pre-flight G-code failure auditing via <code>generateText</code> + <code>Output.object</code> in <code>src/lib/ai.ts</code>; evaluated across 25 synthetic benchmark cases in <code>scripts/eval-benchmark.ts</code>. | Authored and tuned <code>PRINT_AUDIT_SYSTEM_PROMPT</code> material limits in <code>src/lib/prompts.ts</code>; implemented deterministic post-AI thermal guardrail; audited all 25 benchmark results in <code>docs/ai-eval.md</code>. |
| **Antigravity** | Assisted with Next.js App Router API routes, Zod validation schemas (<code>src/lib/validators.ts</code>), compact G-code regex patching (<code>src/lib/gcode-parser.ts</code>), UI upgrades, and running benchmark + build checks. | Reviewed and applied Neon PostgreSQL schema (<code>schema.sql</code>) and Better Auth migrations; configured and verified live Gmail SMTP OTP delivery and password reset; verified live deployment on <code>https://sliceguard-ai.vercel.app</code>. |
| **Claude** | Assisted with initial Next.js UI scaffolding, layout structure, and TypeScript component patterns across <code>/inspect</code>, <code>/printers</code>, <code>/history</code>, <code>/dashboard</code>, and <code>/settings</code>. | Manually inspected responsive behavior, chart spacing and label readability in <code>src/app/dashboard/page.tsx</code>, and live browser usability walkthroughs with 5 participants. |
| **Meta Muse** | Assisted with brainstorming G-code edge-case scenarios, structuring discovery interview questions, and cross-checking documentation completeness. | Conducted all 5 participant discovery interviews (<code>U-01</code>–<code>U-05</code>) and Stage 8 usability walkthroughs personally; verified every test-case status and live deployment flow in <code>docs/test-cases.md</code>. |

<div class="callout">
  <strong>Signed Author Declaration:</strong> During the development of <strong>SliceGuard AI</strong>, I used AI tools (Antigravity, Claude, Meta Muse, and Google Gemini) strictly as engineering and documentation assistants—accelerating repetitive Next.js route scaffolding, drafting synthetic <code>.gcode</code> benchmark inputs, and refining documentation formatting. Every core architectural and safety decision remained under my direct review and control: I designed and validated the Neon PostgreSQL schema and user-scoped IDOR protections, configured Better Auth email/OTP verification and Gmail SMTP credentials, implemented the deterministic post-AI thermal guardrail (<code>maxHotendTemp &gt; printer.hotend_max_c || maxBedTemp &gt; printer.bed_max_c</code>) so hardware safety limits never depend solely on probabilistic LLM scoring, and personally verified all end-to-end flows, user interviews, and the live Vercel deployment at <code>https://sliceguard-ai.vercel.app</code>.<br><br>
  <strong>Signed:</strong> Arham Rizwan &nbsp;|&nbsp; <strong>Institution:</strong> University of Lahore &nbsp;|&nbsp; <strong>Date:</strong> December 11, 2026
</div>
