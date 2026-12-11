"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { authClient } from "@/lib/auth-client";

type FilamentType = "PLA" | "PETG" | "ABS" | "ASA" | "TPU";
const FILAMENTS: FilamentType[] = ["PLA", "PETG", "ABS", "ASA", "TPU"];
type SpeedUnit = "mm/min" | "mm/s";

function asRecord(v: unknown): Record<string, unknown> {
  return typeof v === "object" && v !== null ? (v as Record<string, unknown>) : {};
}

export default function SettingsPage() {
  const { data: session, isPending } = authClient.useSession();
  const [defaultFilament, setDefaultFilament] = useState<FilamentType>("PLA");
  const [speedUnit, setSpeedUnit] = useState<SpeedUnit>("mm/min");
  const [loadingPrefs, setLoadingPrefs] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/user/preferences")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        const prefs = asRecord(asRecord(data).preferences ?? data);
        const f = prefs.defaultFilament ?? prefs.default_filament;
        const s = prefs.speedUnit ?? prefs.speed_unit;
        if (typeof f === "string" && (FILAMENTS as readonly string[]).includes(f)) {
          setDefaultFilament(f as FilamentType);
        }
        if (s === "mm/min" || s === "mm/s") setSpeedUnit(s);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setLoadingPrefs(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedMsg(null);
    try {
      const res = await fetch("/api/user/preferences", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ defaultFilament, speedUnit }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error ? String(data.error) : "Could not save preferences.");
      }
      setSavedMsg("Preferences saved.");
    } catch (e2) {
      setError(e2 instanceof Error ? e2.message : "Could not save preferences.");
    } finally {
      setSaving(false);
    }
  }

  const user = session?.user ?? null;

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-zinc-900">
      <Navbar />
      <main className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-10">
        <h1 className="text-2xl font-bold sm:text-3xl">Settings</h1>
        <p className="mt-1 text-sm text-zinc-600 sm:text-base">Your account and your default print preferences.</p>

        <section
          className="mt-6 rounded-xl border border-zinc-200 bg-white p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-orange-500/40 hover:shadow-md"
          aria-label="Account"
        >
          <h2 className="font-semibold">Account</h2>
          {isPending ? (
            <p className="mt-2 flex items-center gap-2 text-sm text-zinc-600">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Loading session…
            </p>
          ) : user ? (
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex flex-wrap gap-2">
                <dt className="w-28 font-semibold text-zinc-500">Name</dt>
                <dd>{user.name || "—"}</dd>
              </div>
              <div className="flex flex-wrap gap-2">
                <dt className="w-28 font-semibold text-zinc-500">Email</dt>
                <dd>{user.email}</dd>
              </div>
              <div className="flex flex-wrap gap-2">
                <dt className="w-28 font-semibold text-zinc-500">Email verified</dt>
                <dd>{user.emailVerified ? "Yes" : "No"}</dd>
              </div>
            </dl>
          ) : (
            <p className="mt-2 text-sm text-zinc-600">
              You are not signed in.{" "}
              <a href="/auth" className="text-orange-700 underline">
                Sign in
              </a>{" "}
              to see your account.
            </p>
          )}
        </section>

        <form
          onSubmit={handleSave}
          className="mt-6 rounded-xl border border-zinc-200 bg-white p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-orange-500/40 hover:shadow-md"
        >
          <h2 className="font-semibold">Default preferences</h2>
          {loadingPrefs ? (
            <p className="mt-2 flex items-center gap-2 text-sm text-zinc-600">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Loading preferences…
            </p>
          ) : (
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="defaultFilament" className="block text-sm font-semibold">
                  Default filament
                </label>
                <select
                  id="defaultFilament"
                  value={defaultFilament}
                  onChange={(e) => setDefaultFilament(e.target.value as FilamentType)}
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
                <label htmlFor="speedUnit" className="block text-sm font-semibold">
                  Speed unit
                </label>
                <select
                  id="speedUnit"
                  value={speedUnit}
                  onChange={(e) => setSpeedUnit(e.target.value as SpeedUnit)}
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2"
                >
                  <option value="mm/min">mm/min</option>
                  <option value="mm/s">mm/s</option>
                </select>
                <p className="mt-1 text-xs text-zinc-500">Speeds in telemetry are stored as mm/min.</p>
              </div>
            </div>
          )}

          {error && (
            <div role="alert" className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {error}
            </div>
          )}
          {savedMsg && (
            <p className="mt-4 flex items-center gap-2 text-sm text-green-700">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              {savedMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="mt-4 rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save preferences"}
          </button>
        </form>
      </main>
    </div>
  );
}
