// Loading and error messages.
import { AlertTriangle, Loader2 } from "lucide-react";

export function Loading({ label = "Loading" }) {
  return (
    <p className="status-line muted" role="status">
      <Loader2 className="spinner" aria-hidden="true" /> {label}
    </p>
  );
}

export function LoadError({ error, onRetry }) {
  return (
    <div className="empty" role="alert">
      <AlertTriangle className="icon text-hard" style={{ width: 32, height: 32 }} aria-hidden="true" />
      <p style={{ marginTop: 12, fontWeight: 500 }}>{error?.message ?? "Something went wrong."}</p>
      {onRetry && (
        <button type="button" className="btn btn-outline" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}
