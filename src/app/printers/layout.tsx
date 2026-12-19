import { guardWorkspace } from "@/lib/route-access";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Printers",
  description:
    "Manage saved 3D printer profiles, hotend and heated-bed thermal ceilings, nozzle sizes, and build volumes.",
};

export default async function PrintersLayout({ children }: { children: ReactNode }) {
  await guardWorkspace();
  return children;
}
