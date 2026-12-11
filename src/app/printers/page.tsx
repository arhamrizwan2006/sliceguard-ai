"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Loader2, Pencil, Plus, Printer as PrinterIcon, Trash2 } from "lucide-react";
import { Navbar } from "@/components/Navbar";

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

function toForm(p: Printer): FormState {
  return {
    name: p.name,
    nozzleMm: String(p.nozzle_mm),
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
    nozzleMm: Number(f.nozzleMm),
    hotendMaxC: Number(f.hotendMaxC),
    bedMaxC: Number(f.bedMaxC),
    buildXMm: Number(f.buildXMm),
    buildYMm: Number(f.buildYMm),
    buildZMm: Number(f.buildZMm),
    notes: f.notes.trim() || null,
  };
}

export default function PrintersPage() {
  const [printers, setPrinters] = useState<Printer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/printers");
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error ? String(data.error) : "Could not load printers.");
      setPrinters(Array.isArray(data?.printers) ? (data.printers as Printer[]) : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load printers.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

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

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-zinc-900">
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
        <h1 className="text-2xl font-bold sm:text-3xl">Printers</h1>
        <p className="mt-1 text-sm text-zinc-600 sm:text-base">
          Save your 3D printers once, then pick one when you inspect a file.
        </p>

        {error && (
          <div role="alert" className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 rounded-xl border border-zinc-200 bg-white p-5 transition-all duration-200 hover:border-orange-500/40 hover:shadow-md">
          <h2 className="font-semibold">{editingId ? "Edit printer" : "Add a printer"}</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="block text-sm font-semibold sm:col-span-2">
              Name
              <input
                value={form.name}
                onChange={(e) => set("name", e.target.value)}
                placeholder="e.g. Prusa MK4"
                required
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 font-normal"
              />
            </label>
            {fields.map(([key, label, ph]) => (
              <label key={key} className="block text-sm font-semibold">
                {label}
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={form[key]}
                  onChange={(e) => set(key, e.target.value)}
                  placeholder={ph}
                  required
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 font-normal"
                />
              </label>
            ))}
            <label className="block text-sm font-semibold sm:col-span-2">
              Notes (optional)
              <input
                value={form.notes}
                onChange={(e) => set("notes", e.target.value)}
                placeholder="e.g. Enclosed, PEI sheet"
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 font-normal"
              />
            </label>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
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
                className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-semibold"
              >
                Cancel edit
              </button>
            )}
          </div>
        </form>

        <section aria-label="Saved printers" className="mt-6">
          {loading ? (
            <p className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-white p-5 text-sm text-zinc-600">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Loading printers…
            </p>
          ) : printers.length === 0 ? (
            <div className="rounded-xl border border-zinc-200 bg-white p-6 text-center">
              <p className="font-semibold">No printers yet</p>
              <p className="mt-1 text-sm text-zinc-600">Add your first printer above to use it in inspections.</p>
            </div>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2">
              {printers.map((p) => (
                <li
                  key={p.id}
                  className="rounded-xl border border-zinc-200 bg-white p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-orange-500/40 hover:shadow-md"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="flex items-center gap-2 font-semibold">
                        <PrinterIcon className="h-4 w-4 text-[#EA580C]" aria-hidden="true" />
                        {p.name}
                      </h3>
                      <p className="mt-1 text-sm text-zinc-600">
                        {p.nozzle_mm} mm nozzle · Hotend {p.hotend_max_c} °C · Bed {p.bed_max_c} °C
                      </p>
                      <p className="text-sm text-zinc-600">
                        Build {p.build_x_mm} × {p.build_y_mm} × {p.build_z_mm} mm
                      </p>
                      {p.notes ? <p className="mt-1 text-sm text-zinc-500">{p.notes}</p> : null}
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(p.id);
                        setForm(toForm(p));
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-semibold"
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
                          className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-semibold"
                        >
                          Keep it
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(p.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-1.5 text-sm font-semibold text-red-700"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
