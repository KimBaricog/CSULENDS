import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { supabase } from "../lib/supabase";
import useProfile from "../hooks/useProfile";
import Avatar from "../components/Avatar";
import AdminIcon from "../components/admin/AdminIcons";
import AdminInsights from "../components/AdminInsights";
import AdminOverview from "../components/AdminOverview";
import AdminReview from "../components/AdminReview";
import AdminUsers from "../components/AdminUsers";
import AdminIssues from "../components/AdminIssues";
import AdminVerifications from "../components/AdminVerifications";
import AdminReports from "../components/AdminReports";
import AdminLoanReports from "../components/AdminLoanReports";
import { SkeletonLine } from "../components/Skeleton";
import { sweepChatMedia } from "../lib/chatCleanup";
import { buildChecks, countIssues } from "../lib/adminChecks";
import "./style/adminpanel.css";
import "../components/style/admindashboard.css";
import "../components/style/adminshell.css";

const REFRESH_MS = 30000;

const SECTIONS = [
  { key: "overview", label: "Overview", icon: "grid", desc: "How CSULends is doing right now." },
  { key: "insights", label: "Insights", icon: "chart", desc: "Where students stop, and what they want." },
  { key: "review", label: "Item review", icon: "box", group: "Moderation", desc: "Approve or reject new listings before students see them." },
  { key: "verify", label: "Verifications", icon: "shield", group: "Moderation", desc: "Check school IDs and class schedules." },
  { key: "loans", label: "Loan problems", icon: "alert", group: "Moderation", desc: "Damage, no-shows and returns students reported." },
  { key: "reports", label: "Chat reports", icon: "flag", group: "Moderation", desc: "Messages students flagged as harmful." },
  { key: "users", label: "Students", icon: "users", group: "Manage", desc: "Everyone with a CSULends account." },
  { key: "issues", label: "System health", icon: "pulse", group: "System", desc: "Health checks, photo size and the error log." },
];

const count = async (table, status) => {
  const { count: n } = await supabase.from(table).select("id", { count: "exact", head: true }).eq("status", status);
  return n ?? 0;
};

