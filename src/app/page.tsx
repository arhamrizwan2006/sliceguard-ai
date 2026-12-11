import Link from "next/link";
import { ArrowRight, Camera, FileUp, ShieldCheck, Thermometer, Wind, Zap } from "lucide-react";
import { Navbar } from "@/components/Navbar";

const FILAMENTS = ["PLA", "PETG", "ABS", "ASA", "TPU"] as const;

const STEPS = [
  {
    n: "1",
    title: "Upload your G-code",
    text: "Drop a .gcode file. SliceGuard reads it in your browser — nothing is uploaded yet.",
  },
  {
    n: "2",
    title: "See the telemetry",
    text: "Temps, speeds, layers, fan, retractions and max height appear at once, as clear pills.",
  },
  {
    n: "3",
    title: "Get the AI audit",
    text: "AI checks the numbers against your filament and printer, then gives a risk score and slicer fixes.",
  },
] as const;

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#F7F8FA] text-zinc-900">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 sm:px-6">
        <section className="py-10 sm:py-16">
          <p className="inline-flex items-center gap-2 rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-xs font-semibold text-orange-700">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            Pre-flight G-code failure inspection
          </p>
          <h1 className="mt-4 max-w-3xl text-3xl font-bold leading-tight sm:text-5xl">
            Catch the failed print <span className="text-orange-600">before</span> you print it.
          </h1>
          <p className="mt-4 max-w-2xl text-base text-zinc-600 sm:text-lg">
            SliceGuard AI is for FDM 3D-printer owners, makers and print farms.
            Upload a G-code file, get an AI audit in seconds, and fix the slicer
            settings that would have wasted filament and hours.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/inspect"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#EA580C] to-[#DC2626] px-6 py-3 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
            >
              Inspect a G-code file
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/auth"
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-zinc-300 bg-white px-6 py-3 text-sm font-semibold text-zinc-900 transition-all duration-200 hover:-translate-y-0.5 hover:border-orange-500/40 hover:bg-orange-50/40 hover:shadow-sm"
            >
              Sign in / create account
            </Link>
          </div>
          <p className="mt-3 text-sm text-zinc-500">
            No print needed to try it. Your G-code is read in the browser first.
          </p>
        </section>

        <section aria-label="How it works" className="pb-10">
          <h2 className="text-xl font-bold sm:text-2xl">How it works — 3 steps</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {STEPS.map((s) => (
              <article
                key={s.n}
                className="rounded-xl border border-zinc-200 bg-white p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-orange-500/40 hover:shadow-md"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-[#EA580C] to-[#DC2626] text-sm font-bold text-white shadow-sm">
                  {s.n}
                </span>
                <h3 className="mt-3 font-semibold">{s.title}</h3>
                <p className="mt-1 text-sm text-zinc-600">{s.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section aria-label="What it checks" className="pb-10">
          <h2 className="text-xl font-bold sm:text-2xl">What the audit checks</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: Thermometer, title: "Thermal", text: "Hotend and bed temps vs. your filament." },
              { icon: Zap, title: "Speed", text: "Print and travel speeds that cause ringing or skips." },
              { icon: Wind, title: "Cooling", text: "Fan speeds for overhangs, bridges and warping." },
              { icon: Camera, title: "Photo (optional)", text: "Add a failed-print photo for extra context." },
            ].map(({ icon: Icon, title, text }) => (
              <article
                key={title}
                className="rounded-xl border border-zinc-200 bg-white p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-orange-500/40 hover:shadow-md"
              >
                <Icon className="h-5 w-5 text-[#EA580C]" aria-hidden="true" />
                <h3 className="mt-3 font-semibold">{title}</h3>
                <p className="mt-1 text-sm text-zinc-600">{text}</p>
              </article>
            ))}
          </div>
        </section>

        <section aria-label="Supported filaments" className="pb-12">
          <h2 className="text-xl font-bold sm:text-2xl">Supported filaments</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            {FILAMENTS.map((f) => (
              <span
                key={f}
                className="rounded-full border border-zinc-200 bg-white px-4 py-2 text-sm font-semibold transition-all duration-200 hover:-translate-y-0.5 hover:border-orange-500/40 hover:bg-orange-50/50 hover:text-orange-800 hover:shadow-sm"
              >
                {f}
              </span>
            ))}
          </div>
          <p className="mt-4 flex items-center gap-2 text-sm text-zinc-600">
            <FileUp className="h-4 w-4 text-orange-600" aria-hidden="true" />
            Works with Cura, PrusaSlicer, OrcaSlicer, Bambu Studio and Simplify3D G-code.
          </p>
          <div className="mt-6">
            <Link
              href="/inspect"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-zinc-900 px-6 py-3 text-sm font-semibold text-white hover:bg-zinc-700"
            >
              Start an inspection
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </main>
      <footer className="border-t border-zinc-200 bg-white py-6 text-center text-sm text-zinc-500">
        SliceGuard AI — check before you print.
      </footer>
    </div>
  );
}
