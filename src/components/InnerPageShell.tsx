import type { ReactNode } from "react";
import { Navbar } from "@/components/Navbar";

interface InnerPageShellProps {
  children: ReactNode;
  maxWidthClass?: string;
  backgroundLayer?: ReactNode;
}

/** Shared precision-engineering workbench canvas (#FAFAFA) for inner pages. */
export function InnerPageShell({
  children,
  maxWidthClass = "max-w-6xl",
  backgroundLayer,
}: InnerPageShellProps) {
  return (
    <div className="relative min-h-screen overflow-x-clip bg-[#FAFAFA] text-slate-900">
      {backgroundLayer}
      <div className="relative z-10">
        <Navbar />
        <main
          className={`mx-auto min-w-0 ${maxWidthClass} px-4 py-6 sm:px-6 sm:py-8`}
        >
          {children}
        </main>
      </div>
    </div>
  );
}

interface PageHeroHeaderProps {
  title: string;
  description: string;
  badge?: string;
  badgeIcon?: ReactNode;
  rightSlot?: ReactNode;
  surfaceClassName?: string;
}

/** Clean 1px-bordered white workbench header card with restrained #EA580C accents. */
export function PageHeroHeader({
  title,
  description,
  badge,
  badgeIcon,
  rightSlot,
  surfaceClassName = "bg-white",
}: PageHeroHeaderProps) {
  return (
    <header
      className={`rounded-xl border border-[#E2E8F0] px-5 py-4 sm:px-6 ${surfaceClassName}`}
    >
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
        {rightSlot ? (
          <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
            {rightSlot}
          </div>
        ) : null}
      </div>
    </header>
  );
}
