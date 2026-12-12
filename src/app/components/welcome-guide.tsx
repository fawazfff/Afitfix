"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Compass,
  FilePlus2,
  Bell,
  UserRound,
  ClipboardList,
  ThumbsUp,
  X,
  HelpCircle,
} from "lucide-react";

type Props = { autoStart?: boolean; showLauncher?: boolean };

const steps = [
  {
    title: "Your dashboard",
    description:
      "This is your starting point. Check your report activity, see recent campus reports and get to the features you use most.",
    href: "/dashboard",
    label: "Go to dashboard",
    icon: Compass,
  },
  {
    title: "File a report",
    description:
      "Choose a clear title and category, add the exact campus location, explain the issue and attach a photo if you have one. You will receive a tracking code after submitting.",
    href: "/report/new",
    label: "See the report form",
    icon: FilePlus2,
  },
  {
    title: "Explore campus reports",
    description:
      "Browse reports shared by other students. Search by issue or location, filter the list and open a report to see its details.",
    href: "/explore",
    label: "Explore reports",
    icon: Compass,
  },
  {
    title: "Take part",
    description:
      "Open a report to join the discussion. You can support an issue with an upvote and add a comment when you have useful information.",
    href: "/explore",
    label: "Find a discussion",
    icon: ThumbsUp,
  },
  {
    title: "Track your reports",
    description:
      "My Reports keeps your own submissions together. Open any report to follow its current status and progress updates.",
    href: "/my-reports",
    label: "View my reports",
    icon: ClipboardList,
  },
  {
    title: "Notifications",
    description: "Check here for updates about your reports, including changes made by the admin team.",
    href: "/notifications",
    label: "View notifications",
    icon: Bell,
  },
  {
    title: "Your profile",
    description:
      "Update your name, matric number, course, academic level and profile picture. You can return to this guide from Help whenever you need it.",
    href: "/profile",
    label: "Open profile",
    icon: UserRound,
  },
];

export function WelcomeGuide({ autoStart = false, showLauncher = false }: Props) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!autoStart) return;
    let active = true;
    (async () => {
      const {
        data: { session },
      } = await createClient().auth.getSession();
      const user = session?.user;
      if (active && user?.user_metadata?.afitfix_onboarding_pending === true) setOpen(true);
    })();
    return () => {
      active = false;
    };
  }, [autoStart]);

  async function finish() {
    setSaving(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        const { error } = await supabase.auth.updateUser({
          data: { ...user.user_metadata, afitfix_onboarding_pending: false, afitfix_onboarding_completed: true },
        });
        if (error) throw error;
      }
      setOpen(false);
    } catch {
      setOpen(false);
    } finally {
      setSaving(false);
    }
  }

  const current = steps[step];
  const StepIcon = current.icon;

  return (
    <>
      {showLauncher && (
        <button
          type="button"
          className="help-guide-launcher"
          onClick={() => {
            setStep(0);
            setOpen(true);
          }}
        >
          <HelpCircle size={17} /> Take the Afitfix tour <ArrowRight size={15} />
        </button>
      )}
      {open && (
        <div
          className="welcome-guide-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) void finish();
          }}
        >
          <section className="welcome-guide" role="dialog" aria-modal="true" aria-labelledby="welcome-guide-title">
            <button
              type="button"
              className="welcome-guide-close"
              onClick={() => void finish()}
              aria-label="Close guide"
            >
              <X size={19} />
            </button>
            <div className="welcome-guide-topline">
              <span className="eyebrow">{step === 0 ? "WELCOME TO AFITFIX" : "GETTING TO KNOW AFITFIX"}</span>
              <span className="welcome-guide-count">
                Step {step + 1} of {steps.length}
              </span>
            </div>
            <div className="welcome-guide-progress" aria-label={`Step ${step + 1} of ${steps.length}`}>
              <span style={{ width: ((step + 1) / steps.length) * 100 + "%" }} />
            </div>
            <div className="welcome-guide-icon">
              <StepIcon size={25} />
            </div>
            <h2 id="welcome-guide-title">{step === 0 ? "Welcome to Afitfix!" : current.title}</h2>
            <p className="welcome-guide-copy">
              {step === 0
                ? "Afitfix gives AFIT students a simple way to report campus faults, support issues that matter and follow what happens next. Here is a quick tour so you know where everything is."
                : current.description}
            </p>
            {step > 0 && (
              <div className="welcome-guide-location">
                <span>WHERE TO FIND IT</span>
                <strong>{current.title}</strong>
                <Link href={current.href} target="_blank" rel="noreferrer">
                  {current.label} <ArrowRight size={14} />
                </Link>
              </div>
            )}
            <div className="welcome-guide-actions">
              <button type="button" className="welcome-guide-skip" onClick={() => void finish()} disabled={saving}>
                Skip tour
              </button>
              <div className="welcome-guide-next">
                {step > 0 && (
                  <button
                    type="button"
                    className="welcome-guide-previous"
                    onClick={() => setStep((value) => Math.max(0, value - 1))}
                  >
                    <ArrowLeft size={15} /> Back
                  </button>
                )}
                {step < steps.length - 1 ? (
                  <button
                    type="button"
                    className="primary-button"
                    onClick={() => setStep((value) => Math.min(steps.length - 1, value + 1))}
                  >
                    Next <ArrowRight size={15} />
                  </button>
                ) : (
                  <button type="button" className="primary-button" onClick={() => void finish()} disabled={saving}>
                    {saving ? "Finishing…" : "Finish tour"} <Check size={16} />
                  </button>
                )}
              </div>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
