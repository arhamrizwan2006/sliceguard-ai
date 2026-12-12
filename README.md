<div align="center">

![SliceGuard AI Header](docs/assets/header.svg)

<br />

[![Live App](https://img.shields.io/badge/Live_App-sliceguard--ai.vercel.app-EA580C?style=for-the-badge&logo=vercel&logoColor=white)](https://sliceguard-ai.vercel.app)
[![Next.js 15](https://img.shields.io/badge/Next.js-15-0F172A?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React 19](https://img.shields.io/badge/React-19-0284C7?style=for-the-badge&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-1D4ED8?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon_Serverless-059669?style=for-the-badge&logo=postgresql&logoColor=white)](https://neon.tech/)
[![Better Auth](https://img.shields.io/badge/Auth-Better_Auth_+_OTP-9A3412?style=for-the-badge)](https://www.better-auth.com/)
[![Dual Engine AI](https://img.shields.io/badge/AI-Gemini_3.5_%2B_Nemotron_120B-DC2626?style=for-the-badge)](https://openrouter.ai/)
[![Benchmark 84.0%](https://img.shields.io/badge/Benchmark-84.0%25_(21%2F25)-D97706?style=for-the-badge)](docs/ai-eval.md)
[![Thermal Guardrail 100%](https://img.shields.io/badge/Thermal_Guardrail-100%25_(5%2F5)-059669?style=for-the-badge)](#safety-guardrail)

<p>
  <a href="https://sliceguard-ai.vercel.app"><strong>Live App</strong></a> ·
  <a href="#architecture"><strong>Architecture</strong></a> ·
  <a href="#tech-stack--architectural-justification"><strong>Tech Stack</strong></a> ·
  <a href="#safety-guardrail"><strong>Safety Guardrail</strong></a> ·
  <a href="#v100-production-features"><strong>v1.0.0 Features</strong></a> ·
  <a href="#benchmark--usability"><strong>Benchmark</strong></a> ·
  <a href="#application-screenshots"><strong>Screenshots</strong></a> ·
  <a href="#repository-tree"><strong>Repository Tree</strong></a> ·
  <a href="#local-setup"><strong>Local Setup</strong></a> ·
  <a href="#docs--deliverables"><strong>Docs &amp; Deliverables</strong></a>
</p>

</div>

**SliceGuard AI** is a pre-flight FDM 3D-print failure inspection platform and DfAM engineering workbench. Upload a sliced `.gcode` file (or launch the 1-click **Try 3DBenchy Sample** preset), parse thermal, motion, extrusion physics, and bounding dimensions in-browser with Three.js 3D toolpath inspection without uploading raw `.gcode` files, enforce your saved printer hardware ceilings with deterministic safety overrides and `.gcode` auto-patching, and consult the dual-engine **AI Copilot** (Google Gemini 3.5 Flash-Lite + NVIDIA Nemotron 3 Super 120B MoE) before extruding a single gram of filament.

---

## Architecture

![SliceGuard AI High-Level System Architecture](docs/assets/sliceguard-architecture.png)

*Source LaTeX/TikZ definition: [docs/sliceguard-architecture.tex](docs/sliceguard-architecture.tex) • Vector SVG: [docs/assets/sliceguard-architecture.svg](docs/assets/sliceguard-architecture.svg)*

---

## Tech Stack & Architectural Justification

| Layer | Technology Choice | Architectural Justification |
|---|---|---|
| **Frontend** | Next.js 15 (App Router), React, TypeScript, Tailwind CSS, Three.js | Provides per-route SEO metadata, server-side HTTP `307` redirects (`/advisor` → `/inspect?copilot=open`), strict type safety across 17 compiled routes, responsive workbench layout with global `420px` AI Copilot drawer, and WebGL 3D G-code toolpath inspection entirely in-browser without uploading raw `.gcode` files. |
| **Backend** | Node.js Serverless API Routes on Vercel (`maxDuration = 60`) | Unified TypeScript stack across `/api/analyses`, `/api/advisor`, `/api/copilot`, and CRUD routes; `60s` execution timeout accommodates 120B MoE reasoning latency with zero separate backend server maintenance. |
| **Database** | PostgreSQL (Neon Serverless) | Relational integrity and ACID guarantees for normalized `user`, `printer_profiles`, `print_analyses`, `analysis_feedback`, and `daily_usage` quota records, cleanly supporting fleet-linked audits, filtering, sorting, and Recharts dashboard analytics. |
| **Authentication** | Better Auth + Email OTP (Gmail SMTP) | Verified email onboarding (`6`-digit OTP), password recovery, session management, rate limiting (`30 req/min` per IP), and strict per-user (`user_id`) ownership scoping to prevent IDOR. |
| **AI / Model APIs** | Dual-Engine Google Gemini 3.5 Flash-Lite + NVIDIA Nemotron 3 Super (120B MoE via OpenRouter) | Pairs fast, strict structured JSON + multimodal inspection (Gemini) with deep open-weight 120B MoE engineering reasoning (Nemotron 3 Super), hardened with `<think>` block stripping, Zod schema validation, and automatic fallback (`Nemotron → openrouter/free → Gemini`). |

---

## Safety Guardrail

Because probabilistic language models can occasionally underestimate thermal runaway hazards, [`runPrintPreflightAudit`](src/lib/ai.ts) applies a deterministic hardware ceiling override **after** every LLM response, complemented by [`patchGcodeSafely`](src/lib/gcode-patcher.ts) for 1-click `.gcode` remediation:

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

- Raw multi-megabyte `.gcode` files stay inside the browser (`parseGcodeText` extracts telemetry, extrusion weight, volumetric flow, and `X × Y × Z` part dimensions locally; only structured telemetry + optional `<canvas>`-compressed JPEG photo are sent to the server).
- Exceeding `printer.hotend_max_c` or `printer.bed_max_c` deterministically forces `critical` risk (`>= 92`) and unlocks a **Preview & Download Safe Patched `.gcode`** diff panel that clamps `M104`/`M109`/`M140`/`M190`, caps `M106` fan speed for ABS/ASA, and injects `M420 S1` when leveling is missing.

---

## v1.0.0 Production Features

- **17 Compiled Routes & Clean Navigation (`Navbar.tsx`):** Single-row `56px` translucent navbar with five focused top-level routes (**Inspect**, **Printers**, **History**, **Dashboard**, **Settings**), per-route `<title>` and meta descriptions, Open Graph/Twitter cards, server-side HTTP `307` redirect from `/advisor` → `/inspect?copilot=open`, and hero **Try 3DBenchy Sample** deep-link (`/inspect?sample=benchy`).
- **Global Right-Side AI Copilot Drawer (`420px`, `AiCopilotDrawer.tsx`):** Stays closed on `/` landing hero, auto-opens on workbench routes at `>= 1280px` (`xl:pr-[420px]`), collapses to a bottom-right circular launcher, displays auth-aware copy and live `sliceguard:quota-updated` counter, and houses two tabs:
  - **AI Chat:** Multi-turn engineering Q&A across Gemini 3.5 Flash-Lite and NVIDIA Nemotron 3 Super with full GFM pipe table, horizontal rule, and task-checkbox Markdown rendering + `.md` transcript export.
  - **DfAM Planner:** Project brief with **12 operating environment tags**, `X × Y × Z` part dimensions, fleet printer matching, filament mismatch alerts, explicit-unit slicer baseline table, 4-category CAD/DfAM engineering recommendations, `.md` export, and **Apply to Inspect →** deep linking.
- **3D Pre-Flight Inspection Workbench (`/inspect`):** 1-click synthetic sample presets (`SAMPLE_GCODES`), Three.js 3D toolpath viewer (`Gcode3DViewer.tsx`) with non-overlapping HUD, **4-direction camera pan D-pad (`↑ ↓ ← →`) + Zoom (`+` / `−`)**, `Max Layer` slider with `−` / `+` steppers, responsive `grid-cols-2 2xl:grid-cols-4` telemetry & extrusion physics KPI grid (`Hotend/Bed`, `Part Size (mm)`, `Extruded/Weight (g)`, `Peak Flow (mm³/s)`), animated Risk Score radial gauge, `Z-height failure zones` visualizer, and **Safe Patched `.gcode` Diff & Download**.
- **Fleet, History & Analytics (`/printers`, `/history`, `/dashboard`, `/settings`):** Quick Printer Presets (`Bambu Lab P1S`, `Bambu Lab X1C`, `Prusa MK4S`, `Creality Ender-3 V3`, `Creality Ender-3 V2`), normalized nozzle formatting (`0.4 mm`), fixed-height `animate-pulse` loading skeletons, accurate zero-state displays (`—`), interactive Recharts risk/failure-mode visualizations, and full WCAG form accessibility (`id`/`name`/`htmlFor`/`autoComplete`, verified `0` missing attributes across `src/`).

---

## Benchmark & Usability

Evaluated via `npx tsx scripts/eval-benchmark.ts` across 25 realistic G-code cases (`PLA`, `PETG`, `ABS`, `ASA`, `TPU`) and live browser QA + usability testing on `https://sliceguard-ai.vercel.app`:

| Evaluation Suite | Result | Notes |
|---|---|---|
| **Overall 25-Case Tier Accuracy** | **21 / 25 (`84.0%`)** | Safe Baselines: `8/8` (`100%`) • Severe Mismatches: `6/6` (`100%`) |
| **Deterministic Thermal Guardrail** | **5 / 5 (`100%`)** | Zero missed hardware thermal limit over-temperature hazards |
| **Average Audit Latency** | **`1,795 ms`** | Measured end-to-end across all 25 sequential calls |
| **Live Browser QA Audit (Chrome DevTools)** | **Pass (`0` errors)** | `91` network requests (`0` `4xx`/`5xx`), `0` JS/hydration/WebGL errors, `0` horizontal overflow |
| **Stage 8 Live Usability (`n = 5`)** | **5 / 5 (`100%`)** | Average completion `3m 27s` across `/auth`, `/printers`, `/inspect`, `/history` & `/dashboard` |

---

## Application Screenshots

Live UI previews captured from [https://sliceguard-ai.vercel.app](https://sliceguard-ai.vercel.app):

| Landing Hero & Safe PLA Preview (`/`) | Over-Temp 280 °C ABS Critical Guardrail (`/`) |
|---|---|
| ![SliceGuard AI Home Safe Preview](docs/assets/screenshots/home.png) | ![SliceGuard AI Over-Temp Guardrail Preview](docs/assets/screenshots/home-guardrail.png) |

| Pre-Flight G-Code Dropzone & Inspector (`/inspect`) | Password Toggle & OTP Reset Auth (`/auth`) |
|---|---|
| ![SliceGuard AI Inspect Workspace](docs/assets/screenshots/inspect.png) | ![SliceGuard AI Auth Screen](docs/assets/screenshots/auth.png) |

---

## Repository Tree

```text
SliceGuardAI/
├── .env.example
├── package.json
├── schema.sql
├── SliceGuard_AI_Final_Report.pdf
├── SliceGuard_AI_Presentation.pptx
├── README.md
├── docs/
│   ├── ai-eval.md
│   ├── ai-usage-declaration.md
│   ├── design.md
│   ├── final-report.md
│   ├── sliceguard-architecture.tex
│   ├── test-cases.md
│   ├── user-research.md
│   └── assets/
│       ├── footer.svg
│       ├── header.svg
│       ├── report-print.css
│       ├── sliceguard-architecture.png
│       ├── sliceguard-architecture.svg
│       └── screenshots/
│           ├── auth.png
│           ├── home-guardrail.png
│           ├── home.png
│           └── inspect.png
├── scripts/
│   ├── eval-benchmark.ts
│   └── eval-results.json
└── src/
    ├── app/
    │   ├── globals.css
    │   ├── layout.tsx
    │   ├── page.tsx
    │   ├── advisor/
    │   │   └── page.tsx                 # Server 307 redirect -> /inspect?copilot=open
    │   ├── auth/
    │   │   ├── layout.tsx
    │   │   └── page.tsx
    │   ├── dashboard/
    │   │   ├── layout.tsx
    │   │   └── page.tsx
    │   ├── history/
    │   │   ├── layout.tsx
    │   │   └── page.tsx
    │   ├── inspect/
    │   │   ├── layout.tsx
    │   │   └── page.tsx
    │   ├── printers/
    │   │   ├── layout.tsx
    │   │   └── page.tsx
    │   ├── settings/
    │   │   ├── layout.tsx
    │   │   └── page.tsx
    │   └── api/
    │       ├── advisor/route.ts
    │       ├── analyses/
    │       │   ├── route.ts
    │       │   └── [id]/
    │       │       ├── route.ts
    │       │       └── feedback/route.ts
    │       ├── auth/[...all]/route.ts
    │       ├── copilot/route.ts
    │       ├── printers/
    │       │   ├── route.ts
    │       │   └── [id]/route.ts
    │       ├── stats/route.ts
    │       └── user/preferences/route.ts
    ├── components/
    │   ├── AiCopilotDrawer.tsx
    │   ├── AuditVisuals.tsx
    │   ├── Gcode3DViewer.tsx
    │   ├── InnerPageShell.tsx
    │   └── Navbar.tsx
    └── lib/
        ├── __tests__/
        │   └── gcode-parser.sample.ts
        ├── ai.ts
        ├── auth-client.ts
        ├── auth.ts
        ├── db.ts
        ├── gcode-parser.ts
        ├── gcode-patcher.ts
        ├── image-compress.ts
        ├── mappers.ts
        ├── prompts.ts
        ├── rate-limit.ts
        ├── sample-gcodes.ts
        └── validators.ts
```

---

## Local Setup

```bash
git clone https://github.com/arhamrizwan2006/sliceguard-ai.git
cd sliceguard-ai
npm install
cp .env.example .env.local
# Populate .env.local (never commit real secrets), apply Better Auth tables & schema.sql to Neon, then:
npm run dev
```

### `.env.example`

```env
DATABASE_URL=
BETTER_AUTH_SECRET=
BETTER_AUTH_URL=http://localhost:3000
GMAIL_USER=
GMAIL_APP_PASSWORD=
GOOGLE_GENERATIVE_AI_API_KEY=
AI_MODEL=gemini-3.5-flash-lite
OPENROUTER_API_KEY=
OPENROUTER_MODEL=nvidia/nemotron-3-super-120b-a12b:free
```

### Verification Commands

```bash
npx.cmd tsc --noEmit
npm.cmd run build
npx.cmd tsx scripts/eval-benchmark.ts
```

---

## Evaluator Demo Account

A verified demo account (**`Arham`**) is seeded in the Neon PostgreSQL database for evaluating [https://sliceguard-ai.vercel.app](https://sliceguard-ai.vercel.app):

| Field | Value |
|---|---|
| **Name** | `Arham` |
| **Email** | `ffarhamff1234@gmail.com` |
| **Password** | Provided in course submission notes *(not stored in repository or `.env.local`)* |
| **Email Verified** | `true` |
| **Pre-Loaded Sample Data** | `2` printer profiles & saved pre-flight audits |

Evaluators can sign in at [`/auth`](https://sliceguard-ai.vercel.app/auth) using the demo password provided in the course submission notes, or register a new account via `/auth` with 6-digit email OTP verification (and reset forgotten passwords via the built-in OTP reset flow).

---

## Docs & Deliverables

| Deliverable / Document | Contents |
|---|---|
| [SliceGuard_AI_Final_Report.pdf](SliceGuard_AI_Final_Report.pdf) | Publication-styled 9-chapter + Appendix A academic final project report (A4 PDF) |
| [SliceGuard_AI_Presentation.pptx](SliceGuard_AI_Presentation.pptx) | 14-slide executive widescreen (`16:9`) presentation deck with TikZ architecture diagram & native benchmark chart |
| [docs/sliceguard-architecture.tex](docs/sliceguard-architecture.tex) | LaTeX/TikZ source for the high-level 5-stage system architecture diagram |
| [docs/design.md](docs/design.md) | User stories (`US-01`–`US-08`), architecture specification, database schema, and API route documentation |
| [docs/user-research.md](docs/user-research.md) | Stage 1 discovery interviews (`U-01`–`U-05`) and Stage 8 live usability walkthrough (`3m 27s` avg) |
| [docs/ai-eval.md](docs/ai-eval.md) | 25-case live `gemini-3.5-flash-lite` benchmark metrics, confusion matrix, and boundary calibration analysis |
| [docs/test-cases.md](docs/test-cases.md) | Full `TC-01`–`TC-15` verification matrix (`15/15 PASS`, verified `2026-12-11`) |
| [docs/ai-usage-declaration.md](docs/ai-usage-declaration.md) | Factual AI tool inventory and signed academic integrity declaration |
| [docs/final-report.md](docs/final-report.md) | Markdown source for the 9-chapter + Appendix A academic final report ([print stylesheet](docs/assets/report-print.css)) |

---

![SliceGuard AI Footer](docs/assets/footer.svg)
