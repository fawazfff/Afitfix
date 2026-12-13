"use client";

import Link from "next/link";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="auth-shell">
      <section className="auth-card">
        <span className="eyebrow">Something went wrong</span>
        <h1>We hit a problem</h1>
        <p className="auth-copy">That page could not load. Please try again, or head back to your dashboard.</p>
        <button className="primary-button auth-submit" onClick={reset}>
          Try again
        </button>
        <p className="auth-switch">
          <Link href="/dashboard">Back to dashboard</Link>
        </p>
      </section>
    </main>
  );
}
