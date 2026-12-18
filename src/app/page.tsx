"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Activity,
  AlertOctagon,
  ArrowRight,
  BarChart3,
  Box,
  Camera,
  CheckCircle2,
  Compass,
  FileUp,
  Flame,
  Info,
  Layers,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Thermometer,
  Wind,
  X,
  Zap,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { authClient } from "@/lib/auth-client";

const LandingScrollScene = dynamic(
  () => import("@/components/LandingScrollScene"),
  { ssr: false }
);

type FilamentKey = "PLA" | "PETG" | "ABS" | "ASA" | "TPU";

interface FilamentSpec {
  code: FilamentKey;
  chemicalName: string;
  category: string;
  tagline: string;
  nozzleTempC: string;
  bedTempC: string;
  coolingFanPct: string;
  retractionAndSpeed: string;
  applications: string[];
  failureRisks: string[];
  sliceGuardChecks: string[];
}

const FILAMENT_SPECS: Record<FilamentKey, FilamentSpec> = {
  PLA: {
    code: "PLA",
    chemicalName: "Polylactic Acid",
    category: "Standard Biopolymer",
    tagline: "Crisp detail, low warp, easy prototyping",
    nozzleTempC: "190–225 °C",
    bedTempC: "50–65 °C",
    coolingFanPct: "75–100% (0% on Layer 1)",
    retractionAndSpeed:
      "2400–6000 mm/min (40–100 mm/s) · Direct-drive 0.4–1.5 mm / Bowden 3.0–6.5 mm",
    applications: [
      "Architectural scale models, visual prototypes, and cosplay props",
      "Jigs, desk organizers, enclosures, and classroom STEM parts",
      "High-detail miniatures and steep overhang geometry",
    ],
    failureRisks: [
      "0% fan on overhangs causes severe curling, sagging, and poor bridging",
      "Hotend >230 °C triggers heat creep, stringing, and nozzle clogs",
      "Bed >70 °C softens bottom layers and causes elephant's foot",
    ],
    sliceGuardChecks: [
      "Verifies M106 part-cooling fan is active for overhangs",
      "Flags hotend spikes above safe PLA & PTFE limits",
      "Audits retraction length to catch Bowden vs. direct-drive mismatches",
    ],
  },
  PETG: {
    code: "PETG",
    chemicalName: "Polyethylene Terephthalate Glycol",
    category: "Tough Functional",
    tagline: "Chemical resistance, impact strength, low shrinkage",
    nozzleTempC: "225–250 °C",
    bedTempC: "70–85 °C",
    coolingFanPct: "20–50% (0% on Layer 1)",
    retractionAndSpeed:
      "1800–4800 mm/min (30–80 mm/s) · Direct-drive 0.8–2.0 mm / Bowden 4.0–7.0 mm",
    applications: [
      "Snap-fit brackets, robotics mounts, and mechanical linkages",
      "Water-resistant containers, electronics housings, and printer upgrades",
      "Functional shop fixtures needing higher toughness than PLA",
    ],
    failureRisks: [
      "100% cooling fan severely weakens interlayer fusion and causes delamination",
      "Bed <65 °C risks corner lifting; >90 °C risks PEI/glass surface tearing",
      "Printing >245–250 °C on stock PTFE-lined hotends risks PTFE degradation",
    ],
    sliceGuardChecks: [
      "Checks M106 fan ceiling to prevent brittle layer delamination",
      "Enforces printer hotend_max_c against 245–260 °C PTFE limits",
      "Flags under-retraction and excessive speed causing blobs/stringing",
    ],
  },
  ABS: {
    code: "ABS",
    chemicalName: "Acrylonitrile Butadiene Styrene",
    category: "High-Heat Engineering",
    tagline: "Rigid, heat-tolerant, acetone-smoothable",
    nozzleTempC: "235–265 °C",
    bedTempC: "95–110 °C",
    coolingFanPct: "0–20% (max 25% on short bridges)",
    retractionAndSpeed:
      "2400–5400 mm/min (40–90 mm/s) · Direct-drive 0.5–1.5 mm / Bowden 3.5–6.0 mm",
    applications: [
      "Voron / enclosed printer structural parts and stepper mounts",
      "Automotive interior clips, heat-exposed brackets, and tool handles",
      "Durable mechanical housings requiring >85 °C thermal deflection",
    ],
    failureRisks: [
      "PLA 100% fan profile left on causes immediate warping and layer splitting",
      "Bed <90 °C leads to rapid corner detachment on medium/large footprints",
      "High hotend temps (>260 °C) damage non-all-metal PTFE-lined throats",
    ],
    sliceGuardChecks: [
      "Flags >25% cooling fan carryover from PLA profiles immediately",
      "Deterministic guardrail enforces hotend_max_c and bed_max_c ceilings",
      "Checks G29 bed leveling and bed temp >= 95 °C for adhesion stability",
    ],
  },
  ASA: {
    code: "ASA",
    chemicalName: "Acrylonitrile Styrene Acrylate",
    category: "UV / Weather Resistant",
    tagline: "Outdoor-grade strength with UV stability",
    nozzleTempC: "240–270 °C",
    bedTempC: "95–110 °C",
    coolingFanPct: "0–25%",
    retractionAndSpeed:
      "2400–5400 mm/min (40–90 mm/s) · Direct-drive 0.5–1.5 mm / Bowden 3.5–6.0 mm",
    applications: [
      "Outdoor sensor enclosures, drone/UAV mounts, and solar brackets",
      "Automotive exterior trim and UV-exposed garden/marine hardware",
      "High-temp structural components replacing ABS with less yellowing",
    ],
    failureRisks: [
      "Excessive fan cooling (>30%) causes interlayer cracking and warping",
      "Running 255–270 °C on stock 245–260 °C PTFE hotends risks toxic off-gassing",
      "Printing without enclosure/G29 on tall parts causes Z-seam splits",
    ],
    sliceGuardChecks: [
      "Blocks thermal limit breaches above printer hotend_max_c / bed_max_c",
      "Inspects cooling fan percentage and bed thermal floor (95 °C+)",
      "Checks feedrate and Z-height stability across tall toolpaths",
    ],
  },
  TPU: {
    code: "TPU",
    chemicalName: "Thermoplastic Polyurethane",
    category: "Flexible Elastomer",
    tagline: "Shock-absorbing, abrasion-resistant, flexible",
    nozzleTempC: "215–240 °C",
    bedTempC: "40–60 °C",
    coolingFanPct: "30–70%",
    retractionAndSpeed:
      "900–2400 mm/min (15–40 mm/s) · Direct-drive 0.0–0.8 mm (avoid >2 mm)",
    applications: [
      "Vibration dampeners, drone bumpers, phone cases, and robot tires",
      "Flexible gaskets, cable strain-relief boots, and protective sleeves",
      "Impact-resistant wearable straps and soft-touch grips",
    ],
    failureRisks: [
      "Bowden-style 5–6.5 mm retraction causes extruder tangling and filament kinking",
      "Print speeds >3000 mm/min (>50 mm/s) trigger buckling and under-extrusion",
      "Excessive nozzle heat (>245 °C) degrades elastomer and causes heavy oozing",
    ],
    sliceGuardChecks: [
      "Flags retraction distances >1.5 mm that jam flexible filaments",
      "Catches high-speed PLA/PETG feedrates (>2400 mm/min) left on TPU",
      "Checks hotend and bed envelopes for clean extrusion flow",
    ],
  },
};

