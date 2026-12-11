import type { ReactNode } from "react";
import { Navbar } from "@/components/Navbar";

interface InnerPageShellProps {
  children: ReactNode;
  maxWidthClass?: string;
}

/** Shared ambient grid backdrop + translucent surface container for inner pages. */
export function InnerPageShell({
  children,
  maxWidthClass = "max-w-5xl",
}: InnerPageShellProps) {
  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#F7F8FA] text-slate-900">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-0 bg-[radial-gradient(circle_at_top_right,rgba(234,88,12,0.14),transparent_52%),radial-gradient(circle_at_bottom_left,rgba(245,158,11,0.10),transparent_48%)]"
      />
      <div
        aria-hidden="true"
        className="bg-engineering-grid pointer-events-none fixed inset-0 -z-0 opacity-75"
      />
      <Navbar />
      <main className={`relative z-10 mx-auto ${maxWidthClass} px-4 py-6 sm:px-6 sm:py-10`}>
        {children}
      </main>
    </div>
  );
}

interface PageHeroHeaderProps {
  title: string;
  description: string;
  badge?: string;
  badgeIcon?: ReactNode;
  rightSlot?: ReactNode;
}

/** Unified warm orange/amber radial header card matching the landing page aesthetic. */
export function PageHeroHeader({
  title,
  description,
  badge,
  badgeIcon,
  rightSlot,
}: PageHeroHeaderProps) {
  return (
    <header className="animate-fade-slide-up relative overflow-hidden rounded-2xl border border-orange-200/75 bg-white/85 px-5 py-5 shadow-sm backdrop-blur-sm sm:px-6">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(234,88,12,0.12),rgba(245,158,11,0.06)_48%,transparent_75%)]"
      />
      <div className="relative flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          {badge && (
            <span className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50/90 px-3 py-0.5 text-xs font-semibold text-[#EA580C]">
              {badgeIcon}
              {badge}
            </span>
          )}
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {title}
          </h1>
          <p className="mt-1 text-sm text-slate-600 sm:text-base">{description}</p>
        </div>
        {rightSlot ? <div className="shrink-0">{rightSlot}</div> : null}
      </div>
    </header>
  );
}
