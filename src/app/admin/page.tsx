"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  BarChart3,
  CheckCircle2,
  Cpu,
  Database,
  FileSearch,
  Flame,
  Gauge,
  LayoutDashboard,
  LogOut,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  ThumbsDown,
  ThumbsUp,
  Users,
} from "lucide-react";
import { AdminAmbientBackground } from "@/components/AdminAmbientBackground";
import { authClient } from "@/lib/auth-client";

type RiskLevel = "low" | "medium" | "high" | "critical";
type AdminSection = "overview" | "analytics" | "users" | "audits";

type AdminOverviewResponse = {
  currentAdminId: string;
  kpis: {
    totalUsers: number;
    verifiedUsers: number;
    totalPrinters: number;
    totalAnalyses: number;
    criticalCatches: number;
    avgRiskScore: number;
    feedbackAccuracyPct: number | null;
    feedbackAccurateCount: number;
    feedbackInaccurateCount: number;
    totalFeedbackCount: number;
    todayRequests: number;
  };
  charts: {
    riskDistribution: Array<{ level: RiskLevel; label: string; count: number }>;
    filamentDistribution: Array<{ filament: string; count: number }>;
    dailyAuditVolume: Array<{ date: string; label: string; count: number }>;
  };
  users: Array<{
    id: string;
    name: string;
    email: string;
    emailVerified: boolean;
    role: "user" | "admin";
    createdAt: string;
    printerCount: number;
    auditCount: number;
    dailyQuotaUsed: number;
    dailyQuotaLimit: number;
  }>;
  recentAudits: Array<{
    id: string;
    fileName: string;
    filamentType: string;
    riskScore: number;
    riskLevel: RiskLevel;
    modelVersion: string;
    createdAt: string;
    userName: string;
    userEmail: string;
    printerName: string | null;
    thermalGuardrailTriggered: boolean;
  }>;
};

const ADMIN_NAV_ITEMS: Array<{
  id: AdminSection;
  label: string;
  description: string;
  icon: typeof LayoutDashboard;
}> = [
  {
    id: "overview",
    label: "Overview",
    description: "KPIs & system health",
    icon: LayoutDashboard,
  },
  {
    id: "analytics",
    label: "Analytics",
    description: "14-day trends & mix",
    icon: BarChart3,
  },
  {
    id: "users",
    label: "Users & Quotas",
    description: "Accounts, roles & limits",
    icon: Users,
  },
  {
    id: "audits",
    label: "Global Audit Log",
    description: "Platform safety ledger",
    icon: FileSearch,
  },
];

const RISK_COLORS: Record<RiskLevel, string> = {
  low: "#64748B",
  medium: "#94A3B8",
  high: "#CBD5E1",
  critical: "#F8FAFC",
};

const FILAMENT_COLORS: Record<string, string> = {
  PLA: "#CBD5E1",
  PETG: "#7B8B9F",
  ABS: "#F8FAFC",
  ASA: "#94A3B8",
  TPU: "#64748B",
};

const USERS_PAGE_SIZE = 8;

const CARD_CLASS =
  "min-w-0 rounded-2xl border border-slate-700/80 bg-slate-900/95 p-5";

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function riskBadgeClass(level: RiskLevel): string {
  switch (level) {
    case "critical":
      return "border-slate-100 bg-slate-100 text-slate-950";
    case "high":
      return "border-slate-400 bg-slate-600 text-white";
    case "medium":
      return "border-slate-500 bg-slate-800 text-slate-100";
    default:
      return "border-slate-700 bg-transparent text-slate-300";
  }
}

interface ChartTooltipProps {
  active?: boolean;
  payload?: Array<{
    value?: number;
    payload?: { label?: string; filament?: string; count?: number };
  }>;
  label?: string;
}

function AdminChartTooltip({ active, payload, label }: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0];
  const title = item.payload?.label ?? item.payload?.filament ?? label ?? "";
  const count = item.value ?? item.payload?.count ?? 0;
  return (
    <div className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 shadow-md">
      <p className="font-semibold text-slate-100">{title}</p>
      <p className="mt-0.5 text-slate-300">
        Audits: <span className="font-mono font-bold text-slate-100">{count}</span>
      </p>
    </div>
  );
}

