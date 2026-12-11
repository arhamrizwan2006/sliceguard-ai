"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, CheckCircle2, Loader2, Printer as PrinterIcon, Upload, X } from "lucide-react";
import { Navbar } from "@/components/Navbar";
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

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-zinc-900">
      <Navbar />
      <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-10">
        <h1 className="text-2xl font-bold sm:text-3xl">Inspect a print</h1>
        <p className="mt-1 text-sm text-zinc-600 sm:text-base">
          Upload G-code, check the telemetry in your browser, then send it for an AI audit.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-6">
          {printersLoaded && printers.length === 0 && (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-orange-200 bg-orange-50/80 p-4 text-sm text-orange-950 transition-all duration-200 hover:border-orange-400 hover:shadow-sm"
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
            className={`rounded-xl border-2 border-dashed bg-white p-6 text-center transition-all duration-200 hover:border-orange-500/60 hover:shadow-md ${
              dragOver ? "border-orange-500 bg-orange-50" : "border-zinc-300"
            }`}
          >
            <Upload className="mx-auto h-8 w-8 text-orange-600" aria-hidden="true" />
            <p className="mt-2 font-semibold">Drag &amp; drop a .gcode file here</p>
            <p className="text-sm text-zinc-500">or</p>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="mt-3 rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700"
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
            {fileName && <p className="mt-3 text-sm font-medium">File: {fileName}</p>}
          </section>

          {telemetry && (
            <section
              aria-label="Extracted telemetry"
              className="rounded-xl border border-zinc-200 bg-white p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-orange-500/40 hover:shadow-md"
            >
              <h2 className="font-semibold">Telemetry — read in your browser</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {pills.map(([label, value]) => (
                  <span
                    key={label}
                    className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs transition-colors duration-150 hover:border-orange-400 hover:bg-orange-50/70"
                  >
                    <span className="font-semibold text-zinc-500">{label}:</span> {value}
                  </span>
                ))}
              </div>
            </section>
          )}

          <section className="grid gap-4 rounded-xl border border-zinc-200 bg-white p-5 transition-all duration-200 hover:border-orange-500/40 hover:shadow-md sm:grid-cols-2">
            <div>
              <label htmlFor="filament" className="block text-sm font-semibold">
                Filament
              </label>
              <select
                id="filament"
                value={filament}
                onChange={(e) => setFilament(e.target.value as FilamentType)}
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2"
              >
                {FILAMENTS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="printer" className="block text-sm font-semibold">
                Printer (optional)
              </label>
              <select
                id="printer"
                value={printerId}
                onChange={(e) => setPrinterId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2"
              >
                <option value="">No printer selected</option>
                {printers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {p.nozzle_mm} mm nozzle
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-zinc-500">
                <Link href="/printers" className="text-orange-700 underline">
                  Manage printers
                </Link>
              </p>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-semibold">Failed-print photo (optional)</label>
              <div className="mt-1 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => photoRef.current?.click()}
                  className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold hover:bg-zinc-100"
                >
                  Choose photo
                </button>
                {photoDataUrl && (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={photoDataUrl} alt="Failed print preview" className="h-16 w-16 rounded-lg object-cover" />
                    <span className="text-sm text-zinc-600">{photoName} — compressed to max 1280 px, JPEG 0.8</span>
                    <button
                      type="button"
                      onClick={() => {
                        setPhotoDataUrl(null);
                        setPhotoName("");
                      }}
                      className="inline-flex items-center gap-1 text-sm text-red-700"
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
            <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !telemetry}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-orange-600 px-6 py-3 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-50 sm:w-auto"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {loading ? "Running AI audit…" : "Run AI audit"}
          </button>
          {!telemetry && <p className="text-sm text-zinc-500">Upload a .gcode file to enable the audit.</p>}
        </form>

        {result && (
          <section aria-label="Audit result" className="mt-8 space-y-4">
            <div className="rounded-xl border border-zinc-200 bg-white p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-orange-500/40 hover:shadow-md">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-bold">Audit result</h2>
                {riskBadge(result.riskLevel, result.riskScore)}
              </div>
              <p className="mt-3 text-sm leading-relaxed text-zinc-700 sm:text-base">{result.diagnosisSummary}</p>
              <p className="mt-2 text-xs text-zinc-500">
                File: {result.fileName} · Filament: {result.filamentType}
                {quota !== null ? ` · Remaining AI quota today: ${quota}` : ""}
              </p>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-white p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-orange-500/40 hover:shadow-md">
              <h3 className="font-semibold">Failure modes</h3>
              {result.failureModes.length === 0 ? (
                <p className="mt-2 text-sm text-zinc-600">No failure modes found.</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {result.failureModes.map((m, i) => (
                    <li key={`${m.mode}-${i}`} className="rounded-lg border border-zinc-200 p-3 text-sm">
                      <span className="font-semibold">{m.mode}</span>{" "}
                      <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-semibold">{m.severity}</span>
                      {m.zZone ? <span className="ml-2 text-xs text-zinc-500">Z-zone: {m.zZone}</span> : null}
                      {m.description ? <p className="mt-1 text-zinc-600">{m.description}</p> : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-orange-500/40 hover:shadow-md">
              <h3 className="font-semibold">Current vs. recommended slicer fixes</h3>
              {result.slicerFixes.length === 0 ? (
                <p className="mt-2 text-sm text-zinc-600">No slicer fixes suggested.</p>
              ) : (
                <table className="mt-3 w-full min-w-80 text-left text-sm">
                  <thead>
                    <tr className="border-b border-zinc-200 text-zinc-500">
                      <th className="py-2 pr-2">Setting</th>
                      <th className="py-2 pr-2">Current</th>
                      <th className="py-2">Recommended</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.slicerFixes.map((f, i) => (
                      <tr key={`${f.setting}-${i}`} className="border-b border-zinc-100 align-top">
                        <td className="py-2 pr-2 font-medium">{f.setting}</td>
                        <td className="py-2 pr-2">{f.current}</td>
                        <td className="py-2 font-semibold text-green-700">{f.recommended}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <form onSubmit={handleFeedback} className="rounded-xl border border-zinc-200 bg-white p-5 transition-all duration-200 hover:border-orange-500/40 hover:shadow-md">
              <h3 className="font-semibold">Was this diagnosis accurate?</h3>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setWasAccurate(true)}
                  className={`inline-flex items-center gap-1 rounded-lg border px-4 py-2 text-sm font-semibold ${
                    wasAccurate === true ? "border-green-600 bg-green-50 text-green-800" : "border-zinc-300"
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Yes, accurate
                </button>
                <button
                  type="button"
                  onClick={() => setWasAccurate(false)}
                  className={`inline-flex items-center gap-1 rounded-lg border px-4 py-2 text-sm font-semibold ${
                    wasAccurate === false ? "border-red-600 bg-red-50 text-red-800" : "border-zinc-300"
                  }`}
                >
                  <X className="h-4 w-4" aria-hidden="true" /> No, not accurate
                </button>
              </div>
              <label htmlFor="actualOutcome" className="mt-3 block text-sm font-semibold">
                What actually happened? (optional)
              </label>
              <input
                id="actualOutcome"
                value={actualOutcome}
                onChange={(e) => setActualOutcome(e.target.value)}
                placeholder="e.g. Print failed with warping on layer 12"
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={wasAccurate === null || feedbackSaving}
                className="mt-3 rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-700 disabled:opacity-50"
              >
                {feedbackSaving ? "Saving…" : "Send feedback"}
              </button>
              {feedbackMsg && <p className="mt-2 text-sm text-green-700">{feedbackMsg}</p>}
            </form>
          </section>
        )}
      </main>
    </div>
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
