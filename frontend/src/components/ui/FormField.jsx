import { AlertCircle } from "lucide-react";

/** Label + control + hint/error, with accessible wiring via `id`. */
export default function FormField({ id, label, hint, error, optional = false, children, className = "" }) {
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="label">
          {label}
          {optional && <span className="ml-1 font-normal text-navy-muted">(optional)</span>}
        </label>
      )}
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1.5 flex items-center gap-1 text-xs text-terracotta">
          <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="mt-1.5 text-xs text-navy-muted">
            {hint}
          </p>
        )
      )}
    </div>
  );
}
