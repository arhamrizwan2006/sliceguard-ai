import { guardWorkspace } from "@/lib/route-access";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Dashboard",
  description:
    "Monitor print risk distribution, top failure modes, feedback accuracy, and daily AI audit quota.",
};

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  await guardWorkspace();
  return children;
}
