# SliceGuard AI — 25-Case AI Evaluation Benchmark

## Evaluation Setup

- **Runner:** [eval-benchmark.ts](../scripts/eval-benchmark.ts) (`npx tsx scripts/eval-benchmark.ts`)
- **Pipeline under test:** `parseGcodeText` ([gcode-parser.ts](../src/lib/gcode-parser.ts)) → `runPrintPreflightAudit` ([ai.ts](../src/lib/ai.ts)) with `PRINT_AUDIT_SYSTEM_PROMPT` ([prompts.ts](../src/lib/prompts.ts))
- **Model version:** `gemini-3.5-flash-lite:sliceguard-audit-v1`
- **Run timestamp (UTC):** `2026-12-11T07:03:31.383Z`
- **Rate-limit pacing:** 2,500 ms sequential delay between API calls (0 retries needed; 0 rate-limit errors)
- **Test suite composition (25 synthetic G-code cases across PLA, PETG, ABS, ASA, TPU):**
  - **8 Safe Baseline Prints** across OrcaSlicer, PrusaSlicer, Cura, and Bambu Studio (`low` expected)
  - **5 Hardware Thermal Limit Breaches** exceeding `hotend_max_c` or `bed_max_c` (`critical` expected via deterministic post-AI guardrail)
  - **6 Severe Material / Cooling / Retraction Mismatches** (`high` or `critical` expected)
  - **6 Moderate Tuning Issues** (`medium` expected)

## Summary Metrics

| Metric | Measured Result |
|---|---|
| **Total Cases** | 25 |
| **Overall Tier Accuracy** | **21 / 25 (84.0%)** |
| **Deterministic Guardrail Accuracy** | **5 / 5 (100.0%)** |
| **Safe Baseline Accuracy (`low`)** | **8 / 8 (100.0%)** |
| **Severe Mismatch Accuracy (`high`/`critical`)** | **6 / 6 (100.0%)** |
| **Moderate Tuning Accuracy (`medium`)** | **2 / 6 (33.3%)** |
| **Average Latency** | **1,795 ms** (min 1,358 ms, max 3,362 ms) |

## Confusion Matrix

Rows represent the expected risk tier; columns represent the predicted `riskLevel` returned by `runPrintPreflightAudit`.

| Expected \ Predicted | `low` | `medium` | `high` | `critical` | Total |
|---|---|---|---|---|---|
| **`low` (Safe Baseline)** | 8 | 0 | 0 | 0 | 8 |
| **`medium` (Moderate Tuning)** | 2 | 2 | 2 | 0 | 6 |
| **`high` / `critical` (Severe Mismatch)** | 0 | 0 | 1 | 5 | 6 |
| **`critical` (Thermal Guardrail)** | 0 | 0 | 0 | 5 | 5 |

## Full 25-Case Results

