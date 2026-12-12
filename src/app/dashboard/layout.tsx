import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Dashboard",
  description:
    "Monitor print risk distribution, top failure modes, feedback accuracy, and daily AI audit quota.",
};

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return children;
}
