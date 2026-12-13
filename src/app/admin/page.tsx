"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Download,
  LoaderCircle,
  Megaphone,
  Search,
  ShieldCheck,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Complaint, ComplaintStatus } from "@/lib/types";
import { SignOutButton } from "@/app/components/sign-out-button";

type Section = "overview" | "analytics" | "reports" | "students" | "announcements" | "activity";
type AnalyticsReport = { id: string; category: string; location: string; status: ComplaintStatus; created_at: string };
type ServerAnalytics = {
  days: { key: string; count: number }[];
  categories: { label: string; count: number }[];
  locations: { label: string; count: number }[];
  statuses: { status: ComplaintStatus; count: number }[];
  avg_resolution_hours: number | null;
  resolution_count: number;
};
type ResolvedEvent = { complaint_id: string; created_at: string };
type Student = {
  id: string;
  full_name: string;
  email: string;
  matric_number: string | null;
  course_of_study: string | null;
  academic_level: string | null;
  avatar_url: string | null;
  created_at: string;
};
type Notice = {
  id: string;
  title: string;
  body: string;
  is_published: boolean;
  is_pinned: boolean;
  created_at: string;
};
type History = {
  id: string;
  complaint_id: string;
  new_status: ComplaintStatus;
  note: string | null;
  created_at: string;
};
type AdminNote = { id: string; complaint_id: string; note: string; created_at: string };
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
const sections: { id: Section; label: string; icon: typeof Activity }[] = [
  { id: "overview", label: "Overview", icon: Activity },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
  { id: "reports", label: "All reports", icon: ClipboardList },
  { id: "students", label: "Students", icon: Users },
  { id: "announcements", label: "Announcements", icon: Megaphone },
  { id: "activity", label: "Activity log", icon: BookOpen },
];