const FILAMENT_ORDER: FilamentKey[] = ["PLA", "PETG", "ABS", "ASA", "TPU"];

interface HeroScenario {
  id: "safe" | "critical";
  tabLabel: string;
  fileName: string;
  printerLabel: string;
  filament: FilamentKey;
  riskScore: number;
  riskLevel: "low" | "critical";
  hotendC: number;
  hotendMaxC: number;
  bedC: number;
  bedMaxC: number;
  fanPct: number;
  speedMmMin: number;
  hasG29: boolean;
  guardrailTriggered: boolean;
  guardrailText: string;
  fixTitle: string;
  fixChange: string;
}

const HERO_SCENARIOS: Record<"safe" | "critical", HeroScenario> = {
  safe: {
    id: "safe",
    tabLabel: "Safe PLA • Risk 8 / Low",
    fileName: "3dbenchy_pla_0.2mm.gcode",
    printerLabel: "Ender-3 V2 • 260 °C Hotend / 100 °C Bed Max",
    filament: "PLA",
    riskScore: 8,
    riskLevel: "low",
    hotendC: 210,
    hotendMaxC: 260,
    bedC: 60,
    bedMaxC: 100,
    fanPct: 100,
    speedMmMin: 3600,
    hasG29: true,
    guardrailTriggered: false,
    guardrailText: "Guardrail Clear • Within Hardware Thermal Limits",
    fixTitle: "Optimal Pre-Flight Envelope",
    fixChange: "All temps, 100% fan, and G29 probing match PLA baseline.",
  },
  critical: {
    id: "critical",
    tabLabel: "280°C ABS • Risk 94",
    fileName: "voron_bracket_abs_draft.gcode",
    printerLabel: "Ender-3 V2 • 260 °C Hotend / 100 °C Bed Max",
    filament: "ABS",
    riskScore: 94,
    riskLevel: "critical",
    hotendC: 280,
    hotendMaxC: 260,
    bedC: 105,
    bedMaxC: 100,
    fanPct: 100,
    speedMmMin: 4800,
    hasG29: false,
    guardrailTriggered: true,
    guardrailText: "Guardrail Fired • 280 °C > 260 °C Max (Critical Override)",
    fixTitle: "PTFE Thermal Breach + 100% Fan on ABS",
    fixChange: "Hotend 280 °C → <=255 °C · Bed 105 °C → 100 °C · Fan 100% → 10%",
  },
};

