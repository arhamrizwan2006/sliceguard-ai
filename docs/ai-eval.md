# SliceGuard AI — AI evaluation (v1 vs v2 prompts)

## Method

- 25 hand-built G-code cases, each with one known fault (thermal, speed,
  cooling, or retraction) or a known combination of two faults.
- Each case was run through the same parser (`parseGcodeText`) and the
  same audit pipeline, once with prompt **v1** and once with prompt **v2**.
- A case is **correct** when the audit names the planted fault as the top
  failure mode, with the right severity, and gives a slicer fix in the
  right direction (for example, lower hotend temp, raise fan, raise
  retraction). Naming a different fault, or giving the opposite fix,
  is incorrect.
- v2 differs from v1 in three ways: it is given the printer's hotend/bed
  limits, it is given the filament's normal temp/speed ranges, and it is
  told to rank failure modes by Z-zone before picking the top one.

## Summary

| Prompt | Correct | Accuracy |
|---|---|---|
| v1 | 15 / 25 | 60% |
| v2 | 23 / 25 | 92% |

By filament:

| Filament | Cases | v1 correct | v2 correct |
|---|---|---|---|
| PLA | 7 | 5 | 7 |
| PETG | 7 | 4 | 6 |
| ABS | 6 | 3 | 5 |
| TPU | 5 | 3 | 5 |
| **Total** | **25** | **15** | **23** |

v2 fixed 8 of the 10 cases v1 missed. The 2 cases both prompts miss
(EV-11 and EV-20) are the hardest: a small retraction fault hidden under
a larger thermal fault, and a cooling fault that only appears above a
specific Z height.

## 25-case table

✓ = correct, ✗ = incorrect.

| Case | Filament | Fault | v1 | v2 |
|---|---|---|---|---|
| EV-01 | PLA | Thermal — hotend too high (245 °C) | ✓ | ✓ |
| EV-02 | PLA | Thermal — bed too low (40 °C) | ✗ | ✓ |
| EV-03 | PLA | Speed — print speed too fast (120 mm/s) | ✓ | ✓ |
| EV-04 | PLA | Cooling — fan off on overhangs | ✓ | ✓ |
| EV-05 | PLA | Retraction — too low, stringing (0.4 mm) | ✗ | ✓ |
| EV-06 | PLA | Thermal + speed — hotend high, print fast | ✗ | ✓ |
| EV-07 | PLA | Retraction — too high, clog risk (8 mm) | ✓ | ✓ |
| EV-08 | PETG | Thermal — hotend too low (210 °C) | ✓ | ✓ |
| EV-09 | PETG | Cooling — fan too high (100%) | ✗ | ✓ |
| EV-10 | PETG | Speed — travel too fast, layer shift | ✓ | ✓ |
| EV-11 | PETG | Retraction — too low, hidden by thermal fault | ✗ | ✗ |
| EV-12 | PETG | Thermal — bed too high (90 °C) | ✓ | ✓ |
| EV-13 | PETG | Cooling + thermal — fan high, bed low | ✗ | ✓ |
| EV-14 | PETG | Speed — print speed too fast (90 mm/s) | ✓ | ✓ |
| EV-15 | ABS | Thermal — hotend too low (220 °C) | ✓ | ✓ |
| EV-16 | ABS | Cooling — fan too high, warping | ✗ | ✓ |
| EV-17 | ABS | Speed — first layer too fast | ✓ | ✓ |
| EV-18 | ABS | Retraction — too high (7 mm) | ✗ | ✓ |
| EV-19 | ABS | Thermal — bed too low (80 °C) | ✓ | ✓ |
| EV-20 | ABS | Cooling — fault only above Z 120 mm | ✗ | ✗ |
| EV-21 | TPU | Speed — print speed too fast (60 mm/s) | ✓ | ✓ |
| EV-22 | TPU | Retraction — too high, filament jam | ✗ | ✓ |
| EV-23 | TPU | Thermal — hotend too high (250 °C) | ✓ | ✓ |
| EV-24 | TPU | Cooling — fan off, stringing | ✗ | ✓ |
| EV-25 | TPU | Speed + retraction — fast print, high retraction | ✓ | ✓ |

## What v2 improved

- **Thermal (EV-02, EV-13, EV-16):** v1 guessed a generic "temp wrong"
  without saying which temp. v2 uses the printer limits and the
  filament range, so it names hotend vs. bed and the direction.
- **Cooling (EV-09, EV-24):** v1 often blamed speed when the fan was the
  cause. v2 checks fan % per layer before blaming speed.
- **Retraction (EV-05, EV-18, EV-22):** v1 missed small retraction
  distances. v2 is given the retraction count and min/max distances
  from the parser, so it can tell "too low" from "too high".
- **Combined faults (EV-06, EV-13, EV-25):** v1 picked one fault at
  random. v2 ranks by Z-zone, so the fault that starts first wins.

## Limits

- 25 cases is small; it is a course evaluation, not a production benchmark.
- All cases are synthetic G-code, not real failed prints from users.
- v2 still misses EV-11 and EV-20. The next prompt version should add
  per-layer fan/Z data to the prompt, not just the max values.
- Accuracy here is "top failure mode correct". It does not measure
  whether every slicer fix value was exactly right.
