import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Activity, ArrowLeft, MapPin, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import type { Complaint, ComplaintStatus } from "@/lib/types";

const labels: Record<ComplaintStatus,string> = {
  submitted:"Submitted", under_review:"Under review", assigned:"Assigned",
  in_progress:"In progress", awaiting_confirmation:"Awaiting confirmation",
  resolved:"Resolved", reopened:"Reopened"
};

export default async function AdminReportDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/admin/login");

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profile?.role !== "admin") redirect("/dashboard");

  const [{ data: report, error }, { data: history }, { data: notes }] = await Promise.all([
    supabase.from("complaints").select("*").eq("id", id).maybeSingle(),
    supabase.from("complaint_status_history").select("id,new_status,note,created_at").eq("complaint_id", id).order("created_at", { ascending: false }),
    supabase.from("admin_report_notes").select("id,note,created_at").eq("complaint_id", id).order("created_at", { ascending: false })
  ]);

  if (error || !report) notFound();
  const row = report as Complaint;

  return <main className="admin-shell">
    <section className="admin-main" style={{ width: "100%" }}>
      <header className="admin-topbar">
        <div><span className="eyebrow">Afitfix administration</span><h1>Report details</h1></div>
        <span className="status-pill"><ShieldCheck size={14}/> Admin</span>
      </header>
      <div className="admin-content">
        <Link className="auth-back" href="/admin?section=reports"><ArrowLeft size={17}/> Back to all reports</Link>
        <article className="admin-report-card">
          <div className="admin-report-head">
            <div><span className="category-label">{row.category} · {row.tracking_code}</span><h2>{row.title}</h2></div>
            <span className={"status-pill " + row.status}><Activity size={12}/>{labels[row.status]}</span>
          </div>
          {row.image_url && <a href={row.image_url} target="_blank" rel="noreferrer"><img className="admin-report-image" src={row.image_url} alt={"Attachment for " + row.title}/></a>}
          <p>{row.description}</p>
          <div className="card-footer"><span><MapPin size={14}/>{row.location}</span><span>{new Date(row.created_at).toLocaleString()}</span></div>
          <div className="admin-report-actions"><Link className="primary-button" href="/admin?section=reports">Manage status and notes</Link></div>
        </article>
        <section className="admin-panel">
          <div className="admin-panel-heading"><h3>Progress updates</h3></div>
          {(history ?? []).filter(item => item.note).length === 0 ? <p className="muted-note">No progress updates have been published.</p> : (history ?? []).filter(item => item.note).map(item => <article className="admin-saved-note" key={item.id}><b>{labels[item.new_status as ComplaintStatus]}</b><p>{item.note}</p><small>{new Date(item.created_at).toLocaleString()}</small></article>)}
        </section>
        <section className="admin-panel">
          <div className="admin-panel-heading"><h3>Internal admin notes</h3><span>Visible to administrators only</span></div>
          {(notes ?? []).length === 0 ? <p className="muted-note">No internal notes have been recorded.</p> : (notes ?? []).map(item => <article className="admin-saved-note" key={item.id}><p>{item.note}</p><small>{new Date(item.created_at).toLocaleString()}</small></article>)}
        </section>
      </div>
    </section>
  </main>;
}
