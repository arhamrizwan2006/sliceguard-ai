"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Box,
  Camera,
  CheckCircle2,
  Download,
  Flame,
  Loader2,
  Printer as PrinterIcon,
  Sparkles,
  Upload,
  Wrench,
  X,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { InnerPageShell, PageHeroHeader } from "@/components/InnerPageShell";
import { ViewerInteractionBoundary } from "@/components/PersistentScene";
import {
  RiskGaugeSvg,
  ZHeightZoneVisualizer,
  getTierColorTokens,
} from "@/components/AuditVisuals";
import {
  estimateFilamentWeightGrams,
  parseGcodeText,
  type GcodeTelemetry,
} from "@/lib/gcode-parser";
import { patchGcodeSafely } from "@/lib/gcode-patcher";
import { compressImageToJpeg } from "@/lib/image-compress";
import { SAMPLE_GCODES, type SampleGcodePreset } from "@/lib/sample-gcodes";
import { authClient } from "@/lib/auth-client";
import { FILAMENT_TYPES, type FilamentType } from "@/lib/validators";

const Gcode3DViewer = dynamic(() => import("@/components/Gcode3DViewer"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[420px] items-center justify-center rounded-xl border border-white/10 bg-canvas-raised text-xs font-medium text-ink-secondary">
      <Loader2 className="mr-2 h-4 w-4 animate-spin text-orange-300" aria-hidden="true" />
      Initializing 3D toolpath viewport…
    </div>
  ),
});

const AUDIT_STAGES = [
  "Validating telemetry",
  "Checking thermal limits",
  "Running AI diagnostics",
] as const;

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
  return (FILAMENT_TYPES as readonly string[]).includes(upper)
    ? (upper as FilamentType)
    : null;
}

