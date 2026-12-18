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
<span class="cover-meta-label">AI Inference Models</span>
<span class="cover-meta-value">Gemini 3.5 Flash-Lite + NVIDIA Nemotron 3 Super 120B</span>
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
<div class="cover-footer-note">Next.js 15 App Router • Three.js 3D Viewer • Neon Serverless PostgreSQL • Better Auth OTP • Dual-Engine AI</div>
</div>

<div class="toc-page">
<div class="toc-heading">Table of Contents</div>
<ul class="toc-list">
<li class="toc-item"><div><div class="toc-item-title">Chapter 1: Introduction, Problem Statement &amp; Related Work</div><div class="toc-item-sub">FDM slicing gaps, pre-flight motivation, and comparison against existing alternatives</div></div><span class="toc-badge">Ch. 1</span></li>
<li class="toc-item"><div><div class="toc-item-title">Chapter 2: User Discovery &amp; Requirements Analysis</div><div class="toc-item-sub">Stage 1 discovery interviews (U-01–U-05) and functional/non-functional requirements</div></div><span class="toc-badge">Ch. 2</span></li>
<li class="toc-item"><div><div class="toc-item-title">Chapter 3: System Architecture &amp; Tech Stack</div><div class="toc-item-sub">TikZ architecture diagram, architectural justifications, Next.js 15, Neon, Better Auth &amp; dual-engine AI</div></div><span class="toc-badge">Ch. 3</span></li>
<li class="toc-item"><div><div class="toc-item-title">Chapter 4: Database Schema, RBAC &amp; Security Controls</div><div class="toc-item-sub">8-table Neon schema with user.role RBAC, requireAdmin(), OTP recovery &amp; session hygiene</div></div><span class="toc-badge">Ch. 4</span></li>
<li class="toc-item"><div><div class="toc-item-title">Chapter 5: Browser Telemetry, 3D Engine &amp; Hybrid AI Guardrail</div><div class="toc-item-sub">Client-side parser, Three.js viewer, 2D CAD ambient scan, physics, auto-patcher &amp; AI router</div></div><span class="toc-badge">Ch. 5</span></li>
<li class="toc-item"><div><div class="toc-item-title">Chapter 6: Testing, Live QA &amp; 25-Case AI Evaluation Benchmark</div><div class="toc-item-sub">24-route build, Puppeteer 1366×768 &amp; 768×900 QA, RBAC checks, TC-01–TC-15 &amp; benchmark</div></div><span class="toc-badge">Ch. 6</span></li>
<li class="toc-item"><div><div class="toc-item-title">Chapter 7: Usability Testing, v1.1.0 UX Features &amp; Limitations</div><div class="toc-item-sub">Stage 8 walkthrough, dedicated /admin Console, 3D landing/inspect scenes &amp; remaining limits</div></div><span class="toc-badge">Ch. 7</span></li>
<li class="toc-item"><div><div class="toc-item-title">Chapter 8: Deployment, Environment &amp; Monitoring</div><div class="toc-item-sub">Vercel hosting, maxDuration = 60s serverless timeouts, .env isolation &amp; shared 20/day quota</div></div><span class="toc-badge">Ch. 8</span></li>
<li class="toc-item"><div><div class="toc-item-title">Chapter 9: Conclusion &amp; Future Work</div><div class="toc-item-sub">Summary of engineering outcomes and next-iteration roadmap</div></div><span class="toc-badge">Ch. 9</span></li>
<li class="toc-item"><div><div class="toc-item-title">Appendix A: References &amp; AI-Tool Usage Declaration</div><div class="toc-item-sub">Technical citations, AI tool inventory, and signed academic integrity declaration</div></div><span class="toc-badge">App. A</span></li>
</ul>
<div class="callout" style="margin-top: 12pt;"><strong>Verification &amp; Integrity Note:</strong> All metrics, schema definitions, API endpoints, and test outcomes reported in this document reflect measured runs, live Puppeteer/Chrome QA verification, and verified source files in the <code>SliceGuardAI</code> v1.1.0 repository as of December 18, 2026.</div>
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
  <strong>Core Contribution:</strong> <strong>SliceGuard AI</strong> closes the gap between slicing and extrusion—parsing <code>.gcode</code> telemetry, extrusion physics, and Three.js 3D toolpaths locally in the browser, grounding dual-engine AI diagnostics (<strong>Google Gemini 3.5 Flash-Lite</strong> + <strong>NVIDIA Nemotron 3 Super 120B MoE</strong>) in saved printer limits and historical runs, enforcing critical thermal ceilings deterministically, and generating 1-click safe patched <code>.gcode</code> files before filament is wasted.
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

SliceGuard AI v1.1.0 follows a 5-stage full-stack Next.js 15 App Router workbench architecture deployed on Vercel with Neon Serverless PostgreSQL, role-based <code>/admin</code> governance, in-browser Three.js + 2D CAD visualization, and dual-engine AI routing:

<div class="diagram-figure">
<img src="assets/sliceguard-architecture.png" alt="SliceGuard AI High-Level System Architecture" />
<p class="diagram-caption">Figure 3.1: SliceGuard AI High-Level System Architecture &amp; Full-Stack Infrastructure (LaTeX/TikZ source in <code>docs/sliceguard-architecture.tex</code>).</p>
</div>

