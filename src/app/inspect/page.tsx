"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Flame,
  Loader2,
  Printer as PrinterIcon,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { InnerPageShell, PageHeroHeader } from "@/components/InnerPageShell";
import {
  RiskGaugeSvg,
  ZHeightZoneVisualizer,
  getTierColorTokens,
} from "@/components/AuditVisuals";
import { parseGcodeText } from "@/lib/gcode-parser";
import type { GcodeTelemetry } from "@/lib/gcode-parser";
import { compressImageToJpeg } from "@/lib/image-compress";

type FilamentType = "PLA" | "PETG" | "ABS" | "ASA" | "TPU";
const FILAMENTS: FilamentType[] = ["PLA", "PETG", "ABS", "ASA", "TPU"];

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
      "No diagnosis summary returned.",
    ),
    failureModes: modesRaw.map((m) => {
      const r = asRecord(m);
      return {
        mode: str(r.mode ?? r.name, "Unknown failure mode"),
        severity: str(r.severity, "medium"),
        zZone: typeof r.zZone === "string" ? r.zZone : typeof r.z_zone === "string" ? r.z_zone : null,
        description: typeof r.description === "string" ? r.description : null,
      };
    }),
    slicerFixes: fixesRaw.map((f) => {
      const r = asRecord(f);
      return {
        setting: str(r.setting ?? r.name, "Setting"),
        current: str(r.current ?? r.currentValue ?? r.current_value, "—"),
        recommended: str(r.recommended ?? r.recommendedValue ?? r.recommended_value, "—"),
        reason: typeof r.reason === "string" ? r.reason : null,
      };
    }),
    createdAt: typeof o.createdAt === "string" ? o.createdAt : typeof o.created_at === "string" ? o.created_at : null,
  };
}

