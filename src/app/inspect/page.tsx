"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  Compass,
  Cpu,
  Flame,
  Layers,
  Loader2,
  Printer as PrinterIcon,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Upload,
  Wrench,
  X,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { InnerPageShell, PageHeroHeader } from "@/components/InnerPageShell";
import {
  RiskGaugeSvg,
  ZHeightZoneVisualizer,
  getTierColorTokens,
} from "@/components/AuditVisuals";
import { parseGcodeText, type GcodeTelemetry } from "@/lib/gcode-parser";
import { compressImageToJpeg } from "@/lib/image-compress";
import { SAMPLE_GCODES, type SampleGcodePreset } from "@/lib/sample-gcodes";
import {
  ADVISOR_ENV_TAGS,
  type FilamentType,
  type ProjectAdvisorOutput,
} from "@/lib/validators";

const Gcode3DViewer = dynamic(() => import("@/components/Gcode3DViewer"), {
  ssr: false,
  loading: () => (
    <div className="flex h-72 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#FAFAFA] text-xs font-medium text-slate-500">
      <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#EA580C]" aria-hidden="true" />
      Initializing 3D toolpath viewport…
    </div>
  ),
});

const FILAMENTS: FilamentType[] = ["PLA", "PETG", "ABS", "ASA", "TPU"];
const AUDIT_STAGES = [
  "Validating telemetry",
  "Checking thermal limits",
  "Running Gemini diagnostics",
] as const;

type WorkspaceTab = "audit" | "advisor";

type Printer = {
  id: string;
  name: string;
  nozzle_mm: number;
  hotend_max_c: number;
  bed_max_c: number;
  build_x_mm: number;
  build_y_mm: number;
  build_z_mm: number;
  notes: string | null;
};

type FailureMode = {
  mode: string;
  severity: string;
  zZone?: string | null;
  description?: string | null;
};

type SlicerFix = {
  setting: string;
  current: string;
  recommended: string;
  reason?: string | null;
};

type AnalysisRecord = {
  id: string;
  fileName: string;
  filamentType: string;
  printerId: string | null;
  riskScore: number;
  riskLevel: string;
  diagnosisSummary: string;
  failureModes: FailureMode[];
  slicerFixes: SlicerFix[];
  createdAt: string | null;
};

type NormalizedSamplePreset = {
  id: string;
  label: string;
  fileName: string;
  filament: FilamentType;
  gcode: string;
};

function asRecord(v: unknown): Record<string, unknown> {
  return typeof v === "object" && v !== null ? (v as Record<string, unknown>) : {};
}
function str(v: unknown, fallback = ""): string {
  return typeof v === "string" ? v : fallback;
}
function num(v: unknown, fallback = 0): number {
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}

function parseFilamentParam(raw: string | null): FilamentType | null {
  if (!raw) return null;
  const upper = raw.trim().toUpperCase();
  return (FILAMENTS as readonly string[]).includes(upper)
    ? (upper as FilamentType)
    : null;
}

function getSampleFileName(preset: SampleGcodePreset): string {
  return `${preset.id}.gcode`;
}

function normalizeAnalysis(raw: unknown): AnalysisRecord {
  const o = asRecord(raw);
  const modesRaw = Array.isArray(o.failureModes)
    ? o.failureModes
    : Array.isArray(o.failure_modes)
      ? o.failure_modes
      : [];
  const fixesRaw = Array.isArray(o.slicerFixes)
    ? o.slicerFixes
    : Array.isArray(o.slicer_fixes)
      ? o.slicer_fixes
      : Array.isArray(o.recommendedFixes)
        ? o.recommendedFixes
        : [];
  return {
    id: str(o.id),
    fileName: str(o.fileName ?? o.file_name, "unknown.gcode"),
    filamentType: str(o.filamentType ?? o.filament_type, ""),
    printerId:
      typeof o.printerId === "string"
        ? o.printerId
        : typeof o.printer_id === "string"
          ? o.printer_id
          : null,
    riskScore: num(o.riskScore ?? o.risk_score),
    riskLevel: str(o.riskLevel ?? o.risk_level, "unknown"),
    diagnosisSummary: str(
      o.diagnosisSummary ?? o.diagnosis_summary ?? o.summary,
      "No diagnosis summary returned."
    ),
    failureModes: modesRaw.map((m) => {
      const r = asRecord(m);
      return {
        mode: str(r.mode ?? r.name, "Unknown failure mode"),
        severity: str(r.severity, "medium"),
        zZone:
          typeof r.zZone === "string"
            ? r.zZone
            : typeof r.zZoneMm === "string"
              ? r.zZoneMm
              : typeof r.z_zone === "string"
                ? r.z_zone
                : null,
        description:
          typeof r.description === "string"
            ? r.description
            : typeof r.evidence === "string"
              ? r.evidence
              : null,
      };
    }),
    slicerFixes: fixesRaw.map((f) => {
      const r = asRecord(f);
      return {
        setting: str(r.setting ?? r.parameter ?? r.name, "Setting"),
        current: str(r.current ?? r.currentValue ?? r.current_value, "—"),
        recommended: str(
          r.recommended ?? r.recommendedValue ?? r.recommended_value,
          "—"
        ),
        reason: typeof r.reason === "string" ? r.reason : null,
      };
    }),
    createdAt:
      typeof o.createdAt === "string"
        ? o.createdAt
        : typeof o.created_at === "string"
          ? o.created_at
          : null,
  };
}

