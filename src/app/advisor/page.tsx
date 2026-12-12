"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Navbar } from "@/components/Navbar";

function AdvisorRedirectInner() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const params = new URLSearchParams();
    params.set("copilot", "open");
    const printerId = searchParams.get("printerId");
    const filament = searchParams.get("filament");
    if (printerId) {
      params.set("copilotMode", "dfam");
      params.set("printerId", printerId);
    }
    if (filament) {
      params.set("filament", filament);
    }
    router.replace(`/inspect?${params.toString()}`);
  }, [router, searchParams]);

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-slate-900">
      <Navbar />
      <main className="mx-auto max-w-3xl px-4 py-12 text-center text-sm text-slate-600">
        Opening SliceGuard AI Copilot…
      </main>
    </div>
  );
}

export default function AdvisorPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FAFAFA] text-slate-900">
          <Navbar />
          <div className="mx-auto max-w-3xl px-4 py-12 text-center text-sm text-slate-600">
            Opening SliceGuard AI Copilot…
          </div>
        </div>
      }
    >
      <AdvisorRedirectInner />
    </Suspense>
  );
}
