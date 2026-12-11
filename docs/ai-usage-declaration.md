# SliceGuard AI — AI Usage Declaration

This document provides a factual inventory of AI coding and evaluation tools used while building SliceGuard AI, alongside the components manually verified by the author.

## Factual AI Tool Inventory

| AI Tool | Assisted Tasks | Human-Verified / Human-Engineered Components |
|---|---|---|
| **Google Gemini (`gemini-3.5-flash-lite`)** | Runtime LLM inference for pre-flight G-code failure auditing via `generateText` + `Output.object` in [ai.ts](../src/lib/ai.ts); evaluated across 25 synthetic benchmark cases in [eval-benchmark.ts](../scripts/eval-benchmark.ts). | Authored and tuned `PRINT_AUDIT_SYSTEM_PROMPT` material limits in [prompts.ts](../src/lib/prompts.ts); added deterministic post-AI thermal safety guardrail (`maxHotendTemp > printer.hotend_max_c \|\| maxBedTemp > printer.bed_max_c`); audited all 25 benchmark results in [ai-eval.md](./ai-eval.md). |
| **Antigravity** | Assisted with full-stack Next.js App Router API routes ([printers](../src/app/api/printers/route.ts), [analyses](../src/app/api/analyses/route.ts), [stats](../src/app/api/stats/route.ts), [preferences](../src/app/api/user/preferences/route.ts)), Zod validation schemas ([validators.ts](../src/lib/validators.ts)), compact G-code regex patching ([gcode-parser.ts](../src/lib/gcode-parser.ts)), and running the 25-case benchmark script + build checks. | Verified Neon PostgreSQL schema migration ([schema.sql](../schema.sql)) and Better Auth tables (`user`, `session`, `account`, `verification`); verified live Gmail SMTP OTP delivery and Vercel deployment (`https://sliceguard-ai.vercel.app`); reviewed API-to-UI DTO field alignment. |
| **Claude** | Assisted with early Next.js UI scaffolding, layout design, and TypeScript component patterns across `/inspect`, `/printers`, `/history`, `/dashboard`, and `/settings`. | Manually reviewed responsive layouts, Recharts pie chart padding fix in [dashboard/page.tsx](../src/app/dashboard/page.tsx), and live browser usability walkthroughs with 5 participants ([user-research.md](./user-research.md)). |
| **Meta Muse** | Assisted with brainstorming G-code edge-case scenarios, phrasing user discovery interview questions, and cross-checking documentation structure. | Conducted all 5 real participant discovery interviews (`U-01`–`U-05`) and live usability walkthroughs personally; verified every test-case status against actual CLI/build evidence in [test-cases.md](./test-cases.md). |

---

## Author Reflection & Signed Statement

`[AUTHOR REFLECTION — PERSONALIZE IN YOUR OWN WORDS]`

> **Instructions for the author before final PDF submission:** Replace the placeholder block below with your own first-person reflection describing how you used AI tools ethically as engineering assistants, what decisions and debugging you performed yourself, and confirm that all code, architecture choices, and live deployment verification are understood and owned by you.

```text
[AUTHOR REFLECTION — PERSONALIZE IN YOUR OWN WORDS]

I, ______________________ (Student ID: ______________), declare that I used the AI tools
listed above for scaffolding, drafting, and evaluation assistance while developing
SliceGuard AI. I personally reviewed, tested, and verified the Neon PostgreSQL schema,
Better Auth authentication and Gmail OTP flow, deterministic thermal guardrail logic,
and live deployment on Vercel.

Signature: ______________________
Date: ___________________________
```
