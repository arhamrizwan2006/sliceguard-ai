"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Compass,
  History,
  Home,
  LogIn,
  LogOut,
  Menu,
  Printer,
  Search,
  Settings,
  ShieldCheck,
  X,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";

const LINKS = [
  { href: "/inspect", label: "Inspect", icon: Search },
  { href: "/advisor", label: "Advisor", icon: Compass },
  { href: "/printers", label: "Printers", icon: Printer },
  { href: "/history", label: "History", icon: History },
  { href: "/dashboard", label: "Dashboard", icon: BarChart3 },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const user = session?.user ?? null;

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await authClient.signOut();
      router.push("/");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  function linkClass(href: string) {
    const active = pathname === href || pathname?.startsWith(`${href}/`);
    return `flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-sm font-medium transition-colors ${
      active
        ? "bg-orange-50 text-[#EA580C] font-semibold"
        : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
    }`;
  }

  return (
    <header className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2"
          aria-label="SliceGuard AI home"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#EA580C] text-white">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="text-base font-bold tracking-tight text-slate-900">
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
        </nav>

        <div className="flex items-center gap-2">
          {user ? (
            <>
              <span className="hidden max-w-36 truncate rounded-md border border-[#E2E8F0] bg-[#FAFAFA] px-2.5 py-1 text-xs font-medium text-slate-700 lg:inline-flex">
                {user.name || user.email}
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-50"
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
            className="inline-flex items-center justify-center rounded-lg border border-slate-200/90 bg-white/80 p-2 text-slate-700 hover:bg-slate-100 md:hidden"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <nav
          className="border-t border-slate-200/70 bg-white/90 px-4 py-3 backdrop-blur-md md:hidden"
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
          </div>
        </nav>
      )}
    </header>
  );
}
