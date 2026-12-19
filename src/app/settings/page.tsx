"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  Flame,
  Gauge,
  User as UserIcon,
} from "lucide-react";
import { InnerPageShell, PageHeroHeader } from "@/components/InnerPageShell";
import { authClient } from "@/lib/auth-client";

type FilamentType = "PLA" | "PETG" | "ABS" | "ASA" | "TPU";
const FILAMENTS: FilamentType[] = ["PLA", "PETG", "ABS", "ASA", "TPU"];
type SpeedUnit = "mm/min" | "mm/s";

const FILAMENT_META: Record<
  FilamentType,
  { subtitle: string; nozzle: string; bed: string }
> = {
  PLA: { subtitle: "Standard Biopolymer", nozzle: "190–225 °C", bed: "50–65 °C" },
  PETG: { subtitle: "Tough Functional", nozzle: "225–250 °C", bed: "70–85 °C" },
  ABS: { subtitle: "High-Heat Engineering", nozzle: "235–265 °C", bed: "95–110 °C" },
  ASA: { subtitle: "UV / Weather Resistant", nozzle: "240–270 °C", bed: "95–110 °C" },
  TPU: { subtitle: "Flexible Elastomer", nozzle: "215–240 °C", bed: "40–60 °C" },
};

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
    if (isPending) return;
    if (!session?.user) {
      setLoadingPrefs(false);
      return;
    }

    let cancelled = false;
    setLoadingPrefs(true);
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
  }, [isPending, session?.user?.id]);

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
    <InnerPageShell maxWidthClass="max-w-3xl">
      <PageHeroHeader
        title="Settings"
        description="Choose the default material and speed units for inspections."
      />

      <section
        className="glass-card mt-5 rounded-2xl p-5 tabular-nums"
        aria-label="Account"
      >
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-orange-400/10 text-orange-300">
            <UserIcon className="h-4 w-4" aria-hidden="true" />
          </span>
          <h2 className="font-semibold text-ink-primary">Account</h2>
        </div>
        {isPending ? (
          <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_1.6fr_1fr]" aria-label="Loading account session">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="h-16 animate-pulse rounded-xl border border-white/10 bg-canvas-raised"
              />
            ))}
          </div>
        ) : user ? (
          <dl className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="min-w-0 break-words text-sm">
              <dt className="text-xs font-semibold uppercase tracking-wide text-ink-secondary">Name</dt>
              <dd className="mt-0.5 font-semibold text-ink-primary">{user.name || "—"}</dd>
            </div>
            <div className="min-w-0 break-words text-sm">
              <dt className="text-xs font-semibold uppercase tracking-wide text-ink-secondary">Email</dt>
              <dd className="mt-0.5 truncate font-semibold text-ink-primary" title={user.email}>{user.email}</dd>
            </div>
            <div className="min-w-0 break-words text-sm">
              <dt className="text-xs font-semibold uppercase tracking-wide text-ink-secondary">Email verified</dt>
              <dd className={user.emailVerified ? "mt-0.5 font-semibold text-safe" : "mt-0.5 font-semibold text-warn"}>{user.emailVerified ? "Verified" : "Pending"}</dd>
            </div>
          </dl>
        ) : (
          <p className="mt-3 text-sm text-slate-300">
            You are not signed in.{" "}
            <Link href="/auth" className="font-semibold text-orange-300 underline">
              Sign in
            </Link>{" "}
            to see your account.
          </p>
        )}
      </section>

      <form
        onSubmit={handleSave}
        className="glass-card mt-5 rounded-2xl p-5 tabular-nums"
      >
        <h2 className="font-semibold text-ink-primary">Default preferences</h2>
        {loadingPrefs ? (
          <div className="mt-4 space-y-5" aria-label="Loading preferences">
            <div className="grid gap-2.5 sm:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div
                  key={i}
                  className="h-24 animate-pulse rounded-xl border border-white/10 bg-canvas-raised"
                />
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="h-20 animate-pulse rounded-xl border border-white/10 bg-canvas-raised" />
              <div className="h-20 animate-pulse rounded-xl border border-white/10 bg-canvas-raised" />
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-6">
            <div>
              <span className="flex items-center gap-1.5 text-sm font-semibold text-ink-primary">
                <Flame className="h-4 w-4 text-orange-300" aria-hidden="true" />
                Default filament
              </span>
              <p className="mt-0.5 text-xs text-ink-secondary">
                Select the material pre-loaded when starting a new inspection.
              </p>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-3" role="radiogroup" aria-label="Default filament">
                {FILAMENTS.map((f) => {
                  const meta = FILAMENT_META[f];
                  const active = defaultFilament === f;
                  return (
                    <button
                      key={f}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setDefaultFilament(f)}
                      className={`rounded-xl border p-3 text-left transition-all duration-150 ${
                        active
                          ? "border-primary bg-orange-400/10 ring-2 ring-orange-500/20 shadow-sm"
                          : "border-white/10 bg-slate-900 hover:border-orange-400/25 hover:bg-orange-400/10"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-ink-primary">{f}</span>
                        {active && <CheckCircle2 className="h-4 w-4 text-orange-300" aria-hidden="true" />}
                      </div>
                      <p className="mt-0.5 text-[11px] font-medium text-ink-secondary">{meta.subtitle}</p>
                      <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                        <span className="font-mono tabular-nums text-slate-300">
                          Nozzle {meta.nozzle}
                        </span>
                        <span className="font-mono tabular-nums text-slate-300">
                          Bed {meta.bed}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="flex items-center gap-1.5 text-sm font-semibold text-ink-primary">
                <Gauge className="h-4 w-4 text-orange-300" aria-hidden="true" />
                Speed unit
              </span>
              <p className="mt-0.5 text-xs text-ink-secondary">
                G-code F-parameters store mm/min natively; choose your preferred display emphasis.
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Speed unit">
                {(["mm/s", "mm/min"] as const).map((unit) => {
                  const active = speedUnit === unit;
                  return (
                    <button
                      key={unit}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setSpeedUnit(unit)}
                      className={`rounded-xl border p-3.5 text-left transition-all duration-150 ${
                        active
                          ? "border-primary bg-orange-400/10 ring-2 ring-orange-500/20 shadow-sm"
                          : "border-white/10 bg-slate-900 hover:border-orange-400/25 hover:bg-orange-400/10"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-ink-primary">{unit}</span>
                        {active && <CheckCircle2 className="h-4 w-4 text-orange-300" aria-hidden="true" />}
                      </div>
                      <p className="mt-1 text-xs text-slate-300">
                        {unit === "mm/s"
                          ? "Slicer-friendly per-second feedrate (e.g. Cura, OrcaSlicer, PrusaSlicer)"
                          : "Native firmware G-code F-value in millimeters per minute"}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-slate-800/70 px-3.5 py-2.5 text-xs text-slate-200">
                <ArrowRightLeft className="h-3.5 w-3.5 text-orange-300" aria-hidden="true" />
                <span className="font-semibold">Live conversion preview:</span>
                <span>
                  {speedUnit === "mm/s"
                    ? "60 mm/s = 3,600 mm/min (stored telemetry: F3600)"
                    : "3,600 mm/min = 60 mm/s (slicer UI equivalent)"}
                </span>
              </div>
            </div>
          </div>
        )}

        {error && (
          <div role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-red-400/25 bg-red-400/10 p-3 text-sm text-danger">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            {error}
          </div>
        )}
        {savedMsg && (
          <p className="mt-4 flex items-center gap-2 text-sm font-semibold text-safe">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            {savedMsg}
          </p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="mt-5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-canvas-base shadow-sm transition-colors hover:bg-primary-hover disabled:opacity-50"
        >
          {saving ? "Saving…" : "Save preferences"}
        </button>
      </form>
    </InnerPageShell>
  );
}