const STEPS = [
  {
    n: "1",
    title: "Upload your G-code",
    text: "Drop a .gcode file. SliceGuard reads it in your browser — raw toolpaths never leave your device.",
  },
  {
    n: "2",
    title: "Inspect live telemetry",
    text: "Temps, mm/min + mm/s speeds, layers, fan %, retractions, and G29 bed leveling appear immediately.",
  },
  {
    n: "3",
    title: "Get hybrid AI + guardrail audit",
    text: "Dual-engine AI diagnostics (Gemini 3.5 Flash-Lite or NVIDIA Nemotron 3 Super) evaluate material physics against your printer limits, backed by a deterministic thermal override.",
  },
] as const;

const CARD_SURFACE =
  "rounded-2xl border border-white/10 bg-slate-950/50 backdrop-blur-md transition-colors duration-150 hover:border-cyan-400/40";

export default function HomePage() {
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const [scenarioKey, setScenarioKey] = useState<"safe" | "critical">("safe");
  const [activeFilament, setActiveFilament] = useState<FilamentKey | null>(
    null
  );

  const user = session?.user ?? null;
  const scenario = HERO_SCENARIOS[scenarioKey];
  const selectedSpec = activeFilament ? FILAMENT_SPECS[activeFilament] : null;

  useEffect(() => {
    if (!activeFilament) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setActiveFilament(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeFilament]);

  const hotendFillPct = Math.min(
    100,
    Math.round((scenario.hotendC / scenario.hotendMaxC) * 100)
  );
  const bedFillPct = Math.min(
    100,
    Math.round((scenario.bedC / scenario.bedMaxC) * 100)
  );

  return (
    <div className="relative min-h-screen overflow-x-clip bg-transparent text-slate-100">
      <LandingScrollScene />

      <div className="relative z-10 pointer-events-auto">
        <Navbar />
      </div>

      <main className="relative z-10 pointer-events-auto mx-auto max-w-7xl px-4 sm:px-6">
        {/* Hero Section */}
        <section className="py-10 sm:py-16">
          <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
            {/* Left Column */}
            <div className="min-w-0 lg:col-span-6 xl:col-span-6">
              <p className="animate-fade-slide-up inline-flex items-center gap-2 rounded-full border border-orange-500/40 bg-slate-950/50 px-3.5 py-1 text-xs font-semibold text-orange-300 backdrop-blur-md shadow-sm">
                <ShieldCheck className="h-4 w-4 text-orange-400" aria-hidden="true" />
                Pre-flight FDM G-code failure inspection
              </p>

              <h1
                aria-label="Catch the failed print before you print it."
                className="animate-fade-slide-up anim-delay-100 mt-4 text-3xl font-extrabold leading-tight tracking-tight text-white drop-shadow-sm sm:text-5xl"
              >
                Catch the failed print{" "}
                <span className="bg-gradient-to-r from-[#FB923C] to-[#F87171] bg-clip-text text-transparent">
                  {" "}before{" "}
                </span>
                you print it.
              </h1>

              <div
                className={`animate-fade-slide-up anim-delay-200 mt-5 ${CARD_SURFACE} p-5`}
              >
                <p className="text-base leading-relaxed text-slate-200 sm:text-lg">
                  SliceGuard AI inspects your sliced <code className="text-cyan-300">.gcode</code> in
                  seconds—pairing browser-extracted telemetry, saved printer
                  thermal ceilings, and dual-engine AI diagnostics (Gemini 3.5 Flash-Lite + NVIDIA Nemotron 3 Super) so bad slicer
                  carry-overs never waste filament or melt a PTFE hotend.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {[
                    "Zero Raw G-Code Upload",
                    "5 Filament Envelopes",
                    "Deterministic Thermal Guardrail",
                  ].map((chip) => (
                    <span
                      key={chip}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-slate-900/60 px-3 py-1 text-xs font-semibold text-slate-200"
                    >
                      <Sparkles
                        className="h-3 w-3 text-[#FB923C]"
                        aria-hidden="true"
                      />
                      {chip}
                    </span>
                  ))}
                </div>
                <p className="mt-3 text-xs text-slate-300">
                  Note: Raw <code className="font-mono text-slate-200">.gcode</code> toolpaths stay in your browser; only extracted numeric telemetry and any optional attached photo are sent to the AI.
                </p>
              </div>

              {/* Session-Aware CTA Row: Open Transparent Flow Above Live 3D Backdrop */}
              <div className="animate-fade-slide-up anim-delay-300 mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
                <Link
                  href="/inspect"
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#EA580C] px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-orange-950/40 transition-colors hover:bg-[#DC2626]"
                >
                  Inspect a G-Code File
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>

                <Link
                  href="/inspect?sample=benchy"
                  className="inline-flex items-center gap-1 text-sm font-semibold text-slate-100 underline decoration-slate-500 underline-offset-4 transition-colors hover:text-cyan-300 hover:decoration-cyan-400"
                >
                  Try 3DBenchy Sample
                </Link>

                <Link
                  href="/inspect?copilot=open"
                  className="inline-flex items-center gap-1 text-sm font-semibold text-slate-100 underline decoration-slate-500 underline-offset-4 transition-colors hover:text-cyan-300 hover:decoration-cyan-400"
                >
                  <Compass className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
                  AI Copilot
                </Link>

                {!sessionPending && user ? (
                  <>
                    <Link
                      href="/dashboard"
                      className="inline-flex items-center gap-1 text-sm font-semibold text-slate-100 underline decoration-slate-500 underline-offset-4 transition-colors hover:text-cyan-300 hover:decoration-cyan-400"
                    >
                      <BarChart3 className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
                      Open Dashboard
                    </Link>
                    <span className="inline-flex items-center justify-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300 backdrop-blur-sm">
                      <CheckCircle2
                        className="h-3.5 w-3.5 text-emerald-400"
                        aria-hidden="true"
                      />
                      Signed in as {user.name || user.email}
                    </span>
                  </>
                ) : (
                  <Link
                    href="/auth"
                    className="inline-flex items-center gap-1 text-sm font-semibold text-slate-100 underline decoration-slate-500 underline-offset-4 transition-colors hover:text-cyan-300 hover:decoration-cyan-400"
                  >
                    Sign in / Create account
                  </Link>
                )}
              </div>
              <p className="animate-fade-slide-up anim-delay-400 mt-3 text-xs text-slate-300 sm:text-sm">
                Works with Cura, PrusaSlicer, OrcaSlicer, Bambu Studio, and
                Simplify3D G-code.
              </p>
            </div>

            {/* Right Column: Interactive Live Pre-Flight Audit Preview */}
            <div className="min-w-0 lg:col-span-6 xl:col-span-6">
              <aside
                aria-label="Live pre-flight audit preview"
                className="rounded-2xl border border-white/10 bg-slate-950/50 p-5 backdrop-blur-md transition-colors hover:border-cyan-400/40"
              >
                <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-[#EA580C] to-[#DC2626] text-white">
                      <Activity className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                        Live Pre-Flight Audit Preview
                      </p>
                      <p className="text-xs font-medium text-slate-200">
                        {scenario.printerLabel}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Scenario Toggle */}
                <div
                  role="tablist"
                  aria-label="Audit preview scenarios"
                  className="mt-3 grid grid-cols-1 gap-2 rounded-xl border border-slate-800 bg-slate-900/90 p-1.5 sm:grid-cols-2"
                >
                  {(["safe", "critical"] as const).map((key) => {
                    const item = HERO_SCENARIOS[key];
                    const active = scenarioKey === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setScenarioKey(key)}
                        className={`rounded-lg px-2.5 py-2 text-left text-xs font-semibold transition-all ${
                          active
                            ? key === "critical"
                              ? "bg-red-600 text-white shadow-sm"
                              : "bg-slate-800 text-cyan-300 shadow-sm"
                            : "text-slate-400 hover:text-white"
                        }`}
                      >
                        {item.tabLabel}
                      </button>
                    );
                  })}
                </div>

                {/* File & Risk Score */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-mono text-xs font-semibold text-slate-100">
                      {scenario.fileName}
                    </p>
                    <p className="text-xs text-slate-400">
                      Filament: <strong className="text-slate-200">{scenario.filament}</strong>
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold transition-colors ${
                      scenario.riskLevel === "critical"
                        ? "border-red-500/40 bg-red-500/15 text-red-300"
                        : "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                    }`}
                  >
                    {scenario.riskLevel === "critical" ? (
                      <AlertOctagon className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    Risk {scenario.riskScore} / 100 ·{" "}
                    {scenario.riskLevel === "critical" ? "Critical" : "Low"}
                  </span>
                </div>

                {/* Animated Temperature Bars */}
                <div className="mt-4 space-y-3 rounded-xl border border-slate-800 bg-slate-900/75 p-3.5">
                  <div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-300">
                        Hotend Commanded vs. Printer Limit
                      </span>
                      <span
                        className={`font-mono font-bold ${
                          scenario.hotendC > scenario.hotendMaxC
                            ? "text-red-400"
                            : "text-emerald-400"
                        }`}
                      >
                        {scenario.hotendC} °C / {scenario.hotendMaxC} °C max
                      </span>
                    </div>
                    <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          scenario.hotendC > scenario.hotendMaxC
                            ? "bg-gradient-to-r from-[#EA580C] to-[#DC2626]"
                            : "bg-emerald-500"
                        }`}
                        style={{ width: `${hotendFillPct}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-300">
                        Bed Commanded vs. Printer Limit
                      </span>
                      <span
                        className={`font-mono font-bold ${
                          scenario.bedC > scenario.bedMaxC
                            ? "text-red-400"
                            : "text-emerald-400"
                        }`}
                      >
                        {scenario.bedC} °C / {scenario.bedMaxC} °C max
                      </span>
                    </div>
                    <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          scenario.bedC > scenario.bedMaxC
                            ? "bg-gradient-to-r from-[#EA580C] to-[#DC2626]"
                            : "bg-emerald-500"
                        }`}
                        style={{ width: `${bedFillPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Telemetry Pills */}
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {[
                    ["Hotend", `${scenario.hotendC} °C`],
                    ["Bed", `${scenario.bedC} °C`],
                    ["Fan", `${scenario.fanPct}%`],
                    ["G29", scenario.hasG29 ? "Yes" : "Missing"],
                    [
                      "Speed",
                      `${scenario.speedMmMin} mm/min (${Math.round(
                        scenario.speedMmMin / 60
                      )} mm/s)`,
                    ],
                  ].map(([k, v]) => (
                    <span
                      key={k}
                      className="rounded-full border border-slate-700/80 bg-slate-900/90 px-2.5 py-1 text-[11px] font-medium text-slate-200"
                    >
                      <span className="font-semibold text-slate-400">{k}:</span>{" "}
                      {v}
                    </span>
                  ))}
                </div>

                {/* Guardrail Status Badge */}
                <div
                  className={`mt-3 flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-all ${
                    scenario.guardrailTriggered
                      ? "border-red-500/40 bg-red-950/60 text-red-200"
                      : "border-emerald-500/40 bg-emerald-950/50 text-emerald-200"
                  }`}
                >
                  {scenario.guardrailTriggered ? (
                    <ShieldAlert
                      className="h-4 w-4 shrink-0 animate-pulse text-red-400"
                      aria-hidden="true"
                    />
                  ) : (
                    <ShieldCheck
                      className="h-4 w-4 shrink-0 text-emerald-400"
                      aria-hidden="true"
                    />
                  )}
                  <span>{scenario.guardrailText}</span>
                </div>

                <div className="mt-3 rounded-xl border border-slate-800 bg-slate-900/70 px-3.5 py-2.5 text-xs">
                  <p className="font-semibold text-slate-100">
                    {scenario.fixTitle}
                  </p>
                  <p className="mt-0.5 text-slate-400">{scenario.fixChange}</p>
                </div>
              </aside>
            </div>
          </div>
        </section>

        {/* Two Core Engineering Pillars */}
        <section aria-label="Core workflows" className="py-6 sm:py-8">
          <div className="grid gap-4 md:grid-cols-2">
            <article className={`${CARD_SURFACE} flex flex-col justify-between p-6`}>
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-md border border-orange-500/40 bg-orange-500/15 px-2.5 py-0.5 text-xs font-semibold text-orange-300">
                  <Box className="h-3.5 w-3.5" aria-hidden="true" />
                  Post-Slice Verification
                </span>
                <h2 className="mt-3 text-lg font-bold text-white">
                  3D G-Code Pre-Flight Inspector
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
                  Preview extruded vs. travel toolpaths in interactive 3D, inspect print weight &amp; volumetric flow physics, enforce deterministic thermal guardrails, and download a safe patched <span className="font-mono text-cyan-300">.gcode</span> file.
                </p>
              </div>
              <div className="mt-4 pt-2">
                <Link
                  href="/inspect"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-orange-400 hover:underline"
                >
                  Open 3D G-Code Inspector
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </article>

            <article className={`${CARD_SURFACE} flex flex-col justify-between p-6`}>
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-md border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-0.5 text-xs font-semibold text-cyan-300">
                  <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                  AI Chat &amp; DfAM Planner
                </span>
                <h2 className="mt-3 text-lg font-bold text-white">
                  AI Copilot
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
                  Use the built-in AI Chat and DfAM Planner to match polymers (PLA, PETG, ABS, ASA, TPU) and saved printer hardware to outdoor UV, heat, or load constraints using Gemini 3.5 Flash-Lite or NVIDIA Nemotron 3 Super.
                </p>
              </div>
              <div className="mt-4 pt-2">
                <Link
                  href="/inspect?copilot=open"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-cyan-300 hover:underline"
                >
                  Open AI Copilot
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </article>
          </div>
        </section>

        {/* How It Works */}
        <section aria-label="How it works" className="py-10 sm:py-12">
          <div>
            <h2 className="text-xl font-bold text-white sm:text-2xl">
              How it works — 3 steps
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              Fast client-side parsing paired with hardware-aware AI diagnostics.
            </p>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {STEPS.map((s) => (
              <article key={s.n} className={`${CARD_SURFACE} p-5`}>
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-[#EA580C] to-[#DC2626] text-sm font-bold text-white shadow-sm">
                  {s.n}
                </span>
                <h3 className="mt-3 font-semibold text-white">{s.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
                  {s.text}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* What the Audit Checks */}
        <section aria-label="What it checks" className="py-10 sm:py-12">
          <h2 className="text-xl font-bold text-white sm:text-2xl">
            What the audit checks
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: Thermometer,
                title: "Thermal",
                text: "Hotend & bed temps vs. filament envelope and your printer's hard thermal ceilings.",
              },
              {
                icon: Zap,
                title: "Speed & Extrusion",
                text: "Print/travel feedrates (mm/min & mm/s) and retraction lengths to prevent skips or jams.",
              },
              {
                icon: Wind,
                title: "Cooling & Leveling",
                text: "M106 fan % for overhangs vs. warping materials, plus G29 auto bed leveling checks.",
              },
              {
                icon: Camera,
                title: "Photo Context (optional)",
                text: "Attach a compressed failed-print or first-layer photo for multimodal AI analysis.",
              },
            ].map(({ icon: Icon, title, text }) => (
              <article key={title} className={`${CARD_SURFACE} p-5`}>
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-cyan-500/30 bg-cyan-500/15 text-cyan-300">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-3 font-semibold text-white">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
                  {text}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* Interactive Supported Filaments */}
        <section
          aria-label="Supported filaments"
          className="py-6 pb-14 sm:py-8 sm:pb-16"
        >
          <div className={`${CARD_SURFACE} p-6 sm:p-7`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-xl font-bold text-white sm:text-2xl">
                  Supported filaments
                </h2>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-300">
                  <Info
                    className="h-4 w-4 shrink-0 text-cyan-400"
                    aria-hidden="true"
                  />
                  Click any filament for full material specs, applications &amp;
                  slicer tips
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-500/40 bg-orange-500/15 px-3 py-1 text-xs font-semibold text-orange-300">
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />5 Material
                Profiles
              </span>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {FILAMENT_ORDER.map((key) => {
                const spec = FILAMENT_SPECS[key];
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActiveFilament(key)}
                    className="group flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/80 p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-500/50 hover:bg-slate-900 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-base font-extrabold text-white group-hover:text-cyan-300">
                          {spec.code}
                        </span>
                        <Flame
                          className="h-4 w-4 text-orange-400 opacity-80 transition-opacity group-hover:opacity-100"
                          aria-hidden="true"
                        />
                      </div>
                      <p className="mt-1 text-xs font-semibold text-slate-200">
                        {spec.chemicalName}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-400">
                        Nozzle {spec.nozzleTempC} · Bed {spec.bedTempC}
                      </p>
                    </div>
                    <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-cyan-300">
                      View specs
                      <ArrowRight
                        className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-800 pt-5">
              <p className="flex items-center gap-2 text-sm text-slate-300">
                <FileUp
                  className="h-4 w-4 shrink-0 text-orange-400"
                  aria-hidden="true"
                />
                Ready to test your sliced G-code? Pre-flight audits run in
                seconds.
              </p>
              <Link
                href="/inspect"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#EA580C] px-5 py-2.5 text-sm font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#DC2626] hover:shadow-md"
              >
                Start an inspection
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="relative z-10 pointer-events-auto border-t border-white/10 bg-slate-950/55 py-6 text-center text-sm text-slate-300 backdrop-blur-md">
        SliceGuard AI — check before you print.
      </footer>

      {/* Filament Specification Modal */}
      {selectedSpec && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="filament-modal-title"
          onClick={() => setActiveFilament(null)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/75 p-0 backdrop-blur-sm sm:items-center sm:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-t-2xl border border-slate-800 bg-slate-950 p-5 text-slate-100 shadow-2xl sm:rounded-2xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg bg-gradient-to-br from-[#EA580C] to-[#DC2626] px-2.5 py-1 text-sm font-extrabold text-white">
                    {selectedSpec.code}
                  </span>
                  <span className="rounded-full border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-0.5 text-xs font-semibold text-cyan-300">
                    {selectedSpec.category}
                  </span>
                </div>
                <h3
                  id="filament-modal-title"
                  className="mt-2 text-lg font-bold text-white"
                >
                  {selectedSpec.chemicalName} — {selectedSpec.category}
                </h3>
                <p className="text-sm text-slate-400">{selectedSpec.tagline}</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveFilament(null)}
                aria-label="Close material specs"
                className="rounded-lg border border-slate-700 p-2 text-slate-300 hover:bg-slate-800"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Recommended Slicer Envelope */}
            <section className="mt-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Recommended Slicer Envelope
              </h4>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-800 bg-slate-900 p-3 text-xs">
                  <span className="block font-medium text-slate-400">
                    Nozzle Temp
                  </span>
                  <span className="mt-0.5 block text-sm font-bold text-white">
                    {selectedSpec.nozzleTempC}
                  </span>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-900 p-3 text-xs">
                  <span className="block font-medium text-slate-400">
                    Bed Temp
                  </span>
                  <span className="mt-0.5 block text-sm font-bold text-white">
                    {selectedSpec.bedTempC}
                  </span>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-900 p-3 text-xs">
                  <span className="block font-medium text-slate-400">
                    Cooling Fan
                  </span>
                  <span className="mt-0.5 block text-sm font-bold text-white">
                    {selectedSpec.coolingFanPct}
                  </span>
                </div>
              </div>
              <div className="mt-2 rounded-xl border border-slate-800 bg-slate-900 p-3 text-xs">
                <span className="block font-medium text-slate-400">
                  Speed &amp; Retraction Guidance
                </span>
                <span className="mt-0.5 block font-semibold text-slate-200">
                  {selectedSpec.retractionAndSpeed}
                </span>
              </div>
            </section>

            {/* Ideal Applications */}
            <section className="mt-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Ideal Applications &amp; Use Cases
              </h4>
              <ul className="mt-2 space-y-1.5 text-sm text-slate-300">
                {selectedSpec.applications.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>

            {/* Common Failure Risks & SliceGuard Checks */}
            <section className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-red-500/35 bg-red-950/40 p-3.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-red-300">
                  Common Failure Risks
                </h4>
                <ul className="mt-2 space-y-1.5 text-xs text-red-100">
                  {selectedSpec.failureRisks.map((risk) => (
                    <li key={risk}>• {risk}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-cyan-500/35 bg-cyan-950/35 p-3.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                  What SliceGuard Checks
                </h4>
                <ul className="mt-2 space-y-1.5 text-xs text-cyan-100">
                  {selectedSpec.sliceGuardChecks.map((check) => (
                    <li key={check}>• {check}</li>
                  ))}
                </ul>
              </div>
            </section>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
              <button
                type="button"
                onClick={() => setActiveFilament(null)}
                className="rounded-xl border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-800"
              >
                Close
              </button>
              <Link
                href={`/inspect?filament=${selectedSpec.code}`}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#EA580C] to-[#DC2626] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:opacity-95"
              >
                Inspect a {selectedSpec.code} G-code file →
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
