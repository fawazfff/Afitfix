import { timingSafeEqual, createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Best-effort, per-instance brute-force throttle: 5 failures per 15 minutes per IP.
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;
const failures = new Map<string, { count: number; resetAt: number }>();

function isLimited(ip: string) {
  const entry = failures.get(ip);
  if (!entry) return false;
  if (entry.resetAt < Date.now()) { failures.delete(ip); return false; }
  return entry.count >= MAX_FAILURES;
}

function recordFailure(ip: string) {
  const now = Date.now();
  const entry = failures.get(ip);
  if (!entry || entry.resetAt < now) failures.set(ip, { count: 1, resetAt: now + WINDOW_MS });
  else entry.count += 1;
}

// Hash first so both buffers have equal length, then compare in constant time.
function safeEqual(a: unknown, b: string) {
  if (typeof a !== "string") return false;
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(a), digest(b));
}

export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
    if (isLimited(ip)) {
      return NextResponse.json({ error: "Too many attempts. Please try again later." }, { status: 429 });
    }

    const { username, password } = await request.json();
    const expectedUsername = process.env.ADMIN_LOGIN_USERNAME;
    const expectedPassword = process.env.ADMIN_LOGIN_PASSWORD;
    const adminEmail = process.env.ADMIN_LOGIN_EMAIL;

    if (!expectedUsername || !expectedPassword || !adminEmail) {
      return NextResponse.json({ error: "Admin login is not configured yet." }, { status: 503 });
    }

    // Evaluate both checks so timing does not reveal which one failed.
    const usernameOk = safeEqual(username, expectedUsername);
    const passwordOk = safeEqual(password, expectedPassword);
    if (!usernameOk || !passwordOk) {
      recordFailure(ip);
      return NextResponse.json({ error: "Incorrect username or password." }, { status: 401 });
    }

    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: adminEmail,
      password: expectedPassword,
    });

    if (error || !data.user) {
      return NextResponse.json(
        { error: "Admin account authentication failed. The Supabase password for the admin account must match the portal password." },
        { status: 401 }
      );
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles").select("role").eq("id", data.user.id).maybeSingle();

    if (profileError || profile?.role !== "admin") {
      await supabase.auth.signOut();
      return NextResponse.json({ error: "This account is not authorised for the admin portal." }, { status: 403 });
    }

    failures.delete(ip);
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Unable to sign in. Please try again." }, { status: 400 });
  }
}
