"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import {
  AlertTriangle,
  Box,
  Compass,
  Flame,
  Loader2,
  Pencil,
  Plus,
  Printer as PrinterIcon,
  Thermometer,
  Trash2,
} from "lucide-react";
import { InnerPageShell, PageHeroHeader } from "@/components/InnerPageShell";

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

type FormState = {
  name: string;
  nozzleMm: string;
  hotendMaxC: string;
  bedMaxC: string;
  buildXMm: string;
  buildYMm: string;
  buildZMm: string;
  notes: string;
};

const EMPTY_FORM: FormState = {
  name: "",
  nozzleMm: "0.4",
  hotendMaxC: "260",
  bedMaxC: "100",
  buildXMm: "220",
  buildYMm: "220",
  buildZMm: "250",
  notes: "",
};

const PRINTER_PRESETS: Array<{
  id: string;
  label: string;
  extruderType: string;
  enclosure: string;
  form: FormState;
}> = [
  {
    id: "bambu-p1s",
    label: "Bambu Lab P1S",
    extruderType: "Direct-Drive",
    enclosure: "Enclosed",
    form: {
      name: "Bambu Lab P1S",
      nozzleMm: "0.4",
      hotendMaxC: "300",
      bedMaxC: "100",
      buildXMm: "256",
      buildYMm: "256",
      buildZMm: "256",
      notes: "Direct-Drive extruder · Enclosed CoreXY · Textured PEI",
    },
  },
  {
    id: "bambu-x1c",
    label: "Bambu Lab X1C",
    extruderType: "Direct-Drive (Hardened)",
    enclosure: "Enclosed",
    form: {
      name: "Bambu Lab X1C",
      nozzleMm: "0.4",
      hotendMaxC: "300",
      bedMaxC: "110",
      buildXMm: "256",
      buildYMm: "256",
      buildZMm: "256",
      notes: "Hardened Direct-Drive extruder · Enclosed CoreXY · Lidar ABL",
    },
  },
  {
    id: "prusa-mk4s",
    label: "Prusa MK4S",
    extruderType: "Nextruder Direct-Drive",
    enclosure: "Open Frame",
    form: {
      name: "Prusa MK4S",
      nozzleMm: "0.4",
      hotendMaxC: "290",
      bedMaxC: "120",
      buildXMm: "250",
      buildYMm: "210",
      buildZMm: "220",
      notes: "Nextruder Direct-Drive · Open frame · High-flow nozzle",
    },
  },
  {
    id: "ender-3-v3",
    label: "Creality Ender-3 V3",
    extruderType: "Direct-Drive",
    enclosure: "Open Frame",
    form: {
      name: "Creality Ender-3 V3",
      nozzleMm: "0.4",
      hotendMaxC: "300",
      bedMaxC: "110",
      buildXMm: "220",
      buildYMm: "220",
      buildZMm: "250",
      notes: "Direct-Drive extruder · Open frame CoreXZ",
    },
  },
  {
    id: "ender-3-v2",
    label: "Creality Ender-3 V2",
    extruderType: "Bowden (PTFE-Lined)",
    enclosure: "Open Frame",
    form: {
      name: "Creality Ender-3 V2",
      nozzleMm: "0.4",
      hotendMaxC: "260",
      bedMaxC: "100",
      buildXMm: "220",
      buildYMm: "220",
      buildZMm: "250",
      notes: "Bowden PTFE-lined hotend (260 °C max) · Open frame",
    },
  },
];

function normalizeNozzle(val: number | string): number {
  const num = Number(val);
  return Number.isFinite(num) ? Number(num.toFixed(2)) : 0.4;
}

function toForm(p: Printer): FormState {
  return {
    name: p.name,
    nozzleMm: String(normalizeNozzle(p.nozzle_mm)),
    hotendMaxC: String(p.hotend_max_c),
    bedMaxC: String(p.bed_max_c),
    buildXMm: String(p.build_x_mm),
    buildYMm: String(p.build_y_mm),
    buildZMm: String(p.build_z_mm),
    notes: p.notes ?? "",
  };
}

function toBody(f: FormState) {
  return {
    name: f.name.trim(),
    nozzleMm: normalizeNozzle(f.nozzleMm),
    hotendMaxC: Number(f.hotendMaxC),
    bedMaxC: Number(f.bedMaxC),
    buildXMm: Number(f.buildXMm),
    buildYMm: Number(f.buildYMm),
    buildZMm: Number(f.buildZMm),
    notes: f.notes.trim() || null,
  };
}

