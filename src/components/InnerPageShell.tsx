import type { ReactNode } from "react";
import { Navbar } from "@/components/Navbar";

interface InnerPageShellProps {
  children: ReactNode;
  maxWidthClass?: string;
}

/** Shared precision-engineering workbench canvas (#FAFAFA) for inner pages. */
export function InnerPageShell({
  children,
  maxWidthClass = "max-w-6xl",
}: InnerPageShellProps) {
  return (
    <div className="min-h-screen bg-[#FAFAFA] text-slate-900">
      <Navbar />
      <main className={`mx-auto ${maxWidthClass} px-4 py-6 sm:px-6 sm:py-8`}>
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

/** Clean 1px-bordered white workbench header card with restrained #EA580C accents. */
export function PageHeroHeader({
  title,
  description,
  badge,
  badgeIcon,
  rightSlot,
}: PageHeroHeaderProps) {
  return (
    <header className="rounded-xl border border-[#E2E8F0] bg-white px-5 py-4 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          {badge && (
            <span className="mb-1.5 inline-flex items-center gap-1.5 rounded-md border border-orange-200 bg-orange-50 px-2.5 py-0.5 text-xs font-semibold text-[#EA580C]">
              {badgeIcon}
              {badge}
            </span>
          )}
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            {title}
          </h1>
          <p className="mt-1 text-sm text-slate-600">{description}</p>
        </div>
        {rightSlot ? <div className="shrink-0">{rightSlot}</div> : null}
      </div>
    </header>
  );
}
