import type { ReactNode } from "react";
import { Navbar } from "@/components/Navbar";

interface InnerPageShellProps {
  children: ReactNode;
  maxWidthClass?: string;
  backgroundLayer?: ReactNode;
}

export function InnerPageShell({
  children,
  maxWidthClass = "max-w-6xl",
  backgroundLayer,
}: InnerPageShellProps) {
  return (
    <div className="relative min-h-screen overflow-x-clip bg-canvas-base bg-engineering-grid text-ink-primary tabular-nums">
      {backgroundLayer}
      <div className="relative z-10">
        <Navbar />
        <main
          className={`mx-auto min-w-0 ${maxWidthClass} px-4 pb-20 pt-5 sm:px-6 sm:pt-6`}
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
  rightSlot?: ReactNode;
}

export function PageHeroHeader({ title, description, rightSlot }: PageHeroHeaderProps) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <h1 className="font-headline text-2xl font-bold tracking-tight">{title}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{description}</p>
      </div>
      {rightSlot}
    </header>
  );
}