export default function PrintersPage() {
  const router = useRouter();
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const sessionUserId = session?.user?.id ?? null;

  const [printers, setPrinters] = useState<Printer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const editor = useRef<HTMLFormElement>(null);
  function focusEditor() {
    editor.current?.scrollIntoView({ block: "start" });
    editor.current?.querySelector<HTMLInputElement>("#printer-name")?.focus({ preventScroll: true });
  }

  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [selectedPresetId, setSelectedPresetId] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/printers");
      if (res.status === 401) {
        router.replace("/auth");
        return;
      }
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error ? String(data.error) : "Could not load printers.");
      const rawList = Array.isArray(data?.printers)
        ? (data.printers as Printer[])
        : [];
      setPrinters(
        rawList.map((item) => ({
          ...item,
          nozzle_mm: normalizeNozzle(item.nozzle_mm),
        }))
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load printers.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    if (sessionPending) return;
    if (!sessionUserId) {
      setLoading(false);
      router.replace("/auth");
      return;
    }
    void load();
  }, [sessionPending, sessionUserId, router, load]);

  function set<K extends keyof FormState>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) {
      setError("Printer name is required.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(editingId ? `/api/printers/${editingId}` : "/api/printers", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toBody(form)),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error ? String(data.error) : "Could not save printer.");
      setForm(EMPTY_FORM);
      setEditingId(null);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save printer.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/printers/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error ? String(data.error) : "Could not delete printer.");
      }
      setConfirmDeleteId(null);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete printer.");
    } finally {
      setDeletingId(null);
    }
  }

  const fields: Array<[keyof FormState, string, string]> = [
    ["nozzleMm", "Nozzle (mm)", "0.4"],
    ["hotendMaxC", "Hotend max (°C)", "260"],
    ["bedMaxC", "Bed max (°C)", "100"],
    ["buildXMm", "Build X (mm)", "220"],
    ["buildYMm", "Build Y (mm)", "220"],
    ["buildZMm", "Build Z (mm)", "250"],
  ];