function fitStatusBadge(status: ProjectAdvisorOutput["recommendedPrinter"]["fitStatus"]) {
  switch (status) {
    case "fits":
      return "border-emerald-200 bg-emerald-50 text-emerald-800";
    case "tight":
      return "border-amber-200 bg-amber-50 text-amber-800";
    case "exceeds":
      return "border-red-200 bg-red-50 text-red-800";
    default:
      return "border-slate-200 bg-slate-50 text-slate-700";
  }
}

function InspectPageInner() {
  const searchParams = useSearchParams();
  const filamentFromUrl = parseFilamentParam(searchParams.get("filament"));

  const [activeTab, setActiveTab] = useState<WorkspaceTab>("audit");

  // Shared hardware list
  const [printers, setPrinters] = useState<Printer[]>([]);
  const [printersLoaded, setPrintersLoaded] = useState(false);

  // Tab 1: G-Code Audit state
  const [fileName, setFileName] = useState("");
  const [rawGcode, setRawGcode] = useState("");
  const [telemetry, setTelemetry] = useState<GcodeTelemetry | null>(null);
  const [filament, setFilament] = useState<FilamentType>(filamentFromUrl ?? "PLA");
  const [printerId, setPrinterId] = useState("");
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [photoName, setPhotoName] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [loading, setLoading] = useState(false);
  const [auditStep, setAuditStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [quota, setQuota] = useState<number | null>(null);
  const [result, setResult] = useState<AnalysisRecord | null>(null);
  const [wasAccurate, setWasAccurate] = useState<boolean | null>(null);
  const [actualOutcome, setActualOutcome] = useState("");
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [feedbackSaving, setFeedbackSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const photoRef = useRef<HTMLInputElement>(null);

  // Tab 2: Project & Filament Advisor state
  const [projectGoal, setProjectGoal] = useState("");
  const [envTags, setEnvTags] = useState<string[]>([]);
  const [dimX, setDimX] = useState("");
  const [dimY, setDimY] = useState("");
  const [dimZ, setDimZ] = useState("");
  const [advisorFilament, setAdvisorFilament] = useState<string>("");
  const [advisorPrinterId, setAdvisorPrinterId] = useState<string>("");
  const [useOpenRouter, setUseOpenRouter] = useState(false);
  const [advisorLoading, setAdvisorLoading] = useState(false);
  const [advisorError, setAdvisorError] = useState<string | null>(null);
  const [advisorResult, setAdvisorResult] = useState<ProjectAdvisorOutput | null>(
    null
  );
  const [advisorModelVersion, setAdvisorModelVersion] = useState<string | null>(
    null
  );

  const selectedPrinter = printers.find((p) => p.id === printerId) ?? null;

  useEffect(() => {
    if (!loading) {
      setAuditStep(0);
      return;
    }
    setAuditStep(0);
    const t1 = setTimeout(() => setAuditStep(1), 650);
    const t2 = setTimeout(() => setAuditStep(2), 1400);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [loading]);

  useEffect(() => {
    if (filamentFromUrl) {
      setFilament(filamentFromUrl);
    }
  }, [filamentFromUrl]);

  useEffect(() => {
    fetch("/api/printers")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && Array.isArray(d.printers)) {
          setPrinters(d.printers as Printer[]);
          setPrintersLoaded(true);
        }
      })
      .catch(() => undefined);
  }, []);

  function loadGcodeContent(name: string, text: string, presetFilament?: FilamentType) {
    setError(null);
    setResult(null);
    setFeedbackMsg(null);
    setFileName(name);
    setRawGcode(text);
    setTelemetry(parseGcodeText(text));
    if (presetFilament) {
      setFilament(presetFilament);
    }
  }

  async function handleGcodeFile(file: File) {
    setError(null);
    setResult(null);
    setFeedbackMsg(null);
    if (!file.name.toLowerCase().endsWith(".gcode")) {
      setError("Please choose a .gcode file.");
      return;
    }
    try {
      const text = await file.text();
      loadGcodeContent(file.name, text);
    } catch {
      setError("Could not read that G-code file.");
    }
  }

  async function handlePhoto(file: File) {
    setError(null);
    try {
      const compressed = await compressImageToJpeg(file);
      setPhotoDataUrl(compressed);
      setPhotoName(file.name);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not compress that photo.");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!telemetry || !fileName) {
      setError("Upload a .gcode file or pick a sample preset first.");
      return;
    }
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("/api/analyses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileName,
          filamentType: filament,
          printerId: printerId || null,
          telemetry,
          photoDataUrl,
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.status === 429) {
        setError(
          (data && typeof data.error === "string"
            ? data.error
            : "Daily AI quota reached. Try again tomorrow.") + " (429)"
        );
        return;
      }
      if (!res.ok || !data?.analysis) {
        setError(
          data && typeof data.error === "string"
            ? data.error
            : "Analysis failed. Please try again."
        );
        return;
      }
      setResult(normalizeAnalysis(data.analysis));
      if (typeof data.remainingQuota === "number") setQuota(data.remainingQuota);
      setWasAccurate(null);
      setActualOutcome("");
    } catch {
      setError("Network error. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleFeedback(e: React.FormEvent) {
    e.preventDefault();
    if (!result || wasAccurate === null) return;
    setFeedbackSaving(true);
    setFeedbackMsg(null);
    try {
      const res = await fetch(`/api/analyses/${result.id}/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          wasAccurate,
          actualOutcome: actualOutcome.trim() || null,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setFeedbackMsg(data?.error ? String(data.error) : "Could not save feedback.");
        return;
      }
      setFeedbackMsg("Thanks — your feedback was saved.");
    } catch {
      setFeedbackMsg("Network error saving feedback.");
    } finally {
      setFeedbackSaving(false);
    }
  }

  function toggleEnvTag(tag: string) {
    setEnvTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  }

  async function handleAdvisorSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (projectGoal.trim().length < 3) {
      setAdvisorError("Describe your project goal (at least 3 characters).");
      return;
    }
    setAdvisorLoading(true);
    setAdvisorError(null);

    const parsedDims =
      dimX && dimY && dimZ
        ? {
            x: Math.max(0, Number(dimX)),
            y: Math.max(0, Number(dimY)),
            z: Math.max(0, Number(dimZ)),
          }
        : null;

    try {
      const res = await fetch("/api/advisor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectGoal: projectGoal.trim(),
          environmentTags: envTags,
          partDimensionsMm: parsedDims,
          selectedFilament: advisorFilament || null,
          selectedPrinterId: advisorPrinterId || null,
          useOpenRouter,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.recommendation) {
        setAdvisorError(
          data && typeof data.error === "string"
            ? data.error
            : "Project advisor failed. Please try again."
        );
        return;
      }
      setAdvisorResult(data.recommendation as ProjectAdvisorOutput);
      setAdvisorModelVersion(
        typeof data.modelVersion === "string" ? data.modelVersion : null
      );
      if (typeof data.remainingQuota === "number") {
        setQuota(data.remainingQuota);
      }
    } catch {
      setAdvisorError("Network error calling project advisor.");
    } finally {
      setAdvisorLoading(false);
    }
  }

  const dims = telemetry?.partDimensionsMm;
  const pills: Array<[string, string]> = telemetry
    ? [
        ["Slicer", telemetry.slicerHeader ?? "Unknown"],
        ["Lines", String(telemetry.lineCount)],
        [
          "Part Size",
          dims && (dims.x > 0 || dims.y > 0)
            ? `${dims.x} × ${dims.y} × ${dims.z} mm`
            : `Z ${telemetry.maxZHeightMm} mm`,
        ],
        ["Max Z", `${telemetry.maxZHeightMm} mm`],
        ["Layers", String(telemetry.estimatedLayerCount)],
        [
          "Hotend",
          telemetry.hotendTempsC.length
            ? `${telemetry.hotendTempsC.join(", ")} °C`
            : "—",
        ],
        [
          "Bed",
          telemetry.bedTempsC.length
            ? `${telemetry.bedTempsC.join(", ")} °C`
            : "—",
        ],
        [
          "Print speed",
          `${telemetry.maxPrintSpeedMmMin} mm/min (${Math.round(
            telemetry.maxPrintSpeedMmMin / 60
          )} mm/s)`,
        ],
        [
          "Travel speed",
          `${telemetry.maxTravelSpeedMmMin} mm/min (${Math.round(
            telemetry.maxTravelSpeedMmMin / 60
          )} mm/s)`,
        ],
        [
          "Fan",
          telemetry.fanSpeedsPct.length
            ? `${telemetry.fanSpeedsPct.join(", ")}%`
            : "—",
        ],
        ["Retractions", String(telemetry.retractionCount)],
        ["Bed leveling", telemetry.hasAutoBedLeveling ? "Yes (G29)" : "No"],
      ]
    : [];

  return (
    <InnerPageShell maxWidthClass="max-w-7xl">
      <PageHeroHeader
        badge="Precision Workbench"
        badgeIcon={<ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />}
        title="Inspect & Design Workbench"
        description="Inspect sliced .gcode in 3D with deterministic thermal guardrails, or run a pre-slice Project & Filament DfAM advisory check."
        rightSlot={
          <div
            role="tablist"
            aria-label="Workbench mode"
            className="inline-flex rounded-lg border border-[#E2E8F0] bg-[#FAFAFA] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "audit"}
              onClick={() => setActiveTab("audit")}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors sm:text-sm ${
                activeTab === "audit"
                  ? "bg-white text-[#EA580C] shadow-xs ring-1 ring-[#E2E8F0]"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              G-Code Pre-Flight Audit
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "advisor"}
              onClick={() => setActiveTab("advisor")}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors sm:text-sm ${
                activeTab === "advisor"
                  ? "bg-white text-[#EA580C] shadow-xs ring-1 ring-[#E2E8F0]"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Project &amp; Filament Advisor
            </button>
          </div>
        }
      />

      {activeTab === "audit" ? (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          {/* Left Column: Controls, Dropzone, Presets, Submit */}
          <form onSubmit={handleSubmit} className="space-y-4 lg:col-span-5">
            {printersLoaded && printers.length === 0 && (
              <div
                role="status"
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-orange-200 bg-orange-50/70 p-4 text-sm text-orange-950"
              >
                <div className="flex items-start gap-2.5">
                  <PrinterIcon
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#EA580C]"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-semibold">No printer profile saved yet</p>
                    <p className="text-xs text-orange-900/80">
                      Add your printer&apos;s thermal limits so SliceGuard enforces exact hardware ceilings.
                    </p>
                  </div>
                </div>
                <Link
                  href="/printers"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#EA580C] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#DC2626]"
                >
                  Add printer
                </Link>
              </div>
            )}

            <section
              aria-label="G-code upload"
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                const f = e.dataTransfer.files?.[0];
                if (f) void handleGcodeFile(f);
              }}
              className={`rounded-xl border border-dashed bg-white p-5 text-center transition-colors ${
                dragOver
                  ? "border-[#EA580C] bg-orange-50/50"
                  : "border-[#CBD5E1] hover:border-[#EA580C]/60"
              }`}
            >
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg border border-orange-200 bg-orange-50 text-[#EA580C]">
                <Upload className="h-5 w-5" aria-hidden="true" />
              </div>
              <p className="mt-2.5 text-sm font-semibold text-slate-900">
                Drag &amp; drop a <span className="font-mono">.gcode</span> file
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                Parsed locally in your browser — raw toolpaths stay on-device
              </p>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="mt-3 rounded-lg bg-[#EA580C] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#DC2626]"
              >
                Choose a .gcode file
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".gcode"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleGcodeFile(f);
                }}
              />
              {fileName && (
                <p className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-orange-200 bg-orange-50 px-2.5 py-1 font-mono text-xs font-medium text-[#EA580C]">
                  {fileName}
                </p>
              )}

              {SAMPLE_GCODES.length > 0 && (
                <div className="mt-4 border-t border-[#E2E8F0] pt-3 text-left">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    1-Click Sample Presets
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {SAMPLE_GCODES.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        title={preset.description}
                        onClick={() =>
                          loadGcodeContent(
                            getSampleFileName(preset),
                            preset.gcode,
                            preset.filament
                          )
                        }
                        className="rounded-md border border-[#E2E8F0] bg-[#FAFAFA] px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-[#EA580C]/50 hover:bg-orange-50/50 hover:text-[#EA580C]"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </section>

            <section className="space-y-4 rounded-xl border border-[#E2E8F0] bg-white p-5">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                <div>
                  <label
                    htmlFor="filament"
                    className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
                  >
                    Filament
                  </label>
                  <select
                    id="filament"
                    value={filament}
                    onChange={(e) => setFilament(e.target.value as FilamentType)}
                    className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm font-medium focus:border-[#EA580C] focus:outline-none"
                  >
                    {FILAMENTS.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="printer"
                    className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
                  >
                    Printer (optional)
                  </label>
                  <select
                    id="printer"
                    value={printerId}
                    onChange={(e) => setPrinterId(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm font-medium focus:border-[#EA580C] focus:outline-none"
                  >
                    <option value="">No printer selected</option>
                    {printers.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.nozzle_mm} mm)
                      </option>
                    ))}
                  </select>
                  <p className="mt-1 text-xs text-slate-500">
                    <Link href="/printers" className="font-medium text-[#EA580C] hover:underline">
                      Manage printers
                    </Link>
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Failed-print photo (optional)
                </label>
                <div className="mt-1.5 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => photoRef.current?.click()}
                    className="rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:border-[#EA580C]/60 hover:bg-[#FAFAFA]"
                  >
                    Choose photo
                  </button>
                  {photoDataUrl && (
                    <div className="flex items-center gap-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={photoDataUrl}
                        alt="Failed print preview"
                        className="h-12 w-12 rounded-lg border border-[#E2E8F0] object-cover"
                      />
                      <div className="text-xs">
                        <p className="font-medium text-slate-700">{photoName}</p>
                        <button
                          type="button"
                          onClick={() => {
                            setPhotoDataUrl(null);
                            setPhotoName("");
                          }}
                          className="inline-flex items-center gap-1 font-medium text-red-600 hover:text-red-700"
                        >
                          <X className="h-3.5 w-3.5" /> Remove
                        </button>
                      </div>
                    </div>
                  )}
                </div>
                <input
                  ref={photoRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handlePhoto(f);
                  }}
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading || !telemetry}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#EA580C] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#DC2626] disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                )}
                {loading ? "Running AI audit…" : "Run AI audit"}
              </button>
              {!telemetry && (
                <p className="text-center text-xs text-slate-500">
                  Load a <span className="font-mono">.gcode</span> file to enable auditing.
                </p>
              )}
            </section>

            {loading && (
              <div
                role="status"
                aria-live="polite"
                className="rounded-xl border border-orange-200 bg-white p-4"
              >
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="flex items-center gap-1.5 text-slate-900">
                    <Flame className="h-3.5 w-3.5 text-[#EA580C]" aria-hidden="true" />
                    Pre-flight pipeline running
                  </span>
                  <span className="tabular-nums text-[#EA580C]">
                    Step {auditStep + 1} / {AUDIT_STAGES.length}
                  </span>
                </div>
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="animate-shimmer-bar h-full rounded-full bg-gradient-to-r from-[#EA580C] via-[#F59E0B] to-[#DC2626] transition-all duration-500"
                    style={{
                      width: `${Math.round(((auditStep + 1) / AUDIT_STAGES.length) * 92)}%`,
                    }}
                  />
                </div>
                <div className="mt-3 space-y-1.5">
                  {AUDIT_STAGES.map((stageLabel, idx) => {
                    const done = idx < auditStep;
                    const active = idx === auditStep;
                    return (
                      <div
                        key={stageLabel}
                        className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                          active
                            ? "border-orange-200 bg-orange-50 text-[#EA580C]"
                            : done
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-[#E2E8F0] bg-[#FAFAFA] text-slate-400"
                        }`}
                      >
                        {done ? (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        ) : active ? (
                          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
                        ) : (
                          <span className="h-2 w-2 shrink-0 rounded-full bg-slate-300" />
                        )}
                        <span>{stageLabel}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </form>

          {/* Right Column: 3D Toolpath Preview, Telemetry Pills, Audit Results */}
          <div className="space-y-5 lg:col-span-7">
            <section
              aria-label="3D Toolpath Preview"
              className="rounded-xl border border-[#E2E8F0] bg-white p-5"
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Box className="h-4 w-4 text-[#EA580C]" aria-hidden="true" />
                  <h2 className="text-sm font-bold text-slate-900">
                    3D Toolpath Preview
                  </h2>
                </div>
                {dims && (dims.x > 0 || dims.y > 0) ? (
                  <span className="rounded-md border border-[#E2E8F0] bg-[#FAFAFA] px-2.5 py-0.5 font-mono text-xs font-medium tabular-nums text-slate-700">
                    Footprint: {dims.x} × {dims.y} × {dims.z} mm
                  </span>
                ) : null}
              </div>

              {rawGcode ? (
                <Gcode3DViewer
                  gcodeText={rawGcode}
                  buildVolumeMm={
                    selectedPrinter
                      ? {
                          x: selectedPrinter.build_x_mm,
                          y: selectedPrinter.build_y_mm,
                          z: selectedPrinter.build_z_mm,
                        }
                      : undefined
                  }
                  dimensionsMm={telemetry?.partDimensionsMm ?? null}
                />
              ) : (
                <div className="flex h-64 flex-col items-center justify-center rounded-lg border border-dashed border-[#CBD5E1] bg-[#FAFAFA] px-4 text-center">
                  <Box className="h-8 w-8 text-slate-300" aria-hidden="true" />
                  <p className="mt-2 text-sm font-semibold text-slate-700">
                    No toolpath loaded
                  </p>
                  <p className="mt-1 max-w-sm text-xs text-slate-500">
                    Upload a sliced <span className="font-mono">.gcode</span> file on the left to inspect its 3D extrusion path and live hardware telemetry.
                  </p>
                </div>
              )}
            </section>

            {telemetry && (
              <section
                aria-label="Extracted telemetry"
                className="rounded-xl border border-[#E2E8F0] bg-white p-5"
              >
                <h2 className="text-sm font-bold text-slate-900">
                  Browser-Extracted Telemetry
                </h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {pills.map(([label, value]) => (
                    <span
                      key={label}
                      className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-[#FAFAFA] px-2.5 py-1 text-xs tabular-nums text-slate-800"
                    >
                      <span className="font-semibold text-slate-500">{label}:</span>{" "}
                      {value}
                    </span>
                  ))}
                </div>
              </section>
            )}

            {result && (
              <section aria-label="Audit result" className="space-y-4">
                <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
                  <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                    <RiskGaugeSvg
                      score={result.riskScore}
                      level={result.riskLevel}
                      size={104}
                      strokeWidth={10}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                          Pre-Flight Audit Result
                        </h2>
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-xs font-bold tabular-nums ${
                            getTierColorTokens(result.riskLevel, result.riskScore).badge
                          }`}
                        >
                          Risk {result.riskScore} / 100 ·{" "}
                          {getTierColorTokens(result.riskLevel, result.riskScore).label}
                        </span>
                      </div>
                      <p className="mt-2 text-sm leading-relaxed text-slate-700">
                        {result.diagnosisSummary}
                      </p>
                      <p className="mt-2 font-mono text-xs text-slate-500">
                        {result.fileName} · {result.filamentType}
                        {quota !== null ? ` · Quota left: ${quota}` : ""}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid gap-4 xl:grid-cols-12">
                  <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 xl:col-span-7">
                    <h3 className="text-sm font-bold text-slate-900">
                      Failure Modes
                    </h3>
                    {result.failureModes.length === 0 ? (
                      <p className="mt-2 text-sm text-slate-600">
                        No failure modes found.
                      </p>
                    ) : (
                      <ul className="mt-3 space-y-2">
                        {result.failureModes.map((m, i) => (
                          <li
                            key={`${m.mode}-${i}`}
                            className="rounded-lg border border-[#E2E8F0] bg-[#FAFAFA] p-3 text-sm"
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-slate-900">
                                {m.mode}
                              </span>
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                                  getTierColorTokens(m.severity, 50).badge
                                }`}
                              >
                                {m.severity}
                              </span>
                              {m.zZone ? (
                                <span className="rounded-md border border-[#E2E8F0] bg-white px-2 py-0.5 font-mono text-[11px] text-slate-600">
                                  Z: {m.zZone}
                                </span>
                              ) : null}
                            </div>
                            {m.description ? (
                              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                                {m.description}
                              </p>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="xl:col-span-5">
                    <ZHeightZoneVisualizer
                      failureModes={result.failureModes}
                      maxZHeightMm={telemetry?.maxZHeightMm}
                    />
                  </div>
                </div>

                <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] bg-white p-5">
                  <h3 className="text-sm font-bold text-slate-900">
                    Current vs. Recommended Slicer Fixes
                  </h3>
                  {result.slicerFixes.length === 0 ? (
                    <p className="mt-2 text-sm text-slate-600">
                      No slicer fixes suggested.
                    </p>
                  ) : (
                    <table className="mt-3 w-full min-w-80 text-left text-xs sm:text-sm">
                      <thead>
                        <tr className="border-b border-[#E2E8F0] text-slate-500">
                          <th className="py-2 pr-3 font-semibold">Setting</th>
                          <th className="py-2 pr-3 font-semibold">Current</th>
                          <th className="py-2 font-semibold">Recommended</th>
                        </tr>
                      </thead>
                      <tbody className="tabular-nums">
                        {result.slicerFixes.map((f, i) => (
                          <tr
                            key={`${f.setting}-${i}`}
                            className="border-b border-slate-100 align-top last:border-b-0"
                          >
                            <td className="py-2 pr-3 font-medium text-slate-900">
                              {f.setting}
                            </td>
                            <td className="py-2 pr-3 font-mono text-xs text-slate-600">
                              {f.current}
                            </td>
                            <td className="py-2 font-mono text-xs font-semibold text-emerald-700">
                              {f.recommended}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>

                <form
                  onSubmit={handleFeedback}
                  className="rounded-xl border border-[#E2E8F0] bg-white p-5"
                >
                  <h3 className="text-sm font-bold text-slate-900">
                    Was this diagnosis accurate?
                  </h3>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setWasAccurate(true)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-3.5 py-1.5 text-xs font-semibold ${
                        wasAccurate === true
                          ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                          : "border-[#CBD5E1] bg-white text-slate-700"
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />{" "}
                      Yes, accurate
                    </button>
                    <button
                      type="button"
                      onClick={() => setWasAccurate(false)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-3.5 py-1.5 text-xs font-semibold ${
                        wasAccurate === false
                          ? "border-red-600 bg-red-50 text-red-800"
                          : "border-[#CBD5E1] bg-white text-slate-700"
                      }`}
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" /> No, not
                      accurate
                    </button>
                  </div>
                  <label
                    htmlFor="actualOutcome"
                    className="mt-3 block text-xs font-semibold text-slate-700"
                  >
                    What actually happened? (optional)
                  </label>
                  <input
                    id="actualOutcome"
                    value={actualOutcome}
                    onChange={(e) => setActualOutcome(e.target.value)}
                    placeholder="e.g. Print failed with warping on layer 12"
                    className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={wasAccurate === null || feedbackSaving}
                    className="mt-3 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-700 disabled:opacity-50"
                  >
                    {feedbackSaving ? "Saving…" : "Send feedback"}
                  </button>
                  {feedbackMsg && (
                    <p className="mt-2 text-xs font-semibold text-emerald-700">
                      {feedbackMsg}
                    </p>
                  )}
                </form>
              </section>
            )}
          </div>
        </div>
      ) : (
        /* Tab 2: Project & Filament Advisor */
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleAdvisorSubmit}
            className="space-y-4 rounded-xl border border-[#E2E8F0] bg-white p-5 lg:col-span-5"
          >
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Project &amp; Material Brief
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Describe what you are printing to get filament selection, printer matching, and DfAM rules before slicing.
              </p>
            </div>

            <div>
              <label
                htmlFor="projectGoal"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
              >
                Project Goal
              </label>
              <textarea
                id="projectGoal"
                rows={3}
                value={projectGoal}
                onChange={(e) => setProjectGoal(e.target.value)}
                placeholder="e.g. Outdoor camera mount attached to an exterior wall, supporting 1.5 kg in direct summer sun"
                required
                className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm focus:border-[#EA580C] focus:outline-none"
              />
            </div>

            <div>
              <span className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Environment &amp; Mechanical Constraints
              </span>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {ADVISOR_ENV_TAGS.map((tag) => {
                  const active = envTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleEnvTag(tag)}
                      aria-pressed={active}
                      className={`rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors ${
                        active
                          ? "border-[#EA580C] bg-orange-50 text-[#EA580C]"
                          : "border-[#E2E8F0] bg-[#FAFAFA] text-slate-700 hover:border-[#EA580C]/40"
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Part Dimensions mm (optional)
                </span>
                {dims && (dims.x > 0 || dims.y > 0) && (
                  <button
                    type="button"
                    onClick={() => {
                      setDimX(String(dims.x));
                      setDimY(String(dims.y));
                      setDimZ(String(dims.z));
                    }}
                    className="text-[11px] font-semibold text-[#EA580C] hover:underline"
                  >
                    Fill from G-code bounds
                  </button>
                )}
              </div>
              <div className="mt-1.5 grid grid-cols-3 gap-2">
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={dimX}
                  onChange={(e) => setDimX(e.target.value)}
                  placeholder="X (mm)"
                  aria-label="Part X dimension mm"
                  className="rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-sm tabular-nums focus:border-[#EA580C] focus:outline-none"
                />
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={dimY}
                  onChange={(e) => setDimY(e.target.value)}
                  placeholder="Y (mm)"
                  aria-label="Part Y dimension mm"
                  className="rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-sm tabular-nums focus:border-[#EA580C] focus:outline-none"
                />
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={dimZ}
                  onChange={(e) => setDimZ(e.target.value)}
                  placeholder="Z (mm)"
                  aria-label="Part Z dimension mm"
                  className="rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-sm tabular-nums focus:border-[#EA580C] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="advisorFilament"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
                >
                  Intended Filament (check)
                </label>
                <select
                  id="advisorFilament"
                  value={advisorFilament}
                  onChange={(e) => setAdvisorFilament(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm focus:border-[#EA580C] focus:outline-none"
                >
                  <option value="">Let AI choose</option>
                  {FILAMENTS.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="advisorPrinter"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
                >
                  Preferred Printer
                </label>
                <select
                  id="advisorPrinter"
                  value={advisorPrinterId}
                  onChange={(e) => setAdvisorPrinterId(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm focus:border-[#EA580C] focus:outline-none"
                >
                  <option value="">Auto-match saved printers</option>
                  {printers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600">
                <Cpu className="h-3.5 w-3.5 text-[#EA580C]" aria-hidden="true" />
                Reasoning Engine
              </span>
              <div
                className="mt-2 grid gap-2 sm:grid-cols-2"
                role="radiogroup"
                aria-label="Advisor AI Engine"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={!useOpenRouter}
                  onClick={() => setUseOpenRouter(false)}
                  className={`rounded-lg border p-2.5 text-left transition-colors ${
                    !useOpenRouter
                      ? "border-[#EA580C] bg-orange-50/70"
                      : "border-[#E2E8F0] bg-[#FAFAFA] hover:border-[#EA580C]/40"
                  }`}
                >
                  <p className="text-xs font-bold text-slate-900">
                    Gemini 3.5 Flash-Lite
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Low-latency primary schema engine
                  </p>
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={useOpenRouter}
                  onClick={() => setUseOpenRouter(true)}
                  className={`rounded-lg border p-2.5 text-left transition-colors ${
                    useOpenRouter
                      ? "border-[#EA580C] bg-orange-50/70"
                      : "border-[#E2E8F0] bg-[#FAFAFA] hover:border-[#EA580C]/40"
                  }`}
                >
                  <p className="text-xs font-bold text-slate-900">
                    NVIDIA Nemotron 3 Super
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    OpenRouter Free · 120B MoE
                  </p>
                </button>
              </div>
            </div>

            {advisorError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                {advisorError}
              </div>
            )}

            <button
              type="submit"
              disabled={advisorLoading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#EA580C] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#DC2626] disabled:opacity-50"
            >
              {advisorLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Compass className="h-4 w-4" aria-hidden="true" />
              )}
              {advisorLoading ? "Analyzing project…" : "Get Design & Filament Advice"}
            </button>
          </form>

          {/* Right Column: Recommendation Cards */}
          <div className="space-y-4 lg:col-span-7">
            {!advisorResult ? (
              <div className="flex h-full min-h-80 flex-col items-center justify-center rounded-xl border border-dashed border-[#CBD5E1] bg-white p-8 text-center">
                <Compass className="h-9 w-9 text-slate-300" aria-hidden="true" />
                <h2 className="mt-3 text-base font-bold text-slate-900">
                  Pre-Slice Material &amp; DfAM Advisor
                </h2>
                <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500">
                  Enter your mechanical/environmental requirements and choose{" "}
                  <strong>Gemini 3.5 Flash-Lite</strong> or{" "}
                  <strong>NVIDIA Nemotron 3 Super</strong>. SliceGuard checks your saved printer envelopes, catches filament mismatches, and generates orientation and slicer targets.
                </p>
              </div>
            ) : (
              <>
                {/* Filament & Printer Cards */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                        <Layers className="h-3.5 w-3.5 text-[#EA580C]" aria-hidden="true" />
                        Recommended Filament
                      </span>
                      <span className="rounded-md bg-[#EA580C] px-2.5 py-0.5 text-xs font-bold text-white">
                        {advisorResult.recommendedFilament.primary}
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-slate-500">
                      Runner-up:{" "}
                      <strong className="text-slate-800">
                        {advisorResult.recommendedFilament.runnerUp}
                      </strong>
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-slate-700">
                      {advisorResult.recommendedFilament.reasoning}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setFilament(advisorResult.recommendedFilament.primary);
                        setActiveTab("audit");
                      }}
                      className="mt-3 text-xs font-semibold text-[#EA580C] hover:underline"
                    >
                      Use {advisorResult.recommendedFilament.primary} in Audit tab →
                    </button>
                  </div>

                  <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                        <PrinterIcon className="h-3.5 w-3.5 text-[#EA580C]" aria-hidden="true" />
                        Matched Printer
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase ${fitStatusBadge(
                          advisorResult.recommendedPrinter.fitStatus
                        )}`}
                      >
                        {advisorResult.recommendedPrinter.fitStatus}
                      </span>
                    </div>
                    <p className="mt-2 text-sm font-bold text-slate-900">
                      {advisorResult.recommendedPrinter.printerName}
                    </p>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                      {advisorResult.recommendedPrinter.reasoning}
                    </p>
                  </div>
                </div>

                {advisorResult.recommendedFilament.mismatchWarning && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-xs font-medium text-red-900"
                  >
                    <ShieldAlert
                      className="mt-0.5 h-4 w-4 shrink-0 text-red-600"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="font-bold">Filament Mismatch Warning</p>
                      <p className="mt-0.5 leading-relaxed">
                        {advisorResult.recommendedFilament.mismatchWarning}
                      </p>
                    </div>
                  </div>
                )}

                {/* Design Recommendations Grid */}
                <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
                  <div className="flex items-center gap-2">
                    <Wrench className="h-4 w-4 text-[#EA580C]" aria-hidden="true" />
                    <h3 className="text-sm font-bold text-slate-900">
                      Design for Additive Manufacturing (DfAM)
                    </h3>
                  </div>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    {advisorResult.designRecommendations.map((rec, i) => (
                      <div
                        key={`${rec.category}-${i}`}
                        className="rounded-lg border border-[#E2E8F0] bg-[#FAFAFA] p-3.5"
                      >
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#EA580C]">
                          {rec.category}
                        </p>
                        <p className="mt-1 text-xs font-semibold text-slate-900">
                          {rec.guidance}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600">
                          {rec.rationale}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Slicer Target Profile */}
                <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900">
                      Baseline Slicer Target Profile
                    </h3>
                    {advisorModelVersion && (
                      <span className="font-mono text-[11px] text-slate-500">
                        Engine: {advisorModelVersion}
                        {quota !== null ? ` · Quota left: ${quota}` : ""}
                      </span>
                    )}
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {[
                      ["Layer Height", advisorResult.recommendedSlicerProfile.layerHeightMm],
                      ["Wall Loops", advisorResult.recommendedSlicerProfile.wallLoops],
                      ["Infill Density", advisorResult.recommendedSlicerProfile.infillPct],
                      ["Infill Pattern", advisorResult.recommendedSlicerProfile.infillPattern],
                      ["Nozzle Temp", advisorResult.recommendedSlicerProfile.nozzleTempC],
                      ["Bed Temp", advisorResult.recommendedSlicerProfile.bedTempC],
                      ["Cooling Fan", advisorResult.recommendedSlicerProfile.coolingFanPct],
                      ["Print Speed", advisorResult.recommendedSlicerProfile.speedMmS],
                    ].map(([k, v]) => (
                      <div
                        key={k}
                        className="rounded-lg border border-[#E2E8F0] bg-[#FAFAFA] px-3 py-2 text-xs"
                      >
                        <span className="block text-[11px] font-medium text-slate-500">
                          {k}
                        </span>
                        <span className="mt-0.5 block font-mono font-bold tabular-nums text-slate-900">
                          {v}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </InnerPageShell>
  );
}

export default function InspectPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FAFAFA] text-slate-900">
          <Navbar />
          <div className="mx-auto max-w-7xl px-4 py-10 text-sm text-slate-600">
            Loading workbench…
          </div>
        </div>
      }
    >
      <InspectPageInner />
    </Suspense>
  );
}
