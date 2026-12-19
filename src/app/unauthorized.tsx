import Link from "next/link";

export default function AccessDenied() {
  return (
    <main className="grid min-h-screen place-content-center bg-canvas-raised p-6 text-center text-slate-100">
      <p className="font-mono text-slate-400">401</p>
      <h1 className="my-4 text-xl font-semibold">Sign in to access the admin console</h1>
      <Link className="btn-secondary" href="/auth">Sign in</Link>
    </main>
  );
}