function BuildVolumeSchematic({ xMm, yMm, zMm }: { xMm: number; yMm: number; zMm: number }) {
  const maxDim = Math.max(xMm, yMm, zMm, 1);
  const w = Math.max(28, Math.round((xMm / maxDim) * 62));
  const h = Math.max(28, Math.round((zMm / maxDim) * 60));
  const d = Math.max(14, Math.round((yMm / maxDim) * 26));

  // Front bottom-left corner anchored neatly in 148x112 box
  const fx = 24;
  const fy = 92;
  const dx = Math.round(d * 0.85);
  const dy = Math.round(d * 0.55);

  const fTopY = fy - h;
  const bx = fx + dx;
  const by = fy - dy;
  const bTopY = by - h;
  const volumeLiters = ((xMm * yMm * zMm) / 1_000_000).toFixed(1);

  return (
    <div className="flex flex-col items-center rounded-xl border border-white/10 bg-slate-800/70 p-2.5">
      <svg
        width="136"
        height="104"
        viewBox="0 0 148 112"
        className="shrink-0"
        role="img"
        aria-label={`Build volume ${xMm} by ${yMm} by ${zMm} millimeters`}
      >
        {/* Back dashed wireframe edges */}
        <line x1={bx} y1={bTopY} x2={bx} y2={by} stroke="#94A3B8" strokeWidth="1" strokeDasharray="3 2" />
        <line x1={bx} y1={by} x2={bx + w} y2={by} stroke="#94A3B8" strokeWidth="1" strokeDasharray="3 2" />
        <line x1={fx} y1={fy} x2={bx} y2={by} stroke="#94A3B8" strokeWidth="1" strokeDasharray="3 2" />

        {/* Heated build plate base */}
        <polygon
          points={`${fx},${fy} ${fx + w},${fy} ${bx + w},${by} ${bx},${by}`}
          fill="rgba(234, 88, 12, 0.16)"
          stroke="#F97316"
          strokeWidth="1.5"
        />

        {/* Top perimeter */}
        <polygon
          points={`${fx},${fTopY} ${fx + w},${fTopY} ${bx + w},${bTopY} ${bx},${bTopY}`}
          fill="rgba(56, 189, 248, 0.10)"
          stroke="#475569"
          strokeWidth="1.2"
        />

        {/* Visible front & right vertical pillars */}
        <rect
          x={fx}
          y={fTopY}
          width={w}
          height={h}
          fill="rgba(56, 189, 248, 0.06)"
          stroke="#7DD3FC"
          strokeWidth="1.3"
        />
        <line x1={fx + w} y1={fTopY} x2={bx + w} y2={bTopY} stroke="#7DD3FC" strokeWidth="1.3" />
        <line x1={bx + w} y1={bTopY} x2={bx + w} y2={by} stroke="#7DD3FC" strokeWidth="1.3" />
        <line x1={fx + w} y1={fy} x2={bx + w} y2={by} stroke="#7DD3FC" strokeWidth="1.3" />

        {/* Dimension labels */}
        <text x={fx + w / 2} y={fy + 13} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#E2E8F0">
          X {xMm}
        </text>
        <text x={fx - 11} y={fTopY + h / 2 + 3} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#F97316">
          Z {zMm}
        </text>
        <text x={bx + w + 8} y={by + 11} textAnchor="start" fontSize="9.5" fontWeight="700" fill="#CBD5E1">
          Y {yMm}
        </text>
      </svg>
      <span className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-slate-300">
        <Box className="h-3 w-3 text-orange-300" aria-hidden="true" />
        {volumeLiters} L volume
      </span>
    </div>
  );
}

  return (
    <InnerPageShell maxWidthClass="max-w-5xl">
      <PageHeroHeader
        title="Printers"
        rightSlot={printers.length > 0 && (
          <button type="button" className="btn-secondary px-4 py-2" onClick={focusEditor}>
            {editingId ? <Pencil size={15} /> : <Plus size={15} />}
            {editingId ? "Continue editing" : "Add printer"}
          </button>
        )}
        description="Manage build volumes and thermal limits for your printers."
      />

      {error && (
        <div role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-red-400/25 bg-red-400/10 p-4 text-sm text-danger">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {error}
        </div>
      )}

      <section aria-label="Saved printers" className="mt-6">
        {loading ? (
          <div className="grid gap-4 md:grid-cols-2" aria-label="Loading saved printers">
            {Array.from({ length: 2 }).map((_, i) => (
              <div
                key={i}
                className="h-56 animate-pulse glass-card rounded-2xl p-5"
              >
                <div className="flex items-center justify-between">
                  <div className="h-5 w-36 rounded bg-slate-700" />
                  <div className="h-5 w-24 rounded-full bg-slate-700" />
                </div>
                <div className="mt-5 grid grid-cols-2 gap-4">
                  <div className="space-y-3">
                    <div className="h-6 rounded bg-slate-800/70" />
                    <div className="h-6 rounded bg-slate-800/70" />
                  </div>
                  <div className="h-28 rounded-xl bg-slate-800/70" />
                </div>
              </div>
            ))}
          </div>
        ) : printers.length === 0 ? (
          <div className="glass-card rounded-2xl p-6 text-center">
            <p className="font-semibold text-ink-primary">No printers yet</p>
            <p className="mt-1 text-sm text-slate-300">Choose a preset below or enter your printer’s limits.</p>
          </div>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {printers.map((p) => {
              const isAllMetal = p.hotend_max_c > 260;
              const hotendPct = Math.max(12, Math.min(100, Math.round((p.hotend_max_c / 350) * 100)));
              const bedPct = Math.max(8, Math.min(100, Math.round((p.bed_max_c / 150) * 100)));

              return (
                <li
                  key={p.id}
                  className="glass-card min-w-0 rounded-2xl p-5 tabular-nums"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <h3 className="flex items-center gap-2 font-bold text-ink-primary">
                        <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-orange-400/10 text-orange-300">
                          <PrinterIcon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <span className="truncate">{p.name}</span>
                      </h3>
                      <p className="mt-1 text-xs font-medium text-ink-secondary">
                        {normalizeNozzle(p.nozzle_mm)} mm nozzle · {p.build_x_mm} × {p.build_y_mm} × {p.build_z_mm} mm
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                        isAllMetal
                          ? "border-emerald-400/25 bg-emerald-400/10 text-safe"
                          : "border-amber-400/25 bg-amber-400/10 text-warn"
                      }`}
                    >
                      {isAllMetal ? "All-Metal > 260 °C" : "PTFE ≤ 260 °C"}
                    </span>
                  </div>

                  <div className="mt-4 grid items-center gap-4 sm:grid-cols-[1fr_auto]">
                    {/* Thermal Envelope Bars */}
                    <div className="space-y-3">
                      <div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="inline-flex items-center gap-1 font-semibold text-slate-200">
                            <Flame className="h-3.5 w-3.5 text-danger" aria-hidden="true" />
                            Hotend max
                          </span>
                          <span className="font-bold text-ink-primary">{p.hotend_max_c} °C</span>
                        </div>
                        <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-800/70">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#F97316] to-[#F87171] transition-all duration-300"
                            style={{ width: `${hotendPct}%` }}
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="inline-flex items-center gap-1 font-semibold text-slate-200">
                            <Thermometer className="h-3.5 w-3.5 text-warn" aria-hidden="true" />
                            Bed max
                          </span>
                          <span className="font-bold text-ink-primary">{p.bed_max_c} °C</span>
                        </div>
                        <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-800/70">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-amber-500 to-orange-500 transition-all duration-300"
                            style={{ width: `${bedPct}%` }}
                          />
                        </div>
                      </div>

                      {p.notes ? (
                        <p className="break-words pt-1 text-xs text-slate-300">
                          {p.notes}
                        </p>
                      ) : null}
                    </div>

                    <BuildVolumeSchematic
                      xMm={p.build_x_mm}
                      yMm={p.build_y_mm}
                      zMm={p.build_z_mm}
                    />
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2 border-t border-white/10 pt-3">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(p.id);
                        setForm(toForm(p));
                        focusEditor();
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm font-semibold text-slate-100 transition-colors hover:border-orange-400 hover:bg-orange-400/10"
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" /> Edit
                    </button>
                    {confirmDeleteId === p.id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleDelete(p.id)}
                          disabled={deletingId === p.id}
                          className="rounded-lg bg-red-600 px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50"
                        >
                          {deletingId === p.id ? "Deleting…" : "Confirm delete"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm font-semibold text-slate-200"
                        >
                          Keep it
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(p.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-400/25 bg-slate-900 px-3 py-1.5 text-sm font-semibold text-danger transition-colors hover:bg-red-400/10"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete
                      </button>
                    )}
                    <Link
                      href={`/inspect?copilot=open&copilotMode=dfam&printerId=${encodeURIComponent(p.id)}`}
                      className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-canvas-raised px-3 py-1.5 text-xs font-semibold text-orange-300 transition-colors hover:border-primary/50 hover:bg-orange-400/10"
                    >
                      <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                      Open in AI Copilot →
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <form
        ref={editor}
        onSubmit={handleSubmit}
        className="glass-card mt-5 scroll-mt-20 rounded-2xl p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold text-ink-primary">{editingId ? "Edit printer" : "Add a printer"}</h2>
          {!editingId && (
            <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2 text-xs font-semibold text-slate-300">
              <label htmlFor="printer-preset">Quick Printer Preset</label>
              <select
                id="printer-preset"
                name="printerPreset"
                value={selectedPresetId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedPresetId(id);
                  const preset = PRINTER_PRESETS.find((p) => p.id === id);
                  if (preset) {
                    setForm(preset.form);
                  }
                }}
                className="min-w-0 max-w-full rounded-lg border border-slate-700 bg-canvas-raised px-2.5 py-1.5 text-xs font-medium text-ink-primary focus:border-primary focus:outline-none"
              >
                <option value="">Choose a preset…</option>
                {PRINTER_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label} ({p.extruderType} · {p.enclosure})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="sm:col-span-2 lg:col-span-3">
            <label htmlFor="printer-name" className="block text-sm font-semibold text-slate-100">
              Name
            </label>
            <input
              id="printer-name"
              name="name"
              autoComplete="off"
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="e.g. Prusa MK4"
              required
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-normal focus:border-primary focus:outline-none"
            />
          </div>
          {fields.map(([key, label, ph]) => {
            const fieldId = `printer-${key}`;
            return (
              <div key={key}>
                <label htmlFor={fieldId} className="block text-sm font-semibold text-slate-100">
                  {label}
                </label>
                <input
                  id={fieldId}
                  name={key}
                  type="number"
                  step="any"
                  min="0"
                  value={form[key]}
                  onChange={(e) => set(key, e.target.value)}
                  placeholder={ph}
                  required
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-normal focus:border-primary focus:outline-none"
                />
              </div>
            );
          })}
          <div className="sm:col-span-2 lg:col-span-3">
            <label htmlFor="printer-notes" className="block text-sm font-semibold text-slate-100">
              Notes (optional)
            </label>
            <input
              id="printer-notes"
              name="notes"
              autoComplete="off"
              value={form.notes}
              onChange={(e) => set("notes", e.target.value)}
              placeholder="e.g. Enclosed, PEI sheet"
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-normal focus:border-primary focus:outline-none"
            />
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-canvas-base shadow-sm transition-colors hover:bg-primary-hover disabled:opacity-50"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            <Plus className="h-4 w-4" aria-hidden="true" />
            {editingId ? "Save changes" : "Add printer"}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm(EMPTY_FORM);
              }}
              className="rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-700"
            >
              Cancel edit
            </button>
          )}
        </div>
      </form>
    </InnerPageShell>
  );
}