export default function AdminPanel() {
  const [params, setParams] = useSearchParams();
  const section = SECTIONS.some((s) => s.key === params.get("tab")) ? params.get("tab") : "overview";
  const current = SECTIONS.find((s) => s.key === section);
  const { profile } = useProfile();

  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");
  const [updatedAt, setUpdatedAt] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [counts, setCounts] = useState({ verifyPending: 0, reportsOpen: 0, loanReportsOpen: 0 });

  const go = useCallback(
    (key) => {
      setParams(key === "overview" ? {} : { tab: key });
      window.scrollTo(0, 0);
    },
    [setParams],
  );

  const loadStats = useCallback(async () => {
    setRefreshing(true);
    const { data, error: rpcError } = await supabase.rpc("admin_dashboard");
    if (rpcError) {
      console.error("Could not load the dashboard:", rpcError);
      setError(
        rpcError.code === "PGRST202"
          ? "The dashboard is not set up yet. Run csulends_admin_dashboard.sql in the Supabase SQL Editor."
          : "Could not load the dashboard numbers. Check that you are an admin.",
      );
    } else {
      setStats(data);
      setError("");
      setUpdatedAt(new Date());
    }
    // Each is 0 if that feature's SQL has not been run yet.
    const [verifyPending, reportsOpen, loanReportsOpen] = await Promise.all([
      count("verification_requests", "pending"),
      count("message_reports", "open"),
      count("loan_reports", "open"),
    ]);
    setCounts({ verifyPending, reportsOpen, loanReportsOpen });
    setRefreshing(false);
  }, []);

  // Remove the files of chats that were already deleted (an admin can clear everyone's).
  useEffect(() => {
    sweepChatMedia(null, { all: true });
  }, []);

  // Load once, then refresh every 30 seconds while the page is open and visible.
  useEffect(() => {
    loadStats();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") loadStats();
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [loadStats]);

  const checks = useMemo(() => buildChecks(stats), [stats]);
  const issueCount = countIssues(checks);
  const hasProblem = checks.some((check) => check.level === "problem");

  const badgeFor = (key) => {
    if (!stats) return null;
    if (key === "review" && stats.items.pending > 0) return { value: stats.items.pending, tone: "" };
    if (key === "verify" && counts.verifyPending > 0) return { value: counts.verifyPending, tone: "" };
    if (key === "reports" && counts.reportsOpen > 0) return { value: counts.reportsOpen, tone: "warn" };
    if (key === "loans" && counts.loanReportsOpen > 0) return { value: counts.loanReportsOpen, tone: "problem" };
    if (key === "issues" && issueCount > 0) return { value: issueCount, tone: hasProblem ? "problem" : "warn" };
    return null;
  };

  const groups = [];
  SECTIONS.forEach((s) => {
    const name = s.group || "";
    let g = groups.find((x) => x.name === name);
    if (!g) groups.push((g = { name, items: [] }));
    g.items.push(s);
  });

  return (
    <div className="adm">
      <aside className="adm-side">
        <Link to="/admin" className="adm-brand" onClick={() => go("overview")}>
          <img src="/csu-icon.svg" alt="" />
          <span>
            CSULends
            <small>Admin</small>
          </span>
        </Link>

        <nav className="adm-nav" aria-label="Admin sections">
          {groups.map((g) => (
            <div key={g.name || "main"} className="adm-navgroup">
              {g.name && <span className="adm-navlabel">{g.name}</span>}
              {g.items.map((s) => {
                const badge = badgeFor(s.key);
                return (
                  <button
                    key={s.key}
                    type="button"
                    className={`adm-navitem ${section === s.key ? "is-on" : ""}`}
                    aria-current={section === s.key ? "page" : undefined}
                    onClick={() => go(s.key)}
                  >
                    <AdminIcon name={s.icon} size={18} />
                    <span className="adm-navtext">{s.label}</span>
                    {badge && (
                      <span className={`adm-badge ${badge.tone ? `adm-badge--${badge.tone}` : ""}`}>
                        {badge.value > 99 ? "99+" : badge.value}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="adm-sidefoot">
          <div className="adm-me">
            <Avatar url={profile?.avatar_url} name={profile?.full_name || "Admin"} size={34} />
            <span>
              <strong>{profile?.full_name || "Admin"}</strong>
              <small>Administrator</small>
            </span>
          </div>
          <Link to="/browse" className="adm-back">
            <AdminIcon name="back" size={16} />
            Back to CSULends
          </Link>
        </div>
      </aside>

      <div className="adm-body">
        <header className="adm-top">
          <div className="adm-title">
            <h1>{current.label}</h1>
            <p>{current.desc}</p>
          </div>
          <div className="adm-status">
            <span className={`adm-live ${error ? "is-off" : ""}`}>
              <span className="adm-live-dot" aria-hidden="true" />
              {error
                ? "Offline"
                : updatedAt
                  ? `Live · ${updatedAt.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`
                  : "Connecting"}
            </span>
            <button
              type="button"
              className={`adm-iconbtn ${refreshing ? "is-spinning" : ""}`}
              onClick={loadStats}
              aria-label="Refresh numbers"
              title="Refresh"
            >
              <AdminIcon name="refresh" size={18} />
            </button>
          </div>
        </header>

        <main className="adm-content">
          {error && (
            <p className="admin-state admin-state--error" role="alert">
              {error}
            </p>
          )}

          {section === "overview" &&
            (stats ? (
              <AdminOverview stats={stats} checks={checks} counts={counts} onGo={go} />
            ) : (
              !error && <OverviewSkeleton />
            ))}

          {section === "insights" && <AdminInsights />}
          {section === "review" && <AdminReview onChanged={loadStats} />}
          {section === "verify" && <AdminVerifications onChanged={loadStats} />}
          {section === "reports" && <AdminReports onChanged={loadStats} />}
          {section === "loans" && <AdminLoanReports onChanged={loadStats} />}
          {section === "users" && <AdminUsers />}
          {section === "issues" &&
            (stats ? <AdminIssues checks={checks} onErrorsChanged={loadStats} /> : !error && <OverviewSkeleton short />)}
        </main>
      </div>
    </div>
  );
}

function OverviewSkeleton({ short = false }) {
  return (
    <div aria-busy="true" aria-label="Loading dashboard">
      <div className="admkpis">
        {[0, 1, 2, 3].map((n) => (
          <div key={n} className="admkpi">
            <SkeletonLine width="50%" height={14} />
            <SkeletonLine width="35%" height={30} />
            <SkeletonLine width="70%" height={12} />
          </div>
        ))}
      </div>
      {!short && (
        <div className="admgrid">
          <div className="admcard admgrid-main">
            <SkeletonLine width="30%" height={18} />
            <SkeletonLine width="100%" height={200} />
          </div>
          <div className="admcard">
            <SkeletonLine width="50%" height={18} />
            <SkeletonLine width="100%" height={44} />
            <SkeletonLine width="100%" height={44} />
            <SkeletonLine width="100%" height={44} />
          </div>
        </div>
      )}
    </div>
  );
}
