"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  History,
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

import { useAccount } from "./AccountShell";

const LINKS = [
  { href: "/inspect", label: "Inspect", icon: Search },
  { href: "/printers", label: "Printers", icon: Printer },
  { href: "/history", label: "History", icon: History },
  { href: "/dashboard", label: "Dashboard", icon: BarChart3 },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

export function Navbar({ stage }: { stage?: number }) {
  const pathname = usePathname();
  const account = useAccount();
  const isAdmin = account?.role === "admin";
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const initials = account?.name.trim().split(/\s+/).slice(0, 2)
    .map(part => part[0]).join("").toUpperCase();

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await authClient.signOut();
      window.location.replace("/");
    } finally {
      setSigningOut(false);
    }
  }

  const links = LINKS.map(({ href, label, icon: Icon }) => (
    <Link key={href} href={href} onClick={() => setOpen(false)}
      aria-current={pathname === href ? "page" : undefined}
      className="flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-white/5 hover:text-white aria-[current=page]:bg-white/10 aria-[current=page]:text-orange-300">
      <Icon className="h-4 w-4" aria-hidden="true" />{label}
    </Link>
  ));

  return (
    <header className="site-navbar sticky top-0 z-40 border-b border-white/10 bg-[#05080D]/90 text-slate-100 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2 font-bold tracking-tight" aria-label="SliceGuard AI home">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-primary text-canvas-base">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          </span>
          SliceGuard AI
        </Link>
        {!isAdmin && <nav className="hidden shrink-0 items-center gap-1 lg:flex" aria-label="Primary">{links}</nav>}
        <div className="flex items-center gap-2">
          {account ? (
            <div className="flex items-center gap-2 rounded-full border border-white/15 bg-white/5 p-1 text-xs">
              <span title={account.name} className="grid h-7 w-7 place-items-center rounded-full bg-slate-700 font-bold">{initials}</span>
              <span className="account-name hidden max-w-28 truncate lg:block">{account.name}</span>
              <button type="button" onClick={handleSignOut} disabled={signingOut} aria-label="Sign Out"
                className="btn-ghost flex items-center gap-1.5 rounded-full px-2 py-1.5">
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{signingOut ? "Signing out…" : "Sign Out"}</span>
              </button>
            </div>
          ) : (
            <Link href="/auth" className="btn-secondary px-3 py-1.5 text-xs">
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" /> Sign in
            </Link>
          )}
          {!isAdmin && (
            <button type="button" onClick={() => setOpen(v => !v)} aria-expanded={open}
              aria-label={open ? "Close menu" : "Open menu"} className="btn-ghost rounded-lg p-2 lg:hidden">
              {open ? <X size={20} /> : <Menu size={20} />}
            </button>
          )}
        </div>
      </div>
      {open && !isAdmin && <nav aria-label="Mobile" className="border-t border-white/10 p-3 lg:hidden">{links}</nav>}
      {stage !== undefined && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 grid h-0.5 grid-cols-4 gap-1"
          role="progressbar" aria-label="Printer scene" aria-valuemin={1} aria-valuemax={4}
          aria-valuenow={stage + 1} aria-valuetext={["Hero", "Toolpath", "Thermal", "Blueprint"][stage]}>
          {[0, 1, 2, 3].map(i => (
            <span key={i} className={i === stage ? "bg-technical transition-colors" : "bg-slate-700 transition-colors"} />
          ))}
        </div>
      )}
    </header>
  );
}
