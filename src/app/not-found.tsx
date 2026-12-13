import Link from "next/link";

export default function NotFound() {
  return (
    <main className="auth-shell">
      <section className="auth-card">
        <span className="eyebrow">Error 404</span>
        <h1>Page not found</h1>
        <p className="auth-copy">The page you are looking for does not exist or has moved.</p>
        <Link className="primary-button auth-submit" href="/dashboard">
          Back to dashboard
        </Link>
      </section>
    </main>
  );
}
