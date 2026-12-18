"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Compass,
  Flame,
  Gauge,
  History,
  Printer,
  Search,
  ShieldAlert,
  ShieldCheck,
  Thermometer,
  Trash2,
  Wind,
  X,
  Zap,
} from "lucide-react";
import { InnerPageShell, PageHeroHeader } from "@/components/InnerPageShell";
import { RiskGaugeSvg } from "@/components/AuditVisuals";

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

type TelemetrySummary = {
  slicerHeader: string | null;
  lineCount: number;
  maxZHeightMm: number;
  estimatedLayerCount: number;
  hotendTempsC: number[];
  bedTempsC: number[];
  maxPrintSpeedMmMin: number;
  maxTravelSpeedMmMin: number;
  fanSpeedsPct: number[];
  retractionCount: number;
  hasAutoBedLeveling: boolean;
};

type FeedbackRecord = {
  id: string;
  wasAccurate: boolean;
  actualOutcome: string | null;
  createdAt: string;
};

type AnalysisRecord = {
  id: string;
  fileName: string;
  filamentType: string;
  printerName: string | null;
  riskScore: number;
  riskLevel: string;
  diagnosisSummary: string;
  telemetry: TelemetrySummary | null;
  failureModes: FailureMode[];
  slicerFixes: SlicerFix[];
  feedback: FeedbackRecord | null;
  createdAt: string | null;
};

type SummaryStats = {
  totalAudits: number;
  flaggedCount: number;
  lowReadyCount: number;
  avgRiskScore: number;
};

function asRecord(v: unknown): Record<string, unknown> {
  return typeof v === "object" && v !== null
    ? (v as Record<string, unknown>)
    : {};
}

function asNumArray(v: unknown): number[] {
  return Array.isArray(v)
    ? v.filter((n): n is number => typeof n === "number" && Number.isFinite(n))
    : [];
}

function normalizeTelemetry(raw: unknown): TelemetrySummary | null {
  if (typeof raw !== "object" || raw === null) return null;
  const t = asRecord(raw);
  return {
    slicerHeader: typeof t.slicerHeader === "string" ? t.slicerHeader : null,
    lineCount: typeof t.lineCount === "number" ? t.lineCount : 0,
    maxZHeightMm: typeof t.maxZHeightMm === "number" ? t.maxZHeightMm : 0,
    estimatedLayerCount:
      typeof t.estimatedLayerCount === "number" ? t.estimatedLayerCount : 0,
    hotendTempsC: asNumArray(t.hotendTempsC),
    bedTempsC: asNumArray(t.bedTempsC),
    maxPrintSpeedMmMin:
      typeof t.maxPrintSpeedMmMin === "number" ? t.maxPrintSpeedMmMin : 0,
    maxTravelSpeedMmMin:
      typeof t.maxTravelSpeedMmMin === "number" ? t.maxTravelSpeedMmMin : 0,
    fanSpeedsPct: asNumArray(t.fanSpeedsPct),
    retractionCount: typeof t.retractionCount === "number" ? t.retractionCount : 0,
    hasAutoBedLeveling: Boolean(t.hasAutoBedLeveling),
  };
}