function riskBadge(level: string, score: number) {
  const l = level.toLowerCase();
  const cls =
    l === "high" || l === "critical" || score >= 70
      ? "bg-red-100 text-red-800 border-red-200"
      : l === "medium" || score >= 40
        ? "bg-amber-100 text-amber-800 border-amber-200"
        : "bg-green-100 text-green-800 border-green-200";
  return (
    <span className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-bold ${cls}`}>
      Risk {score} / 100 · {level || "unknown"}
    </span>
  );
}

function parseFilamentParam(raw: string | null): FilamentType | null {
  if (!raw) return null;
  const upper = raw.trim().toUpperCase();
  return (FILAMENTS as readonly string[]).includes(upper)
    ? (upper as FilamentType)
    : null;
}

function InspectPageInner() {
  const searchParams = useSearchParams();
  const filamentFromUrl = parseFilamentParam(searchParams.get("filament"));

  const [fileName, setFileName] = useState("");
  const [telemetry, setTelemetry] = useState<GcodeTelemetry | null>(null);
  const [filament, setFilament] = useState<FilamentType>(
    filamentFromUrl ?? "PLA"
  );
  const [printers, setPrinters] = useState<Printer[]>([]);
  const [printersLoaded, setPrintersLoaded] = useState(false);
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
      setFileName(file.name);
      setTelemetry(parseGcodeText(text));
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
      setError("Upload a .gcode file first.");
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
          (data && typeof data.error === "string" ? data.error : "Daily AI quota reached. Try again tomorrow.") +
            " (429)",
        );
        return;
      }
      if (!res.ok || !data?.analysis) {
        setError((data && typeof data.error === "string" ? data.error : "Analysis failed. Please try again."));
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
        body: JSON.stringify({ wasAccurate, actualOutcome: actualOutcome.trim() || null }),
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

  const pills: Array<[string, string]> = telemetry
    ? [
        ["Slicer", telemetry.slicerHeader ?? "Unknown"],
        ["Lines", String(telemetry.lineCount)],
        ["Max Z", `${telemetry.maxZHeightMm} mm`],
        ["Layers", String(telemetry.estimatedLayerCount)],
        ["Hotend", telemetry.hotendTempsC.length ? `${telemetry.hotendTempsC.join(", ")} °C` : "—"],
        ["Bed", telemetry.bedTempsC.length ? `${telemetry.bedTempsC.join(", ")} °C` : "—"],
        ["Print speed", `${telemetry.maxPrintSpeedMmMin} mm/min (${Math.round(telemetry.maxPrintSpeedMmMin / 60)} mm/s)`],
        ["Travel speed", `${telemetry.maxTravelSpeedMmMin} mm/min (${Math.round(telemetry.maxTravelSpeedMmMin / 60)} mm/s)`],
        ["Fan", telemetry.fanSpeedsPct.length ? `${telemetry.fanSpeedsPct.join(", ")}%` : "—"],
        ["Retractions", String(telemetry.retractionCount)],
        ["Bed leveling", telemetry.hasAutoBedLeveling ? "Yes (G29)" : "No"],
      ]
    : [];

  const AUDIT_STAGES = [
    "Validating telemetry",
    "Checking thermal limits",
    "Running Gemini diagnostics",
  ] as const;

  return (
    <InnerPageShell maxWidthClass="max-w-5xl">
      <PageHeroHeader
        badge="Zero-upload browser parser + hybrid AI"
        badgeIcon={<ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />}
        title="Inspect a print"
        description="Upload G-code, verify extracted telemetry in your browser, and run a hardware-aware AI audit."
      />

      <form onSubmit={handleSubmit} className="mt-6 space-y-6">
        {printersLoaded && printers.length === 0 && (
          <div
            role="status"
            className="animate-fade-slide-up anim-delay-100 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-orange-200 bg-orange-50/85 p-4 text-sm text-orange-950 shadow-sm backdrop-blur-sm transition-all duration-200 hover:border-orange-400 hover:shadow-md"
          >
            <div className="flex items-start gap-2.5">
              <PrinterIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#EA580C]" aria-hidden="true" />
              <div>
                <p className="font-semibold">No printer profile saved yet</p>
                <p className="text-xs text-orange-900/80">
                  Add your printer&apos;s max hotend and bed temperatures so SliceGuard AI enforces exact hardware thermal ceilings.
                </p>
              </div>
            </div>
            <Link
              href="/printers"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#EA580C] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#DC2626]"
            >
              Add a printer profile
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
          className={`animate-fade-slide-up anim-delay-100 rounded-2xl border-2 border-dashed bg-white/85 p-6 text-center shadow-sm backdrop-blur-sm transition-all duration-200 hover:border-orange-500/60 hover:shadow-md ${
            dragOver ? "border-orange-500 bg-orange-50/90" : "border-slate-300/90"
          }`}
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-orange-50 text-[#EA580C]">
            <Upload className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="mt-3 font-semibold text-slate-900">Drag &amp; drop a .gcode file here</p>
          <p className="text-sm text-slate-500">or</p>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="mt-3 rounded-lg bg-[#EA580C] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#DC2626]"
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
            <p className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-xs font-semibold text-[#EA580C]">
              File: {fileName}
            </p>
          )}
        </section>

        {telemetry && (
          <section
            aria-label="Extracted telemetry"
            className="animate-fade-slide-up rounded-2xl border border-slate-200/80 bg-white/85 p-5 shadow-sm backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-orange-500/40 hover:shadow-md"
          >
            <h2 className="font-semibold text-slate-900">Telemetry — read in your browser</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {pills.map(([label, value]) => (
                <span
                  key={label}
                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50/90 px-3 py-1 text-xs transition-colors duration-150 hover:border-orange-400 hover:bg-orange-50/70"
                >
                  <span className="font-semibold text-slate-500">{label}:</span> {value}
                </span>
              ))}
            </div>
          </section>
        )}

        <section className="animate-fade-slide-up anim-delay-200 grid gap-4 rounded-2xl border border-slate-200/80 bg-white/85 p-5 shadow-sm backdrop-blur-sm transition-all duration-200 hover:border-orange-500/40 hover:shadow-md sm:grid-cols-2">
          <div>
            <label htmlFor="filament" className="block text-sm font-semibold text-slate-900">
              Filament
            </label>
            <select
              id="filament"
              value={filament}
              onChange={(e) => setFilament(e.target.value as FilamentType)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-orange-500 focus:outline-none"
            >
              {FILAMENTS.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="printer" className="block text-sm font-semibold text-slate-900">
              Printer (optional)
            </label>
            <select
              id="printer"
              value={printerId}
              onChange={(e) => setPrinterId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-orange-500 focus:outline-none"
            >
              <option value="">No printer selected</option>
              {printers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — {p.nozzle_mm} mm nozzle
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-slate-500">
              <Link href="/printers" className="font-medium text-orange-700 underline">
                Manage printers
              </Link>
            </p>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-sm font-semibold text-slate-900">Failed-print photo (optional)</label>
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => photoRef.current?.click()}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 transition-colors hover:border-orange-400 hover:bg-orange-50/60"
              >
                Choose photo
              </button>
              {photoDataUrl && (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photoDataUrl} alt="Failed print preview" className="h-16 w-16 rounded-lg object-cover ring-1 ring-slate-200" />
                  <span className="text-sm text-slate-600">{photoName} — compressed to max 1280 px, JPEG 0.8</span>
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoDataUrl(null);
                      setPhotoName("");
                    }}
                    className="inline-flex items-center gap-1 text-sm font-medium text-red-700 hover:text-red-800"
                  >
                    <X className="h-4 w-4" /> Remove
                  </button>
                </>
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
        </section>

        {error && (
          <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50/90 p-4 text-sm text-red-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            {error}
          </div>
        )}

        <div className="animate-fade-slide-up anim-delay-300 flex flex-wrap items-center gap-4">
          <button
            type="submit"
            disabled={loading || !telemetry}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#EA580C] px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#DC2626] disabled:opacity-50 sm:w-auto"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Sparkles className="h-4 w-4" aria-hidden="true" />}
            {loading ? "Running AI audit…" : "Run AI audit"}
          </button>
          {!telemetry && <p className="text-sm text-slate-500">Upload a .gcode file to enable the audit.</p>}
        </div>

        {loading && (
          <div
            role="status"
            aria-live="polite"
            className="animate-fade-slide-up rounded-2xl border border-orange-200 bg-white/90 p-5 shadow-sm backdrop-blur-sm"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Flame className="h-4 w-4 text-[#EA580C]" aria-hidden="true" />
                <span className="text-sm font-bold text-slate-900">
                  Pre-flight diagnostic pipeline running…
                </span>
              </div>
              <span className="text-xs font-semibold text-[#EA580C]">
                Step {auditStep + 1} / {AUDIT_STAGES.length}
              </span>
            </div>

            {/* Animated toolpath & nozzle progress bar */}
            <div className="relative mt-4 h-3 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="animate-shimmer-bar h-full rounded-full bg-gradient-to-r from-[#EA580C] via-[#F59E0B] to-[#DC2626] transition-all duration-500"
                style={{ width: `${Math.round(((auditStep + 1) / AUDIT_STAGES.length) * 92)}%` }}
              />
            </div>

            {/* Moving SVG nozzle icon */}
            <div className="relative mt-1.5 h-5 w-full overflow-hidden" aria-hidden="true">
              <div className="animate-nozzle-travel inline-flex items-center gap-1 text-[11px] font-semibold text-[#EA580C]">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                  <rect x="4" y="1" width="8" height="6" rx="1.5" fill="#0F172A" />
                  <path d="M5 7H11L9 13H7L5 7Z" fill="#EA580C" />
                  <circle cx="8" cy="14.5" r="1.2" fill="#DC2626" />
                </svg>
                <span>Scanning G-code parameters</span>
              </div>
            </div>

            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              {AUDIT_STAGES.map((stageLabel, idx) => {
                const done = idx < auditStep;
                const active = idx === auditStep;
                return (
                  <div
                    key={stageLabel}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-all ${
                      active
                        ? "border-orange-300 bg-orange-50 text-[#EA580C]"
                        : done
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-slate-200 bg-slate-50 text-slate-400"
                    }`}
                  >
                    {done ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    ) : active ? (
                      <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
                    ) : (
                      <span className="h-2 w-2 shrink-0 rounded-full bg-slate-300" aria-hidden="true" />
                    )}
                    <span>{stageLabel}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </form>

      {result && (
        <section aria-label="Audit result" className="animate-fade-slide-up mt-8 space-y-5">
          <div className="rounded-2xl border border-slate-200/80 bg-white/85 p-5 shadow-sm backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-orange-500/40 hover:shadow-md sm:p-6">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              <RiskGaugeSvg score={result.riskScore} level={result.riskLevel} size={108} strokeWidth={10} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-lg font-bold text-slate-900 sm:text-xl">Pre-Flight Audit Result</h2>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-xs font-bold ${
                      getTierColorTokens(result.riskLevel, result.riskScore).badge
                    }`}
                  >
                    Risk {result.riskScore} / 100 · {getTierColorTokens(result.riskLevel, result.riskScore).label}
                  </span>
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-700 sm:text-base">{result.diagnosisSummary}</p>
                <p className="mt-2.5 text-xs text-slate-500">
                  File: <span className="font-medium text-slate-700">{result.fileName}</span> · Filament:{" "}
                  <span className="font-medium text-slate-700">{result.filamentType}</span>
                  {quota !== null ? ` · Remaining AI quota today: ${quota}` : ""}
                </p>
              </div>
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-12">
            <div className="rounded-2xl border border-slate-200/80 bg-white/85 p-5 shadow-sm backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-orange-500/40 hover:shadow-md lg:col-span-7">
              <h3 className="font-semibold text-slate-900">Failure modes</h3>
              {result.failureModes.length === 0 ? (
                <p className="mt-2 text-sm text-slate-600">No failure modes found.</p>
              ) : (
                <ul className="mt-3 space-y-2.5">
                  {result.failureModes.map((m, i) => (
                    <li
                      key={`${m.mode}-${i}`}
                      className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 text-sm transition-colors hover:border-orange-300/70"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-900">{m.mode}</span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${
                            getTierColorTokens(m.severity, 50).badge
                          }`}
                        >
                          {m.severity}
                        </span>
                        {m.zZone ? (
                          <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-xs text-slate-600">
                            Z-zone: {m.zZone}
                          </span>
                        ) : null}
                      </div>
                      {m.description ? <p className="mt-1.5 text-slate-600">{m.description}</p> : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="lg:col-span-5">
              <ZHeightZoneVisualizer
                failureModes={result.failureModes}
                maxZHeightMm={telemetry?.maxZHeightMm}
              />
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white/85 p-5 shadow-sm backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-orange-500/40 hover:shadow-md">
            <h3 className="font-semibold text-slate-900">Current vs. recommended slicer fixes</h3>
            {result.slicerFixes.length === 0 ? (
              <p className="mt-2 text-sm text-slate-600">No slicer fixes suggested.</p>
            ) : (
              <table className="mt-3 w-full min-w-80 text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-2">Setting</th>
                    <th className="py-2 pr-2">Current</th>
                    <th className="py-2">Recommended</th>
                  </tr>
                </thead>
                <tbody>
                  {result.slicerFixes.map((f, i) => (
                    <tr key={`${f.setting}-${i}`} className="border-b border-slate-100 align-top">
                      <td className="py-2 pr-2 font-medium text-slate-900">{f.setting}</td>
                      <td className="py-2 pr-2 text-slate-600">{f.current}</td>
                      <td className="py-2 font-semibold text-emerald-700">{f.recommended}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <form
            onSubmit={handleFeedback}
            className="rounded-2xl border border-slate-200/80 bg-white/85 p-5 shadow-sm backdrop-blur-sm transition-all duration-200 hover:border-orange-500/40 hover:shadow-md"
          >
            <h3 className="font-semibold text-slate-900">Was this diagnosis accurate?</h3>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setWasAccurate(true)}
                className={`inline-flex items-center gap-1 rounded-lg border px-4 py-2 text-sm font-semibold ${
                  wasAccurate === true ? "border-emerald-600 bg-emerald-50 text-emerald-800" : "border-slate-300 bg-white"
                }`}
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Yes, accurate
              </button>
              <button
                type="button"
                onClick={() => setWasAccurate(false)}
                className={`inline-flex items-center gap-1 rounded-lg border px-4 py-2 text-sm font-semibold ${
                  wasAccurate === false ? "border-red-600 bg-red-50 text-red-800" : "border-slate-300 bg-white"
                }`}
              >
                <X className="h-4 w-4" aria-hidden="true" /> No, not accurate
              </button>
            </div>
            <label htmlFor="actualOutcome" className="mt-3 block text-sm font-semibold text-slate-900">
              What actually happened? (optional)
            </label>
            <input
              id="actualOutcome"
              value={actualOutcome}
              onChange={(e) => setActualOutcome(e.target.value)}
              placeholder="e.g. Print failed with warping on layer 12"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={wasAccurate === null || feedbackSaving}
              className="mt-3 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-50"
            >
              {feedbackSaving ? "Saving…" : "Send feedback"}
            </button>
            {feedbackMsg && <p className="mt-2 text-sm text-emerald-700">{feedbackMsg}</p>}
          </form>
        </section>
      )}
    </InnerPageShell>
  );
}

export default function InspectPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F7F8FA] text-zinc-900">
          <Navbar />
          <div className="mx-auto max-w-4xl px-4 py-10 text-sm text-zinc-600">
            Loading inspector…
          </div>
        </div>
      }
    >
      <InspectPageInner />
    </Suspense>
  );
}
