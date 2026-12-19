import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "./auth";
import { pool } from "./db";

export type UserRole = "user" | "admin";

export type AuthenticatedSessionUser = NonNullable<
  Awaited<ReturnType<typeof getAuthenticatedUser>>
>;

export type AdminGateResult =
  | { ok: true; user: AuthenticatedSessionUser; role: "admin" }
  | { ok: false; response: NextResponse };

export function normalizeUserRole(value: string | null | undefined): UserRole {
  return value === "admin" ? "admin" : "user";
}

async function hasSessionCookie(): Promise<boolean> {
  try {
    const cookieStore = await cookies();
    return cookieStore
      .getAll()
      .some((c) => c.name.includes("better-auth.session_token") && Boolean(c.value));
  } catch {
    return false;
  }
}

export async function getUserRole(userId: string): Promise<UserRole> {
  const result = await pool.query<{ role: string | null }>(
    `SELECT role FROM "user" WHERE id = $1`,
    [userId]
  );

  const role = result.rows[0]?.role;
  if (role !== "admin" && role !== "user") {
    throw new Error("Account role unavailable");
  }
  return role;
}

export async function requireAdmin(): Promise<AdminGateResult> {
  let user: AuthenticatedSessionUser | null = null;
  try {
    user = await getAuthenticatedUser();
  } catch (error) {
    const hasCookie = await hasSessionCookie();
    if (!hasCookie) {
      return {
        ok: false,
        response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
      };
    }
    console.error("requireAdmin session check failed:", error);
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Authentication service unavailable." },
        { status: 503 }
      ),
    };
  }

  if (!user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  let role: UserRole = "user";
  try {
    role = await getUserRole(user.id);
  } catch (error) {
    console.error("requireAdmin role lookup failed:", error);
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Failed to verify administrator permissions." },
        { status: 500 }
      ),
    };
  }

  if (role !== "admin") {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Forbidden — Administrator access required." },
        { status: 403 }
      ),
    };
  }

  return { ok: true, user, role: "admin" };
}
