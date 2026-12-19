/** Decorative steel grid kept behind the console's isolated stacking context. */
export function AdminAmbientBackground() {
  return (
    <div aria-hidden="true" className="admin-ambient pointer-events-none fixed inset-0 -z-10 overflow-hidden" />
  );
}