function shortenSlicerLabel(header: string | null | undefined): string {
  if (!header) return "Unknown";
  const lower = header.toLowerCase();
  if (lower.includes("orcaslicer")) return "OrcaSlicer";
  if (lower.includes("prusaslicer")) return "PrusaSlicer";
  if (lower.includes("bambu")) return "Bambu Studio";
  if (lower.includes("cura")) return "Cura";
  if (lower.includes("simplify3d")) return "Simplify3D";
  return header.replace(/^;\s*/, "").slice(0, 22);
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

function getSampleFileName(preset: SampleGcodePreset): string {
  return `${preset.id}.gcode`;
}

function InspectPageInner() {
  const searchParams = useSearchParams();
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const sessionUserId = session?.user?.id ?? null;
  const filamentFromUrl = parseFilamentParam(searchParams.get("filament"));
  const printerFromUrl = searchParams.get("printerId");
  const sampleFromUrl = searchParams.get("sample");

  const [fileName, setFileName] = useState("");
  const [rawGcode, setRawGcode] = useState("");
  const [parsedTelemetry, setParsedTelemetry] = useState<GcodeTelemetry | null>(
    null
  );
  const [filament, setFilament] = useState<FilamentType>(filamentFromUrl ?? "PLA");
  const [printers, setPrinters] = useState<Printer[]>([]);
  const [printersLoaded, setPrintersLoaded] = useState(false);
  const [printerId, setPrinterId] = useState(printerFromUrl ?? "");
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
    if (printerFromUrl) {
      setPrinterId(printerFromUrl);
    }
  }, [printerFromUrl]);

  useEffect(() => {
    if (sampleFromUrl?.toLowerCase() === "benchy") {
      const benchy = SAMPLE_GCODES.find((s) => s.id === "benchy-pla");
      if (benchy) {
        loadGcodeContent(getSampleFileName(benchy), benchy.gcode, benchy.filament);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sampleFromUrl]);

  useEffect(() => {
    if (sessionPending) return;
    if (!sessionUserId) {
      setPrinters([]);
      setPrintersLoaded(false);
      return;
    }

    let cancelled = false;
    fetch("/api/printers")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && d && Array.isArray(d.printers)) {
          setPrinters(d.printers as Printer[]);
          setPrintersLoaded(true);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [sessionPending, sessionUserId]);

  const selectedPrinter = printers.find((p) => p.id === printerId) ?? null;

  const telemetry: GcodeTelemetry | null = useMemo(() => {
    if (!parsedTelemetry) return null;
    const extruded = parsedTelemetry.extrudedFilamentMm ?? 0;
    return {
      ...parsedTelemetry,
      estimatedWeightGrams: estimateFilamentWeightGrams(extruded, filament),
    };
  }, [parsedTelemetry, filament]);

  const patchResult = useMemo(() => {
    if (!rawGcode) return null;
    return patchGcodeSafely({
      rawGcode,
      filamentType: filament,
      printer: selectedPrinter,
    });
  }, [rawGcode, filament, selectedPrinter]);

  function loadGcodeContent(
    name: string,
    text: string,
    presetFilament?: FilamentType
  ) {
    const nextFilament = presetFilament ?? filament;
    setError(null);
    setResult(null);
    setFeedbackMsg(null);
    setFileName(name);
    setRawGcode(text);
    setParsedTelemetry(parseGcodeText(text, nextFilament));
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
      if (typeof data.remainingQuota === "number") {
        setQuota(data.remainingQuota);
        window.dispatchEvent(
          new CustomEvent("sliceguard:quota-updated", {
            detail: { remainingQuota: data.remainingQuota },
          })
        );
      }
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

  function handleDownloadPatchedGcode() {
    if (!patchResult || !fileName) return;
    const baseName = fileName.replace(/\.gcode$/i, "");
    const blob = new Blob([patchResult.patchedGcode], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${baseName}-safe-patched.gcode`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  const dims = telemetry?.partDimensionsMm;
  const kpiCards: Array<{ label: string; value: string; sub?: string }> =
    telemetry
      ? [
          {
            label: "Hotend / Bed",
            value: `${
              telemetry.hotendTempsC.length
                ? `${Math.max(...telemetry.hotendTempsC)}°`
                : "—"
            } / ${
              telemetry.bedTempsC.length
                ? `${Math.max(...telemetry.bedTempsC)}°C`
                : "—"
            }`,
            sub: "Max commanded",
          },
          {
            label: "Part Size",
            value:
              dims && (dims.x > 0 || dims.y > 0)
                ? `${dims.x}×${dims.y}×${dims.z} mm`
                : `Z ${telemetry.maxZHeightMm} mm`,
            sub: "X × Y × Z bounding",
          },
          {
            label: "Extruded / Weight",
            value: `${telemetry.extrudedFilamentMm ?? 0} mm`,
            sub: `${telemetry.estimatedWeightGrams ?? 0} g est.`,
          },
          {
            label: "Peak Flow",
            value: `${telemetry.peakVolumetricFlowMm3s ?? 0} mm³/s`,
            sub: "1.75 mm filament",
          },
          {
            label: "Layers / Speed",
            value: `${telemetry.estimatedLayerCount} L · ${Math.round(
              telemetry.maxPrintSpeedMmMin / 60
            )} mm/s`,
            sub: `${telemetry.maxPrintSpeedMmMin} mm/min`,
          },
          {
            label: "Fan / Leveling",
            value: `${
              telemetry.fanSpeedsPct.length
                ? `${Math.max(...telemetry.fanSpeedsPct)}%`
                : "0%"
            } · ${telemetry.hasAutoBedLeveling ? "G29" : "None"}`,
            sub: `${telemetry.retractionCount} retractions`,
          },
          {
            label: "Slicer",
            value: shortenSlicerLabel(telemetry.slicerHeader),
            sub: "Detected profile",
          },
          {
            label: "Lines",
            value: telemetry.lineCount.toLocaleString(),
            sub: `Travel ${Math.round(telemetry.maxTravelSpeedMmMin / 60)} mm/s`,
          },
        ]
      : [];

  return (
    <InnerPageShell maxWidthClass="max-w-7xl">
      <PageHeroHeader
        title="Inspect a print"
        description="Preview toolpaths locally and check temperatures against your printer limits."
      />

      <div className="mx-auto mt-4 grid max-w-7xl grid-cols-1 items-start gap-4 lg:grid-cols-12">
        {/* Left Column (lg:col-span-5): Upload & Presets, Print Setup, Safe Patched .gcode */}
        <div className="min-w-0 space-y-4 lg:col-span-5">
          {/* G-Code Upload & Sample Presets Card */}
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
            className={`glass-card rounded-2xl p-4 ${
              dragOver ? "ring-2 ring-primary" : ""
            }`}
          >
            <div className="flex flex-wrap items-center gap-3">
              <Upload className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold" title={fileName || undefined}>
                  {fileName || "Drop a .gcode file here"}
                </p>
                {!fileName && <p className="mt-1 text-xs text-ink-secondary">Raw G-code stays in your browser.</p>}
              </div>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="btn-secondary px-3 py-2 text-xs"
              >
                {fileName ? "Change file" : "Choose a .gcode file"}
              </button>
            </div>
            <label htmlFor="gcode-file-input" className="sr-only">
              Upload G-code file
            </label>
            <input
              id="gcode-file-input"
              name="gcodeFile"
              ref={fileRef}
              type="file"
              accept=".gcode"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleGcodeFile(f);
              }}
            />
            {SAMPLE_GCODES.length > 0 && (
              <div className="mt-3 border-t border-white/10 pt-3">
                <p className="mb-2 text-xs font-semibold text-ink-secondary">Sample presets</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {SAMPLE_GCODES.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      title={preset.description}
                      aria-pressed={fileName === getSampleFileName(preset)}
                      onClick={() =>
                        loadGcodeContent(
                          getSampleFileName(preset),
                          preset.gcode,
                          preset.filament
                        )
                      }
                      className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-2 text-left text-xs font-medium text-slate-200 transition-colors hover:bg-white/10 aria-pressed:border-primary/60 aria-pressed:bg-primary/10 aria-pressed:text-orange-200"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Print Setup Card */}
          <form
            onSubmit={handleSubmit}
            className="glass-card space-y-3 rounded-2xl p-4 [container-type:inline-size]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold">Print setup</h2>
              <Link href="/printers" className="inline-flex items-center gap-1.5 text-xs font-medium text-orange-300 hover:underline">
                <PrinterIcon size={14} aria-hidden="true" />
                {printersLoaded && printers.length === 0 ? "Add printer" : "Manage printers"}
              </Link>
            </div>
            <div className="print-setup-fields grid gap-3">
              <div>
                <label
                  htmlFor="filament"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
                >
                  Filament
                </label>
                <select
                  id="filament"
                  name="filament"
                  value={filament}
                  onChange={(e) => setFilament(e.target.value as FilamentType)}
                  className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm font-medium focus:border-primary focus:outline-none"
                >
                  {FILAMENT_TYPES.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="printer"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
                >
                  Target Printer
                </label>
                <select
                  id="printer"
                  name="printerId"
                  value={printerId}
                  onChange={(e) => setPrinterId(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm font-medium focus:border-primary focus:outline-none"
                >
                  <option value="">Default (260 °C / 100 °C)</option>
                  {printers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.nozzle_mm} mm)
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {printersLoaded && printers.length === 0 && (
              <p role="status" className="text-xs text-warn">
                Using default limits. Add a printer to check your hardware ceilings.
              </p>
            )}

            <div>
              <label htmlFor="failed-print-photo" className="sr-only">Failed-print photo (optional)</label>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => photoRef.current?.click()}
                  className="btn-ghost inline-flex items-center gap-2 rounded-lg py-1 text-xs font-medium"
                >
                  <Camera size={15} aria-hidden="true" />
                  {photoDataUrl ? "Change photo" : "Attach a failed-print photo (optional)"}
                </button>
                {photoDataUrl && (
                  <div className="flex items-center gap-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photoDataUrl}
                      alt="Failed print preview"
                      className="h-11 w-11 rounded-lg border border-white/10 object-cover"
                    />
                    <div className="text-xs">
                      <p className="max-w-44 truncate font-medium text-slate-200">{photoName}</p>
                      <button
                        type="button"
                        onClick={() => {
                          setPhotoDataUrl(null);
                          setPhotoName("");
                        }}
                        className="inline-flex items-center gap-1 font-medium text-danger hover:text-red-200"
                      >
                        <X className="h-3.5 w-3.5" /> Remove
                      </button>
                    </div>
                  </div>
                )}
              </div>
              <input
                id="failed-print-photo"
                name="failedPrintPhoto"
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
                className="flex items-start gap-2 rounded-lg border border-red-400/25 bg-red-400/10 p-3 text-xs font-medium text-danger"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !telemetry}
              className="btn-primary w-full disabled:cursor-not-allowed"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              )}
              {loading ? "Running Pre-Flight Audit…" : "Run Pre-Flight Audit"}
            </button>
            {!telemetry && (
              <p className="text-center text-xs text-ink-secondary">
                Upload a <span className="font-mono">.gcode</span> file or load a preset above to run an audit.
              </p>
            )}
          </form>

          {loading && (
            <div
              role="status"
              aria-live="polite"
              className="glass-card rounded-2xl p-4"
            >
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="flex items-center gap-1.5 text-ink-primary">
                  <Flame className="h-3.5 w-3.5 text-orange-300" aria-hidden="true" />
                  Pre-flight pipeline running
                </span>
                <span className="tabular-nums text-orange-300">
                  Step {auditStep + 1} / {AUDIT_STAGES.length}
                </span>
              </div>
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-800/70">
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
                          ? "border-orange-400/25 bg-orange-400/10 text-orange-300"
                          : done
                            ? "border-emerald-400/25 bg-emerald-400/10 text-safe"
                            : "border-white/10 bg-canvas-raised text-ink-secondary"
                      }`}
                    >
                      {done ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      ) : active ? (
                        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
                      ) : (
                        <span className="h-2 w-2 shrink-0 rounded-full bg-slate-700" />
                      )}
                      <span>{stageLabel}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Safe Patched .gcode Diff & Download Card right beneath setup when issues detected */}
          {result && patchResult && patchResult.patchCount > 0 && (
            <section
              aria-label="Safe patched G-code diff"
              className="glass-card rounded-2xl p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Wrench className="h-4 w-4 text-orange-300" aria-hidden="true" />
                  <h3 className="text-sm font-bold text-ink-primary">
                    Safe Patched <span className="font-mono">.gcode</span>
                  </h3>
                  <span className="rounded-full border border-orange-400/25 bg-orange-400/10 px-2 py-0.5 text-[11px] font-bold tabular-nums text-orange-300">
                    {patchResult.patchCount} fix
                    {patchResult.patchCount === 1 ? "" : "es"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadPatchedGcode}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-canvas-base transition-colors hover:bg-primary-hover"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Download Safe Patched .gcode
                </button>
              </div>
              <p className="mt-1.5 text-xs text-slate-300">
                Clamps over-limit temperatures, caps ABS/ASA cooling fan speed, and injects stored mesh leveling after homing.
              </p>

              <div className="mt-3 max-h-64 space-y-2 overflow-y-auto">
                {patchResult.diffs.map((d, idx) => (
                  <div
                    key={`${d.lineNumber}-${idx}`}
                    className="rounded-lg border border-white/10 bg-canvas-raised p-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold tabular-nums text-slate-200">
                        Line {d.lineNumber}
                      </span>
                      <span className="text-[11px] font-medium text-slate-300">
                        {d.reason}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-danger">
                      − {d.original}
                    </p>
                    <p className="mt-0.5 whitespace-pre-wrap font-mono text-[11px] text-safe">
                      + {d.updated}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Right Column (lg:col-span-7): 3D Toolpath Preview, 2x4 KPI Telemetry Grid, Diagnostics & Fixes */}
        <div className="min-w-0 space-y-4 lg:col-span-7">
          <section
            aria-label="3D Toolpath Preview"
            className="glass-card rounded-2xl p-4"
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Box className="h-4 w-4 text-orange-300" aria-hidden="true" />
                <h2 className="text-sm font-bold text-ink-primary">
                  3D Toolpath Preview
                </h2>
              </div>
              {dims && (dims.x > 0 || dims.y > 0) ? (
                <span className="rounded-md border border-white/10 bg-canvas-raised px-2.5 py-0.5 font-mono text-xs font-medium tabular-nums text-slate-200">
                  Footprint: {dims.x} × {dims.y} × {dims.z} mm
                </span>
              ) : null}
            </div>

            {rawGcode ? (
              <ViewerInteractionBoundary>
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
              </ViewerInteractionBoundary>
            ) : (
              <div className="flex h-[420px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-700 bg-canvas-raised px-4 text-center">
                <Box className="h-9 w-9 text-slate-300" aria-hidden="true" />
                <p className="mt-2.5 text-sm font-semibold text-slate-200">
                  No toolpath loaded
                </p>
                <p className="mt-1 max-w-sm text-xs text-ink-secondary">
                  Choose a file or sample to explore its layers and travel moves.
                </p>
              </div>
            )}
          </section>

          {/* Symmetrical 2x4 KPI Telemetry & Physics Grid */}
          {telemetry && (
            <section
              aria-label="Extracted telemetry and physics KPIs"
              className="glass-card rounded-2xl p-4"
            >
              <h2 className="text-sm font-bold text-ink-primary">
                Telemetry &amp; Extrusion Physics
              </h2>
              <div className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-x-4 gap-y-3">
                {kpiCards.map((card) => (
                  <div
                    key={card.label}
                    className="min-w-0 border-t border-white/10 pt-2"
                  >
                    <span className="block text-[11px] font-semibold uppercase tracking-wide text-ink-secondary">
                      {card.label}
                    </span>
                    <span className="mt-1 block break-words font-mono text-sm font-bold tabular-nums text-ink-primary">
                      {card.value}
                    </span>
                    {card.sub && (
                      <span className="mt-0.5 block truncate text-[11px] tabular-nums text-ink-secondary">
                        {card.sub}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* AI Failure Diagnostics & Slicer Fix Table Card */}
          {result && (
            <section
              aria-label="Audit result"
              className="space-y-4 glass-card rounded-2xl p-4"
            >
              <div className="flex flex-col gap-5 border-b border-white/10 pb-5 sm:flex-row sm:items-center">
                <RiskGaugeSvg
                  score={result.riskScore}
                  level={result.riskLevel}
                  size={104}
                  strokeWidth={10}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-bold text-ink-primary sm:text-lg">
                      AI Failure Diagnostics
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
                  <p className="mt-2 text-sm leading-relaxed text-slate-200">
                    {result.diagnosisSummary}
                  </p>
                  <p className="mt-2 font-mono text-xs text-ink-secondary">
                    {result.fileName} · {result.filamentType}
                    {quota !== null ? ` · Quota left: ${quota}` : ""}
                  </p>
                </div>
              </div>

              <div className="grid gap-4 xl:grid-cols-12">
                <div className="xl:col-span-7">
                  <h3 className="text-sm font-bold text-ink-primary">
                    Failure Modes
                  </h3>
                  {result.failureModes.length === 0 ? (
                    <p className="mt-2 text-sm text-slate-300">
                      No failure modes found.
                    </p>
                  ) : (
                    <ul className="mt-2.5 space-y-2">
                      {result.failureModes.map((m, i) => (
                        <li
                          key={`${m.mode}-${i}`}
                          className="rounded-lg border border-white/10 bg-canvas-raised p-3 text-sm"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-ink-primary">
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
                              <span className="rounded-md border border-white/10 bg-slate-900 px-2 py-0.5 font-mono text-[11px] text-slate-300">
                                Z: {m.zZone}
                              </span>
                            ) : null}
                          </div>
                          {m.description ? (
                            <p className="mt-1 text-xs leading-relaxed text-slate-300">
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

              <div className="overflow-x-auto border-t border-white/10 pt-4">
                <h3 className="text-sm font-bold text-ink-primary">
                  Current vs. Recommended Slicer Fixes
                </h3>
                {result.slicerFixes.length === 0 ? (
                  <p className="mt-2 text-sm text-slate-300">
                    No slicer fixes suggested.
                  </p>
                ) : (
                  <table className="mt-2.5 w-full min-w-80 text-left text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-white/10 text-ink-secondary">
                        <th className="py-2 pr-3 font-semibold">Setting</th>
                        <th className="py-2 pr-3 font-semibold">Current</th>
                        <th className="py-2 font-semibold">Recommended</th>
                      </tr>
                    </thead>
                    <tbody className="tabular-nums">
                      {result.slicerFixes.map((f, i) => (
                        <tr
                          key={`${f.setting}-${i}`}
                          className="border-b border-white/10 align-top last:border-b-0"
                        >
                          <td className="py-2 pr-3 font-medium text-ink-primary">
                            {f.setting}
                          </td>
                          <td className="py-2 pr-3 font-mono text-xs text-slate-300">
                            {f.current}
                          </td>
                          <td className="py-2 font-mono text-xs font-semibold text-safe">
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
                className="border-t border-white/10 pt-4"
              >
                <h3 className="text-sm font-bold text-ink-primary">
                  Was this diagnosis accurate?
                </h3>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setWasAccurate(true)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-3.5 py-1.5 text-xs font-semibold ${
                      wasAccurate === true
                        ? "border-emerald-600 bg-emerald-400/10 text-safe"
                        : "border-slate-700 bg-slate-900 text-slate-200"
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
                        ? "border-red-600 bg-red-400/10 text-danger"
                        : "border-slate-700 bg-slate-900 text-slate-200"
                    }`}
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" /> No, not
                    accurate
                  </button>
                </div>
                <label
                  htmlFor="actualOutcome"
                  className="mt-3 block text-xs font-semibold text-slate-200"
                >
                  What actually happened? (optional)
                </label>
                <input
                  id="actualOutcome"
                  name="actualOutcome"
                  autoComplete="off"
                  value={actualOutcome}
                  onChange={(e) => setActualOutcome(e.target.value)}
                  placeholder="e.g. Print failed with warping on layer 12"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  disabled={wasAccurate === null || feedbackSaving}
                  className="mt-3 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-700 disabled:opacity-50"
                >
                  {feedbackSaving ? "Saving…" : "Send feedback"}
                </button>
                {feedbackMsg && (
                  <p className="mt-2 text-xs font-semibold text-safe">
                    {feedbackMsg}
                  </p>
                )}
              </form>
            </section>
          )}
        </div>
      </div>
    </InnerPageShell>
  );
}

export default function InspectPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen text-ink-primary">
          <Navbar />
          <div className="mx-auto max-w-7xl px-4 pt-5 sm:px-6 sm:pt-6">
            <div className="h-14 w-1/2 animate-pulse glass-card rounded-2xl" />
            <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="h-96 animate-pulse glass-card rounded-2xl lg:col-span-5" />
              <div className="h-[460px] animate-pulse glass-card rounded-2xl lg:col-span-7" />
            </div>
          </div>
        </div>
      }
    >
      <InspectPageInner />
    </Suspense>
  );
}
