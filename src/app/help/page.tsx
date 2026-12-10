import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { ArrowLeft, BookOpen, FilePlus2, MessageCircle, Bell, ClipboardList } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { SignOutButton } from "@/app/components/sign-out-button";
import { WelcomeGuide } from "@/app/components/welcome-guide";

export default async function HelpPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profile?.role === "admin") redirect("/admin");
  return (
    <main className="app-shell">
      <header className="topbar">
        <Link className="brand" href="/dashboard">
          <span className="brand-mark">
            <Image src="/afit-crest.png" alt="" width={36} height={36} />
          </span>
          Afitfix
        </Link>
        <div className="topbar-actions">
          <SignOutButton />
        </div>
      </header>
      <div className="page-wrap">
        <section className="welcome">
          <span className="eyebrow">AFITFIX SUPPORT</span>
          <h1>Help and guidance</h1>
          <p>Find your way around Afitfix and learn how to use the main features.</p>
        </section>
        <WelcomeGuide showLauncher />
        <section className="help-guide-list">
          <article>
            <span>
              <FilePlus2 size={19} />
            </span>
            <div>
              <h2>How to file a report</h2>
              <p>
                Open Report an issue, add a short title, choose a category, enter the campus location and describe what
                needs attention. Add a photo if it helps explain the problem, then submit.
              </p>
              <Link href="/report/new">
                Go to report form <ArrowLeft size={14} />
              </Link>
            </div>
          </article>
          <article>
            <span>
              <BookOpen size={19} />
            </span>
            <div>
              <h2>Understand report updates</h2>
              <p>
                Reports move through statuses as the admin team reviews and works on them. Open a report to read its
                latest status and progress history.
              </p>
              <Link href="/my-reports">
                Track my reports <ArrowLeft size={14} />
              </Link>
            </div>
          </article>
          <article>
            <span>
              <MessageCircle size={19} />
            </span>
            <div>
              <h2>Participate in the community</h2>
              <p>Browse campus reports, support issues and leave comments that add useful context to the discussion.</p>
              <Link href="/explore">
                Explore reports <ArrowLeft size={14} />
              </Link>
            </div>
          </article>
          <article>
            <span>
              <Bell size={19} />
            </span>
            <div>
              <h2>Stay updated</h2>
              <p>Check Notifications for updates about reports you submitted and other relevant activity.</p>
              <Link href="/notifications">
                Open notifications <ArrowLeft size={14} />
              </Link>
            </div>
          </article>
          <article>
            <span>
              <ClipboardList size={19} />
            </span>
            <div>
              <h2>Manage your account</h2>
              <p>Keep your student details and profile picture up to date from your profile page.</p>
              <Link href="/profile">
                Open my profile <ArrowLeft size={14} />
              </Link>
            </div>
          </article>
        </section>
        <p className="admin-link">
          <Link href="/dashboard">
            <ArrowLeft size={15} /> Back to dashboard
          </Link>
        </p>
      </div>
    </main>
  );
}