function normalize(raw: unknown): AnalysisRecord {
  const o = asRecord(raw);
  const modes = Array.isArray(o.failureModes)
    ? o.failureModes
    : Array.isArray(o.failure_modes)
      ? o.failure_modes
      : [];
  const fixes = Array.isArray(o.slicerFixes)
    ? o.slicerFixes
    : Array.isArray(o.slicer_fixes)
      ? o.slicer_fixes
      : [];
  const fbRaw = o.feedback ? asRecord(o.feedback) : null;

  return {
    id: typeof o.id === "string" ? o.id : "",
    fileName:
      typeof o.fileName === "string"
        ? o.fileName
        : typeof o.file_name === "string"
          ? o.file_name
          : "unknown.gcode",
    filamentType:
      typeof o.filamentType === "string"
        ? o.filamentType
        : typeof o.filament_type === "string"
          ? o.filament_type
          : "",
    printerName: typeof o.printerName === "string" ? o.printerName : null,
    riskScore:
      typeof o.riskScore === "number"
        ? o.riskScore
        : typeof o.risk_score === "number"
          ? o.risk_score
          : 0,
    riskLevel:
      typeof o.riskLevel === "string"
        ? o.riskLevel
        : typeof o.risk_level === "string"
          ? o.risk_level
          : "unknown",
    diagnosisSummary:
      typeof o.diagnosisSummary === "string"
        ? o.diagnosisSummary
        : typeof o.diagnosis_summary === "string"
          ? o.diagnosis_summary
          : typeof o.summary === "string"
            ? o.summary
            : "",
    telemetry: normalizeTelemetry(o.telemetry ?? o.parsed_telemetry),
    failureModes: modes.map((m) => {
      const r = asRecord(m);
      return {
        mode:
          typeof r.mode === "string"
            ? r.mode
            : typeof r.name === "string"
              ? r.name
              : "Unknown",
        severity: typeof r.severity === "string" ? r.severity : "medium",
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
    slicerFixes: fixes.map((f) => {
      const r = asRecord(f);
      return {
        setting:
          typeof r.setting === "string"
            ? r.setting
            : typeof r.parameter === "string"
              ? r.parameter
              : typeof r.name === "string"
                ? r.name
                : "Setting",
        current:
          typeof r.current === "string"
            ? r.current
            : typeof r.currentValue === "string"
              ? r.currentValue
              : "—",
        recommended:
          typeof r.recommended === "string"
            ? r.recommended
            : typeof r.recommendedValue === "string"
              ? r.recommendedValue
              : "—",
        reason: typeof r.reason === "string" ? r.reason : null,
      };
    }),
    feedback:
      fbRaw && typeof fbRaw.wasAccurate === "boolean"
        ? {
            id: typeof fbRaw.id === "string" ? fbRaw.id : "",
            wasAccurate: fbRaw.wasAccurate,
            actualOutcome:
              typeof fbRaw.actualOutcome === "string" ? fbRaw.actualOutcome : null,
            createdAt:
              typeof fbRaw.createdAt === "string" ? fbRaw.createdAt : "",
          }
        : null,
    createdAt:
      typeof o.createdAt === "string"
        ? o.createdAt
        : typeof o.created_at === "string"
          ? o.created_at
          : null,
  };
}

function shortenSlicer(header: string | null | undefined): string | null {
  if (!header) return null;
  const lower = header.toLowerCase();
  if (lower.includes("orcaslicer")) return "OrcaSlicer";
  if (lower.includes("prusaslicer")) return "PrusaSlicer";
  if (lower.includes("bambu")) return "Bambu Studio";
  if (lower.includes("cura")) return "Cura";
  if (lower.includes("simplify3d")) return "Simplify3D";
  return header.replace(/^;\s*/, "").slice(0, 28);
}

function getRiskStyles(level: string) {
  switch (level.toLowerCase()) {
    case "critical":
      return {
        accentBorder: "border-l-4 border-l-red-600",
        badge: "bg-red-100 text-red-800 border-red-200",
        label: "Critical",
      };
    case "high":
      return {
        accentBorder: "border-l-4 border-l-orange-600",
        badge: "bg-orange-100 text-orange-800 border-orange-200",
        label: "High",
      };
    case "medium":
      return {
        accentBorder: "border-l-4 border-l-amber-500",
        badge: "bg-amber-100 text-amber-800 border-amber-200",
        label: "Medium",
      };
    default:
      return {
        accentBorder: "border-l-4 border-l-emerald-600",
        badge: "bg-emerald-100 text-emerald-800 border-emerald-200",
        label: "Low",
      };
  }
}

const FILTER_PILLS = [
  { value: "", label: "All" },
  { value: "critical", label: "Critical" },
  { value: "high", label: "High" },
  { value: "medium", label: "Medium" },
  { value: "low", label: "Low" },
] as const;

const HOVER_CARD_CLASS =
  "rounded-xl border border-[#E2E8F0] bg-white transition-colors duration-150 hover:border-[#EA580C]/40";

export default function HistoryPage() {
  const router = useRouter();
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const sessionUserId = session?.user?.id ?? null;

  const [items, setItems] = useState<AnalysisRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [riskLevel, setRiskLevel] = useState("");
  const [sort, setSort] = useState<"newest" | "risk_desc">("newest");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<AnalysisRecord | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [summaryStats, setSummaryStats] = useState<SummaryStats | null>(null);

  const loadSummary = useCallback(async () => {
    try {
      const res = await fetch("/api/stats");
      if (!res.ok) return;
      const data = await res.json().catch(() => null);
      if (!data) return;
      const dist = Array.isArray(data.riskDistribution)
        ? (data.riskDistribution as Array<{ level: string; count: number }>)
        : [];
      const countFor = (lvl: string) =>
        dist.find((d) => d.level === lvl)?.count ?? 0;
      setSummaryStats({
        totalAudits:
          typeof data.totalAnalyses === "number" ? data.totalAnalyses : 0,
        flaggedCount: countFor("critical") + countFor("high"),
        lowReadyCount: countFor("low"),
        avgRiskScore:
          typeof data.avgRiskScore === "number" ? data.avgRiskScore : 0,
      });
    } catch {
      // Non-critical summary strip failure should not block list loading.
    }
  }, []);

  const load = useCallback(
    async (p: number, q: string, risk: string, sortOrder: string) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          page: String(p),
          limit: "10",
          sort: sortOrder,
        });
        if (q) params.set("search", q);
        if (risk) params.set("riskLevel", risk);
        const res = await fetch(`/api/analyses?${params.toString()}`);
        const data = await res.json().catch(() => null);
        if (!res.ok)
          throw new Error(
            data?.error ? String(data.error) : "Could not load history."
          );
        setItems(Array.isArray(data?.items) ? data.items.map(normalize) : []);
        setTotal(typeof data?.total === "number" ? data.total : 0);
        setPage(typeof data?.page === "number" ? data.page : p);
        setTotalPages(
          typeof data?.totalPages === "number" ? data.totalPages : 1
        );
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not load history.");
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (sessionPending) return;
    if (!sessionUserId) {
      setLoading(false);
      router.replace("/auth");
      return;
    }
    void loadSummary();
  }, [sessionPending, sessionUserId, router, loadSummary]);

  useEffect(() => {
    if (sessionPending || !sessionUserId) return;
    void load(page, search, riskLevel, sort);
  }, [sessionPending, sessionUserId, page, search, riskLevel, sort, load]);

  async function handleDelete(id: string) {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/analyses/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(
          data?.error ? String(data.error) : "Could not delete this analysis."
        );
      }
      setSelected(null);
      await Promise.all([load(page, search, riskLevel, sort), loadSummary()]);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not delete this analysis."
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <InnerPageShell maxWidthClass="max-w-5xl">
      <PageHeroHeader
        badge="Saved pre-flight ledger"
        badgeIcon={<History className="h-3.5 w-3.5" aria-hidden="true" />}
        title="Inspection history"
        description={
          loading
            ? "Loading saved pre-flight inspections, severity filters, and telemetry…"
            : `${total} matching inspection${total === 1 ? "" : "s"}. Filter by severity, sort by risk, and inspect saved telemetry.`
        }
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/inspect?copilot=open"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#FAFAFA] px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:border-[#EA580C]/50 hover:text-[#EA580C]"
            >
              <Compass className="h-3.5 w-3.5 text-[#EA580C]" aria-hidden="true" />
              AI Copilot
            </Link>
            <Link
              href="/inspect"
              className="inline-flex items-center gap-2 rounded-lg bg-[#EA580C] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#DC2626] sm:text-sm"
            >
              New inspection
            </Link>
          </div>
        }
      />

      {/* Summary Strip */}
      <section
        aria-label="Audit summary"
        className="animate-fade-slide-up anim-delay-100 mt-6 grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-4"
      >
        {loading && summaryStats === null ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className={`${HOVER_CARD_CLASS} p-4`}>
              <div className="h-3.5 w-24 animate-pulse rounded bg-slate-200" />
              <div className="mt-2.5 h-7 w-16 animate-pulse rounded bg-slate-200" />
            </div>
          ))
        ) : (
          <>
            <div className={`${HOVER_CARD_CLASS} p-4`}>
              <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
                <span>Total Audits</span>
                <Activity className="h-4 w-4 text-orange-600" aria-hidden="true" />
              </div>
              <p className="mt-1.5 text-2xl font-bold tabular-nums text-zinc-900">
                {summaryStats?.totalAudits ?? total}
              </p>
            </div>

            <div className={`${HOVER_CARD_CLASS} p-4`}>
              <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
                <span>Critical / High Flagged</span>
                <ShieldAlert className="h-4 w-4 text-red-600" aria-hidden="true" />
              </div>
              <p className="mt-1.5 text-2xl font-bold tabular-nums text-red-700">
                {summaryStats?.flaggedCount ?? 0}
              </p>
            </div>

            <div className={`${HOVER_CARD_CLASS} p-4`}>
              <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
                <span>Low-Risk Ready</span>
                <ShieldCheck
                  className="h-4 w-4 text-emerald-600"
                  aria-hidden="true"
                />
              </div>
              <p className="mt-1.5 text-2xl font-bold tabular-nums text-emerald-700">
                {summaryStats?.lowReadyCount ?? 0}
              </p>
            </div>

            <div className={`${HOVER_CARD_CLASS} p-4`}>
              <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
                <span>Average Risk Score</span>
                <Gauge className="h-4 w-4 text-orange-600" aria-hidden="true" />
              </div>
              <p className="mt-1.5 text-2xl font-bold tabular-nums text-zinc-900">
                {(summaryStats?.totalAudits ?? total) > 0 && summaryStats ? (
                  <>
                    {summaryStats.avgRiskScore}
                    <span className="text-xs font-normal text-zinc-400"> / 100</span>
                  </>
                ) : (
                  "—"
                )}
              </p>
            </div>
          </>
        )}
      </section>

        {/* Search, Quick-Filter Pills & Sort */}
        <section className="mt-5 rounded-xl border border-[#E2E8F0] bg-white p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setPage(1);
              setSearch(searchInput.trim());
            }}
            className="flex flex-col gap-3 sm:flex-row"
          >
            <div className="relative min-w-0 flex-1">
              <Search
                className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
                aria-hidden="true"
              />
              <input
                id="history-search"
                name="search"
                autoComplete="off"
                aria-label="Search inspections"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by file name, filament, or diagnosis…"
                className="w-full rounded-lg border border-zinc-300 py-2 pl-9 pr-3 text-sm focus:border-orange-500 focus:outline-none"
              />
            </div>
            <select
              id="history-sort"
              name="sort"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value as "newest" | "risk_desc");
                setPage(1);
              }}
              aria-label="Sort inspections"
              className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm font-medium text-zinc-700 focus:border-orange-500 focus:outline-none"
            >
              <option value="newest">Sort: Newest</option>
              <option value="risk_desc">Sort: Highest Risk</option>
            </select>
            <button
              type="submit"
              className="rounded-lg bg-[#EA580C] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#DC2626]"
            >
              Search
            </button>
          </form>

          <div
            className="mt-3 flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-3"
            role="group"
            aria-label="Quick risk level filters"
          >
            {FILTER_PILLS.map((pill) => {
              const active = riskLevel === pill.value;
              return (
                <button
                  key={pill.label}
                  type="button"
                  onClick={() => {
                    setRiskLevel(pill.value);
                    setPage(1);
                  }}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition-all duration-150 ${
                    active
                      ? "border-orange-600 bg-orange-600 text-white shadow-sm"
                      : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-orange-400 hover:bg-orange-50 hover:text-orange-800"
                  }`}
                >
                  {pill.label}
                </button>
              );
            })}
          </div>
        </section>

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            {error}
          </div>
        )}

        {loading ? (
          <div className="mt-4 space-y-3" aria-label="Loading inspection history">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="h-36 animate-pulse rounded-xl border border-[#E2E8F0] bg-white p-5"
              >
                <div className="flex items-center justify-between">
                  <div className="h-4 w-48 rounded bg-slate-200" />
                  <div className="h-7 w-24 rounded-full bg-slate-200" />
                </div>
                <div className="mt-3 flex gap-2">
                  <div className="h-5 w-24 rounded bg-slate-100" />
                  <div className="h-5 w-24 rounded bg-slate-100" />
                  <div className="h-5 w-28 rounded bg-slate-100" />
                </div>
                <div className="mt-3 h-3 w-3/4 rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="mt-4 rounded-xl border border-zinc-200 bg-white p-8 text-center">
            <History
              className="mx-auto mb-2 h-8 w-8 text-zinc-300"
              aria-hidden="true"
            />
            <p className="font-semibold text-zinc-900">No inspections found</p>
            <p className="mt-1 text-sm text-zinc-600">
              Try clearing your filter pills, or run a new pre-flight audit.
            </p>
          </div>
        ) : (
          <ul className="mt-4 space-y-3">
            {items.map((a) => {
              const style = getRiskStyles(a.riskLevel);
              const slicer = shortenSlicer(a.telemetry?.slicerHeader);
              const hotendLabel = a.telemetry?.hotendTempsC.length
                ? `${a.telemetry.hotendTempsC.join("/")} °C`
                : "—";
              const bedLabel = a.telemetry?.bedTempsC.length
                ? `${a.telemetry.bedTempsC.join("/")} °C`
                : "—";
              const speedMmMin = a.telemetry?.maxPrintSpeedMmMin ?? 0;
              const speedLabel =
                speedMmMin > 0
                  ? `${speedMmMin} mm/min (${Math.round(speedMmMin / 60)} mm/s)`
                  : "—";
              const fanLabel = a.telemetry?.fanSpeedsPct.length
                ? `${a.telemetry.fanSpeedsPct.join("/")}%`
                : "—";

              return (
                <li
                  key={a.id}
                  className={`${HOVER_CARD_CLASS} ${style.accentBorder} p-4 sm:p-5`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelected(a)}
                          className="truncate text-left text-base font-bold text-zinc-900 hover:text-orange-700"
                        >
                          {a.fileName}
                        </button>
                        <span className="rounded-md border border-zinc-200 bg-zinc-100 px-2 py-0.5 text-xs font-semibold text-zinc-700">
                          {a.filamentType}
                        </span>
                        {slicer && (
                          <span className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-xs font-medium text-zinc-600">
                            {slicer}
                          </span>
                        )}
                        {a.printerName && (
                          <span className="inline-flex items-center gap-1 rounded-md border border-orange-200 bg-orange-50 px-2 py-0.5 text-xs font-medium text-orange-800">
                            <Printer className="h-3 w-3" aria-hidden="true" />
                            {a.printerName}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-zinc-500">
                        {a.createdAt
                          ? new Date(a.createdAt).toLocaleString()
                          : "Saved audit"}
                        {a.feedback ? (
                          <span className="ml-2 inline-flex items-center gap-1 font-medium text-zinc-700">
                            ·{" "}
                            {a.feedback.wasAccurate ? (
                              <span className="text-emerald-700">
                                Verified accurate
                              </span>
                            ) : (
                              <span className="text-red-700">
                                Marked inaccurate
                              </span>
                            )}
                          </span>
                        ) : null}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2.5">
                      <RiskGaugeSvg
                        score={a.riskScore}
                        level={a.riskLevel}
                        size={44}
                        strokeWidth={5}
                        animateOnMount={false}
                      />
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${style.badge}`}
                      >
                        <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                        {style.label}
                      </span>
                    </div>
                  </div>

                  {a.telemetry && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 text-xs text-zinc-700">
                        <Thermometer
                          className="h-3 w-3 text-red-500"
                          aria-hidden="true"
                        />
                        Hotend: <strong>{hotendLabel}</strong>
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 text-xs text-zinc-700">
                        <Thermometer
                          className="h-3 w-3 text-orange-500"
                          aria-hidden="true"
                        />
                        Bed: <strong>{bedLabel}</strong>
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 text-xs text-zinc-700">
                        <Zap
                          className="h-3 w-3 text-amber-500"
                          aria-hidden="true"
                        />
                        Speed: <strong>{speedLabel}</strong>
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 text-xs text-zinc-700">
                        <Wind
                          className="h-3 w-3 text-sky-500"
                          aria-hidden="true"
                        />
                        Fan: <strong>{fanLabel}</strong>
                      </span>
                    </div>
                  )}

                  {a.diagnosisSummary ? (
                    <p className="mt-3 line-clamp-2 text-sm text-zinc-600">
                      {a.diagnosisSummary}
                    </p>
                  ) : null}

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-3">
                    <span className="text-xs text-zinc-500">
                      {a.failureModes.length} failure mode
                      {a.failureModes.length === 1 ? "" : "s"} ·{" "}
                      {a.slicerFixes.length} slicer fix
                      {a.slicerFixes.length === 1 ? "" : "es"}
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setSelected(a)}
                        className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 transition-colors hover:border-orange-400 hover:bg-orange-50 hover:text-orange-800"
                      >
                        View details
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(a.id)}
                        disabled={deletingId === a.id}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50 disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        {deletingId === a.id ? "Deleting…" : "Delete"}
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <div className="mt-6 flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold transition-colors hover:border-orange-400 hover:bg-orange-50 disabled:opacity-50"
          >
            Previous
          </button>
          <span className="text-sm text-zinc-600">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages || loading}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold transition-colors hover:border-orange-400 hover:bg-orange-50 disabled:opacity-50"
          >
            Next
          </button>
        </div>

      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Details for ${selected.fileName}`}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-6"
        >
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-t-xl bg-white p-5 shadow-xl sm:rounded-xl sm:p-6">
            <div className="flex items-start justify-between gap-3 border-b border-zinc-200 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-bold text-zinc-900">
                    {selected.fileName}
                  </h2>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                      getRiskStyles(selected.riskLevel).badge
                    }`}
                  >
                    Risk {selected.riskScore} / 100 ·{" "}
                    {getRiskStyles(selected.riskLevel).label}
                  </span>
                </div>
                <p className="mt-1 text-xs text-zinc-500">
                  Filament: <strong>{selected.filamentType}</strong>
                  {selected.printerName
                    ? ` · Printer: ${selected.printerName}`
                    : ""}
                  {selected.createdAt
                    ? ` · ${new Date(selected.createdAt).toLocaleString()}`
                    : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close details"
                className="rounded-lg border border-zinc-200 p-2 text-zinc-600 hover:bg-zinc-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <section className="mt-4">
              <h3 className="text-sm font-bold uppercase tracking-wide text-zinc-500">
                Diagnosis Summary
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-700">
                {selected.diagnosisSummary || "No summary."}
              </p>
            </section>

            {selected.telemetry && (
              <section className="mt-5">
                <h3 className="text-sm font-bold uppercase tracking-wide text-zinc-500">
                  Telemetry Summary
                </h3>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {[
                    [
                      "Hotend",
                      selected.telemetry.hotendTempsC.length
                        ? `${selected.telemetry.hotendTempsC.join(", ")} °C`
                        : "—",
                    ],
                    [
                      "Bed",
                      selected.telemetry.bedTempsC.length
                        ? `${selected.telemetry.bedTempsC.join(", ")} °C`
                        : "—",
                    ],
                    [
                      "Print speed",
                      selected.telemetry.maxPrintSpeedMmMin > 0
                        ? `${selected.telemetry.maxPrintSpeedMmMin} mm/min (${Math.round(
                            selected.telemetry.maxPrintSpeedMmMin / 60
                          )} mm/s)`
                        : "—",
                    ],
                    [
                      "Travel speed",
                      selected.telemetry.maxTravelSpeedMmMin > 0
                        ? `${selected.telemetry.maxTravelSpeedMmMin} mm/min (${Math.round(
                            selected.telemetry.maxTravelSpeedMmMin / 60
                          )} mm/s)`
                        : "—",
                    ],
                    [
                      "Fan",
                      selected.telemetry.fanSpeedsPct.length
                        ? `${selected.telemetry.fanSpeedsPct.join(", ")}%`
                        : "—",
                    ],
                    [
                      "Height / Layers",
                      `${selected.telemetry.maxZHeightMm} mm · ${selected.telemetry.estimatedLayerCount} layers`,
                    ],
                    [
                      "Retractions",
                      String(selected.telemetry.retractionCount),
                    ],
                    [
                      "Auto Bed Leveling",
                      selected.telemetry.hasAutoBedLeveling ? "Yes (G29)" : "No",
                    ],
                    [
                      "Slicer",
                      shortenSlicer(selected.telemetry.slicerHeader) ?? "Unknown",
                    ],
                  ].map(([k, v]) => (
                    <div
                      key={k}
                      className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs"
                    >
                      <span className="block font-medium text-zinc-500">{k}</span>
                      <span className="mt-0.5 block font-semibold text-zinc-900">
                        {v}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <section className="mt-5">
              <h3 className="text-sm font-bold uppercase tracking-wide text-zinc-500">
                Failure Modes
              </h3>
              {selected.failureModes.length === 0 ? (
                <p className="mt-1.5 text-sm text-zinc-600">None recorded.</p>
              ) : (
                <ul className="mt-2 space-y-2 text-sm">
                  {selected.failureModes.map((m, i) => (
                    <li
                      key={`${m.mode}-${i}`}
                      className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-3"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-zinc-900">
                          {m.mode}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${
                            getRiskStyles(m.severity).badge
                          }`}
                        >
                          {m.severity}
                        </span>
                        {m.zZone ? (
                          <span className="rounded-full border border-zinc-200 bg-white px-2 py-0.5 text-xs text-zinc-600">
                            Z-zone: {m.zZone}
                          </span>
                        ) : null}
                      </div>
                      {m.description ? (
                        <p className="mt-1 text-xs text-zinc-600">
                          {m.description}
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="mt-5">
              <h3 className="text-sm font-bold uppercase tracking-wide text-zinc-500">
                Current vs. Recommended Slicer Fixes
              </h3>
              {selected.slicerFixes.length === 0 ? (
                <p className="mt-1.5 text-sm text-zinc-600">None recorded.</p>
              ) : (
                <div className="mt-2 overflow-x-auto rounded-lg border border-zinc-200">
                  <table className="w-full min-w-96 text-left text-xs sm:text-sm">
                    <thead className="bg-zinc-50 text-zinc-600">
                      <tr className="border-b border-zinc-200">
                        <th className="px-3 py-2 font-semibold">Setting</th>
                        <th className="px-3 py-2 font-semibold">Current</th>
                        <th className="px-3 py-2 font-semibold">Recommended</th>
                        <th className="px-3 py-2 font-semibold">Reason</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selected.slicerFixes.map((f, i) => (
                        <tr
                          key={`${f.setting}-${i}`}
                          className="border-b border-zinc-100 align-top last:border-b-0"
                        >
                          <td className="px-3 py-2 font-semibold text-zinc-900">
                            {f.setting}
                          </td>
                          <td className="px-3 py-2 text-zinc-600">
                            {f.current}
                          </td>
                          <td className="px-3 py-2 font-semibold text-emerald-700">
                            {f.recommended}
                          </td>
                          <td className="px-3 py-2 text-zinc-600">
                            {f.reason ?? "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="mt-5 rounded-lg border border-zinc-200 bg-zinc-50 p-3.5">
              <h3 className="text-xs font-bold uppercase tracking-wide text-zinc-500">
                Feedback Status
              </h3>
              {selected.feedback ? (
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm">
                  <CheckCircle2
                    className={`h-4 w-4 ${
                      selected.feedback.wasAccurate
                        ? "text-emerald-600"
                        : "text-red-600"
                    }`}
                    aria-hidden="true"
                  />
                  <span className="font-semibold text-zinc-900">
                    {selected.feedback.wasAccurate
                      ? "Marked as accurate"
                      : "Marked as inaccurate"}
                  </span>
                  {selected.feedback.actualOutcome ? (
                    <span className="text-zinc-600">
                      — {selected.feedback.actualOutcome}
                    </span>
                  ) : null}
                </div>
              ) : (
                <p className="mt-1 text-xs text-zinc-600">
                  No user feedback submitted for this inspection yet.
                </p>
              )}
            </section>

            <div className="mt-5 flex items-center justify-between gap-3 border-t border-zinc-200 pt-4">
              <button
                type="button"
                onClick={() => void handleDelete(selected.id)}
                disabled={deletingId === selected.id}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                {deletingId === selected.id
                  ? "Deleting…"
                  : "Delete this analysis"}
              </button>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-100"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </InnerPageShell>
  );
}
