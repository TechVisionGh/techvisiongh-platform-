import { googleOn } from "@/lib/academy/google";

/** Shown on the Academy sign-in and join pages only when Google sign-in is set up. */
export function GoogleButton({ next, label }: { next: string; label: string }) {
  if (!googleOn()) return null;
  return (
    <div className="mb-8 border-b border-line pb-8">
      <a href={`/api/academy/google?next=${encodeURIComponent(next)}`} className="btn btn-ghost w-full justify-center">{label}</a>
      <p className="mt-3 text-sm text-muted">Google tells us only your name and email address. By continuing you agree to our terms and privacy notice.</p>
      <p className="mt-6 text-center text-sm text-muted">Or use your email address</p>
    </div>
  );
}
