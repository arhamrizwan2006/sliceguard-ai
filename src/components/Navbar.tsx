"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  History,
  Home,
  LogIn,
  LogOut,
  Menu,
  Printer,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";

const LINKS = [
  { href: "/inspect", label: "Inspect", icon: Search },
  { href: "/printers", label: "Printers", icon: Printer },
  { href: "/history", label: "History", icon: History },
  { href: "/dashboard", label: "Dashboard", icon: BarChart3 },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [userRole, setUserRole] = useState<"user" | "admin">("user");

  const user = session?.user ?? null;
  const userId = user?.id ?? null;
  const isDarkSurface = pathname === "/";

  useEffect(() => {
    if (isPending || !userId) {
      setUserRole("user");
      return;
    }

    let cancelled = false;
    fetch("/api/user/preferences")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data && data.role === "admin") {
          setUserRole("admin");
        } else if (!cancelled) {
          setUserRole("user");
        }
      })
      .catch(() => {
        if (!cancelled) setUserRole("user");
      });

    return () => {
      cancelled = true;
    };
  }, [isPending, userId]);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await authClient.signOut();
      setUserRole("user");
      router.push("/");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  function linkClass(href: string, isAdminLink = false) {
    const active = pathname === href || pathname?.startsWith(`${href}/`);
    if (isDarkSurface) {
      if (isAdminLink) {
        return `flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-sm font-semibold transition-colors ${
          active
            ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40"
            : "text-cyan-300/90 border border-cyan-500/25 bg-cyan-950/40 hover:bg-cyan-500/15 hover:text-cyan-200"
        }`;
      }
      return `flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-sm font-medium transition-colors ${
        active
          ? "bg-slate-800 text-orange-400 font-semibold"
          : "text-slate-300 hover:text-white hover:bg-slate-800/70"
      }`;
    }

    if (isAdminLink) {
      return `flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-sm font-semibold transition-colors ${
        active
          ? "bg-slate-900 text-cyan-300 border border-cyan-500/40"
          : "border border-cyan-200 bg-cyan-50 text-cyan-900 hover:bg-cyan-100"
      }`;
    }

    return `flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-sm font-medium transition-colors ${
      active
        ? "bg-orange-50 text-[#EA580C] font-semibold"
        : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
    }`;
  }

  return (
    <header
      className={`sticky top-0 z-40 border-b backdrop-blur-md transition-colors ${
        isDarkSurface
          ? "border-white/10 bg-slate-950/60 text-slate-100"
          : "border-[#E2E8F0] bg-white/95 text-slate-900"
      }`}
    >
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2"
          aria-label="SliceGuard AI home"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#EA580C] text-white">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          </span>
          <span
            className={`text-base font-bold tracking-tight ${
              isDarkSurface ? "text-white" : "text-slate-900"
            }`}
          >
            SliceGuard AI
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
          {LINKS.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} className={linkClass(href)}>
              <Icon className="h-4 w-4" aria-hidden="true" />
              {label}
            </Link>
          ))}
          {user && userRole === "admin" && (
            <Link href="/admin" className={linkClass("/admin", true)}>
              <ShieldAlert className="h-4 w-4" aria-hidden="true" />
              Admin
            </Link>
          )}
        </nav>

        <div className="flex items-center gap-2">
          {user ? (
            <>
              <span
                className={`hidden max-w-36 truncate rounded-md border px-2.5 py-1 text-xs font-medium lg:inline-flex ${
                  isDarkSurface
                    ? "border-slate-800 bg-slate-900/90 text-slate-200"
                    : "border-[#E2E8F0] bg-[#FAFAFA] text-slate-700"
                }`}
              >
                {user.name || user.email}
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                  isDarkSurface
                    ? "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
                    : "border-[#E2E8F0] bg-white text-slate-800 hover:bg-slate-50"
                }`}
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">
                  {signingOut ? "Signing out…" : "Sign out"}
                </span>
              </button>
            </>
          ) : (
            <Link
              href="/auth"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#EA580C] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#DC2626]"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              Sign in
            </Link>
          )}

          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label={open ? "Close menu" : "Open menu"}
            className={`inline-flex items-center justify-center rounded-lg border p-2 md:hidden ${
              isDarkSurface
                ? "border-slate-800 bg-slate-900/90 text-slate-200 hover:bg-slate-800"
                : "border-slate-200/90 bg-white/80 text-slate-700 hover:bg-slate-100"
            }`}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <nav
          className={`border-t px-4 py-3 backdrop-blur-md md:hidden ${
            isDarkSurface
              ? "border-slate-800 bg-slate-950/95"
              : "border-slate-200/70 bg-white/90"
          }`}
          aria-label="Mobile"
        >
          <Link
            href="/"
            onClick={() => setOpen(false)}
            className={linkClass("/")}
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            Home
          </Link>
          <div className="mt-1 flex flex-col gap-1">
            {LINKS.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                className={linkClass(href)}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {label}
              </Link>
            ))}
            {user && userRole === "admin" && (
              <Link
                href="/admin"
                onClick={() => setOpen(false)}
                className={linkClass("/admin", true)}
              >
                <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                Admin
              </Link>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