export default function AdminPage() {
  const router = useRouter();
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const sessionUserId = session?.user?.id ?? null;

  const [activeSection, setActiveSection] = useState<AdminSection>("overview");
  const [data, setData] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [forbidden, setForbidden] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [userSearch, setUserSearch] = useState("");
  const [userPage, setUserPage] = useState(1);
  const [auditSearch, setAuditSearch] = useState("");
  const [auditRiskFilter, setAuditRiskFilter] = useState<"all" | RiskLevel>(
    "all"
  );
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  const showToast = useCallback(
    (type: "success" | "error", text: string) => {
      setToast({ type, text });
    },
    []
  );

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const loadOverview = useCallback(
    async (isManual = false) => {
      if (isManual) setRefreshing(true);
      else setLoading(true);
      setError(null);

      try {
        const res = await fetch("/api/admin/overview", { cache: "no-store" });
        if (res.status === 401) {
          router.replace("/auth");
          return;
        }
        if (res.status === 403) {
          setForbidden(true);
          setData(null);
          return;
        }
        const json = (await res.json().catch(() => null)) as
          | (AdminOverviewResponse & { error?: string })
          | null;
        if (!res.ok || !json) {
          setError(json?.error ?? "Failed to load Admin Command Center.");
          return;
        }
        setForbidden(false);
        setData(json);
      } catch {
        setError("Network error contacting admin telemetry service.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [router]
  );

  useEffect(() => {
    if (sessionPending) return;
    if (!sessionUserId) {
      setLoading(false);
      router.replace("/auth");
      return;
    }
    void loadOverview(false);
  }, [sessionPending, sessionUserId, router, loadOverview]);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await authClient.signOut();
      window.location.replace("/auth");
    } finally {
      setSigningOut(false);
    }
  }

  async function handleResetQuota(userId: string, email: string) {
    setBusyUserId(userId);
    try {
      const res = await fetch(
        `/api/admin/users/${encodeURIComponent(userId)}/reset-quota`,
        { method: "POST" }
      );
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        showToast("error", json?.error ?? "Failed to reset user quota.");
        return;
      }
      setData((prev) =>
        prev
          ? {
              ...prev,
              users: prev.users.map((u) =>
                u.id === userId ? { ...u, dailyQuotaUsed: 0 } : u
              ),
            }
          : prev
      );
      showToast("success", `Reset daily quota to 0 / 20 for ${email}.`);
    } catch {
      showToast("error", "Network error resetting quota.");
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleToggleRole(
    userId: string,
    email: string,
    currentRole: "user" | "admin"
  ) {
    const nextRole = currentRole === "admin" ? "user" : "admin";
    setBusyUserId(userId);
    try {
      const res = await fetch(
        `/api/admin/users/${encodeURIComponent(userId)}/role`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ role: nextRole }),
        }
      );
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        showToast("error", json?.error ?? "Failed to update user role.");
        return;
      }
      setData((prev) =>
        prev
          ? {
              ...prev,
              users: prev.users.map((u) =>
                u.id === userId ? { ...u, role: nextRole } : u
              ),
            }
          : prev
      );
      showToast(
        "success",
        `Updated ${email} role to ${nextRole.toUpperCase()}.`
      );
    } catch {
      showToast("error", "Network error updating role.");
    } finally {
      setBusyUserId(null);
    }
  }

  const filteredUsers = useMemo(() => {
    const list = data?.users ?? [];
    const q = userSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (u) =>
        u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
    );
  }, [data?.users, userSearch]);

  const totalUserPages = Math.max(
    1,
    Math.ceil(filteredUsers.length / USERS_PAGE_SIZE)
  );
  const safeUserPage = Math.min(userPage, totalUserPages);
  const pagedUsers = useMemo(() => {
    const start = (safeUserPage - 1) * USERS_PAGE_SIZE;
    return filteredUsers.slice(start, start + USERS_PAGE_SIZE);
  }, [filteredUsers, safeUserPage]);

  const filteredAudits = useMemo(() => {
    const list = data?.recentAudits ?? [];
    const q = auditSearch.trim().toLowerCase();
    return list.filter((a) => {
      if (auditRiskFilter !== "all" && a.riskLevel !== auditRiskFilter) {
        return false;
      }
      if (!q) return true;
      return (
        a.fileName.toLowerCase().includes(q) ||
        a.userEmail.toLowerCase().includes(q) ||
        (a.printerName ?? "").toLowerCase().includes(q)
      );
    });
  }, [data?.recentAudits, auditSearch, auditRiskFilter]);

  const verifiedRatioPct =
    data && data.kpis.totalUsers > 0
      ? Math.round((data.kpis.verifiedUsers / data.kpis.totalUsers) * 100)
      : 0;
  const criticalCatchPct =
    data && data.kpis.totalAnalyses > 0
      ? Math.round((data.kpis.criticalCatches / data.kpis.totalAnalyses) * 100)
      : 0;

  if (!sessionPending && forbidden) {
    return (
      <main className="grid min-h-screen place-content-center gap-4 bg-canvas-raised text-slate-100">
        <h1>403 — Administrator access required</h1>
        <button type="button" className="btn-secondary" onClick={handleSignOut}>Sign Out</button>
      </main>
    );
  }

  return (
    <div className="relative isolate min-h-screen overflow-x-clip bg-canvas-raised text-slate-100 tabular-nums">
      <AdminAmbientBackground />
      {/* Dedicated Admin Console Top Bar */}
      <header className="sticky top-0 z-40 border-b border-slate-700 bg-slate-900/95 backdrop-blur-md">
        <div className="mx-auto flex min-h-14 max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-600 text-white shadow-xs">
              <ShieldAlert className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold tracking-tight text-slate-100 sm:text-base">
                  SliceGuard AI
                </span>
                <span className="rounded-md border border-slate-700 bg-slate-800 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-100">
                  Admin Console
                </span>
              </div>
            </div>
          </div>

          <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void loadOverview(true)}
              disabled={refreshing || loading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-white disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              {refreshing ? "Refreshing…" : "Refresh"}
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-500 bg-slate-800 px-4 py-2 text-sm font-semibold text-slate-100 transition-colors hover:bg-slate-700 disabled:opacity-50"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {signingOut ? "Signing out…" : "Sign Out"}
              </span>
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:flex-row lg:items-start">
        {/* Responsive Admin Sidebar / Narrow Tab Strip */}
        <aside
          aria-label="Admin sections"
          className="w-full shrink-0 lg:sticky lg:top-20 lg:w-64"
        >
          <div className="rounded-2xl border border-slate-700 bg-slate-900 p-3">
            <p className="hidden px-2.5 pb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400 lg:block">
              Console Sections
            </p>
            <nav
              aria-label="Admin Console Navigation"
              className="flex flex-row gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-x-visible lg:pb-0"
            >
              {ADMIN_NAV_ITEMS.map(({ id, label, description, icon: Icon }) => {
                const active = activeSection === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-current={active ? "page" : undefined}
                    onClick={() => setActiveSection(id)}
                    className={`flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                      active
                        ? "border border-slate-700 bg-slate-800 text-slate-100"
                        : "border border-transparent text-slate-300 hover:bg-slate-800 hover:text-slate-100"
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        active ? "text-slate-100" : "text-slate-400"
                      }`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold sm:text-sm">
                        {label}
                      </p>
                      <p className="hidden text-[11px] text-slate-400 lg:block">
                        {description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </nav>

            {session?.user && (
              <div className="mt-4 hidden border-t border-slate-700 pt-3 px-2 lg:block">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Signed-In Admin
                </p>
                <p className="mt-1 truncate text-xs font-semibold text-slate-100">
                  {session.user.name || "Administrator"}
                </p>
                <p className="truncate text-[11px] text-slate-400">
                  {session.user.email}
                </p>
              </div>
            )}
          </div>
        </aside>

        {/* Main Admin Content Area */}
        <main className="min-w-0 flex-1 space-y-5">
          {/* Active Section Header Banner */}
          <div className="pt-1">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h1 className="text-xl font-bold tracking-tight text-slate-100 sm:text-2xl">
                  Admin Command Center
                </h1>
                <p className="mt-0.5 text-sm text-slate-300">
                  {activeSection === "overview" &&
                    "Platform activity and thermal guardrails."}
                  {activeSection === "analytics" &&
                    "Audit volume over 14 days, materials and risk levels."}
                  {activeSection === "users" &&
                    "Manage account roles and daily audit quotas."}
                  {activeSection === "audits" &&
                    "Review audits and thermal guardrail events."}
                </p>
              </div>
            </div>
          </div>

          {/* Confirmation / Status Toast */}
          {toast && (
            <div
              role="status"
              className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium ${
                toast.type === "success"
                  ? "border-slate-700 bg-slate-800 text-slate-100"
                  : "border-slate-700 bg-slate-800 text-slate-100"
              }`}
            >
              <div className="flex items-center gap-2">
                {toast.type === "success" ? (
                  <CheckCircle2
                    className="h-4 w-4 text-slate-100"
                    aria-hidden="true"
                  />
                ) : (
                  <ShieldAlert
                    className="h-4 w-4 text-slate-100"
                    aria-hidden="true"
                  />
                )}
                <span>{toast.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="text-xs font-semibold text-slate-300 hover:text-slate-100"
              >
                Dismiss
              </button>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-sm text-slate-100"
            >
              {error}
            </div>
          )}

          {/* Loading Skeleton */}
          {loading && !data ? (
            <div className="space-y-5" aria-label="Loading admin telemetry">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-28 animate-pulse rounded-2xl border border-slate-700 bg-slate-900 p-4"
                  >
                    <div className="h-3.5 w-24 rounded bg-slate-600" />
                    <div className="mt-3 h-7 w-16 rounded bg-slate-600" />
                  </div>
                ))}
              </div>
              <div className="h-64 animate-pulse rounded-2xl border border-slate-700 bg-slate-900" />
            </div>
          ) : null}

          {/* SECTION 1: OVERVIEW */}
          {data && activeSection === "overview" && (
            <div className="space-y-5">
              <section
                aria-label="Platform key metrics"
                className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3"
              >
                <div className={CARD_CLASS}>
                  <div className="flex items-center justify-between text-xs font-medium text-slate-400">
                    <span>Total Users</span>
                    <Users className="h-4 w-4 text-slate-100" aria-hidden="true" />
                  </div>
                  <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-100">
                    {data.kpis.totalUsers}
                  </p>
                  <p className="mt-1 text-xs font-medium text-slate-100">
                    {data.kpis.verifiedUsers} verified accounts
                  </p>
                </div>

                <div className={CARD_CLASS}>
                  <div className="flex items-center justify-between text-xs font-medium text-slate-400">
                    <span>Registered Printers</span>
                    <Printer className="h-4 w-4 text-slate-100" aria-hidden="true" />
                  </div>
                  <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-100">
                    {data.kpis.totalPrinters}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Saved hardware profiles
                  </p>
                </div>

                <div className={CARD_CLASS}>
                  <div className="flex items-center justify-between text-xs font-medium text-slate-400">
                    <span>Total Audits</span>
                    <Activity
                      className="h-4 w-4 text-slate-100"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-100">
                    {data.kpis.totalAnalyses}
                  </p>
                  <p className="mt-1 text-xs font-medium text-slate-100">
                    {data.kpis.todayRequests} AI calls today
                  </p>
                </div>

                <div className={CARD_CLASS}>
                  <div className="flex items-center justify-between text-xs font-medium text-slate-400">
                    <span>Critical Guardrail Catches</span>
                    <Flame className="h-4 w-4 text-slate-100" aria-hidden="true" />
                  </div>
                  <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-100">
                    {data.kpis.criticalCatches}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Critical thermal/risk flags
                  </p>
                </div>

                <div className={CARD_CLASS}>
                  <div className="flex items-center justify-between text-xs font-medium text-slate-400">
                    <span>Avg Risk Score</span>
                    <Gauge
                      className="h-4 w-4 text-slate-100"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-100">
                    {data.kpis.totalAnalyses > 0 ? data.kpis.avgRiskScore : "—"}
                    <span className="text-sm font-normal text-slate-400">
                      {" "}
                      / 100
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Across all inspections
                  </p>
                </div>

                <div className={CARD_CLASS}>
                  <div className="flex items-center justify-between text-xs font-medium text-slate-400">
                    <span>Feedback Accuracy</span>
                    <ShieldCheck
                      className="h-4 w-4 text-slate-100"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-100">
                    {data.kpis.feedbackAccuracyPct !== null
                      ? `${data.kpis.feedbackAccuracyPct}%`
                      : "—"}
                  </p>
                  <p className="mt-1 flex items-center gap-3 text-xs text-slate-400">
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-100">
                      <ThumbsUp className="h-3 w-3" aria-hidden="true" />
                      {data.kpis.feedbackAccurateCount}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-100">
                      <ThumbsDown className="h-3 w-3" aria-hidden="true" />
                      {data.kpis.feedbackInaccurateCount}
                    </span>
                  </p>
                </div>
              </section>

              {/* System Health & Guardrail Summary Card */}
              <section
                aria-label="System Health and Guardrail Summary"
                className={CARD_CLASS}
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700 pb-3.5">
                  <div>
                    <h2 className="text-base font-semibold text-slate-100">
                      System Health &amp; Guardrail Summary
                    </h2>
                    <p className="text-xs text-slate-400">
                      Live infrastructure connectivity and safety guardrail
                      telemetry.
                    </p>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-xl border border-slate-700 bg-canvas-raised p-3.5">
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                      <Database
                        className="h-4 w-4 text-slate-100"
                        aria-hidden="true"
                      />
                      Neon PostgreSQL
                    </div>
                    <p className="mt-1.5 text-sm font-bold text-slate-100">
                      Connected
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      Pooled RBAC + quota transactions
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-700 bg-canvas-raised p-3.5">
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                      <Cpu
                        className="h-4 w-4 text-slate-100"
                        aria-hidden="true"
                      />
                      Dual-Engine AI
                    </div>
                    <p className="mt-1.5 text-sm font-bold text-slate-100">
                      Active
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      Gemini 3.5 + Nemotron 120B MoE
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-700 bg-canvas-raised p-3.5">
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                      <Flame
                        className="h-4 w-4 text-slate-100"
                        aria-hidden="true"
                      />
                      Critical Catch Rate
                    </div>
                    <p className="mt-1.5 font-mono text-sm font-bold text-slate-100">
                      {criticalCatchPct}% ({data.kpis.criticalCatches} /{" "}
                      {data.kpis.totalAnalyses})
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      Deterministic + AI critical flags
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-700 bg-canvas-raised p-3.5">
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                      <ShieldCheck
                        className="h-4 w-4 text-slate-100"
                        aria-hidden="true"
                      />
                      Verified User Ratio
                    </div>
                    <p className="mt-1.5 font-mono text-sm font-bold text-slate-100">
                      {verifiedRatioPct}% ({data.kpis.verifiedUsers} /{" "}
                      {data.kpis.totalUsers})
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      6-digit email OTP verified
                    </p>
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* SECTION 2: ANALYTICS */}
          {data && activeSection === "analytics" && (
            <section
              aria-label="Analytics visualizations"
              className="grid grid-cols-1 gap-5 lg:grid-cols-12"
            >
              {/* 14-Day Chronological Volume */}
              <div className={`${CARD_CLASS} lg:col-span-7`}>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-slate-100">
                      14-Day Chronological Audit Volume
                    </h2>
                    <p className="text-xs text-slate-400">
                      Daily pre-flight inspections executed across all accounts
                    </p>
                  </div>
                  <span className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-100">
                    LAST 14 DAYS
                  </span>
                </div>
                <div className="h-[280px] w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={data.charts.dailyAuditVolume}
                      margin={{ top: 10, right: 14, left: -16, bottom: 4 }}
                    >
                      <defs>
                        <linearGradient
                          id="adminSteelArea"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="5%"
                            stopColor="#CBD5E1"
                            stopOpacity={0.32}
                          />
                          <stop
                            offset="95%"
                            stopColor="#CBD5E1"
                            stopOpacity={0.02}
                          />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: "#94A3B8", fontSize: 11 }}
                        stroke="#CBD5E1"
                        interval="preserveStartEnd"
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fill: "#94A3B8", fontSize: 11 }}
                        stroke="#CBD5E1"
                      />
                      <Tooltip cursor={{ stroke: "#94A3B8" }} content={<AdminChartTooltip />} />
                      <Area
                        type="monotone"
                        dataKey="count"
                        stroke="#CBD5E1"
                        strokeWidth={2.2}
                        fillOpacity={1}
                        fill="url(#adminSteelArea)"
                        isAnimationActive={false}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Filament & Risk Breakdown */}
              <div className={`${CARD_CLASS} lg:col-span-5`}>
                <h2 className="text-base font-semibold text-slate-100">
                  Filament &amp; Risk Tier Breakdown
                </h2>
                <p className="mb-3 text-xs text-slate-400">
                  Audits by polymer family alongside platform severity spread
                </p>
                <div className="h-[280px] w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={data.charts.filamentDistribution}
                      margin={{ top: 10, right: 10, left: -18, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                      <XAxis
                        dataKey="filament"
                        tick={{ fill: "#CBD5E1", fontSize: 11 }}
                        stroke="#CBD5E1"
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fill: "#94A3B8", fontSize: 11 }}
                        stroke="#CBD5E1"
                      />
                      <Tooltip cursor={{ fill: "rgba(148,163,184,0.09)" }} content={<AdminChartTooltip />} />
                      <Bar
                        dataKey="count"
                        radius={[5, 5, 0, 0]}
                        isAnimationActive={false}
                      >
                        {data.charts.filamentDistribution.map((entry) => (
                          <Cell
                            key={entry.filament}
                            fill={FILAMENT_COLORS[entry.filament] ?? "#CBD5E1"}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                {/* Risk Breakdown Strip */}
                <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {data.charts.riskDistribution.map((tier) => (
                    <div
                      key={tier.level}
                      className="rounded-xl border border-slate-700 bg-canvas-raised px-2.5 py-2"
                    >
                      <div className="flex items-center justify-between text-[11px] font-semibold">
                        <span style={{ color: RISK_COLORS[tier.level] }}>
                          {tier.label}
                        </span>
                        <span className="font-mono text-slate-100">
                          {tier.count}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${
                              data.kpis.totalAnalyses > 0 && tier.count > 0
                                ? Math.max(
                                    6,
                                    Math.round(
                                      (tier.count / data.kpis.totalAnalyses) *
                                        100
                                    )
                                  )
                                : 0
                            }%`,
                            backgroundColor: RISK_COLORS[tier.level],
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* SECTION 3: USERS & QUOTAS */}
          {data && activeSection === "users" && (
            <section
              aria-label="Platform Users and Quota Management"
              className={CARD_CLASS}
            >
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="min-w-0">
                  <h2 className="text-base font-semibold text-slate-100">
                    Platform Users &amp; Quota Management
                  </h2>
                  <p className="text-xs text-slate-400">
                    Manage daily 20-request AI quotas and administrator access
                    across {data.users.length} accounts.
                  </p>
                </div>

                <div className="w-full sm:w-72">
                  <label
                    htmlFor="admin-user-search"
                    className="mb-1 block text-xs font-semibold text-slate-200"
                  >
                    Search Users
                  </label>
                  <div className="relative">
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      id="admin-user-search"
                      name="adminUserSearch"
                      type="search"
                      autoComplete="off"
                      value={userSearch}
                      onChange={(e) => {
                        setUserSearch(e.target.value);
                        setUserPage(1);
                      }}
                      placeholder="Filter by name or email…"
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="mt-4 max-h-[55vh] overflow-auto rounded-xl border border-slate-700">
                <table className="w-full border-separate border-spacing-0 text-left text-xs tabular-nums">
                  <thead className="sticky top-0 z-10 bg-slate-800 text-[11px] uppercase tracking-wider text-slate-300 shadow-sm">
                    <tr>
                      <th className="px-3.5 py-2.5 font-semibold">User</th>
                      <th className="px-3.5 py-2.5 font-semibold">Joined</th>
                      <th className="px-3.5 py-2.5 font-semibold">Printers</th>
                      <th className="px-3.5 py-2.5 font-semibold">Audits</th>
                      <th className="px-3.5 py-2.5 font-semibold">
                        Daily Quota
                      </th>
                      <th className="px-3.5 py-2.5 font-semibold">Role</th>
                      <th className="px-3.5 py-2.5 font-semibold text-right">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-slate-900 [&_td]:border-t [&_td]:border-slate-800">
                    {pagedUsers.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="px-4 py-6 text-center text-slate-400"
                        >
                          No matching users found.
                        </td>
                      </tr>
                    ) : (
                      pagedUsers.map((u) => {
                        const isSelf = u.id === data.currentAdminId;
                        const quotaPct = Math.min(
                          100,
                          Math.round(
                            (u.dailyQuotaUsed / Math.max(1, u.dailyQuotaLimit)) *
                              100
                          )
                        );
                        return (
                          <tr
                            key={u.id}
                            className="transition-colors hover:bg-slate-800"
                          >
                            <td className="px-3.5 py-3">
                              <div className="font-semibold text-slate-100">
                                {u.name}
                                {isSelf && (
                                  <span className="ml-1.5 rounded bg-slate-700 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-100">
                                    YOU
                                  </span>
                                )}
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                                <span>{u.email}</span>
                                <span
                                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                                    u.emailVerified
                                      ? "bg-slate-700 text-slate-100"
                                      : "bg-slate-700 text-slate-300"
                                  }`}
                                >
                                  {u.emailVerified ? "Verified" : "Pending"}
                                </span>
                              </div>
                            </td>
                            <td className="whitespace-nowrap px-3.5 py-3 text-slate-300">
                              {formatShortDate(u.createdAt)}
                            </td>
                            <td className="px-3.5 py-3 font-mono tabular-nums text-slate-200">
                              {u.printerCount}
                            </td>
                            <td className="px-3.5 py-3 font-mono tabular-nums text-slate-200">
                              {u.auditCount}
                            </td>
                            <td className="px-3.5 py-3">
                              <div className="flex flex-col items-start gap-1.5">
                                <div
                                  role="progressbar"
                                  aria-label="Daily audit quota used"
                                  aria-valuemin={0}
                                  aria-valuemax={100}
                                  aria-valuenow={quotaPct}
                                  aria-valuetext={`${u.dailyQuotaUsed} of ${u.dailyQuotaLimit} audits`}
                                  className="h-1.5 w-20 shrink-0 overflow-hidden rounded-full bg-slate-700">
                                  <div
                                    className={`h-full rounded-full ${
                                      u.dailyQuotaUsed >= u.dailyQuotaLimit
                                        ? "bg-white"
                                        : "bg-slate-300"
                                    }`}
                                    style={{ width: `${quotaPct}%` }}
                                  />
                                </div>
                                <span className="whitespace-nowrap font-mono text-[11px] tabular-nums text-slate-200">
                                  {u.dailyQuotaUsed} / {u.dailyQuotaLimit}
                                </span>
                              </div>
                            </td>
                            <td className="px-3.5 py-3">
                              <button
                                type="button"
                                disabled={busyUserId === u.id || isSelf}
                                title={
                                  isSelf
                                    ? "Cannot demote your own administrator account"
                                    : "Toggle role between user and admin"
                                }
                                onClick={() =>
                                  void handleToggleRole(u.id, u.email, u.role)
                                }
                                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                                  u.role === "admin"
                                    ? "border-slate-700 bg-slate-800 text-slate-100 hover:bg-slate-700"
                                    : "border-slate-700 bg-slate-800 text-slate-200 hover:border-slate-400/50 hover:text-slate-100"
                                }`}
                              >
                                <ShieldCheck
                                  className="h-3 w-3"
                                  aria-hidden="true"
                                />
                                {u.role === "admin" ? "Admin" : "User"} • Toggle
                              </button>
                            </td>
                            <td className="px-3.5 py-3 text-right">
                              <button
                                type="button"
                                disabled={busyUserId === u.id}
                                onClick={() =>
                                  void handleResetQuota(u.id, u.email)
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-200 transition-colors hover:border-slate-400/50 hover:text-slate-100 disabled:opacity-50"
                              >
                                <RotateCcw
                                  className="h-3 w-3"
                                  aria-hidden="true"
                                />
                                Reset Quota
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {filteredUsers.length > USERS_PAGE_SIZE && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                  <span>
                    Showing {(safeUserPage - 1) * USERS_PAGE_SIZE + 1}–
                    {Math.min(
                      safeUserPage * USERS_PAGE_SIZE,
                      filteredUsers.length
                    )}{" "}
                    of {filteredUsers.length} users
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={safeUserPage <= 1}
                      onClick={() => setUserPage((p) => Math.max(1, p - 1))}
                      className="rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-40"
                    >
                      Previous
                    </button>
                    <span className="font-mono text-slate-200">
                      Page {safeUserPage} / {totalUserPages}
                    </span>
                    <button
                      type="button"
                      disabled={safeUserPage >= totalUserPages}
                      onClick={() =>
                        setUserPage((p) => Math.min(totalUserPages, p + 1))
                      }
                      className="rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* SECTION 4: GLOBAL AUDIT LOG */}
          {data && activeSection === "audits" && (
            <section
              aria-label="Global Pre-Flight Audit and Guardrail Log"
              className={CARD_CLASS}
            >
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="min-w-0">
                  <h2 className="text-base font-semibold text-slate-100">
                    Global Pre-Flight Audit &amp; Guardrail Log
                  </h2>
                  <p className="text-xs text-slate-400">
                    Last 30 platform inspections with deterministic hardware
                    thermal ceiling verification.
                  </p>
                </div>

                <div className="flex min-w-0 max-w-full flex-wrap items-end gap-3">
                  <div
                    role="group"
                    aria-label="Filter audits by risk tier"
                    className="flex flex-wrap gap-1.5"
                  >
                    {(
                      ["all", "critical", "high", "medium", "low"] as const
                    ).map((tier) => (
                      <button
                        key={tier}
                        type="button"
                        onClick={() => setAuditRiskFilter(tier)}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-semibold capitalize transition-colors ${
                          auditRiskFilter === tier
                            ? "border-slate-400 bg-slate-800 text-slate-100"
                            : "border-slate-700 bg-slate-900 text-slate-300 hover:text-slate-100"
                        }`}
                      >
                        {tier}
                      </button>
                    ))}
                  </div>

                  <div className="w-full sm:w-64">
                    <label
                      htmlFor="admin-audit-search"
                      className="mb-1 block text-xs font-semibold text-slate-200"
                    >
                      Search Audit Files
                    </label>
                    <div className="relative">
                      <Search
                        className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                        aria-hidden="true"
                      />
                      <input
                        id="admin-audit-search"
                        name="adminAuditSearch"
                        type="search"
                        autoComplete="off"
                        value={auditSearch}
                        onChange={(e) => setAuditSearch(e.target.value)}
                        placeholder="File name or user email…"
                        className="w-full rounded-lg border border-slate-700 bg-slate-900 py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-4 max-h-[55vh] overflow-auto rounded-xl border border-slate-700">
                <table className="w-full border-separate border-spacing-0 text-left text-xs tabular-nums">
                  <thead className="sticky top-0 z-10 bg-slate-800 text-[11px] uppercase tracking-wider text-slate-300 shadow-sm">
                    <tr>
                      <th className="px-3.5 py-2.5 font-semibold">User</th>
                      <th className="px-3.5 py-2.5 font-semibold">Timestamp</th>
                      <th className="px-3.5 py-2.5 font-semibold">File Name</th>
                      <th className="px-3.5 py-2.5 font-semibold">Filament</th>
                      <th className="px-3.5 py-2.5 font-semibold">Risk</th>
                      <th className="px-3.5 py-2.5 font-semibold">Guardrail</th>
                    </tr>
                  </thead>
                  <tbody className="bg-slate-900 [&_td]:border-t [&_td]:border-slate-800">
                    {filteredAudits.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-4 py-6 text-center text-slate-400"
                        >
                          No matching audits found.
                        </td>
                      </tr>
                    ) : (
                      filteredAudits.map((a) => (
                        <tr
                          key={a.id}
                          className="transition-colors hover:bg-slate-800"
                        >
                          <td className="px-3.5 py-2.5">
                            <p className="font-medium text-slate-100">
                              {a.userEmail}
                            </p>
                            {a.printerName && (
                              <p className="text-[11px] text-slate-400">
                                {a.printerName}
                              </p>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-3.5 py-2.5 text-slate-400">
                            {formatDateTime(a.createdAt)}
                          </td>
                          <td className="max-w-56 truncate px-3.5 py-2.5 font-mono text-slate-100">
                            {a.fileName}
                          </td>
                          <td className="px-3.5 py-2.5">
                            <span className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-200">
                              {a.filamentType}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-3.5 py-2.5">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${riskBadgeClass(
                                a.riskLevel
                              )}`}
                            >
                              <span className="font-mono tabular-nums">
                                {a.riskScore}
                              </span>
                              · {a.riskLevel}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-3.5 py-2.5">
                            {a.thermalGuardrailTriggered ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-slate-700 bg-slate-700 px-2.5 py-0.5 text-[11px] font-semibold text-slate-100">
                                <ShieldAlert
                                  className="h-3 w-3"
                                  aria-hidden="true"
                                />
                                Triggered
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full border border-slate-700 bg-slate-700 px-2.5 py-0.5 text-[11px] font-medium text-slate-100">
                                <ShieldCheck
                                  className="h-3 w-3"
                                  aria-hidden="true"
                                />
                                Within Limits
                              </span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