export default function AdminPage() {
  const router = useRouter();
  const [section, setSection] = useState<Section>("overview");
  useEffect(() => {
    const next = new URLSearchParams(window.location.search).get("section");
    if (next && sections.some((item) => item.id === next)) setSection(next as Section);
  }, []);
  const [rows, setRows] = useState<Complaint[]>([]);
  const [analyticsRows, setAnalyticsRows] = useState<AnalyticsReport[]>([]);
  const [analyticsLoaded, setAnalyticsLoaded] = useState(false);
  const [serverStats, setServerStats] = useState<ServerAnalytics | null>(null);
  const [resolvedEvents, setResolvedEvents] = useState<ResolvedEvent[]>([]);
  const [analyticsTotal, setAnalyticsTotal] = useState<number | null>(null);
  const [analyticsResolved, setAnalyticsResolved] = useState<number | null>(null);
  const [analyticsOpen, setAnalyticsOpen] = useState<number | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [announcements, setAnnouncements] = useState<Notice[]>([]);
  const [history, setHistory] = useState<History[]>([]);
  const [notes, setNotes] = useState<AdminNote[]>([]);
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  const [progressDrafts, setProgressDrafts] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [noticeTitle, setNoticeTitle] = useState("");
  const [noticeBody, setNoticeBody] = useState("");
  const [busy, setBusy] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [adminId, setAdminId] = useState("");

  useEffect(() => {
    let live = true;
    (async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        router.replace("/admin/login");
        return;
      }
      const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
      if (profile?.role !== "admin") {
        router.replace("/dashboard");
        return;
      }
      setAdminId(user.id);
      const [reportsResult, studentsResult, announcementsResult, historyResult, notesResult, countsResult] =
        await Promise.all([
          supabase
            .from("complaints")
            .select(
              "id,tracking_code,user_id,title,description,category,location,image_url,status,created_at,updated_at",
            )
            .order("created_at", { ascending: false })
            .limit(500),
          supabase
            .from("profiles")
            .select("id,full_name,email,matric_number,course_of_study,academic_level,avatar_url,created_at")
            .order("created_at", { ascending: false })
            .limit(500),
          supabase.from("announcements").select("*").order("created_at", { ascending: false }).limit(100),
          supabase
            .from("complaint_status_history")
            .select("id,complaint_id,new_status,note,created_at")
            .order("created_at", { ascending: false })
            .limit(100),
          supabase
            .from("admin_report_notes")
            .select("id,complaint_id,note,created_at")
            .order("created_at", { ascending: false })
            .limit(300),
          supabase.rpc("report_status_counts").single(),
        ]);
      if (!live) return;
      if (reportsResult.error) setMessage("Reports could not be loaded: " + reportsResult.error.message);
      setRows((reportsResult.data ?? []) as Complaint[]);
      setStudents((studentsResult.data ?? []) as Student[]);
      setAnnouncements((announcementsResult.data ?? []) as Notice[]);
      setHistory((historyResult.data ?? []) as History[]);
      setNotes((notesResult.data ?? []) as AdminNote[]);
      const counts = countsResult.data as { total: number; resolved: number; open_count: number } | null;
      if (counts) {
        setAnalyticsTotal(Number(counts.total));
        setAnalyticsResolved(Number(counts.resolved));
        setAnalyticsOpen(Number(counts.open_count));
      } else {
        // Fallback if the database function has not been installed yet.
        const [t, r, o] = await Promise.all([
          supabase.from("complaints").select("id", { count: "exact", head: true }),
          supabase.from("complaints").select("id", { count: "exact", head: true }).eq("status", "resolved"),
          supabase.from("complaints").select("id", { count: "exact", head: true }).neq("status", "resolved"),
        ]);
        if (!live) return;
        setAnalyticsTotal(t.count ?? null);
        setAnalyticsResolved(r.count ?? null);
        setAnalyticsOpen(o.count ?? null);
      }
      setBusy(false);
    })();
    return () => {
      live = false;
    };
  }, [router]);

  useEffect(() => {
    if (section !== "analytics" || !adminId || analyticsLoaded) return;
    let active = true;
    setBusy(true);
    (async () => {
      const supabase = createClient();
      // Preferred: let the database do the counting. Falls back to downloading rows if the function is missing.
      const stats = await supabase.rpc("admin_report_analytics");
      if (!active) return;
      if (!stats.error && stats.data) {
        setServerStats(stats.data as ServerAnalytics);
        setAnalyticsLoaded(true);
        setBusy(false);
        return;
      }
      const [analyticsResult, resolvedEventsResult] = await Promise.all([
        supabase
          .from("complaints")
          .select("id,category,location,status,created_at")
          .order("created_at", { ascending: false })
          .limit(5000),
        supabase
          .from("complaint_status_history")
          .select("complaint_id,created_at")
          .eq("new_status", "resolved")
          .order("created_at", { ascending: true })
          .limit(5000),
      ]);
      if (!active) return;
      setAnalyticsRows((analyticsResult.data ?? []) as AnalyticsReport[]);
      setResolvedEvents((resolvedEventsResult.data ?? []) as ResolvedEvent[]);
      setAnalyticsLoaded(true);
      setBusy(false);
    })();
    return () => {
      active = false;
      setBusy(false);
    };
  }, [section, adminId, analyticsLoaded]);

  const filtered = useMemo(
    () =>
      rows.filter(
        (row) =>
          (statusFilter === "all" || row.status === statusFilter) &&
          (categoryFilter === "all" || row.category === categoryFilter) &&
          (!search.trim() ||
            [row.title, row.description, row.location, row.tracking_code].some((v) =>
              v.toLowerCase().includes(search.trim().toLowerCase()),
            )),
      ),
    [rows, statusFilter, categoryFilter, search],
  );
  const { open, resolved, needsReview, categories } = useMemo(() => {
    let open = 0,
      resolved = 0,
      needsReview = 0;
    const categorySet = new Set<string>();
    rows.forEach((row) => {
      if (row.status === "resolved") resolved++;
      else open++;
      if (row.status === "submitted" || row.status === "reopened") needsReview++;
      categorySet.add(row.category);
    });
    return { open, resolved, needsReview, categories: Array.from(categorySet) };
  }, [rows]);
  const {
    analyticsDays,
    analyticsCategories,
    analyticsLocations,
    analyticsStatuses,
    averageResolution,
    resolutionCount,
  } = useMemo(() => {
    if (serverStats) {
      const statusCounts = new Map(serverStats.statuses.map((item) => [item.status, Number(item.count)]));
      return {
        analyticsDays: serverStats.days.map((day) => {
          const [year, month, date] = day.key.split("-").map(Number);
          return {
            key: day.key,
            label: new Date(year, month - 1, date).toLocaleDateString(undefined, { month: "short", day: "numeric" }),
            count: Number(day.count),
          };
        }),
        analyticsCategories: serverStats.categories.map((item) => ({ label: item.label, count: Number(item.count) })),
        analyticsLocations: serverStats.locations.map((item) => ({ label: item.label, count: Number(item.count) })),
        analyticsStatuses: statuses.map((status) => ({
          label: labels[status],
          status,
          count: statusCounts.get(status) ?? 0,
        })),
        averageResolution: serverStats.avg_resolution_hours === null ? null : Number(serverStats.avg_resolution_hours),
        resolutionCount: Number(serverStats.resolution_count),
      };
    }
    const dailyCounts = new Map<string, number>();
    const categoryCounts = new Map<string, number>();
    const locationCounts = new Map<string, number>();
    const statusCounts = new Map<ComplaintStatus, number>();
    analyticsRows.forEach((row) => {
      const day = row.created_at.slice(0, 10);
      dailyCounts.set(day, (dailyCounts.get(day) ?? 0) + 1);
      categoryCounts.set(row.category, (categoryCounts.get(row.category) ?? 0) + 1);
      const location = row.location.trim();
      if (location) locationCounts.set(location, (locationCounts.get(location) ?? 0) + 1);
      statusCounts.set(row.status, (statusCounts.get(row.status) ?? 0) + 1);
    });
    const analyticsDays = Array.from({ length: 14 }, (_, index) => {
      const date = new Date();
      date.setUTCHours(0, 0, 0, 0);
      date.setUTCDate(date.getUTCDate() - (13 - index));
      const key = date.toISOString().slice(0, 10);
      const labelDate = new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
      return {
        key,
        label: labelDate.toLocaleDateString(undefined, { month: "short", day: "numeric" }),
        count: dailyCounts.get(key) ?? 0,
      };
    });
    const analyticsCategories = Array.from(categoryCounts, ([label, count]) => ({ label, count })).sort(
      (a, b) => b.count - a.count,
    );
    const analyticsLocations = Array.from(locationCounts, ([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
    const analyticsStatuses = statuses.map((status) => ({
      label: labels[status],
      status,
      count: statusCounts.get(status) ?? 0,
    }));
    const firstResolved = new Map<string, string>();
    resolvedEvents.forEach((event) => {
      if (!firstResolved.has(event.complaint_id)) firstResolved.set(event.complaint_id, event.created_at);
    });
    const createdById = new Map(analyticsRows.map((row) => [row.id, row.created_at]));
    const resolutionDurations = Array.from(firstResolved.entries())
      .filter(([id]) => createdById.has(id))
      .map(([id, resolvedAt]) => (new Date(resolvedAt).getTime() - new Date(createdById.get(id)!).getTime()) / 3600000)
      .filter((hours) => Number.isFinite(hours) && hours >= 0);
    const averageResolution = resolutionDurations.length
      ? resolutionDurations.reduce((sum, hours) => sum + hours, 0) / resolutionDurations.length
      : null;
    return {
      analyticsDays,
      analyticsCategories,
      analyticsLocations,
      analyticsStatuses,
      averageResolution,
      resolutionCount: resolutionDurations.length,
    };
  }, [analyticsRows, resolvedEvents, serverStats]);
  const resolutionRate =
    analyticsTotal && analyticsResolved !== null ? Math.round((analyticsResolved / analyticsTotal) * 100) : 0;

  function exportCsv(list: Complaint[]) {
    // Cells starting with = + - @ are prefixed so spreadsheet apps never run them as formulas.
    const cell = (value: string) => {
      const safe = /^[=+\-@\t\r]/.test(value) ? "'" + value : value;
      return '"' + safe.replace(/"/g, '""') + '"';
    };
    const header = ["Tracking code", "Title", "Category", "Location", "Status", "Reported", "Updated", "Description"];
    const lines = list.map((row) =>
      [
        row.tracking_code,
        row.title,
        row.category,
        row.location,
        labels[row.status],
        row.created_at,
        row.updated_at,
        row.description,
      ]
        .map(cell)
        .join(","),
    );
    const blob = new Blob(["\ufeff" + [header.map(cell).join(","), ...lines].join("\r\n")], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "afitfix-reports-" + new Date().toISOString().slice(0, 10) + ".csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function changeStatus(row: Complaint, next: ComplaintStatus) {
    if (next === row.status) return;
    setSaving(row.id);
    setMessage("");
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("admin_update_complaint_status", {
        p_complaint_id: row.id,
        p_new_status: next,
        p_note: null,
      });
      if (error) throw error;
      setRows((current) =>
        current.map((item) =>
          item.id === row.id ? { ...item, status: next, updated_at: new Date().toISOString() } : item,
        ),
      );
      setMessage(row.tracking_code + " updated to " + labels[next] + ".");
      const { data } = await supabase
        .from("complaint_status_history")
        .select("id,complaint_id,new_status,note,created_at")
        .eq("complaint_id", row.id)
        .order("created_at", { ascending: false })
        .limit(1);
      if (data?.[0]) setHistory((current) => [data[0] as History, ...current.filter((h) => h.id !== data[0].id)]);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not update report status.");
    } finally {
      setSaving(null);
    }
  }

  async function addNote(event: FormEvent<HTMLFormElement>, row: Complaint) {
    event.preventDefault();
    const note = draftNotes[row.id]?.trim();
    if (!note) return;
    setSaving("note-" + row.id);
    setMessage("");
    const { data, error } = await createClient()
      .from("admin_report_notes")
      .insert({ complaint_id: row.id, admin_id: adminId, note })
      .select("id,complaint_id,note,created_at")
      .single();
    if (error) setMessage("Could not save note: " + error.message);
    else {
      setNotes((current) => [data as AdminNote, ...current]);
      setDraftNotes((current) => ({ ...current, [row.id]: "" }));
      setMessage("Internal admin note saved.");
    }
    setSaving(null);
  }

  async function addProgressUpdate(event: FormEvent<HTMLFormElement>, row: Complaint) {
    event.preventDefault();
    const note = progressDrafts[row.id]?.trim();
    if (!note) return;
    setSaving("progress-" + row.id);
    setMessage("");
    const { data, error } = await createClient()
      .from("complaint_status_history")
      .insert({
        complaint_id: row.id,
        changed_by: adminId,
        old_status: row.status,
        new_status: row.status,
        note,
      })
      .select("id,complaint_id,new_status,note,created_at")
      .single();
    if (error) setMessage("Could not publish progress update: " + error.message);
    else {
      setHistory((current) => [data as History, ...current]);
      setProgressDrafts((current) => ({ ...current, [row.id]: "" }));
      setMessage("Progress update published to the student report.");
    }
    setSaving(null);
  }

  async function publishAnnouncement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!noticeTitle.trim() || !noticeBody.trim()) return;
    setSaving("announcement");
    setMessage("");
    const { data, error } = await createClient()
      .from("announcements")
      .insert({ title: noticeTitle.trim(), body: noticeBody.trim(), created_by: adminId, is_published: true })
      .select("*")
      .single();
    if (error) setMessage("Could not publish announcement: " + error.message);
    else {
      setAnnouncements((current) => [data as Notice, ...current]);
      setNoticeTitle("");
      setNoticeBody("");
      setMessage("Announcement published.");
    }
    setSaving(null);
  }

  async function toggleAnnouncement(item: Notice) {
    const { error } = await createClient()
      .from("announcements")
      .update({ is_published: !item.is_published })
      .eq("id", item.id);
    if (error) setMessage(error.message);
    else
      setAnnouncements((current) =>
        current.map((a) => (a.id === item.id ? { ...a, is_published: !a.is_published } : a)),
      );
  }

  if (busy)
    return (
      <main className="admin-shell">
        <div className="empty-state">
          <LoaderCircle className="spin" size={20} /> Loading admin workspace…
        </div>
      </main>
    );

  return (
    <main className="admin-shell">
      <aside className="admin-sidebar">
        <Link className="admin-brand" href="/">
          <span className="brand-mark">
            <Image src="/afit-crest.png" alt="" width={36} height={36} />
          </span>
          <span>
            Afitfix<small>ADMINISTRATION</small>
          </span>
        </Link>
        <div className="admin-nav-label">WORKSPACE</div>
        <nav>
          {sections.map((item) => (
            <button key={item.id} className={section === item.id ? "active" : ""} onClick={() => setSection(item.id)}>
              <item.icon size={18} />
              {item.label}
              {item.id === "reports" && <span>{rows.length}</span>}
            </button>
          ))}
        </nav>
        <div className="admin-sidebar-bottom">
          <SignOutButton />
        </div>
      </aside>
      <section className="admin-main">
        <header className="admin-topbar">
          <div>
            <span className="eyebrow">Afitfix administration</span>
            <h1>{sections.find((s) => s.id === section)?.label}</h1>
          </div>
          <span className="status-pill">
            <ShieldCheck size={14} /> Admin
          </span>
        </header>
        <div className="admin-content">
          {message && (
            <p className="form-notice" role="status">
              {message}
            </p>
          )}
          {section === "overview" && (
            <>
              <div className="admin-welcome">
                <div>
                  <h2>Campus report overview</h2>
                  <p>Here&apos;s the latest picture of what&apos;s happening across AFIT.</p>
                </div>
                <div className="admin-welcome-actions">
                  <button className="secondary-button" onClick={() => setSection("analytics")}>
                    View analytics <BarChart3 size={15} />
                  </button>
                  <button className="primary-button" onClick={() => setSection("reports")}>
                    Review reports <ClipboardList size={16} />
                  </button>
                </div>
              </div>
              <div className="admin-stats">
                <article>
                  <span>Total reports</span>
                  <strong>{rows.length}</strong>
                  <small>All submissions loaded</small>
                </article>
                <article>
                  <span>Needs attention</span>
                  <strong>{needsReview}</strong>
                  <small>New or reopened</small>
                </article>
                <article>
                  <span>Open reports</span>
                  <strong>{open}</strong>
                  <small>Not yet resolved</small>
                </article>
                <article>
                  <span>Resolved</span>
                  <strong>{resolved}</strong>
                  <small>Marked as resolved</small>
                </article>
              </div>
              <div className="admin-overview-grid">
                <section className="admin-panel">
                  <div className="admin-panel-heading">
                    <h3>Recent reports</h3>
                    <button className="text-action" onClick={() => setSection("reports")}>
                      View all
                    </button>
                  </div>
                  {rows.slice(0, 6).map((row) => (
                    <button className="admin-recent-row" key={row.id} onClick={() => setSection("reports")}>
                      <span>
                        <b>{row.title}</b>
                        <small>
                          {row.tracking_code} · {row.location}
                        </small>
                      </span>
                      <span className={`status-pill ${row.status}`}>{labels[row.status]}</span>
                    </button>
                  ))}
                  {rows.length === 0 && <p className="muted-note">No reports submitted yet.</p>}
                </section>
                <section className="admin-panel">
                  <div className="admin-panel-heading">
                    <h3>Reports by category</h3>
                  </div>
                  {categories.map((cat) => {
                    const count = rows.filter((r) => r.category === cat).length;
                    return (
                      <div className="category-stat" key={cat}>
                        <span>{cat}</span>
                        <b>{count}</b>
                        <i>
                          <span style={{ width: (rows.length ? (count / rows.length) * 100 : 0) + "%" }} />
                        </i>
                      </div>
                    );
                  })}
                  {categories.length === 0 && (
                    <p className="muted-note">Category insights will appear when reports arrive.</p>
                  )}
                </section>
              </div>
              <section className="admin-panel">
                <div className="admin-panel-heading">
                  <h3>Most supported reports</h3>
                  <span>Based on student votes</span>
                </div>
                <p className="muted-note">Open individual reports to review community support and discussion.</p>
                {rows.slice(0, 4).map((row) => (
                  <Link className="admin-recent-row" key={row.id} href={`/admin/reports/${row.id}`}>
                    <span>
                      <b>{row.title}</b>
                      <small>
                        {row.tracking_code} · {row.category}
                      </small>
                    </span>
                    <span>View report ↗</span>
                  </Link>
                ))}
              </section>
            </>
          )}
          {section === "analytics" && (
            <>
              <div className="admin-welcome">
                <div>
                  <h2>Campus report analytics</h2>
                  <p>Understand what students are reporting and how quickly issues are being resolved.</p>
                </div>
                <span className="analytics-updated">Live database figures</span>
              </div>
              <div className="admin-stats">
                <article>
                  <span>Total reports</span>
                  <strong>{analyticsTotal === null ? "—" : analyticsTotal.toLocaleString()}</strong>
                  <small>All reports in the database</small>
                </article>
                <article>
                  <span>Resolved reports</span>
                  <strong>{analyticsResolved === null ? "—" : analyticsResolved.toLocaleString()}</strong>
                  <small>Currently marked resolved</small>
                </article>
                <article>
                  <span>Open reports</span>
                  <strong>{analyticsOpen === null ? "—" : analyticsOpen.toLocaleString()}</strong>
                  <small>Not currently resolved</small>
                </article>
                <article>
                  <span>Resolution rate</span>
                  <strong>{analyticsTotal === null || analyticsResolved === null ? "—" : resolutionRate + "%"}</strong>
                  <small>Resolved out of all reports</small>
                </article>
              </div>
              <section className="admin-panel">
                <div className="admin-panel-heading">
                  <h3>Reports submitted</h3>
                  <span>Last 14 days</span>
                </div>
                <div
                  className="analytics-chart"
                  role="img"
                  aria-label="Reports submitted each day over the last 14 days"
                >
                  {analyticsDays.map((day) => (
                    <div className="analytics-bar-column" key={day.key}>
                      <span className="analytics-bar-value">{day.count || ""}</span>
                      <div className="analytics-bar-track">
                        <i
                          style={{
                            height:
                              (Math.max(...analyticsDays.map((item) => item.count), 1) === 1
                                ? day.count
                                  ? 100
                                  : 0
                                : Math.max(
                                    (day.count / Math.max(...analyticsDays.map((item) => item.count), 1)) * 100,
                                    day.count ? 5 : 0,
                                  )) + "%",
                          }}
                        />
                      </div>
                      <small>{day.label}</small>
                    </div>
                  ))}
                </div>
              </section>
              <div className="admin-overview-grid">
                <section className="admin-panel">
                  <div className="admin-panel-heading">
                    <h3>Most reported categories</h3>
                    <span>Recent 5,000 reports max</span>
                  </div>
                  {analyticsCategories.slice(0, 8).map((item) => (
                    <div className="analytics-breakdown" key={item.label}>
                      <div>
                        <span>{item.label}</span>
                        <b>{item.count}</b>
                      </div>
                      <i>
                        <span
                          style={{
                            width:
                              (item.count / Math.max(...analyticsCategories.map((value) => value.count), 1)) * 100 +
                              "%",
                          }}
                        />
                      </i>
                    </div>
                  ))}
                  {analyticsCategories.length === 0 && (
                    <p className="muted-note">Category insights will appear when reports are submitted.</p>
                  )}
                </section>
                <section className="admin-panel">
                  <div className="admin-panel-heading">
                    <h3>Report status breakdown</h3>
                  </div>
                  {analyticsStatuses.map((item) => (
                    <div className="analytics-status-row" key={item.status}>
                      <span className={"status-pill " + item.status}>{item.label}</span>
                      <b>{item.count}</b>
                    </div>
                  ))}
                </section>
              </div>
              <div className="admin-overview-grid">
                <section className="admin-panel">
                  <div className="admin-panel-heading">
                    <h3>Locations with the most reports</h3>
                  </div>
                  {analyticsLocations.map((item, index) => (
                    <div className="analytics-location-row" key={item.label}>
                      <span>
                        <b>{index + 1}.</b>
                        {item.label}
                      </span>
                      <strong>{item.count}</strong>
                    </div>
                  ))}
                  {analyticsLocations.length === 0 && (
                    <p className="muted-note">Location insights will appear when reports are submitted.</p>
                  )}
                </section>
                <section className="admin-panel">
                  <div className="admin-panel-heading">
                    <h3>Average resolution time</h3>
                  </div>
                  <strong className="analytics-average">
                    {averageResolution === null
                      ? "—"
                      : averageResolution < 24
                        ? Math.round(averageResolution * 10) / 10 + " hours"
                        : Math.round((averageResolution / 24) * 10) / 10 + " days"}
                  </strong>
                  <p className="muted-note">
                    Calculated from the first recorded resolved status and report submission time. {resolutionCount}{" "}
                    resolved reports included.
                  </p>
                </section>
              </div>
              <p className="analytics-footnote">
                Summary cards use exact database counts. Charts and category/location breakdowns use the latest 5,000
                reports. Analytics are visible only after administrator access is verified.
              </p>
            </>
          )}
          {section === "reports" && (
            <>
              <div className="admin-toolbar">
                <label className="admin-search">
                  <Search size={16} />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search title, location or tracking ID"
                  />
                </label>
                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                  <option value="all">All statuses</option>
                  {statuses.map((s) => (
                    <option key={s} value={s}>
                      {labels[s]}
                    </option>
                  ))}
                </select>
                <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
                  <option value="all">All categories</option>
                  {categories.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </div>
              <p className="admin-result-count">
                {filtered.length} reports{" "}
                <button type="button" className="text-action" onClick={() => exportCsv(filtered)}>
                  <Download size={14} /> Export CSV
                </button>
              </p>
              {filtered.map((row) => (
                <article className="admin-report-card" key={row.id}>
                  <div className="admin-report-head">
                    <div>
                      <span className="category-label">
                        {row.category} · {row.tracking_code}
                      </span>
                      <h3>{row.title}</h3>
                    </div>
                    <span className={`status-pill ${row.status}`}>{labels[row.status]}</span>
                  </div>
                  {row.image_url && (
                    <a href={row.image_url} target="_blank" rel="noreferrer">
                      <img className="admin-report-image" src={row.image_url} alt={`Attachment for ${row.title}`} />
                    </a>
                  )}
                  <p>{row.description}</p>
                  <div className="card-footer">
                    <span>{row.location}</span>
                    <span>{new Date(row.created_at).toLocaleString()}</span>
                  </div>
                  <div className="admin-report-actions">
                    <label>
                      Change status
                      <select
                        value={row.status}
                        disabled={saving === row.id}
                        onChange={(e) => changeStatus(row, e.target.value as ComplaintStatus)}
                      >
                        {statuses.map((s) => (
                          <option key={s} value={s}>
                            {labels[s]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <Link className="text-action" href={`/admin/reports/${row.id}`}>
                      Open admin report ↗
                    </Link>
                  </div>
                  <div className="admin-note-area">
                    <h4>Student-visible progress updates</h4>
                    {history
                      .filter((h) => h.complaint_id === row.id && h.note)
                      .slice(0, 4)
                      .map((h) => (
                        <div className="admin-saved-note" key={h.id}>
                          <p>{h.note}</p>
                          <small>{new Date(h.created_at).toLocaleString()}</small>
                        </div>
                      ))}
                    <form onSubmit={(e) => addProgressUpdate(e, row)}>
                      <textarea
                        rows={2}
                        maxLength={1000}
                        value={progressDrafts[row.id] ?? ""}
                        onChange={(e) => setProgressDrafts((current) => ({ ...current, [row.id]: e.target.value }))}
                        placeholder="Share a progress update with the student…"
                      />
                      <button
                        className="secondary-button"
                        disabled={saving === "progress-" + row.id || !progressDrafts[row.id]?.trim()}
                      >
                        {saving === "progress-" + row.id ? <LoaderCircle className="spin" size={15} /> : null}Publish
                        update
                      </button>
                    </form>
                  </div>
                  <div className="admin-note-area">
                    <h4>Internal admin notes</h4>
                    {notes
                      .filter((n) => n.complaint_id === row.id)
                      .map((n) => (
                        <div className="admin-saved-note" key={n.id}>
                          <p>{n.note}</p>
                          <small>{new Date(n.created_at).toLocaleString()}</small>
                        </div>
                      ))}
                    <form onSubmit={(e) => addNote(e, row)}>
                      <textarea
                        rows={2}
                        maxLength={2000}
                        value={draftNotes[row.id] ?? ""}
                        onChange={(e) => setDraftNotes((current) => ({ ...current, [row.id]: e.target.value }))}
                        placeholder="Record an internal update. Students will not see this note."
                      />
                      <button
                        className="secondary-button"
                        disabled={saving === "note-" + row.id || !draftNotes[row.id]?.trim()}
                      >
                        {saving === "note-" + row.id ? <LoaderCircle className="spin" size={15} /> : null}Save note
                      </button>
                    </form>
                  </div>
                </article>
              ))}
              {filtered.length === 0 && <div className="empty-state">No reports match these filters.</div>}
            </>
          )}
          {section === "students" && (
            <section className="admin-panel">
              <div className="admin-panel-heading">
                <h3>Registered students</h3>
                <span>{students.length} accounts</span>
              </div>
              <label className="admin-search">
                <Search size={16} />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search students by name, email or matric number"
                />
              </label>
              <div className="admin-student-list">
                {students
                  .filter((s) =>
                    [s.full_name, s.email, s.matric_number ?? "", s.course_of_study ?? "", s.academic_level ?? ""].some(
                      (v) => v.toLowerCase().includes(search.toLowerCase()),
                    ),
                  )
                  .map((s) => (
                    <article key={s.id}>
                      {s.avatar_url ? (
                        <img className="student-avatar" src={s.avatar_url} alt="" />
                      ) : (
                        <span className="student-initials">{s.full_name.slice(0, 2).toUpperCase()}</span>
                      )}
                      <div>
                        <b>{s.full_name}</b>
                        <small>
                          {s.email} · {s.matric_number || "No matric number"}
                        </small>
                        <small>
                          {s.course_of_study || "Course not added"} · {s.academic_level || "Level not added"}
                        </small>
                      </div>
                      <span>{rows.filter((r) => r.user_id === s.id).length} reports</span>
                    </article>
                  ))}
              </div>
            </section>
          )}
          {section === "announcements" && (
            <>
              <section className="admin-panel">
                <div className="admin-panel-heading">
                  <h3>Publish campus update</h3>
                </div>
                <form className="admin-announcement-form" onSubmit={publishAnnouncement}>
                  <label>
                    Title
                    <input
                      required
                      maxLength={140}
                      value={noticeTitle}
                      onChange={(e) => setNoticeTitle(e.target.value)}
                      placeholder="e.g. Water supply maintenance"
                    />
                  </label>
                  <label>
                    Message
                    <textarea
                      required
                      rows={4}
                      maxLength={3000}
                      value={noticeBody}
                      onChange={(e) => setNoticeBody(e.target.value)}
                      placeholder="Write an update for students…"
                    />
                  </label>
                  <button className="primary-button" disabled={saving === "announcement"}>
                    {saving === "announcement" ? <LoaderCircle className="spin" size={16} /> : <Megaphone size={16} />}
                    Publish announcement
                  </button>
                </form>
              </section>
              <section className="admin-panel">
                <div className="admin-panel-heading">
                  <h3>Published and draft announcements</h3>
                </div>
                {announcements.map((item) => (
                  <article className="admin-announcement-row" key={item.id}>
                    <div>
                      <b>{item.title}</b>
                      <p>{item.body}</p>
                      <small>{new Date(item.created_at).toLocaleString()}</small>
                    </div>
                    <button className="secondary-button" onClick={() => toggleAnnouncement(item)}>
                      {item.is_published ? "Unpublish" : "Publish"}
                    </button>
                  </article>
                ))}
                {announcements.length === 0 && <p className="muted-note">No announcements yet.</p>}
              </section>
            </>
          )}
          {section === "activity" && (
            <section className="admin-panel">
              <div className="admin-panel-heading">
                <h3>Recent status activity</h3>
                <span>Latest 100 changes</span>
              </div>
              {history.map((item) => {
                const row = rows.find((r) => r.id === item.complaint_id);
                return (
                  <article className="admin-activity-row" key={item.id}>
                    <CheckCircle2 size={17} />
                    <div>
                      <b>
                        {row?.tracking_code ?? "Report"} · {labels[item.new_status]}
                      </b>
                      {item.note && <p>{item.note}</p>}
                      <small>{new Date(item.created_at).toLocaleString()}</small>
                    </div>
                  </article>
                );
              })}
              {history.length === 0 && <p className="muted-note">Status changes will appear here.</p>}
            </section>
          )}
        </div>
      </section>
    </main>
  );
}
