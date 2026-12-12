import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Inspect G-Code",
  description:
    "Upload FDM .gcode files to inspect 3D toolpaths, extrusion physics, and hardware thermal guardrails before printing.",
};

export default function InspectLayout({ children }: { children: ReactNode }) {
  return children;
}
