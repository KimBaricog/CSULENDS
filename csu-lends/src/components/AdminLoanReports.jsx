import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { timeAgo } from "../lib/timeAgo";
import { formatDay } from "../lib/chat";
import LoanPhotos from "./LoanPhotos";
import { LOAN_REPORT_REASONS } from "../lib/loanReports";
import "./style/adminreports.css";
import Reveal from "./Reveal";
import { SkeletonRows } from "./Skeleton";

const TABS = [
  { key: "open", label: "Open" },
  { key: "resolved", label: "Resolved" },
];

const stamp = (value) =>
  value
    ? new Date(value).toLocaleString(undefined, {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : null;

// What happened in the loan, in order, so the admin can see who did what.
function Timeline({ report }) {
  const steps = [
    ["Borrower reviewed the condition", report.condition_reviewed_at],
    ["Lender handed it over", report.handed_over_at],
    [
      report.received_auto ? "Pickup confirmed automatically (no answer)" : "Borrower checked and received it",
      report.received_at,
    ],
    ["Borrower says it was returned", report.returned_claimed_at],
    [
      report.return_condition_ok === false
        ? "Lender checked the return: problem"
        : "Lender checked the return: same condition",
      report.return_checked_at,
    ],
  ];
  return (
    <ul className="adminloan-timeline">
      {steps.map(([label, at]) => (
        <li key={label} className={at ? "is-on" : ""}>
          {label}
          <span>{at ? stamp(at) : "not done"}</span>
        </li>
      ))}
    </ul>
  );
}

function LoanReportCard({ report, onResolve }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const open = report.status === "open";

  const resolve = async () => {
    setBusy(true);
    setError("");
    const message = await onResolve(report, note.trim());
    if (message) {
      setError(message);
      setBusy(false);
    }
  };

  return (
    <article className="adminreport">
      <div className="adminreport-top">
        <div>
          <h2>{LOAN_REPORT_REASONS[report.reason] || report.reason}</h2>
          <p>
            <strong>{report.reporter_name || "A student"}</strong> ({report.reporter_role}) · {timeAgo(report.created_at)}
          </p>
        </div>
        {!open && <span className="adminreport-pill is-action">Resolved</span>}
      </div>

      <p className="adminreport-details">“{report.details}”</p>
      <LoanPhotos paths={report.photo_paths || []} label="Report photo" />

      <h3>Loan</h3>
      <dl className="adminloan-facts">
        <div><dt>Item</dt><dd>{report.item_name}</dd></div>
        <div><dt>Lender</dt><dd>{report.lender_name || "Unknown"}</dd></div>
        <div><dt>Borrower</dt><dd>{report.borrower_name || "Unknown"}</dd></div>
        <div>
          <dt>Dates</dt>
          <dd>{formatDay(report.start_date)} to {formatDay(report.end_date)} · {report.request_status}</dd>
        </div>
        <div><dt>Receipt</dt><dd>{report.receipt_code || "No accepted agreement"}</dd></div>
      </dl>

      <h3>Condition in the agreement</h3>
      <p className="adminreport-details">{report.condition_notes || "No condition notes."}</p>
      <LoanPhotos paths={report.condition_photos || []} label="Condition photo" />

      <h3>Check-ins</h3>
      <Timeline report={report} />

      {open ? (
        <div className="adminreport-decide">
          <label>
            Note to the reporter (optional)
            <textarea
              rows={2}
              maxLength={500}
              value={note}
              placeholder="What you decided, or what the students should do next"
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          {error && <p className="adminreport-error" role="alert">{error}</p>}
          <div className="adminreport-actions">
            <button type="button" className="adminreport-btn adminreport-btn--action" disabled={busy} onClick={resolve}>
              {busy ? "Saving..." : "Mark as resolved"}
            </button>
          </div>
        </div>
      ) : (
        report.admin_note && <p className="adminreport-note">Admin note: {report.admin_note}</p>
      )}
    </article>
  );
}

// Problems students reported about loans (condition, damage, returns, no-shows).
export default function AdminLoanReports({ onChanged }) {
  const [tab, setTab] = useState("open");
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.rpc("admin_loan_reports", { p_status: tab });
    if (error) {
      console.error("Could not load loan reports:", error);
      setLoadError(
        error.code === "PGRST202"
          ? "Loan reports are not set up yet. Run safe_handover.sql in the Supabase SQL Editor."
          : "Could not load loan reports.",
      );
      setReports([]);
    } else {
      // Pickups nobody answered. Without pickup_confirm.sql this fails and nothing is marked.
      const { data: auto } = await supabase
        .from("loan_checkins")
        .select("request_id")
        .in("request_id", (data || []).map((r) => r.request_id))
        .eq("received_auto", true);
      const autoIds = new Set((auto || []).map((row) => row.request_id));
      setLoadError("");
      setReports((data || []).map((r) => ({ ...r, received_auto: autoIds.has(r.request_id) })));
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

  const resolve = async (report, note) => {
    const { error } = await supabase.rpc("resolve_loan_report", { p_report: report.id, p_note: note || null });
    if (error) return error.code === "P0001" ? error.message : "Could not save. Please try again.";
    setReports((current) => current.filter((r) => r.id !== report.id));
    setNotice("Report resolved. The student was notified.");
    onChanged();
    return null;
  };

  return (
    <section>
      <p className="adminreports-intro">
        Problems students reported about a loan. Compare the report with the agreement&apos;s condition notes, the
        photos and the check-ins, contact both students if needed, then resolve it.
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
        <p className="admin-state">{tab === "open" ? "No open loan reports." : "No resolved loan reports yet."}</p>
      )}

      <Reveal className="admin-list" step={8} resetKey={tab} noun="more reports">
        {reports.map((report) => (
          <LoanReportCard key={report.id} report={report} onResolve={resolve} />
        ))}
      </Reveal>
    </section>
  );
}
