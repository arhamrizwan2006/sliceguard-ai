# SliceGuard AI — User Research & Usability Walkthrough

## Stage 1 — 5-Participant Discovery Interviews

Before building SliceGuard AI, structured discovery interviews were conducted with five FDM 3D-printing practitioners (`U-01` through `U-05`) representing student labs, hobbyist makers, and university makerspace operations.

### Participant Profiles

| ID | Name | Role | Primary Printers & Hardware | Primary Slicers |
|---|---|---|---|---|
| **U-01** | Bilal Ahmed | Mechanical Engineering student | Creality Ender-3 V2 (stock 260 °C PTFE-lined hotend, 100 °C bed) | Cura 5.8 |
| **U-02** | Hamza Tariq | Robotics Lab Assistant | Bambu Lab P1S & Creality Ender-3 Pro | OrcaSlicer / Bambu Studio |
| **U-03** | Sara Naveed | Product Design student | Prusa MK3S+ | PrusaSlicer 2.8 |
| **U-04** | Usman Khalid | Prototyping maker | Elegoo Neptune 4 Pro (Direct Drive) | OrcaSlicer 2.2 |
| **U-05** | Daniyal Raza | University Makerspace Coordinator | 4 mixed FDM printers (Bowden & Direct-Drive fleet) | Mixed (Cura, PrusaSlicer, OrcaSlicer) |

### Recurring Findings

1. **Slicer Profile Carry-Over Errors:** Participants frequently switched filament types (e.g., PLA → ABS/ASA or PETG → TPU) without resetting inherited cooling or retraction settings—most notably leaving 100% PLA part-cooling fan enabled for ABS/ASA prints (causing severe corner warping and interlayer delamination) or applying a 6 mm Bowden retraction profile to a direct-drive TPU print (causing extruder filament buckling and jams).
2. **No Pre-Print `.gcode` Inspection Habit:** None of the five participants routinely opened exported `.gcode` files in a text editor before starting multi-hour prints. Once a model was sliced, thermal commands (`M104`/`M109`, `M140`/`M190`), feedrates (`F` in `mm/min`), cooling (`M106`), and leveling commands (`G29`) went unverified until a failure occurred mid-print.
3. **Need for Hardware-Specific Thermal Ceilings:** Makers operating mixed fleets (e.g., stock PTFE-lined Ender-3 V2 hotends capped at 260 °C alongside all-metal Bambu/Prusa hotends rated to 290–300 °C) reported accidentally sending high-temperature PETG/ABS/ASA G-code to PTFE-lined machines, risking PTFE tube degradation, off-gassing, and clogs.

---

## Stage 8 — Live Usability Walkthrough

A task-based usability walkthrough was conducted on the deployed application at [https://sliceguard-ai.vercel.app](https://sliceguard-ai.vercel.app) with all five discovery participants (`U-01`–`U-05`).

### Core Task Set
1. **Authentication (`/auth`):** Sign in / verify session via Better Auth.
2. **Printer Profile Setup (`/printers`):** Create and save a hardware profile matching the participant's printer limits.
3. **Pre-Flight Inspection (`/inspect`):** Upload a `.gcode` file, inspect extracted browser telemetry pills, select filament and printer, run the AI audit, and submit diagnosis feedback.
4. **Review & Insights (`/history` + `/dashboard`):** Search/filter past analyses, open the detail modal, and review risk distribution and quota usage on the dashboard.

### Completion Results

| Participant | Tasks Completed | Total Completion Time | Notes |
|---|---|---|---|
| **U-01** (Bilal Ahmed) | 4 / 4 | 3m 48s | Hesitated briefly converting `mm/min` feedrate pills to `mm/s` mentally |
| **U-02** (Hamza Tariq) | 4 / 4 | 2m 55s | Fastest run; appreciated immediate `G29` and thermal ceiling verification |
| **U-03** (Sara Naveed) | 4 / 4 | 3m 18s | Found `/inspect` upload and fixes table straightforward |
| **U-04** (Usman Khalid) | 4 / 4 | 3m 09s | Started on `/inspect` before noticing saved printer profiles on `/printers` |
| **U-05** (Daniyal Raza) | 4 / 4 | 4m 05s | Created multiple fleet profiles and checked `/history` filtering |
| **Summary** | **5 / 5 (100%)** | **Avg: 3m 27s** (range **2m 55s–4m 05s**) | All 5 participants completed all 4 core tasks without facilitator rescue |

### UX Takeaways for Future Versions
1. **Display `mm/s` Beside Raw `mm/min` Feedrate Pills:** Because most modern slicers (OrcaSlicer, PrusaSlicer, Bambu Studio, Cura) configure speeds in `mm/s` while G-code stores `F` values in `mm/min`, displaying both (e.g., `3600 mm/min (60 mm/s)`) directly on `/inspect` telemetry pills reduces mental math for users.
2. **First-Run Printer Onboarding Prompt:** New users often jump straight to `/inspect` after signing in without saving a printer profile first; prompting first-time users to add a printer profile right after sign-in ensures hardware thermal limits are attached on their very first audit.
