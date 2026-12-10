"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Loader2, Search, Trash2, X } from "lucide-react";
import { Navbar } from "@/components/Navbar";

type FailureMode = { mode: string; severity: string; zZone?: string | null };
type SlicerFix = { setting: string; current: string; recommended: string };
type AnalysisRecord = {
  id: string;
  fileName: string;
  filamentType: string;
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
function normalize(raw: unknown): AnalysisRecord {
  const o = asRecord(raw);
  const modes = Array.isArray(o.failureModes) ? o.failureModes : Array.isArray(o.failure_modes) ? o.failure_modes : [];
  const fixes = Array.isArray(o.slicerFixes) ? o.slicerFixes : Array.isArray(o.slicer_fixes) ? o.slicer_fixes : [];
  return {
    id: typeof o.id === "string" ? o.id : "",
    fileName: typeof o.fileName === "string" ? o.fileName : typeof o.file_name === "string" ? o.file_name : "unknown.gcode",
    filamentType: typeof o.filamentType === "string" ? o.filamentType : typeof o.filament_type === "string" ? o.filament_type : "",
    riskScore: typeof o.riskScore === "number" ? o.riskScore : typeof o.risk_score === "number" ? o.risk_score : 0,
    riskLevel: typeof o.riskLevel === "string" ? o.riskLevel : typeof o.risk_level === "string" ? o.risk_level : "unknown",
    diagnosisSummary:
      typeof o.diagnosisSummary === "string"
        ? o.diagnosisSummary
        : typeof o.diagnosis_summary === "string"
          ? o.diagnosis_summary
          : typeof o.summary === "string"
            ? o.summary
            : "",
    failureModes: modes.map((m) => {
      const r = asRecord(m);
      return {
        mode: typeof r.mode === "string" ? r.mode : typeof r.name === "string" ? r.name : "Unknown",
        severity: typeof r.severity === "string" ? r.severity : "medium",
        zZone: typeof r.zZone === "string" ? r.zZone : typeof r.z_zone === "string" ? r.z_zone : null,
      };
    }),
    slicerFixes: fixes.map((f) => {
      const r = asRecord(f);
      return {
        setting: typeof r.setting === "string" ? r.setting : typeof r.name === "string" ? r.name : "Setting",
        current: typeof r.current === "string" ? r.current : "—",
        recommended: typeof r.recommended === "string" ? r.recommended : "—",
      };
    }),
    createdAt: typeof o.createdAt === "string" ? o.createdAt : typeof o.created_at === "string" ? o.created_at : null,
  };
}

const RISK_LEVELS = ["", "low", "medium", "high", "critical"] as const;

export default function HistoryPage() {
  const [items, setItems] = useState<AnalysisRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [riskLevel, setRiskLevel] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<AnalysisRecord | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const load = useCallback(async (p: number, q: string, risk: string) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: String(p), limit: "10" });
      if (q) params.set("search", q);
      if (risk) params.set("riskLevel", risk);
      const res = await fetch(`/api/analyses?${params.toString()}`);
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error ? String(data.error) : "Could not load history.");
      setItems(Array.isArray(data?.items) ? data.items.map(normalize) : []);
      setTotal(typeof data?.total === "number" ? data.total : 0);
      setPage(typeof data?.page === "number" ? data.page : p);
      setTotalPages(typeof data?.totalPages === "number" ? data.totalPages : 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load history.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(page, search, riskLevel);
  }, [page, search, riskLevel, load]);

  async function handleDelete(id: string) {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/analyses/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error ? String(data.error) : "Could not delete this analysis.");
      }
      setSelected(null);
      await load(page, search, riskLevel);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete this analysis.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-zinc-900">
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
        <h1 className="text-2xl font-bold sm:text-3xl">Inspection history</h1>
        <p className="mt-1 text-sm text-zinc-600 sm:text-base">
          {total} inspection{total === 1 ? "" : "s"} in total. Search, filter by risk, and open any result.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setSearch(searchInput.trim());
          }}
          className="mt-6 flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-4 sm:flex-row"
        >
          <label className="relative flex-1">
            <span className="sr-only">Search inspections</span>
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" aria-hidden="true" />
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by file name…"
              className="w-full rounded-lg border border-zinc-300 py-2 pl-9 pr-3 text-sm"
            />
          </label>
          <select
            value={riskLevel}
            onChange={(e) => {
              setRiskLevel(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by risk level"
            className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
          >
            {RISK_LEVELS.map((r) => (
              <option key={r} value={r}>
                {r === "" ? "All risk levels" : r}
              </option>
            ))}
          </select>
          <button type="submit" className="rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700">
            Search
          </button>
        </form>

        {error && (
          <div role="alert" className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            {error}
          </div>
        )}

        {loading ? (
          <p className="mt-4 flex items-center gap-2 rounded-xl border border-zinc-200 bg-white p-5 text-sm text-zinc-600">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Loading history…
          </p>
        ) : items.length === 0 ? (
          <div className="mt-4 rounded-xl border border-zinc-200 bg-white p-6 text-center">
            <p className="font-semibold">No inspections found</p>
            <p className="mt-1 text-sm text-zinc-600">Try a different search, or run your first inspection.</p>
          </div>
        ) : (
          <ul className="mt-4 space-y-3">
            {items.map((a) => (
              <li key={a.id} className="rounded-xl border border-zinc-200 bg-white p-4">
                <button type="button" onClick={() => setSelected(a)} className="w-full text-left">
                  <span className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">{a.fileName}</span>
                    <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-semibold">
                      Risk {a.riskScore} · {a.riskLevel}
                    </span>
                  </span>
                  <span className="mt-1 block text-sm text-zinc-600">
                    {a.filamentType}
                    {a.createdAt ? ` · ${new Date(a.createdAt).toLocaleString()}` : ""}
                  </span>
                  {a.diagnosisSummary ? (
                    <span className="mt-1 line-clamp-2 block text-sm text-zinc-500">{a.diagnosisSummary}</span>
                  ) : null}
                </button>
                <span className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setSelected(a)}
                    className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-semibold"
                  >
                    View details
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(a.id)}
                    disabled={deletingId === a.id}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-1.5 text-sm font-semibold text-red-700 disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    {deletingId === a.id ? "Deleting…" : "Delete"}
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-6 flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold disabled:opacity-50"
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
            className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold disabled:opacity-50"
          >
            Next
          </button>
        </div>
      </main>

      {selected && (
        <div role="dialog" aria-modal="true" aria-label={`Details for ${selected.fileName}`} className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-6">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-t-xl bg-white p-5 sm:rounded-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">{selected.fileName}</h2>
                <p className="text-sm text-zinc-600">
                  Risk {selected.riskScore} · {selected.riskLevel} · {selected.filamentType}
                </p>
              </div>
              <button type="button" onClick={() => setSelected(null)} aria-label="Close details" className="rounded-lg border border-zinc-200 p-2">
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-zinc-700">{selected.diagnosisSummary || "No summary."}</p>
            <h3 className="mt-4 font-semibold">Failure modes</h3>
            {selected.failureModes.length === 0 ? (
              <p className="mt-1 text-sm text-zinc-600">None recorded.</p>
            ) : (
              <ul className="mt-2 space-y-2 text-sm">
                {selected.failureModes.map((m, i) => (
                  <li key={`${m.mode}-${i}`} className="rounded-lg border border-zinc-200 p-3">
                    <span className="font-semibold">{m.mode}</span> · {m.severity}
                    {m.zZone ? ` · Z-zone: ${m.zZone}` : ""}
                  </li>
                ))}
              </ul>
            )}
            <h3 className="mt-4 font-semibold">Slicer fixes</h3>
            {selected.slicerFixes.length === 0 ? (
              <p className="mt-1 text-sm text-zinc-600">None recorded.</p>
            ) : (
              <ul className="mt-2 space-y-2 text-sm">
                {selected.slicerFixes.map((f, i) => (
                  <li key={`${f.setting}-${i}`} className="rounded-lg border border-zinc-200 p-3">
                    <span className="font-semibold">{f.setting}:</span> {f.current} →{" "}
                    <span className="font-semibold text-green-700">{f.recommended}</span>
                  </li>
                ))}
              </ul>
            )}
            <button
              type="button"
              onClick={() => void handleDelete(selected.id)}
              disabled={deletingId === selected.id}
              className="mt-5 inline-flex items-center gap-1 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              {deletingId === selected.id ? "Deleting…" : "Delete this analysis"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