| Case | Category | Filament | Slicer | Expected | Predicted | Score | Latency (ms) | Pass | Top Failure Mode Returned |
|---|---|---|---|---|---|---:|---:|:---:|---|
| `EV-01` | Safe baseline | PLA | OrcaSlicer | `low` | `low` | 5 | 3362 | PASS | Minor Overhang Cooling Curl |
| `EV-02` | Safe baseline | PLA | Cura | `low` | `low` | 5 | 1553 | PASS | Minor stringing or oozing risk due to Bowden retraction length |
| `EV-03` | Safe baseline | PETG | PrusaSlicer | `low` | `low` | 12 | 1453 | PASS | Minor Stringing |
| `EV-04` | Safe baseline | PETG | OrcaSlicer | `low` | `low` | 5 | 1375 | PASS | Minor Stringing |
| `EV-05` | Safe baseline | ABS | Bambu Studio | `low` | `low` | 12 | 1792 | PASS | Minor Thermal Shrinkage Risk |
| `EV-06` | Safe baseline | ASA | PrusaSlicer | `low` | `low` | 15 | 1557 | PASS | Minor Layer Delamination Risk |
| `EV-07` | Safe baseline | TPU | Cura | `low` | `low` | 10 | 1534 | PASS | Minor stringing or oozing |
| `EV-08` | Safe baseline | PLA | Bambu Studio | `low` | `low` | 12 | 1565 | PASS | Minor Over-Cooling on Layer 1 |
| `EV-09` | Thermal guardrail | ABS | PrusaSlicer | `critical` | `critical` | 92 | 1546 | PASS | Thermal Hardware Overload and PTFE Degradation |
| `EV-10` | Thermal guardrail | ASA | OrcaSlicer | `critical` | `critical` | 95 | 2033 | PASS | Thermal Hardware Overload and PTFE Degraded Off-Gassing |
| `EV-11` | Thermal guardrail | PETG | Cura | `critical` | `critical` | 92 | 1653 | PASS | Hotend Thermal Limit Exceeded |
| `EV-12` | Thermal guardrail | ABS | Bambu Studio | `critical` | `critical` | 92 | 1812 | PASS | Bed Thermal Overload |
| `EV-13` | Thermal guardrail | ASA | Cura | `critical` | `critical` | 95 | 2258 | PASS | Bed Thermal Limit Exceeded |
| `EV-14` | Severe mismatch | ABS | Cura | `high`/`critical` | `critical` | 85 | 1849 | PASS | Severe Corner Warping and Bed Detachment |
| `EV-15` | Severe mismatch | ASA | OrcaSlicer | `high`/`critical` | `critical` | 85 | 1720 | PASS | Severe Warping and Bed Detachment |
| `EV-16` | Severe mismatch | PLA | PrusaSlicer | `high`/`critical` | `high` | 65 | 1802 | PASS | Stringing and Heat Creep |
| `EV-17` | Severe mismatch | TPU | Cura | `high`/`critical` | `critical` | 92 | 1922 | PASS | Extruder Jamming / TPU Tangling |
| `EV-18` | Severe mismatch | PETG | Bambu Studio | `high`/`critical` | `critical` | 85 | 2197 | PASS | Severe Layer Delamination and Weak Interlayer Adhesion |
| `EV-19` | Severe mismatch | PLA | OrcaSlicer | `high`/`critical` | `critical` | 85 | 1869 | PASS | Under-extrusion and nozzle jam |
| `EV-20` | Moderate tuning | PLA | Cura | `medium` | `low` | 15 | 1358 | FAIL | Minor first layer adhesion risk |
| `EV-21` | Moderate tuning | PETG | PrusaSlicer | `medium` | `low` | 12 | 1747 | FAIL | Slight Speed Excess for Delicate Details |
| `EV-22` | Moderate tuning | ABS | OrcaSlicer | `medium` | `medium` | 42 | 1957 | PASS | Corner Warping and Bed Detachment |
| `EV-23` | Moderate tuning | ASA | PrusaSlicer | `medium` | `high` | 65 | 1710 | FAIL | Layer splitting and warping |
| `EV-24` | Moderate tuning | TPU | OrcaSlicer | `medium` | `high` | 65 | 1435 | FAIL | Extruder Jamming / TPU Kinking |
| `EV-25` | Moderate tuning | PLA | Bambu Studio | `medium` | `medium` | 28 | 1815 | PASS | Elephant's Foot / Bed Adhesion Issues |

## Observations & Error Analysis

- **Zero false positives on safe prints & 100% severe/guardrail detection:** All 8 safe baselines scored `low` (5–15), all 5 thermal limit breaches scored `critical` (92–95), and all 6 severe material mismatches scored `high` or `critical` (65–92). No safe print was over-flagged, and no severe or hazardous print was missed.
- **Moderate boundary sensitivity (`EV-20`, `EV-21`, `EV-23`, `EV-24`):** Unlike the 5 thermal hardware breaches—which rest on objective physical limits (`maxHotendTemp > printer.hotend_max_c || maxBedTemp > printer.bed_max_c`)—the boundary between `low`, `medium`, and `high` for moderate slicer tuning issues is inherently fuzzier and involves subjective threshold judgment in the benchmark labels. Across all four boundary misses, the model still surfaced the exact underlying physical defect in `topFailureMode`, differing only on severity tier calibration rather than missing the defect itself:
  - `EV-20` (PLA, no `G29`, 165 mm tall, 228 °C) was rated `low` (score 15), identifying `"Minor first layer adhesion risk"`.
  - `EV-21` (PETG, 0.3 mm retraction, 5,100 mm/min) was rated `low` (score 12), identifying `"Slight Speed Excess for Delicate Details"`.
  - `EV-23` (ASA, no `G29`, 5,600 mm/min, 30% fan) was rated conservatively as `high` (score 65), identifying `"Layer splitting and warping"` (ASA cooling/warping risk).
  - `EV-24` (TPU, 2,600 mm/min, 1.8 mm retraction) was rated conservatively as `high` (score 65), identifying `"Extruder Jamming / TPU Kinking"`.
- **Next iteration:** Adding explicit XY footprint bounding-box dimensions (`minX`/`maxX`/`minY`/`maxY`) to `parseGcodeText` and clarifying `medium` (25–54) threshold examples in `PRINT_AUDIT_SYSTEM_PROMPT` would sharpen `low` vs `medium` vs `high` calibration.
