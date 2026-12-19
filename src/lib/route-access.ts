import { getSessionCookie } from "better-auth/cookies";
import { headers } from "next/headers";
import { cache } from "react";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "./auth";
import { getUserRole } from "./admin";

// React caches this only within the current server render.
export const currentAccess = cache(async () => {
  // Anonymous requests need no session-store lookup. Only a verified session grants access.
  if (!getSessionCookie(await headers())) return null;
  const user = await getAuthenticatedUser();
  if (!user) return null;
  return { user, role: await getUserRole(user.id) };
});

export async function guardWorkspace(allowGuest = false) {
  const access = await currentAccess();
  if (access?.role === "admin") redirect("/admin");
  if (!access && !allowGuest) redirect("/auth");
}

export async function requireWorkspaceUser() {
  const access = await currentAccess();
  if (!access) {
    return { response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  if (access.role !== "user") {
    return { response: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }
  return { user: access.user };
}