<h2>3.1 Tech Stack &amp; Architectural Justification</h2>

| Layer | Technology Used | Architectural Justification (Why Chosen) |
|---|---|---|
| **Frontend** | Next.js 15 (App Router), React, TypeScript, Tailwind CSS, Three.js | Provides per-route SEO metadata layouts, server-side HTTP <code>307</code> redirects (<code>/advisor</code> → <code>/inspect?copilot=open</code>), strict compile-time type safety across 24 compiled App Router entries, a 4-stage Three.js landing scene (<code>LandingScrollScene.tsx</code>), a zero-WebGL-conflict 2D CAD ambient scan on <code>/inspect</code> (<code>InspectAmbientScene.tsx</code>), a dedicated light-theme <code>/admin</code> Command Center, global <code>420px</code> AI Copilot drawer, and in-browser WebGL G-code inspection. |
| **Backend** | Node.js Serverless API Routes on Vercel (<code>maxDuration = 60</code>) | Unifies API handlers (<code>/api/analyses</code>, <code>/api/advisor</code>, <code>/api/copilot</code>, <code>/api/admin/**</code>, <code>/api/auth/[...all]</code>, printer/history CRUD, stats, preferences) in TypeScript; <code>60s</code> route timeouts accommodate 120B MoE reasoning and awaited Gmail SMTP OTP delivery without separate servers. |
| **Database** | PostgreSQL (Neon Serverless via <code>pg</code> pool) | Ensures relational integrity and ACID transactions across normalized <code>user</code> (with <code>role</code> RBAC), <code>printer_profiles</code>, <code>print_analyses</code>, <code>analysis_feedback</code>, and <code>daily_usage</code> tables, enabling pooled 4-query <code>/api/admin/overview</code> aggregation, filtered pagination, and Recharts analytics. |
| **Authentication** | Better Auth + Email OTP (<code>src/lib/email.ts</code>, Gmail SMTP) | Handles verified email sign-up (<code>6</code>-digit OTP), single-submit password recovery with branded HTML/text OTP templates, explicit <code>trustedOrigins</code>, HTTP-only session cookies, per-IP rate limiting (<code>30 req/min</code>), <code>requireAdmin()</code> RBAC (<code>401</code>/<code>403</code>/<code>400</code>), and strict <code>user_id</code> IDOR scoping. |
| **AI / Model APIs** | Dual-Engine Google Gemini 3.5 Flash-Lite + NVIDIA Nemotron 3 Super (120B MoE via OpenRouter) | Pairs fast, strict structured JSON and multimodal JPEG photo diagnostics (<code>gemini-3.5-flash-lite</code>) with deep open-weight MoE engineering reasoning (<code>nvidia/nemotron-3-super-120b-a12b:free</code>), hardened with <code>&lt;think&gt;</code> block stripping, Zod validation, and automatic fallback. |

<h2>3.2 Seven-Step Pre-Flight Audit &amp; Auto-Patch Pipeline</h2>

1. **Upload &amp; 3D Preview:** User drops a <code>.gcode</code> file or selects a 1-click preset on <code>/inspect</code>; <code>Gcode3DViewer.tsx</code> renders the toolpath in WebGL with a 4-way camera pan D-pad, Zoom, and layer steppers while zero raw G-code leaves the browser.
2. **Parse Physics &amp; Dimensions:** <code>parseGcodeText</code> extracts temperatures, speeds, fans, retractions, <code>partDimensionsMm</code> (<code>X × Y × Z</code>), extruded filament length/weight, and peak volumetric flow (<code>mm³/s</code>) locally in milliseconds.
3. **Compress Photo:** Optional failed-print photo is resized and compressed client-side via <code>&lt;canvas&gt;</code> to JPEG (<code>&lt;= 1280 px</code>, <code>0.8</code> quality).
4. **Submit:** Client sends <code>{ fileName, filamentType, printerId, telemetry, photoDataUrl }</code> to <code>POST /api/analyses</code>.
5. **Validate &amp; Gate:** Server verifies Better Auth session (<code>401</code>), validates Zod schemas (<code>400</code>), verifies printer ownership (<code>404</code>), and checks <code>daily_usage</code> (<code>429</code> if <code>&gt;= 20</code>).
6. **Hybrid Dual-Engine Audit:** <code>runPrintPreflightAudit</code> loads the user's last 3 analyses from Neon, runs structured AI diagnostics (<code>gemini-3.5-flash-lite</code> for multimodal/primary or OpenRouter fallback via <code>@ai-sdk/openai-compatible</code>), and applies the deterministic thermal ceiling override.
7. **Persist, Auto-Patch &amp; Feedback:** Atomically saves the audit and increments <code>daily_usage</code>; if thermal, fan, or leveling issues are flagged, <code>patchGcodeSafely</code> presents a line-by-line diff and 1-click safe <code>.gcode</code> download, while users submit outcome accuracy via <code>/api/analyses/[id]/feedback</code>.

<h1>Chapter 4: Database Schema, RBAC &amp; Security Controls</h1>

<h2>4.1 Database Schema (8 Tables in Neon PostgreSQL)</h2>

The Neon PostgreSQL database consists of **8 tables** in total: **4 Better Auth identity tables** (<code>user</code>, <code>session</code>, <code>account</code>, <code>verification</code>) created via Better Auth migrations, and **4 SliceGuard AI domain tables** defined in <code>schema.sql</code> alongside <code>ALTER TABLE "user"</code> extension columns (<code>default_filament</code>, <code>speed_unit</code>, and <code>role</code>):

| Table | Owner | Key Columns &amp; Constraints |
|---|---|---|
| <code>user</code> | Better Auth + Prefs/RBAC | <code>id</code>, <code>name</code>, <code>email</code>, <code>emailVerified</code>, <code>default_filament</code> (<code>'PLA'</code>), <code>speed_unit</code> (<code>'mm/min'</code>), <code>role</code> (<code>'user'</code> default; <code>'admin'</code> RBAC) |
| <code>session</code> | Better Auth | Active session tokens, <code>userId</code> FK, expiration timestamps |
| <code>account</code> | Better Auth | Scrypt credential hashes and provider bindings |
| <code>verification</code> | Better Auth | Time-limited 6-digit OTP verification and password-reset tokens |
| <code>printer_profiles</code> | SliceGuard AI | <code>id UUID PK</code>, <code>user_id</code> FK, <code>name</code>, <code>nozzle_mm NUMERIC(3,2)</code>, <code>hotend_max_c</code>, <code>bed_max_c</code>, <code>build_x/y/z_mm</code>, <code>idx_printers_user</code> |
| <code>print_analyses</code> | SliceGuard AI | <code>id UUID PK</code>, <code>user_id</code> FK, <code>printer_id</code> FK, <code>filament_type</code> CHECK, <code>parsed_telemetry JSONB</code>, <code>risk_score</code> (0–100), <code>risk_level</code> CHECK, <code>failure_modes JSONB</code>, <code>slicer_fixes JSONB</code>, <code>idx_analyses_user</code> |
| <code>analysis_feedback</code> | SliceGuard AI | <code>id UUID PK</code>, <code>analysis_id UUID UNIQUE</code> FK, <code>user_id</code> FK, <code>was_accurate BOOLEAN</code>, <code>actual_outcome</code> |
| <code>daily_usage</code> | SliceGuard AI | Composite PK <code>(user_id, usage_date)</code>, <code>request_count INTEGER</code> |

<h2>4.2 Security, RBAC Enforcement &amp; Access Controls</h2>

- **Session Enforcement &amp; Zero Signed-Out 401 Console Hygiene:** Every <code>/api/printers</code>, <code>/api/analyses</code>, <code>/api/stats</code>, and <code>/api/user/preferences</code> handler calls <code>getAuthenticatedUser()</code> via Better Auth cookies and returns HTTP <code>401</code> when unauthenticated. On the client, protected fetches across <code>AiCopilotDrawer.tsx</code>, <code>Navbar.tsx</code>, <code>/dashboard</code>, <code>/history</code>, <code>/printers</code>, and <code>/inspect</code> are gated behind Better Auth's session hook (<code>if (isPending || !session?.user) return;</code>), producing <code>0</code> signed-out <code>401</code> console errors.
- **Role-Based Admin Access Control (<code>src/lib/admin.ts</code>):** All <code>/api/admin/**</code> endpoints call <code>requireAdmin()</code>, which validates the session via <code>getAuthenticatedUser()</code> (returning <code>401</code> JSON cleanly when unauthenticated) and queries <code>"user".role</code> in Neon PostgreSQL (returning <code>403</code> JSON when <code>role !== 'admin'</code>). <code>GET /api/admin/overview</code> aggregates platform KPIs, 14-day chronological audit volume, user quota/role lists, and the recent audit log in 4 parallel pooled SQL queries (<code>Promise.all</code>). <code>POST /api/admin/users/[id]/reset-quota</code> resets <code>daily_usage.request_count = 0</code> for <code>CURRENT_DATE</code>, while <code>PATCH /api/admin/users/[id]/role</code> enforces self-demotion protection (<code>400</code> if an admin attempts to demote their own <code>userId</code>).
- **IDOR Prevention (<code>WHERE id = $1 AND user_id = $2</code>):** All user <code>GET</code>, <code>PATCH</code>, <code>DELETE</code>, and feedback endpoints validate UUID parameters with <code>UuidSchema</code> (<code>400</code> on malformed IDs) and scope every SQL query by <code>user_id</code> from the verified session (<code>404</code> when not owned).
- **Rate Limiting, Quota &amp; Branded OTP Recovery (<code>src/lib/email.ts</code>):** Auth endpoints (<code>/api/auth/sign-in</code>, <code>/api/auth/sign-up</code>) enforce per-IP rate limiting (<code>30 req/min</code>); <code>/api/auth/[...all]</code> configures <code>maxDuration = 60</code> with awaited Gmail SMTP delivery and explicit <code>trustedOrigins</code> (<code>localhost:3000</code>, <code>127.0.0.1:3000</code>, <code>https://sliceguard-ai.vercel.app</code>, env URLs); <code>buildOtpEmailTemplate(type, otp)</code> produces distinct HTML + plain-text emails with <code>user-select: all</code> OTP boxes; and <code>/auth</code> enforces double-submit guards so forgot-password requests dispatch cleanly on the first submit. <code>POST /api/analyses</code> enforces <code>DAILY_QUOTA_LIMIT = 20</code> per user per day (<code>429</code> when exceeded).

<h1>Chapter 5: Browser Telemetry, 3D Engine &amp; Hybrid AI Guardrail</h1>

<h2>5.1 Browser G-Code Parser, Physics &amp; 3D Viewer (<code>src/lib/gcode-parser.ts</code>, <code>Gcode3DViewer.tsx</code>)</h2>

<code>parseGcodeText(rawText)</code> scans G-code line-by-line entirely in the browser:
- Strips comments after <code>;</code> for command parsing while scanning comment lines for slicer headers (<code>Cura</code>, <code>PrusaSlicer</code>, <code>OrcaSlicer</code>, <code>Bambu</code>, <code>Simplify3D</code>) and layer markers (<code>;LAYER:</code>, <code>;LAYER_CHANGE</code>).
- Uses <code>getParam(code, letter)</code> with <code>(?:^|[^A-Z])${letter}(-?\d+(?:\.\d+)?)</code> (case-insensitive) so both spaced commands (<code>G1 X10 Y10 E0.5 F1800</code>) and compact no-space commands (<code>G1X10Y10E0.5F1800</code>) parse identically.
- Extracts <code>hotendTempsC</code> (<code>M104</code>/<code>M109</code>), <code>bedTempsC</code> (<code>M140</code>/<code>M190</code>), <code>fanSpeedsPct</code> (<code>M106</code> normalized <code>0–100%</code>), <code>maxPrintSpeedMmMin</code> vs. <code>maxTravelSpeedMmMin</code>, <code>maxZHeightMm</code>, <code>estimatedLayerCount</code>, <code>retractionCount</code> + <code>minRetractionMm</code>/<code>maxRetractionMm</code> (<code>G10</code> or retract-only <code>G1 E-x</code> moves with <code>0 &lt; |E| &lt;= 15</code>), and <code>hasAutoBedLeveling</code> (<code>G29</code>).
- **Bounding Box &amp; Extrusion Physics:** Tracks <code>minX</code>/<code>maxX</code>, <code>minY</code>/<code>maxY</code>, and <code>maxZ</code> across extrusion moves to return <code>partDimensionsMm</code> (<code>X × Y × Z</code> mm), plus <code>extrudedFilamentMm</code>, <code>estimatedWeightGrams</code> (using 1.75 mm polymer densities: PLA <code>1.24</code>, PETG <code>1.27</code>, ABS <code>1.04</code>, ASA <code>1.07</code>, TPU <code>1.21</code> g/cm³), and <code>peakVolumetricFlowMm3s</code>.
- **Interactive Three.js 3D Toolpath Viewer &amp; Zero-Contention 2D CAD Laser Backdrop:** On <code>/inspect</code>, <code>Gcode3DViewer.tsx</code> (<code>ssr: false</code>, <code>h-[420px]</code>) renders WebGL toolpaths with a non-overlapping top HUD, 4-direction camera pan D-pad (<code>↑ ↓ ← →</code>) + Zoom (<code>+</code>/<code>−</code>), and <code>Max Layer</code> steppers. To enrich the workbench visually without exhausting browser WebGL contexts, <code>InspectAmbientScene.tsx</code> renders a pure HTML5 2D <code>&lt;canvas&gt;</code> tilted CAD grid, revolving wireframe + gantry, sweeping <code>#EA580C</code> horizontal laser scan, and cyan crosshairs behind frosted <code>bg-white/85 backdrop-blur-sm</code> cards, respecting <code>prefers-reduced-motion</code>.
- **4-Stage Three.js Scroll-Choreographed Landing Scene (<code>LandingScrollScene.tsx</code>):** On <code>/</code>, a fixed WebGL FDM printer gantry, heated bed, brass nozzle, and glowing cyan/orange extrusion layers animate across 4 scroll stages (<code>01 HERO</code> → <code>02 TOOLPATH</code> → <code>03 THERMAL</code> → <code>04 BLUEPRINT</code>) over a pinned <code>#070b14</code> dark canvas/body backdrop that eliminates light overscroll flashes.

<h2>5.2 Dual-Engine AI Router &amp; Deterministic Thermal Guardrail (<code>src/lib/ai.ts</code>)</h2>

<code>runPrintPreflightAudit</code>, <code>runProjectDesignAdvisor</code>, and <code>runCopilotChat</code> combine:
1. **Domain System Prompt (<code>PRINT_AUDIT_SYSTEM_PROMPT</code>):** Encodes baseline temperature, speed (<code>mm/min</code>), fan (<code>%</code>), and retraction envelopes for PLA, PETG, ABS, ASA, and TPU (<code>src/lib/prompts.ts</code>).
2. **Contextual Grounding:** Supplies parsed <code>GcodeTelemetry</code>, attached <code>PrinterProfileContext</code> (all saved printers in DfAM Planner), the user's last 3 <code>print_analyses</code> from Neon, and an optional JPEG <code>image</code> content part.
3. **Dual-Engine Routing &amp; Resilience:** Uses <code>google(AI_MODEL || "gemini-3.5-flash-lite")</code> for structured JSON output (<code>Output.object({ schema: PrintAuditOutputSchema })</code>) and multimodal image inspection, paired with OpenRouter via <code>@ai-sdk/openai-compatible</code> (<code>nvidia/nemotron-3-super-120b-a12b:free</code>) as a selectable engine in AI Copilot / DfAM Planner and resilient auto-fallback (`Nemotron → openrouter/free → Gemini`). A dedicated <code>extractJsonObject()</code> sanitizer strips <code>&lt;think&gt;...&lt;/think&gt;</code> reasoning blocks and Markdown fences before <code>Zod</code> validation.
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

<h2>5.3 Deterministic Safe <code>.gcode</code> Auto-Patcher (<code>src/lib/gcode-patcher.ts</code>)</h2>

When an inspection flags over-limit temperatures, excessive ABS/ASA cooling, or missing bed leveling, <code>patchGcodeSafely</code> generates deterministic in-browser remediations—clamping <code>M104</code>/<code>M109</code>/<code>M140</code>/<code>M190</code> to the saved printer's <code>hotend_max_c</code> and <code>bed_max_c</code>, capping <code>M106</code> fan speed for ABS/ASA, and injecting <code>M420 S1</code> post-<code>G28</code> when leveling is missing—while displaying an exact line-by-line diff (<code>lineNumber</code>, <code>original</code>, <code>updated</code>, <code>reason</code>) and a 1-click patched <code>.gcode</code> download.

<h1>Chapter 6: Testing, Live QA &amp; 25-Case AI Evaluation Benchmark</h1>

<h2>6.1 Code, Build, Functional &amp; Live Browser QA Verification</h2>

- **TypeScript &amp; 24-Route Production Build:** Both <code>npx.cmd tsc --noEmit</code> and <code>npm.cmd run build</code> exited with code <code>0</code> across all **24 compiled App Router entries** (including <code>/admin</code>, <code>/api/admin/overview</code>, <code>/api/admin/users/[id]/reset-quota</code>, <code>/api/admin/users/[id]/role</code>, <code>/icon.svg</code>, per-route SEO metadata layouts, <code>/api/advisor</code>, <code>/api/copilot</code>, and server-side HTTP <code>307</code> redirect <code>/advisor</code> → <code>/inspect?copilot=open</code>), with zero leaked secrets in tracked files.
- **Parser &amp; Schema CLI Checks:** <code>verifySampleParser()</code> returned <code>true</code>; compact vs. spaced G-code parity returned <code>match: true</code>; Zod schema rejection checks (<code>TC-12</code>) confirmed missing telemetry, unsupported filament (<code>NYLON</code>), and malformed <code>printerId</code> are rejected; <code>buildOtpEmailTemplate</code> verified distinct subjects, <code>user-select: all</code> code boxes, and standalone plain-text codes across all 3 OTP types.
- **Full Functional, Quota &amp; Security Matrix (<code>TC-01</code> – <code>TC-15</code>):** All 15 test cases are verified **PASS** (<code>15 / 15</code>, documented in <code>docs/test-cases.md</code>) against <code>https://sliceguard-ai.vercel.app</code>, covering printer CRUD, audit execution with/without printers, history search/filter/sort/pagination, dashboard Recharts analytics, feedback submission, preferences/photo compression, <code>429</code> daily quota enforcement, and <code>401</code>/<code>404</code> IDOR isolation.
- **Final Puppeteer Live Production Verification (<code>1366×768</code> &amp; <code>768×900</code>):** Automated end-to-end verification against <code>npm run start -- -p 3000</code> confirmed: (1) signed-out <code>/</code> returned HTTP <code>200</code> with <code>0</code> console/page/HTTP errors, <code>0px</code> horizontal overflow, pinned <code>rgb(7, 11, 20)</code> dark backdrop across <code>0%</code>–<code>100%</code> scroll, and active WebGL across all 4 scroll stages; (2) <code>/inspect</code> rendered <code>5,368</code> non-empty sampled 2D ambient CAD pixels alongside <code>Safe 3DBenchy PLA</code> WebGL toolpaths with <code>0</code> console/WebGL errors and <code>0px</code> overflow; (3) dedicated <code>/admin</code> Console switched cleanly across all 4 sections with <code>0</code> errors, <code>0px</code> overflow, and rendered Recharts area + bar SVG visualizations in <code>Analytics</code> (plus <code>Admin</code> navbar badge on <code>/dashboard</code>); and (4) Admin RBAC returned <code>401</code> unauthenticated, <code>403</code> for non-admins (plus <code>403</code> UI), and <code>200</code> for admin, while Forgot Password dispatched <code>POST /api/auth/email-otp/request-password-reset</code> (<code>200</code>) immediately on first submit.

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

<h1>Chapter 7: Usability Testing, v1.1.0 UX Features &amp; Limitations</h1>

<h2>7.1 Stage 8 Live Usability Walkthrough</h2>

All 5 discovery participants (<code>U-01</code>–<code>U-05</code>) completed all 4 core tasks (<code>/auth</code>, <code>/printers</code>, <code>/inspect</code>, <code>/history</code> + <code>/dashboard</code>) on <code>https://sliceguard-ai.vercel.app</code> with **100% completion** in an average of **3m 27s** (range **2m 55s – 4m 05s**, detailed in <code>docs/user-research.md</code>).

<h2>7.2 Shipped v1.1.0 UX &amp; Functional Upgrades</h2>

Following the Stage 8 walkthrough, live Chrome DevTools QA, and final v1.1.0 feature release, the production workbench integrates dedicated administrative governance, zero-error session gating, multi-layered 3D/2D graphics, and streamlined AI assistance:

1. **Dedicated 4-Section Admin Command Center (<code>/admin</code>):** Isolated light-theme administrative console (with <code>AiCopilotDrawer</code> hidden) featuring a dedicated top bar with <code>"← Back to User App"</code> and <code>"Sign out"</code>, responsive left sidebar / narrow tabs (<strong>Overview</strong>, <strong>Analytics</strong>, <strong>Users &amp; Quotas</strong>, <strong>Global Audit Log</strong>), fixed-height <code>h-[280px]</code> Recharts area/bar charts with <code>isAnimationActive={false}</code>, live quota reset, and self-demotion-safe RBAC toggling.
2. **4-Stage 3D Landing Scene &amp; Ambient CAD Laser Scan (<code>LandingScrollScene.tsx</code>, <code>InspectAmbientScene.tsx</code>):** Smooth 4-stage Three.js printer animation over a pinned <code>#070b14</code> dark canvas/body backdrop on <code>/</code>, paired with a zero-WebGL-conflict HTML5 2D CAD wireframe + sweeping <code>#EA580C</code> laser scan behind frosted cards on <code>/inspect</code>.
3. **Global Right-Side AI Copilot Drawer (<code>420px</code>, <code>AiCopilotDrawer.tsx</code>):** Remains closed on <code>/</code>, auto-opens on workbench routes at <code>&gt;= 1280px</code> (<code>xl:pr-[420px]</code>), collapses into a bottom-right circular launcher, and houses unified <strong>AI Chat</strong> and <strong>DfAM Planner</strong> tabs synced live via <code>sliceguard:quota-updated</code>.
4. **3D Workbench, Extrusion Physics, Presets &amp; OTP Recovery:** Supports <code>?sample=benchy</code> deep linking, Three.js WebGL toolpaths with 4-way D-pad &amp; layer steppers, 1-click safe patched <code>.gcode</code> diff &amp; download, Quick Printer Presets, normalized <code>0.4 mm</code> floats, fixed-height skeletons, branded OTP emails (<code>src/lib/email.ts</code>), and single-submit password recovery.

<h2>7.3 Remaining Technical Limitations</h2>

- **Per-Layer Z-Vector Telemetry Arrays:** While <code>Gcode3DViewer.tsx</code> isolates toolpath geometry layer-by-layer and <code>partDimensionsMm</code> now extracts <code>X × Y × Z</code> bounds, <code>parseGcodeText</code> still summarizes temperature, fan speed, and feedrate arrays globally rather than per Z layer, making layer-0 fan-off exemptions (<code>M106 S0</code> on layer 0, <code>M106 S255</code> on layer 1) harder to distinguish mathematically inside telemetry JSON.
- **<code>M420 S1</code> Mesh Recall Parsing Granularity:** Although <code>patchGcodeSafely</code> deterministically injects <code>M420 S1</code> post-<code>G28</code> during <code>.gcode</code> remediation, <code>parseGcodeText</code>'s initial <code>hasAutoBedLeveling</code> boolean remains scoped to active <code>G29</code> probing detection rather than reading pre-existing <code>M420 S1</code> flags.
- **Synthetic Benchmark Scope:** Expanding the 25-case synthetic suite with real community-submitted failed prints and actual outcome labels from <code>analysis_feedback</code> will strengthen empirical calibration across moderate-tier cases.

<h1>Chapter 8: Deployment, Environment &amp; Monitoring</h1>

<h2>8.1 Vercel Production Deployment &amp; Serverless Timeouts</h2>

SliceGuard AI is continuously deployed to Vercel at <code>https://sliceguard-ai.vercel.app</code> directly from the <code>main</code> branch of <code>arhamrizwan2006/sliceguard-ai</code>:
- **Static &amp; Dynamic Route Split:** All 24 compiled App Router entries build cleanly (including static shells, <code>/icon.svg</code>, per-route metadata, dedicated <code>/admin</code> console, and server-side HTTP <code>307</code> redirect on <code>/advisor</code>), while all <code>/api/**</code> endpoints run on the Node.js serverless runtime (<code>export const runtime = "nodejs"</code>). Long-running AI routes (<code>/api/analyses</code>, <code>/api/advisor</code>, <code>/api/copilot</code>) and <code>/api/auth/[...all]</code> configure <code>export const maxDuration = 60;</code> to accommodate 120B MoE reasoning and awaited Gmail SMTP OTP latency.
- **Trusted Origins &amp; Secure Cookies:** <code>src/lib/auth.ts</code> deduplicates and allows <code>http://localhost:3000</code>, <code>http://127.0.0.1:3000</code>, <code>https://sliceguard-ai.vercel.app</code>, <code>BETTER_AUTH_URL</code>, <code>NEXT_PUBLIC_APP_URL</code>, <code>VERCEL_PROJECT_PRODUCTION_URL</code>, and <code>VERCEL_URL</code> in <code>trustedOrigins</code>, paired with browser-dynamic <code>window.location.origin</code> in <code>src/lib/auth-client.ts</code> and <code>useSecureCookies: true</code> when <code>NODE_ENV === "production"</code>.

<h2>8.2 Environment &amp; Secret Isolation</h2>

- **Zero Secret Leakage:** Production credentials live exclusively in Vercel Encrypted Environment Variables and local git-ignored <code>.env.local</code> (excluded by <code>.gitignore</code>). All tracked source files and documentation reference only placeholder keys in <code>.env.example</code>:
  - <code>DATABASE_URL</code> (Neon PostgreSQL pooled connection string)
  - <code>BETTER_AUTH_SECRET</code> &amp; <code>BETTER_AUTH_URL</code> (session signing &amp; callback origin)
  - <code>GMAIL_USER</code> &amp; <code>GMAIL_APP_PASSWORD</code> (Nodemailer SMTP transport for 6-digit OTPs; falls back to console logging in local non-production runs when unset)
  - <code>GOOGLE_GENERATIVE_AI_API_KEY</code> &amp; <code>AI_MODEL</code> (<code>gemini-3.5-flash-lite</code>)
  - <code>OPENROUTER_API_KEY</code> &amp; <code>OPENROUTER_MODEL</code> (<code>nvidia/nemotron-3-super-120b-a12b:free</code>)
- **Client Bundle Boundary:** Sensitive keys are never prefixed with <code>NEXT_PUBLIC_</code>; browser code only interacts with same-origin <code>/api/**</code> routes authenticated via HTTP-only Better Auth session cookies.

<h2>8.3 Neon Serverless PostgreSQL Connection Pooling</h2>

To prevent connection exhaustion under serverless concurrency while keeping cold-start latency low, <code>src/lib/db.ts</code> configures a bounded singleton <code>pg.Pool</code>:
- **Pool Sizing &amp; Timeouts:** <code>max: 5</code> connections per serverless instance, <code>idleTimeoutMillis: 30_000</code>, and <code>connectionTimeoutMillis: 25_000</code> (multiplexed through Neon's connection pooler).
- **Idle Error Resilience:** Attaches a <code>pool.on("error", ...)</code> listener so Neon closing idle serverless connections never triggers an unhandled Node process crash; in development, the pool instance is cached on <code>globalThis</code> across Next.js hot reloads.

<h2>8.4 Quota Guardrails &amp; Operational Monitoring</h2>

- **Shared Daily AI Quota Enforcement (<code>20/day</code>):** <code>POST /api/analyses</code>, <code>POST /api/advisor</code>, and <code>POST /api/copilot</code> share the atomic <code>daily_usage</code> counter for <code>(user_id, CURRENT_DATE)</code>, returning HTTP <code>429</code> once <code>request_count &gt;= 20</code> and broadcasting live quota updates to the AI Copilot drawer footer via <code>sliceguard:quota-updated</code>.
- **Fault-Safe Transactional Accounting:** AI upstream errors return HTTP <code>502</code> before any database mutation occurs; successful audits commit both the <code>print_analyses</code> row and the <code>daily_usage</code> increment atomically inside a single <code>BEGIN ... COMMIT</code> transaction.
- **User-Facing Observability:** <code>/dashboard</code> polls <code>GET /api/stats</code> to display live daily quota consumption (<code>X / 20</code> progress bar), average risk score, severity distributions, and <code>analysis_feedback</code> accuracy percentage, while <code>/api/auth/[...all]</code> applies a <code>30 req/min</code> per-IP rate limiter on sign-in and sign-up routes.

<h1>Chapter 9: Conclusion &amp; Future Work</h1>

<h2>9.1 Project Conclusion</h2>

SliceGuard AI v1.1.0 demonstrates an end-to-end, user-grounded and administrator-governed pre-flight safety platform for FDM 3D printing. By combining zero-upload client-side <code>.gcode</code> telemetry, physics, Three.js 3D toolpath inspection, a 4-stage 3D landing experience, and a zero-WebGL-conflict 2D CAD laser scan with Neon Serverless PostgreSQL persistence, role-based <code>/admin</code> oversight, Better Auth OTP authentication with branded emails, dual-engine AI reasoning (<strong>Google Gemini 3.5 Flash-Lite</strong> + <strong>NVIDIA Nemotron 3 Super 120B MoE</strong>), deterministic thermal ceiling overrides, and 1-click safe <code>.gcode</code> auto-patching, the platform catches hazardous toolpaths before filament is extruded. Validated across a 25-case live AI benchmark (<code>100%</code> safe-baseline, severe-mismatch, and guardrail accuracy; <code>84.0%</code> overall tier accuracy at <code>1,795 ms</code> average latency), a <code>15/15 PASS</code> functional suite, live Puppeteer production QA across <code>1366×768</code> and <code>768×900</code> with <code>0</code> errors across <code>24</code> compiled routes, and a <code>100%</code> completion usability walkthrough (<code>3m 27s</code> average), SliceGuard AI delivers a production-grade engineering workbench for makers and university labs.

<h2>9.2 Future Engineering Roadmap</h2>

1. **Per-Layer Z-Vector Telemetry Arrays:** Extend <code>parseGcodeText</code> beyond global arrays so layer-0 fan exemptions are mathematically isolated from upper-layer cooling faults in stored JSONB telemetry.
2. **<code>M420 S1</code> Pre-Existing Mesh Detection Flag:** Recognize pre-existing <code>M420 S1</code> stored mesh recall directly inside <code>parseGcodeText</code> alongside <code>G29</code> probing.
3. **Feedback-Driven Empirical Calibration:** Use real-world outcomes stored in <code>analysis_feedback</code> to refine moderate-tier risk score thresholds and expand the benchmark suite beyond 25 synthetic cases.

<h1>Appendix A: References &amp; AI-Tool Usage Declaration</h1>

<h2>A.1 Technical References</h2>

1. **Next.js 15 App Router Documentation** — Vercel. Server/Client Components, metadata layouts, Route Handlers (`maxDuration`), and redirects (`https://nextjs.org/docs`).
2. **Three.js WebGL Documentation** — Three.js. Real-time 3D G-code toolpath rendering and OrbitControls camera navigation (`https://threejs.org/docs`).
3. **Better Auth Documentation** — Better Auth (`v1.7.30`). Email/password sessions, `emailOTP` plugin, and database migrations (`https://www.better-auth.com/docs`).
4. **Neon Serverless PostgreSQL** — Neon (`pg` driver pooling &amp; serverless connection management, `https://neon.tech/docs`).
5. **Vercel AI SDK (`ai`, `@ai-sdk/google`, `@ai-sdk/openai-compatible`)** — Structured output generation (`generateText` + `Output.object`) and OpenRouter integration (`https://ai-sdk.dev/docs`).
6. **Google Gemini 3.5 Flash-Lite &amp; OpenRouter (NVIDIA Nemotron 3 Super 120B MoE)** — Dual-engine multimodal and long-reasoning LLM inference (`https://ai.google.dev/`, `https://openrouter.ai/`).
7. **Recharts &amp; Zod** — Composable SVG charting (`https://recharts.org`) and TypeScript-first schema validation (`https://zod.dev`).

<h2>A.2 AI-Tool Usage Inventory (Section 19 Academic Integrity)</h2>

| AI Tool | Assisted Tasks | Human-Verified / Human-Engineered Components |
|---|---|---|
| **Google Gemini (<code>gemini-3.5-flash-lite</code>)** | Runtime LLM inference for pre-flight G-code failure auditing, multimodal photo inspection, and AI Copilot primary/fallback routing in <code>src/lib/ai.ts</code>; evaluated across 25 benchmark cases. | Authored and tuned <code>PRINT_AUDIT_SYSTEM_PROMPT</code> material limits in <code>src/lib/prompts.ts</code>; implemented deterministic thermal guardrail and safe <code>.gcode</code> auto-patcher; audited all 25 benchmark results. |
| **NVIDIA Nemotron 3 Super (<code>120B MoE</code> via OpenRouter)** | Optional deep-reasoning engine for the global <code>AI Copilot</code> (<strong>AI Chat</strong> &amp; <strong>DfAM Planner</strong>) integrated via <code>@ai-sdk/openai-compatible</code> with automatic fallback. | Built <code>&lt;think&gt;</code> tag stripper, JSON sanitization, Zod validation, and deterministic fallback logic; verified live OpenRouter responses in Chrome DevTools QA. |
| **Antigravity** | Assisted with Next.js App Router API routes, Three.js <code>Gcode3DViewer</code> controls, <code>AiCopilotDrawer</code>, Zod schemas, compact G-code regex patching, and TypeScript/build checks. | Reviewed and applied Neon PostgreSQL schema (<code>schema.sql</code>) and Better Auth migrations; configured Gmail SMTP OTP delivery; audited all 91 live Chrome DevTools QA requests on <code>https://sliceguard-ai.vercel.app</code>. |
| **Claude &amp; Meta Muse** | Assisted with initial Next.js UI scaffolding, G-code edge-case scenarios, discovery interview questions, and documentation formatting. | Conducted all 5 discovery interviews (<code>U-01</code>–<code>U-05</code>) and Stage 8 usability walkthroughs personally; verified every test-case status and live deployment flow in <code>docs/test-cases.md</code>. |

<div class="callout">
  <strong>Signed Author Declaration:</strong> During the development of <strong>SliceGuard AI</strong>, I used AI tools (Antigravity, Claude, Meta Muse, Google Gemini, and NVIDIA Nemotron 3 Super via OpenRouter) strictly as runtime inference engines and engineering/documentation assistants—accelerating route scaffolding, synthetic <code>.gcode</code> benchmark creation, and layout formatting. Every core architectural and safety decision remained under my direct review and control: I designed and validated the Neon PostgreSQL schema and user-scoped IDOR protections, configured Better Auth email/OTP verification and Gmail SMTP credentials, implemented the deterministic post-AI thermal guardrail (<code>maxHotendTemp &gt; printer.hotend_max_c || maxBedTemp &gt; printer.bed_max_c</code>) and deterministic <code>.gcode</code> auto-patcher so hardware safety limits never depend solely on probabilistic LLM scoring, and personally verified all end-to-end flows, user interviews, and the live Vercel deployment at <code>https://sliceguard-ai.vercel.app</code>.<br><br>
  <strong>Signed:</strong> Arham Rizwan &nbsp;|&nbsp; <strong>Institution:</strong> University of Lahore &nbsp;|&nbsp; <strong>Date:</strong> December 18, 2026
</div>
