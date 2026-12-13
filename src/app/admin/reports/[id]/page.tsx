"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Activity, ArrowLeft, LoaderCircle, MapPin, ShieldCheck, Save, Send } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Complaint, ComplaintStatus } from "@/lib/types";

type History = {
  id: string;
  old_status: ComplaintStatus | null;
  new_status: ComplaintStatus;
  note: string | null;
  created_at: string;
};
type AdminNote = { id: string; note: string; created_at: string };
const statuses: ComplaintStatus[] = [
  "submitted",
  "under_review",
  "assigned",
  "in_progress",
  "awaiting_confirmation",
  "resolved",
  "reopened",
];
const labels: Record<ComplaintStatus, string> = {
  submitted: "Submitted",
  under_review: "Under review",
  assigned: "Assigned",
  in_progress: "In progress",
  awaiting_confirmation: "Awaiting confirmation",
  resolved: "Resolved",
  reopened: "Reopened",
};

export default function AdminReportDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [report, setReport] = useState<Complaint | null>(null);
  const [history, setHistory] = useState<History[]>([]);
  const [notes, setNotes] = useState<AdminNote[]>([]);
  const [adminId, setAdminId] = useState("");
  const [nextStatus, setNextStatus] = useState<ComplaintStatus>("submitted");
  const [progress, setProgress] = useState("");
  const [assignedTo, setAssignedTo] = useState("");
  const [internalNote, setInternalNote] = useState("");
  const [busy, setBusy] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        router.replace("/admin/login");
        return;
      }
      const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
      if (profile?.role !== "admin") {
        router.replace("/dashboard");
        return;
      }
      const [{ data: row, error }, { data: events }, { data: savedNotes }] = await Promise.all([
        supabase.from("complaints").select("*").eq("id", params.id).maybeSingle(),
        supabase
          .from("complaint_status_history")
          .select("id,old_status,new_status,note,created_at")
          .eq("complaint_id", params.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("admin_report_notes")
          .select("id,note,created_at")
          .eq("complaint_id", params.id)
          .order("created_at", { ascending: false }),
      ]);
      if (!active) return;
      if (error || !row) {
        setMessage("This report could not be found.");
        setBusy(false);
        return;
      }
      setReport(row as Complaint);
      setNextStatus(row.status as ComplaintStatus);
      setAssignedTo(((row as { assigned_to?: string | null }).assigned_to ?? "") as string);
      setHistory((events ?? []) as History[]);
      setNotes((savedNotes ?? []) as AdminNote[]);
      setAdminId(user.id);
      setBusy(false);
    })();
    return () => {
      active = false;
    };
  }, [params.id, router]);

  async function updateStatus(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!report || nextStatus === report.status) return;
    setSaving(true);
    setMessage("");
    const { error } = await createClient().rpc("admin_update_complaint_status", {
      p_complaint_id: report.id,
      p_new_status: nextStatus,
      p_note: null,
    });
    if (error) setMessage("Could not update status: " + error.message);
    else {
      setReport((current) =>
        current ? { ...current, status: nextStatus, updated_at: new Date().toISOString() } : current,
      );
      setMessage("Report status updated.");
      const { data } = await createClient()
        .from("complaint_status_history")
        .select("id,old_status,new_status,note,created_at")
        .eq("complaint_id", report.id)
        .order("created_at", { ascending: false })
        .limit(1);
      if (data?.[0]) setHistory((current) => [data[0] as History, ...current.filter((item) => item.id !== data[0].id)]);
    }
    setSaving(false);
  }

  async function saveAssignment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!report) return;
    setSaving(true);
    setMessage("");
    const { error } = await createClient()
      .from("complaints")
      .update({ assigned_to: assignedTo.trim() || null })
      .eq("id", report.id);
    setMessage(error ? "Could not save assignment: " + error.message : "Assignment saved.");
    setSaving(false);
  }

  async function publishProgress(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!report || !progress.trim()) return;
    setSaving(true);
    setMessage("");
    const { data, error } = await createClient()
      .from("complaint_status_history")
      .insert({
        complaint_id: report.id,
        changed_by: adminId,
        old_status: report.status,
        new_status: report.status,
        note: progress.trim(),
      })
      .select("id,old_status,new_status,note,created_at")
      .single();
    if (error) setMessage("Could not publish update: " + error.message);
    else {
      setHistory((current) => [data as History, ...current]);
      setProgress("");
      setMessage("Progress update published.");
    }
    setSaving(false);
  }

  async function saveNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!report || !internalNote.trim()) return;
    setSaving(true);
    setMessage("");
    const { data, error } = await createClient()
      .from("admin_report_notes")
      .insert({ complaint_id: report.id, admin_id: adminId, note: internalNote.trim() })
      .select("id,note,created_at")
      .single();
    if (error) setMessage("Could not save note: " + error.message);
    else {
      setNotes((current) => [data as AdminNote, ...current]);
      setInternalNote("");
      setMessage("Internal note saved.");
    }
    setSaving(false);
  }

  if (busy)
    return (
      <main className="admin-shell">
        <div className="empty-state">
          <LoaderCircle className="spin" size={20} /> Loading report…
        </div>
      </main>
    );
  if (!report)
    return (
      <main className="admin-shell">
        <section className="admin-main">
          <div className="admin-content">
            <p className="form-notice">{message || "Report unavailable."}</p>
            <Link className="auth-back" href="/admin?section=reports">
              <ArrowLeft size={17} /> Back to all reports
            </Link>
          </div>
        </section>
      </main>
    );

  return (
    <main className="admin-shell">
      <section className="admin-main" style={{ width: "100%" }}>
        <header className="admin-topbar">
          <div>
            <span className="eyebrow">Afitfix administration</span>
            <h1>Report details</h1>
          </div>
          <span className="status-pill">
            <ShieldCheck size={14} /> Admin
          </span>
        </header>
        <div className="admin-content">
          <Link className="auth-back" href="/admin?section=reports">
            <ArrowLeft size={17} /> Back to all reports
          </Link>
          {message && (
            <p className="form-notice" role="status">
              {message}
            </p>
          )}
          <article className="admin-report-card">
            <div className="admin-report-head">
              <div>
                <span className="category-label">
                  {report.category} · {report.tracking_code}
                </span>
                <h2>{report.title}</h2>
              </div>
              <span className={"status-pill " + report.status}>
                <Activity size={12} />
                {labels[report.status]}
              </span>
            </div>
            {report.image_url && (
              <a href={report.image_url} target="_blank" rel="noreferrer">
                <img className="admin-report-image" src={report.image_url} alt={"Attachment for " + report.title} />
              </a>
            )}
            <p>{report.description}</p>
            <div className="card-footer">
              <span>
                <MapPin size={14} />
                {report.location}
              </span>
              <span>{new Date(report.created_at).toLocaleString()}</span>
            </div>
            <form className="admin-inline-form" onSubmit={updateStatus}>
              <label>
                Update report status
                <select value={nextStatus} onChange={(event) => setNextStatus(event.target.value as ComplaintStatus)}>
                  {statuses.map((status) => (
                    <option key={status} value={status}>
                      {labels[status]}
                    </option>
                  ))}
                </select>
              </label>
              <button className="primary-button" disabled={saving || nextStatus === report.status}>
                {saving ? <LoaderCircle className="spin" size={16} /> : <Save size={16} />} Save status
              </button>
            </form>
            <form className="admin-inline-form" onSubmit={saveAssignment}>
              <label>
                Assigned to (staff member or team)
                <input
                  maxLength={120}
                  value={assignedTo}
                  onChange={(event) => setAssignedTo(event.target.value)}
                  placeholder="e.g. Estate maintenance"
                />
              </label>
              <button className="primary-button" disabled={saving}>
                {saving ? <LoaderCircle className="spin" size={16} /> : <Save size={16} />} Save assignment
              </button>
            </form>
          </article>
          <section className="admin-panel">
            <div className="admin-panel-heading">
              <h3>Publish a progress update</h3>
              <span>Visible to the student who submitted this report</span>
            </div>
            <form className="auth-form" onSubmit={publishProgress}>
              <label>
                Update
                <textarea
                  rows={3}
                  maxLength={1200}
                  value={progress}
                  onChange={(event) => setProgress(event.target.value)}
                  placeholder="Share what has been checked, assigned or repaired…"
                />
              </label>
              <button className="primary-button" disabled={saving || !progress.trim()}>
                <Send size={15} /> Publish update
              </button>
            </form>
            {history.length === 0 ? (
              <p className="muted-note">No progress updates have been recorded.</p>
            ) : (
              history.map((item) => (
                <article className="admin-saved-note" key={item.id}>
                  <b>{labels[item.new_status]}</b>
                  {item.note && <p>{item.note}</p>}
                  <small>{new Date(item.created_at).toLocaleString()}</small>
                </article>
              ))
            )}
          </section>
          <section className="admin-panel">
            <div className="admin-panel-heading">
              <h3>Internal admin notes</h3>
              <span>Visible to administrators only</span>
            </div>
            <form className="auth-form" onSubmit={saveNote}>
              <label>
                Private note
                <textarea
                  rows={3}
                  maxLength={1200}
                  value={internalNote}
                  onChange={(event) => setInternalNote(event.target.value)}
                  placeholder="Add an internal note for the admin team…"
                />
              </label>
              <button className="primary-button" disabled={saving || !internalNote.trim()}>
                <Save size={15} /> Save internal note
              </button>
            </form>
            {notes.length === 0 ? (
              <p className="muted-note">No internal notes have been recorded.</p>
            ) : (
              notes.map((item) => (
                <article className="admin-saved-note" key={item.id}>
                  <p>{item.note}</p>
                  <small>{new Date(item.created_at).toLocaleString()}</small>
                </article>
              ))
            )}
          </section>
        </div>
      </section>
    </main>
  );
}
