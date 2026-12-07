import { KeyRound } from "lucide-react";

/** Shown on the sign-in pages when frontend/.env has no Supabase keys yet. */
export default function SupabaseSetupNotice() {
  return (
    <div className="rounded-2xl border border-sand bg-cream-dark/60 p-5 text-sm text-navy-muted">
      <div className="flex items-center gap-2 font-semibold text-navy">
        <KeyRound className="h-4 w-4" aria-hidden="true" /> Sign-in isn't set up yet
      </div>
      <p className="mt-2">
        Add <code className="rounded bg-white px-1">VITE_SUPABASE_URL</code> and{" "}
        <code className="rounded bg-white px-1">VITE_SUPABASE_ANON_KEY</code> to{" "}
        <code className="rounded bg-white px-1">frontend/.env</code>, then restart{" "}
        <code className="rounded bg-white px-1">npm run dev</code>.
      </p>
    </div>
  );
}
