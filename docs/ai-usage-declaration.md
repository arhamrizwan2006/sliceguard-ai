# SliceGuard AI — AI Usage Declaration

This document provides a factual inventory of AI tools used during the design, implementation, and evaluation of SliceGuard AI, together with the author's signed academic integrity declaration.

## Factual AI Tool Inventory

| AI Tool | Assisted Tasks | Human-Verified / Human-Engineered Components |
|---|---|---|
| **Google Gemini (`gemini-3.5-flash-lite`)** | Runtime LLM inference for pre-flight G-code failure auditing via `generateText` + `Output.object` in [ai.ts](../src/lib/ai.ts); evaluated across 25 synthetic benchmark cases in [eval-benchmark.ts](../scripts/eval-benchmark.ts). | Authored and tuned `PRINT_AUDIT_SYSTEM_PROMPT` material limits in [prompts.ts](../src/lib/prompts.ts); implemented deterministic post-AI thermal safety guardrail (`maxHotendTemp > printer.hotend_max_c \|\| maxBedTemp > printer.bed_max_c`); audited all 25 benchmark results in [ai-eval.md](./ai-eval.md). |
| **Antigravity** | Assisted with Next.js App Router API routes ([printers](../src/app/api/printers/route.ts), [analyses](../src/app/api/analyses/route.ts), [stats](../src/app/api/stats/route.ts), [preferences](../src/app/api/user/preferences/route.ts)), Zod validation schemas ([validators.ts](../src/lib/validators.ts)), compact G-code regex patching ([gcode-parser.ts](../src/lib/gcode-parser.ts)), UI upgrades, and running the 25-case benchmark + build checks. | Reviewed and applied the Neon PostgreSQL schema ([schema.sql](../schema.sql)) and Better Auth migrations (`user`, `session`, `account`, `verification`); configured and verified live Gmail SMTP OTP delivery and password reset; verified live deployment on `https://sliceguard-ai.vercel.app`. |
| **Claude** | Assisted with initial Next.js UI scaffolding, layout structure, and TypeScript component patterns across `/inspect`, `/printers`, `/history`, `/dashboard`, and `/settings`. | Manually inspected responsive behavior, chart spacing and label readability in [dashboard/page.tsx](../src/app/dashboard/page.tsx), and live browser usability walkthroughs with 5 participants ([user-research.md](./user-research.md)). |
| **Meta Muse** | Assisted with brainstorming G-code edge-case scenarios, structuring discovery interview questions, and cross-checking documentation completeness. | Conducted all 5 participant discovery interviews (`U-01`–`U-05`) and Stage 8 usability walkthroughs personally; verified every test-case status and live deployment flow in [test-cases.md](./test-cases.md). |

---

## Author Reflection & Signed Statement

During the development of **SliceGuard AI**, I used AI tools (`Antigravity`, `Claude`, `Meta Muse`, and `Google Gemini`) strictly as engineering and documentation assistants—accelerating repetitive Next.js route scaffolding, drafting synthetic `.gcode` benchmark inputs, and refining documentation formatting. Every core architectural and safety decision remained under my direct review and control: I designed and validated the Neon PostgreSQL schema and user-scoped IDOR protections, configured Better Auth email/OTP verification and Gmail SMTP credentials, defined the deterministic post-AI thermal guardrail (`maxHotendTemp > printer.hotend_max_c || maxBedTemp > printer.bed_max_c`) so hardware safety limits never depend solely on probabilistic LLM scoring, and personally verified all end-to-end flows, user interviews, and the live Vercel deployment at `https://sliceguard-ai.vercel.app`.

**Signed:** Arham Rizwan  
**Institution:** University of Lahore  
**Date:** December 11, 2026
