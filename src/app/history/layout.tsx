import { guardWorkspace } from "@/lib/route-access";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Inspection History",
  description:
    "Search, filter, and review saved pre-flight G-code audit logs, risk scores, and accuracy feedback.",
};

export default async function HistoryLayout({ children }: { children: ReactNode }) {
  await guardWorkspace();
  return children;
}
