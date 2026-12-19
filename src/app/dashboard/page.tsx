"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Compass,
  Flame,
  Gauge,
  PieChart as PieChartIcon,
  Search,
} from "lucide-react";
import { InnerPageShell, PageHeroHeader } from "@/components/InnerPageShell";

type Stats = {
  totalAnalyses: number;
  avgRiskScore: number;
  dailyQuotaUsed: number;
  dailyQuotaLimit: number;
  riskDistribution: Array<{ level: string; count: number }>;
  topFailureModes: Array<{ mode: string; count: number }>;
  feedbackAccuracyPct: number | null;
  totalFeedbackCount: number;
};

const GRID_STROKE = "rgba(148,163,184,0.10)";

const RISK_COLOR_MAP: Record<string, string> = {
  low: "#34D399",
  medium: "#FBBF24",
  high: "#F97316",
  critical: "#F87171",
};

function getRiskColor(level: string, index: number): string {
  const normalized = level.toLowerCase();
  if (RISK_COLOR_MAP[normalized]) return RISK_COLOR_MAP[normalized];
  const fallback = ["#34D399", "#FBBF24", "#F97316", "#F87171", "#FB7185"];
  return fallback[index % fallback.length];
}

function formatTierLabel(level: string): string {
  return level.charAt(0).toUpperCase() + level.slice(1).toLowerCase();
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number;
    payload?: { level?: string; mode?: string; count?: number };
  }>;
  label?: string;
}

function DashboardTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0];
  const rawTitle =
    item.payload?.mode ?? item.payload?.level ?? label ?? item.name ?? "";
  const title = item.payload?.level ? formatTierLabel(rawTitle) : rawTitle;
  const count = item.value ?? item.payload?.count ?? 0;

  return (
    <div className="glass-card max-w-64 rounded-xl px-3 py-2 text-xs tabular-nums shadow-lg">
      <p className="font-semibold text-ink-primary">{title}</p>
      <p className="mt-0.5 text-slate-300">
        Count: <span className="font-bold text-ink-primary">{count}</span>
      </p>
    </div>
  );
}

interface WrappedYAxisTickProps {
  x?: number;
  y?: number;
  payload?: { value?: string };
}

function WrappedYAxisTick({ x = 0, y = 0, payload }: WrappedYAxisTickProps) {
  const text = String(payload?.value ?? "");
  const maxCharsPerLine = 26;
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxCharsPerLine) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);

  const clampedLines =
    lines.length > 2
      ? [lines[0], `${lines.slice(1).join(" ").slice(0, maxCharsPerLine - 1)}…`]
      : lines;

  const startDy = clampedLines.length > 1 ? -4 : 4;

  return (
    <g transform={`translate(${x},${y})`}>
      <title>{text}</title>
      <text
        x={-6}
        y={0}
        textAnchor="end"
        fill="#CBD5E1"
        fontSize={12}
        fontWeight={500}
      >
        {clampedLines.map((line, idx) => (
          <tspan key={idx} x={-6} dy={idx === 0 ? startDy : 14}>
            {line}
          </tspan>
        ))}
      </text>
    </g>
  );
}

const HOVER_CARD_CLASS =
  "glass-card min-w-0 rounded-2xl p-4 tabular-nums sm:p-5";

