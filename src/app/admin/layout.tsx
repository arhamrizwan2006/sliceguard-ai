import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Admin Command Center",
  description:
    "Role-based SliceGuard AI administration dashboard for platform metrics, user quota resets, RBAC roles, and global thermal guardrail logs.",
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
