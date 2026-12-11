"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Compass,
  Copy,
  Cpu,
  Layers,
  Loader2,
  Printer as PrinterIcon,
  ShieldAlert,
  Wrench,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { InnerPageShell, PageHeroHeader } from "@/components/InnerPageShell";
import {
  ADVISOR_ENV_TAGS,
  FILAMENT_TYPES,
  type FilamentType,
  type ProjectAdvisorOutput,
} from "@/lib/validators";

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

function parseFilamentParam(raw: string | null): FilamentType | null {
  if (!raw) return null;
  const upper = raw.trim().toUpperCase();
  return (FILAMENT_TYPES as readonly string[]).includes(upper)
    ? (upper as FilamentType)
    : null;
}

function fitStatusBadge(
  status: ProjectAdvisorOutput["recommendedPrinter"]["fitStatus"]
) {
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

function AdvisorPageInner() {
  const searchParams = useSearchParams();
  const printerFromUrl = searchParams.get("printerId");
  const filamentFromUrl = parseFilamentParam(searchParams.get("filament"));

  const [printers, setPrinters] = useState<Printer[]>([]);
  const [projectGoal, setProjectGoal] = useState("");
  const [envTags, setEnvTags] = useState<string[]>([]);
  const [dimX, setDimX] = useState("");
  const [dimY, setDimY] = useState("");
  const [dimZ, setDimZ] = useState("");
  const [selectedFilament, setSelectedFilament] = useState<string>(
    filamentFromUrl ?? ""
  );
  const [selectedPrinterId, setSelectedPrinterId] = useState<string>(
    printerFromUrl ?? ""
  );
  const [useOpenRouter, setUseOpenRouter] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ProjectAdvisorOutput | null>(null);
  const [modelVersion, setModelVersion] = useState<string | null>(null);
  const [quota, setQuota] = useState<number | null>(null);
  const [copiedPreset, setCopiedPreset] = useState(false);

  useEffect(() => {
    if (filamentFromUrl) setSelectedFilament(filamentFromUrl);
  }, [filamentFromUrl]);

  useEffect(() => {
    if (printerFromUrl) setSelectedPrinterId(printerFromUrl);
  }, [printerFromUrl]);

  useEffect(() => {
    fetch("/api/printers")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && Array.isArray(d.printers)) {
          setPrinters(d.printers as Printer[]);
        }
      })
      .catch(() => undefined);
  }, []);

  function toggleEnvTag(tag: string) {
    setEnvTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (projectGoal.trim().length < 3) {
      setError("Describe your project goal (at least 3 characters).");
      return;
    }

    setLoading(true);
    setError(null);
    setCopiedPreset(false);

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
          selectedFilament: selectedFilament || null,
          selectedPrinterId: selectedPrinterId || null,
          useOpenRouter,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.recommendation) {
        setError(
          data && typeof data.error === "string"
            ? data.error
            : "Project advisor failed. Please try again."
        );
        return;
      }
      setResult(data.recommendation as ProjectAdvisorOutput);
      setModelVersion(
        typeof data.modelVersion === "string" ? data.modelVersion : null
      );
      if (typeof data.remainingQuota === "number") {
        setQuota(data.remainingQuota);
      }
    } catch {
      setError("Network error calling project advisor.");
    } finally {
      setLoading(false);
    }
  }

  async function handleCopySlicerPreset() {
    if (!result) return;
    const p = result.recommendedSlicerProfile;
    const text = [
      `SliceGuard AI Slicer Baseline Preset (${result.recommendedFilament.primary})`,
      `Printer: ${result.recommendedPrinter.printerName}`,
      `Layer Height: ${p.layerHeightMm}`,
      `Wall Loops: ${p.wallLoops}`,
      `Infill: ${p.infillPct} (${p.infillPattern})`,
      `Nozzle Temp: ${p.nozzleTempC}`,
      `Bed Temp: ${p.bedTempC}`,
      `Cooling Fan: ${p.coolingFanPct}`,
      `Print Speed: ${p.speedMmS}`,
    ].join("\n");

    try {
      await navigator.clipboard.writeText(text);
      setCopiedPreset(true);
      setTimeout(() => setCopiedPreset(false), 2000);
    } catch {
      setError("Could not copy preset to clipboard.");
    }
  }

  const targetInspectPrinterId =
    result?.recommendedPrinter.printerId || selectedPrinterId || "";
  const validateHref = result
    ? `/inspect?filament=${encodeURIComponent(result.recommendedFilament.primary)}${
        targetInspectPrinterId
          ? `&printerId=${encodeURIComponent(targetInspectPrinterId)}`
          : ""
      }`
    : "/inspect";

  return (
    <InnerPageShell maxWidthClass="max-w-7xl">
      <PageHeroHeader
        badge="Pre-Slice Engineering Studio"
        badgeIcon={<Compass className="h-3.5 w-3.5" aria-hidden="true" />}
        title="Project & Filament DfAM Advisor"
        description="Get material selection, saved-printer fleet matching, CAD/DfAM rules, and baseline slicer profiles before you slice."
        rightSlot={
          <Link
            href="/inspect"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#FAFAFA] px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:border-[#EA580C]/50 hover:text-[#EA580C]"
          >
            3D G-Code Inspector
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        }
      />

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Left Column: Project & Constraints Form */}
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-xl border border-[#E2E8F0] bg-white p-5 lg:col-span-5"
        >
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Design Brief &amp; Constraints
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Describe load paths, environment, and part bounds to prevent material or printer mismatches early.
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
              placeholder="e.g. Outdoor security camera bracket bolted to masonry, holding 1.8 kg in direct summer sun"
              required
              className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm focus:border-[#EA580C] focus:outline-none"
            />
          </div>

          <div>
            <span className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Operating Environment Tags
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
            <span className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Part Bounding Box in mm (optional)
            </span>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              <input
                type="number"
                min="0"
                step="any"
                value={dimX}
                onChange={(e) => setDimX(e.target.value)}
                placeholder="X (mm)"
                aria-label="Part width X in mm"
                className="rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-sm tabular-nums focus:border-[#EA580C] focus:outline-none"
              />
              <input
                type="number"
                min="0"
                step="any"
                value={dimY}
                onChange={(e) => setDimY(e.target.value)}
                placeholder="Y (mm)"
                aria-label="Part depth Y in mm"
                className="rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-sm tabular-nums focus:border-[#EA580C] focus:outline-none"
              />
              <input
                type="number"
                min="0"
                step="any"
                value={dimZ}
                onChange={(e) => setDimZ(e.target.value)}
                placeholder="Z (mm)"
                aria-label="Part height Z in mm"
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
                Current Filament (check)
              </label>
              <select
                id="advisorFilament"
                value={selectedFilament}
                onChange={(e) => setSelectedFilament(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm focus:border-[#EA580C] focus:outline-none"
              >
                <option value="">Let AI recommend</option>
                {FILAMENT_TYPES.map((f) => (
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
                Target Printer
              </label>
              <select
                id="advisorPrinter"
                value={selectedPrinterId}
                onChange={(e) => setSelectedPrinterId(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm focus:border-[#EA580C] focus:outline-none"
              >
                <option value="">Auto-match across fleet</option>
                {printers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.build_x_mm}×{p.build_y_mm}×{p.build_z_mm})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600">
              <Cpu className="h-3.5 w-3.5 text-[#EA580C]" aria-hidden="true" />
              AI Reasoning Engine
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
                  Primary structured JSON model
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
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#EA580C] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#DC2626] disabled:opacity-50"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Compass className="h-4 w-4" aria-hidden="true" />
            )}
            {loading ? "Running DfAM analysis…" : "Run Project & Filament Advisor"}
          </button>
        </form>

        {/* Right Column: Recommendation Output */}
        <div className="space-y-4 lg:col-span-7">
          {!result ? (
            <div className="flex h-full min-h-96 flex-col items-center justify-center rounded-xl border border-dashed border-[#CBD5E1] bg-white p-8 text-center">
              <Compass className="h-9 w-9 text-slate-300" aria-hidden="true" />
              <h2 className="mt-3 text-base font-bold text-slate-900">
                Engineering Recommendations Ready When You Are
              </h2>
              <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500">
                Submit your project brief on the left to evaluate polymer suitability, match your saved printer fleet, copy an initial slicer preset, and review 4-category CAD/DfAM print orientation rules.
              </p>
            </div>
          ) : (
            <>
              {/* Recommended Filament & Printer Fleet Match */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                      <Layers className="h-3.5 w-3.5 text-[#EA580C]" aria-hidden="true" />
                      Recommended Filament
                    </span>
                    <span className="rounded-md bg-[#EA580C] px-2.5 py-0.5 text-xs font-bold text-white">
                      {result.recommendedFilament.primary}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-slate-500">
                    Runner-up:{" "}
                    <strong className="text-slate-800">
                      {result.recommendedFilament.runnerUp}
                    </strong>
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-slate-700">
                    {result.recommendedFilament.reasoning}
                  </p>
                </div>

                <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                      <PrinterIcon className="h-3.5 w-3.5 text-[#EA580C]" aria-hidden="true" />
                      Saved Printer Fleet Match
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase ${fitStatusBadge(
                        result.recommendedPrinter.fitStatus
                      )}`}
                    >
                      {result.recommendedPrinter.fitStatus}
                    </span>
                  </div>
                  <p className="mt-2 text-sm font-bold text-slate-900">
                    {result.recommendedPrinter.printerName}
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                    {result.recommendedPrinter.reasoning}
                  </p>
                </div>
              </div>

              {result.recommendedFilament.mismatchWarning && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-xs font-medium text-red-900"
                >
                  <ShieldAlert
                    className="mt-0.5 h-4 w-4 shrink-0 text-red-600"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-bold">Filament Mismatch Alert</p>
                    <p className="mt-0.5 leading-relaxed">
                      {result.recommendedFilament.mismatchWarning}
                    </p>
                  </div>
                </div>
              )}

              {/* Slicer Baseline Target with Copy Button */}
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Slicer Baseline Target ({result.recommendedFilament.primary})
                    </h3>
                    {modelVersion && (
                      <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                        Engine: {modelVersion}
                        {quota !== null ? ` · Quota left today: ${quota}` : ""}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopySlicerPreset()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#FAFAFA] px-3 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:border-[#EA580C]/50 hover:text-[#EA580C]"
                  >
                    {copiedPreset ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                        Copied preset!
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        Copy Slicer Preset
                      </>
                    )}
                  </button>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {[
                    ["Layer Height", result.recommendedSlicerProfile.layerHeightMm],
                    ["Wall Loops", result.recommendedSlicerProfile.wallLoops],
                    ["Infill Density", result.recommendedSlicerProfile.infillPct],
                    ["Infill Pattern", result.recommendedSlicerProfile.infillPattern],
                    ["Nozzle Temp", result.recommendedSlicerProfile.nozzleTempC],
                    ["Bed Temp", result.recommendedSlicerProfile.bedTempC],
                    ["Cooling Fan", result.recommendedSlicerProfile.coolingFanPct],
                    ["Print Speed", result.recommendedSlicerProfile.speedMmS],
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

              {/* 4-Category CAD / DfAM Engineering Cards */}
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
                <div className="flex items-center gap-2">
                  <Wrench className="h-4 w-4 text-[#EA580C]" aria-hidden="true" />
                  <h3 className="text-sm font-bold text-slate-900">
                    CAD &amp; DfAM Engineering Rules
                  </h3>
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {result.designRecommendations.map((rec, i) => (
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

                <div className="mt-4 flex justify-end border-t border-[#E2E8F0] pt-4">
                  <Link
                    href={validateHref}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#EA580C] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#DC2626] sm:text-sm"
                  >
                    Validate Sliced G-Code in Inspect
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </InnerPageShell>
  );
}

export default function AdvisorPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FAFAFA] text-slate-900">
          <Navbar />
          <div className="mx-auto max-w-7xl px-4 py-10 text-sm text-slate-600">
            Loading DfAM Advisor…
          </div>
        </div>
      }
    >
      <AdvisorPageInner />
    </Suspense>
  );
}
