import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { timeAgo } from "../lib/timeAgo";
import { REASON_LABELS } from "../lib/chat";
import ChatImage from "./ChatImage";
import "./style/adminreports.css";
import Reveal from "./Reveal";
import { SkeletonRows } from "./Skeleton";

const TABS = [
  { key: "open", label: "Open" },
  { key: "done", label: "Reviewed" },
];

const PAUSE_OPTIONS = [
  { days: 0, label: "Do not pause chat" },
  { days: 3, label: "Pause chat for 3 days" },
  { days: 7, label: "Pause chat for 7 days" },
  { days: 30, label: "Pause chat for 30 days" },
];

const ROLE_LABEL = { lender: "Lender", borrower: "Borrower", system: "System" };

function ReportCard({ report, onReview }) {
  const [note, setNote] = useState("");
  const [pause, setPause] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const open = report.status === "open";

  const decide = async (action) => {
    setBusy(true);
    setError("");
    const message = await onReview(report, action, note.trim(), action === "action_taken" ? pause : 0);
    if (message) {
      setError(message);
      setBusy(false);
    }
  };

  return (
    <article className="adminreport">
      <div className="adminreport-top">
        <div>
          <h2>{REASON_LABELS[report.reason] || report.reason}</h2>
          <p>
            <strong>{report.reporter_name || "A student"}</strong> reported <strong>{report.reported_name || "a student"}</strong>
            {" · "}{timeAgo(report.created_at)}
          </p>
        </div>
        {!open && (
          <span className={`adminreport-pill ${report.status === "action_taken" ? "is-action" : ""}`}>
            {report.status === "action_taken" ? "Action taken" : "Dismissed"}
          </span>
        )}
      </div>

      {report.details && <p className="adminreport-details">“{report.details}”</p>}

      <h3>Conversation (up to the reported message)</h3>
      <ul className="adminreport-context">
        {(report.context || []).map((entry) => (
          <li key={entry.id} className={`${entry.id === report.message_id ? "is-reported" : ""} ${entry.role === "system" ? "is-system" : ""}`}>
            <span className="adminreport-role">{ROLE_LABEL[entry.role] || entry.role}</span>
            <span className="adminreport-body">
              {entry.kind === "image" && entry.image_path ? <ChatImage path={entry.image_path} /> : entry.body}
            </span>
            <small>{new Date(entry.created_at).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</small>
          </li>
        ))}
      </ul>

      {report.admin_note && <p className="adminreport-note">Admin note: {report.admin_note}</p>}
      {error && <p className="adminreport-error" role="alert">{error}</p>}

      {open && (
        <div className="adminreport-decide">
          <label htmlFor={`note-${report.id}`}>Note (optional, only admins see it)</label>
          <textarea id={`note-${report.id}`} rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
          <label htmlFor={`pause-${report.id}`}>If you take action</label>
          <select id={`pause-${report.id}`} value={pause} onChange={(e) => setPause(Number(e.target.value))}>
            {PAUSE_OPTIONS.map((option) => (
              <option key={option.days} value={option.days}>{option.label}</option>
            ))}
          </select>
          <div className="adminreport-actions">
            <button type="button" className="adminreport-btn adminreport-btn--action" disabled={busy} onClick={() => decide("action_taken")}>
              {busy ? "Saving..." : "Action taken"}
            </button>
            <button type="button" className="adminreport-btn adminreport-btn--plain" disabled={busy} onClick={() => decide("dismiss")}>
              Dismiss
            </button>
          </div>
        </div>
      )}
    </article>
  );
}

// Reports students send about messages. The chat is kept until a report is reviewed.
export default function AdminReports({ onChanged }) {
  const [tab, setTab] = useState("open");
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    let query = supabase.from("message_reports").select("*");
    query =
      tab === "open"
        ? query.eq("status", "open").order("created_at", { ascending: true })
        : query.in("status", ["dismissed", "action_taken"]).order("reviewed_at", { ascending: false });
    const { data, error } = await query.limit(50);

    if (error) {
      console.error("Could not load reports:", error);
      setLoadError("Could not load the reports. Make sure csulends_messaging.sql has been run.");
      setReports([]);
    } else {
      setLoadError("");
      setReports(data || []);
    }
    setLoading(false);
  }, [tab]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(""), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  const review = async (report, action, note, pauseDays) => {
    const { error } = await supabase.rpc("review_message_report", {
      p_report: report.id,
      p_action: action,
      p_note: note || null,
      p_pause_days: pauseDays,
    });
    if (error) return error.code === "P0001" ? error.message : "Could not save. Please try again.";

    setReports((current) => current.filter((r) => r.id !== report.id));
    setNotice(action === "dismiss" ? "Report dismissed." : pauseDays > 0 ? `Action taken. Chat paused for ${pauseDays} days.` : "Action taken.");
    onChanged();
    return null;
  };

  return (
    <section>
      <p className="adminreports-intro">
        Students report messages here. A reported chat (and its photos) is kept until you review the report, then it is
        deleted on schedule. Only open this when you need to.
      </p>

      <div className="admin-tabs" role="tablist" aria-label="Report status">
        {TABS.map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} className={tab === t.key ? "is-on" : ""} onClick={() => setTab(t.key)}>
            {t.label}
          </button>
        ))}
      </div>

      <p className="admin-notice" role="status" aria-live="polite">{notice}</p>

      {loading && <SkeletonRows count={4} lines={3} />}
      {loadError && <p className="admin-state admin-state--error" role="alert">{loadError}</p>}
      {!loading && !loadError && reports.length === 0 && (
        <p className="admin-state">{tab === "open" ? "No open reports. 🎉" : "No reviewed reports yet."}</p>
      )}

      <Reveal className="admin-list" step={8} resetKey={tab} noun="more reports">
        {reports.map((report) => (
          <ReportCard key={report.id} report={report} onReview={review} />
        ))}
      </Reveal>
    </section>
  );
}
