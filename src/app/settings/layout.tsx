import { guardWorkspace } from "@/lib/route-access";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Settings",
  description:
    "Configure your SliceGuard AI default filament profile, feedrate display unit, and account preferences.",
};

export default async function SettingsLayout({ children }: { children: ReactNode }) {
  await guardWorkspace();
  return children;
}
