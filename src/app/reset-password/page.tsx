"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ArrowLeft, LoaderCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  // The emailed link brings the student back here with a one-time code to exchange for a session.
  useEffect(() => {
    let active = true;
    (async () => {
      const supabase = createClient();
      const code = new URLSearchParams(window.location.search).get("code");
      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (error && active) setMessage("This reset link has expired or was already used. Request a new one.");
      }
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!active) return;
      if (session) setReady(true);
      else setMessage((current) => current || "This reset link is not valid. Request a new one from the sign-in page.");
    })();
    return () => {
      active = false;
    };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password !== confirm) {
      setMessage("The two passwords do not match.");
      return;
    }
    setBusy(true);
    setMessage("");
    const { error } = await createClient().auth.updateUser({ password });
    setBusy(false);
    if (error) {
      setMessage(error.message);
      return;
    }
    setMessage("Password updated. Taking you to your dashboard…");
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <main className="auth-shell">
      <Link href="/login" className="auth-back">
        <ArrowLeft size={17} /> Back to sign in
      </Link>
      <section className="auth-card">
        <div className="brand auth-brand">
          <span className="brand-mark">
            <Image src="/afit-crest.png" alt="" width={36} height={36} />
          </span>
          Afitfix
        </div>
        <h1>Choose a new password</h1>
        <p className="auth-copy">Use at least 8 characters.</p>
        {ready ? (
          <form className="auth-form" onSubmit={submit}>
            <label>
              New password
              <input
                required
                type="password"
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <label>
              Confirm new password
              <input
                required
                type="password"
                minLength={8}
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </label>
            {message && (
              <p className="form-notice" role="status">
                {message}
              </p>
            )}
            <button className="primary-button auth-submit" disabled={busy}>
              {busy && <LoaderCircle className="spin" size={17} />}Update password
            </button>
          </form>
        ) : (
          message && (
            <p className="form-notice" role="status">
              {message}
            </p>
          )
        )}
      </section>
    </main>
  );
}
