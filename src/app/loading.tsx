import Link from "next/link";

export default function Loading() {
  return (
    <main className="route-loading" role="status" aria-live="polite" aria-label="Loading Afitfix">
      <div className="route-loading-brand">
        <span className="route-loading-mark">A</span>
        <strong>Afitfix</strong>
      </div>
      <div className="route-loading-content" aria-hidden="true">
        <span className="route-loading-line route-loading-line-short" />
        <span className="route-loading-line route-loading-line-title" />
        <span className="route-loading-line route-loading-line-copy" />
        <div className="route-loading-panel" />
        <div className="route-loading-panel route-loading-panel-small" />
      </div>
      <span className="route-loading-message">Getting things ready…</span>
      <Link href="/dashboard" className="route-loading-home">
        Back to dashboard
      </Link>
    </main>
  );
}
