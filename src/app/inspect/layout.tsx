import { guardWorkspace } from "@/lib/route-access";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Inspect G-Code",
  description:
    "Upload FDM .gcode files to inspect 3D toolpaths, extrusion physics, and hardware thermal guardrails before printing.",
};

export default async function InspectLayout({ children }: { children: ReactNode }) {
  await guardWorkspace(true);
  return children;
}