export default function DashboardPage() {
  const router = useRouter();
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const sessionUserId = session?.user?.id ?? null;

  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (sessionPending) return;
    if (!sessionUserId) {
      setLoading(false);
      router.replace("/auth");
      return;
    }

    let cancelled = false;
    setLoading(true);
    fetch("/api/stats")
      .then(async (res) => {
        if (res.status === 401) {
          router.replace("/auth");
          return;
        }
        const data = await res.json().catch(() => null);
        if (!res.ok)
          throw new Error(
            data?.error ? String(data.error) : "Could not load stats."
          );
        if (!cancelled) setStats(data as Stats);
      })
      .catch((e) => {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Could not load stats.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [sessionPending, sessionUserId, router]);

  const quotaPct =
    stats && stats.dailyQuotaLimit > 0
      ? Math.min(
          100,
          Math.round((stats.dailyQuotaUsed / stats.dailyQuotaLimit) * 100)
        )
      : 0;

  const pieData = (stats?.riskDistribution ?? []).map((item) => ({
    ...item,
    displayName: `${formatTierLabel(item.level)} (${item.count})`,
  }));

  const hasAnyAnalyses = (stats?.totalAnalyses ?? 0) > 0;

  return (
    <InnerPageShell maxWidthClass="max-w-6xl">
      <PageHeroHeader
        title="Dashboard"
        description="Review print risk, audit usage and feedback."
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/inspect?copilot=open"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-canvas-raised px-3.5 py-2 text-xs font-semibold text-slate-100 transition-colors hover:border-primary/50 hover:text-orange-300"
            >
              <Compass className="h-3.5 w-3.5 text-orange-300" aria-hidden="true" />
              AI Copilot
            </Link>
            <Link
              href="/inspect"
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-canvas-base transition-colors hover:bg-primary-hover"
            >
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
              Inspect G-Code
            </Link>
          </div>
        }
      />

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-xl border border-red-400/25 bg-red-400/10 p-4 text-sm text-danger"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            {error}
          </div>
        )}

        {loading ? (
          <div className="mt-6 space-y-6" aria-label="Loading dashboard">
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className={`${HOVER_CARD_CLASS} h-32 animate-pulse`}>
                  <div className="h-4 w-28 rounded bg-slate-700" />
                  <div className="mt-3 h-8 w-20 rounded bg-slate-700" />
                  <div className="mt-2 h-3 w-24 rounded bg-slate-800/70" />
                </div>
              ))}
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              <div className={`${HOVER_CARD_CLASS} h-80 animate-pulse`} />
              <div className={`${HOVER_CARD_CLASS} h-80 animate-pulse`} />
              <div className={`${HOVER_CARD_CLASS} h-88 animate-pulse lg:col-span-2`} />
            </div>
          </div>
        ) : stats ? (
          <>
            <section
              className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
              aria-label="Summary"
            >
              <div className={HOVER_CARD_CLASS}>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-ink-secondary">
                    Total inspections
                  </p>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-400/10 text-orange-300">
                    <Activity className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>
                <p className="mt-2 text-2xl font-bold text-ink-primary sm:text-3xl">
                  {stats.totalAnalyses}
                </p>
              </div>

              <div className={HOVER_CARD_CLASS}>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-ink-secondary">
                    Average risk score
                  </p>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-400/10 text-danger">
                    <Gauge className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>
                <p className="mt-2 text-2xl font-bold text-ink-primary sm:text-3xl">
                  {stats.avgRiskScore}
                  <span className="text-sm font-normal text-ink-secondary"> / 100</span>
                </p>
                <p className="mt-1 text-xs text-ink-secondary">Across all sliced runs</p>
              </div>

              <div className={HOVER_CARD_CLASS}>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-ink-secondary">
                    Daily AI quota
                  </p>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-400/10 text-warn">
                    <Flame className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>
                <p className="mt-2 text-2xl font-bold text-ink-primary sm:text-3xl">
                  {stats.dailyQuotaUsed} / {stats.dailyQuotaLimit}
                </p>
                <div
                  className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-slate-800/70"
                  role="progressbar"
                  aria-label="Daily AI quota used"
                  aria-valuenow={quotaPct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="h-full rounded-full bg-technical transition-[width] duration-200"
                    style={{ width: `${quotaPct}%` }}
                  />
                </div>
                <p className="mt-1 text-xs text-ink-secondary">{quotaPct}% used today</p>
              </div>

              <div className={HOVER_CARD_CLASS}>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-ink-secondary">
                    Feedback accuracy
                  </p>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-400/10 text-safe">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>
                <p className="mt-2 text-2xl font-bold text-ink-primary sm:text-3xl">
                  {stats.feedbackAccuracyPct === null
                    ? "—"
                    : `${stats.feedbackAccuracyPct}%`}
                </p>
                <p className="mt-1 text-xs text-ink-secondary">
                  {stats.totalFeedbackCount} feedback{" "}
                  {stats.totalFeedbackCount === 1 ? "response" : "responses"}
                </p>
              </div>
            </section>

            <section className="mt-6 grid gap-4 lg:grid-cols-2">
              <div className={HOVER_CARD_CLASS}>
                <div className="flex items-center justify-between">
                  <h2 className="font-semibold text-ink-primary">
                    Risk distribution
                  </h2>
                  <PieChartIcon
                    className="h-4 w-4 text-orange-300"
                    aria-hidden="true"
                  />
                </div>
                {!hasAnyAnalyses ? (
                  <div className="flex h-72 flex-col items-center justify-center text-center text-sm text-ink-secondary">
                    <PieChartIcon
                      className="mb-2 h-8 w-8 text-slate-300"
                      aria-hidden="true"
                    />
                    No data yet. Run an inspection to see risk breakdown.
                  </div>
                ) : (
                  <div className="mt-2 h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart
                        margin={{ top: 12, right: 16, bottom: 8, left: 16 }}
                      >
                        <Pie
                          data={pieData}
                          dataKey="count"
                          nameKey="displayName"
                          cx="50%"
                          cy="45%"
                          innerRadius={52}
                          outerRadius={82}
                          stroke="none"
                          paddingAngle={3}
                        >
                          {pieData.map((entry, i) => (
                            <Cell
                              key={`risk-${entry.level}`}
                              fill={getRiskColor(entry.level, i)}
                            />
                          ))}
                        </Pie>
                        <Tooltip cursor={false} content={<DashboardTooltip />} />
                        <Legend
                          verticalAlign="bottom"
                          align="center"
                          iconType="circle"
                          wrapperStyle={{
                            paddingTop: "12px",
                            fontSize: "12px",
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              <div className={HOVER_CARD_CLASS}>
                <div className="flex items-center justify-between">
                  <h2 className="font-semibold text-ink-primary">
                    Risk distribution (count)
                  </h2>
                  <BarChart3
                    className="h-4 w-4 text-orange-300"
                    aria-hidden="true"
                  />
                </div>
                {!hasAnyAnalyses ? (
                  <div className="flex h-72 flex-col items-center justify-center text-center text-sm text-ink-secondary">
                    <BarChart3
                      className="mb-2 h-8 w-8 text-slate-300"
                      aria-hidden="true"
                    />
                    No data yet. Run an inspection to compare severity counts.
                  </div>
                ) : (
                  <div className="mt-2 h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={stats.riskDistribution}
                        margin={{ top: 16, right: 16, bottom: 12, left: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} />
                        <XAxis
                          stroke={GRID_STROKE}
                          tickLine={false}
                          dataKey="level"
                          interval={0}
                          tickFormatter={formatTierLabel}
                          tick={{ fill: "#94A3B8", fontSize: 12 }}
                          tickMargin={8}
                        />
                        <YAxis
                          stroke={GRID_STROKE}
                          tickLine={false}
                          allowDecimals={false}
                          tick={{ fill: "#94A3B8", fontSize: 12 }}
                        />
                        <Tooltip cursor={{ fill: GRID_STROKE }} content={<DashboardTooltip />} />
                        <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={56}>
                          {stats.riskDistribution.map((entry, i) => (
                            <Cell
                              key={`bar-${entry.level}`}
                              fill={getRiskColor(entry.level, i)}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              <div className={`${HOVER_CARD_CLASS} lg:col-span-2`}>
                <div className="flex items-center justify-between">
                  <h2 className="font-semibold text-ink-primary">
                    Top failure modes
                  </h2>
                  <AlertTriangle
                    className="h-4 w-4 text-danger"
                    aria-hidden="true"
                  />
                </div>
                {stats.topFailureModes.length === 0 ? (
                  <div className="flex h-64 flex-col items-center justify-center text-center text-sm text-ink-secondary">
                    <AlertTriangle
                      className="mb-2 h-8 w-8 text-slate-300"
                      aria-hidden="true"
                    />
                    No failure modes recorded yet.
                  </div>
                ) : (
                  <div className="mt-2 h-80 w-full overflow-x-auto">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={stats.topFailureModes}
                        layout="vertical"
                        margin={{ top: 12, right: 24, bottom: 12, left: 8 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          horizontal={false}
                          stroke={GRID_STROKE}
                        />
                        <XAxis
                          stroke={GRID_STROKE}
                          tickLine={false}
                          type="number"
                          allowDecimals={false}
                          tick={{ fill: "#94A3B8", fontSize: 12 }}
                        />
                        <YAxis
                          stroke={GRID_STROKE}
                          tickLine={false}
                          type="category"
                          dataKey="mode"
                          width={205}
                          interval={0}
                          tick={<WrappedYAxisTick />}
                        />
                        <Tooltip cursor={{ fill: GRID_STROKE }} content={<DashboardTooltip />} />
                        <Bar
                          dataKey="count"
                          fill="#F87171"
                          radius={[0, 6, 6, 0]}
                          barSize={24}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </section>
          </>
        ) : null}
    </InnerPageShell>
  );
}
