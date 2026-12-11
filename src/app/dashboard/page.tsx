"use client";

import { useEffect, useState } from "react";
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
import { AlertTriangle, Loader2 } from "lucide-react";
import { Navbar } from "@/components/Navbar";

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

const COLORS = ["#059669", "#D97706", "#DC2626", "#7C3AED", "#2563EB"];

export default function DashboardPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/stats")
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (!res.ok) throw new Error(data?.error ? String(data.error) : "Could not load stats.");
        setStats(data as Stats);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Could not load stats."))
      .finally(() => setLoading(false));
  }, []);

  const quotaPct =
    stats && stats.dailyQuotaLimit > 0
      ? Math.min(100, Math.round((stats.dailyQuotaUsed / stats.dailyQuotaLimit) * 100))
      : 0;

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-zinc-900">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
        <h1 className="text-2xl font-bold sm:text-3xl">Dashboard</h1>
        <p className="mt-1 text-sm text-zinc-600 sm:text-base">Your inspections, risk, quota and feedback at a glance.</p>

        {error && (
          <div role="alert" className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            {error}
          </div>
        )}

        {loading ? (
          <p className="mt-4 flex items-center gap-2 rounded-xl border border-zinc-200 bg-white p-5 text-sm text-zinc-600">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Loading dashboard…
          </p>
        ) : stats ? (
          <>
            <section className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4" aria-label="Summary">
              <div className="rounded-xl border border-zinc-200 bg-white p-5">
                <p className="text-sm text-zinc-500">Total inspections</p>
                <p className="mt-1 text-2xl font-bold sm:text-3xl">{stats.totalAnalyses}</p>
              </div>
              <div className="rounded-xl border border-zinc-200 bg-white p-5">
                <p className="text-sm text-zinc-500">Average risk score</p>
                <p className="mt-1 text-2xl font-bold sm:text-3xl">{stats.avgRiskScore}</p>
              </div>
              <div className="rounded-xl border border-zinc-200 bg-white p-5">
                <p className="text-sm text-zinc-500">Daily AI quota</p>
                <p className="mt-1 text-2xl font-bold sm:text-3xl">
                  {stats.dailyQuotaUsed} / {stats.dailyQuotaLimit}
                </p>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-zinc-200" role="progressbar" aria-valuenow={quotaPct} aria-valuemin={0} aria-valuemax={100}>
                  <div className="h-full bg-orange-600" style={{ width: `${quotaPct}%` }} />
                </div>
                <p className="mt-1 text-xs text-zinc-500">{quotaPct}% used today</p>
              </div>
              <div className="rounded-xl border border-zinc-200 bg-white p-5">
                <p className="text-sm text-zinc-500">Feedback accuracy</p>
                <p className="mt-1 text-2xl font-bold sm:text-3xl">
                  {stats.feedbackAccuracyPct === null ? "—" : `${stats.feedbackAccuracyPct}%`}
                </p>
                <p className="mt-1 text-xs text-zinc-500">{stats.totalFeedbackCount} feedback responses</p>
              </div>
            </section>

            <section className="mt-6 grid gap-4 lg:grid-cols-2">
              <div className="rounded-xl border border-zinc-200 bg-white p-5">
                <h2 className="font-semibold">Risk distribution</h2>
                {stats.riskDistribution.length === 0 ? (
                  <p className="mt-2 text-sm text-zinc-600">No data yet.</p>
                ) : (
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart margin={{ top: 20, right: 16, bottom: 8, left: 16 }}>
                        <Pie data={stats.riskDistribution} dataKey="count" nameKey="level" outerRadius={80} label>
                          {stats.riskDistribution.map((_, i) => (
                            <Cell key={`risk-${i}`} fill={COLORS[i % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-zinc-200 bg-white p-5">
                <h2 className="font-semibold">Risk distribution (count)</h2>
                {stats.riskDistribution.length === 0 ? (
                  <p className="mt-2 text-sm text-zinc-600">No data yet.</p>
                ) : (
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={stats.riskDistribution}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="level" />
                        <YAxis allowDecimals={false} />
                        <Tooltip />
                        <Bar dataKey="count" fill="#F97316" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-zinc-200 bg-white p-5 lg:col-span-2">
                <h2 className="font-semibold">Top failure modes</h2>
                {stats.topFailureModes.length === 0 ? (
                  <p className="mt-2 text-sm text-zinc-600">No failure modes recorded yet.</p>
                ) : (
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={stats.topFailureModes} layout="vertical" margin={{ left: 24 }}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis type="number" allowDecimals={false} />
                        <YAxis type="category" dataKey="mode" width={140} />
                        <Tooltip />
                        <Bar dataKey="count" fill="#DC2626" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </section>
          </>
        ) : null}
      </main>
    </div>
  );
}
