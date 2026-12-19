import { forbidden, unauthorized } from "next/navigation";
import { currentAccess } from "@/lib/route-access";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Admin Command Center",
  description:
    "Role-based SliceGuard AI administration dashboard for platform metrics, user quota resets, RBAC roles, and global thermal guardrail logs.",
};

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const access = await currentAccess();
  if (!access) unauthorized();
  if (access.role !== "admin") forbidden();
  return <div className="admin-console">{children}</div>;
}
