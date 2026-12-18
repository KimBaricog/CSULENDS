import { useState } from "react";
import AdminChart, { Sparkline } from "./AdminChart";
import AdminIcon from "./admin/AdminIcons";

const sum = (list = []) => list.reduce((total, p) => total + p.count, 0);
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const pct = (part, whole) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

// "This week vs last week" from a 14-day series.
function weekChange(series = []) {
  const thisWeek = sum(series.slice(-7));
  const lastWeek = sum(series.slice(-14, -7));
  return { thisWeek, lastWeek, diff: thisWeek - lastWeek };
}

function ago(value) {
  if (!value) return "";
  const hours = (Date.now() - new Date(value).getTime()) / 3600000;
  if (hours < 1) return "under an hour";
  const h = Math.floor(hours);
  if (hours < 24) return `${h} ${h === 1 ? "hour" : "hours"}`;
  const d = Math.floor(hours / 24);
  return `${d} ${d === 1 ? "day" : "days"}`;
}

function Kpi({ icon, label, value, sub, trend, spark, tone = "", live = false }) {
  return (
    <div className={`admkpi ${tone ? `admkpi--${tone}` : ""}`}>
      <div className="admkpi-top">
        <span className="admkpi-icon">
          <AdminIcon name={icon} size={18} />
        </span>
        <span className="admkpi-label">{label}</span>
        {live && <span className="admkpi-live" aria-label="Live" />}
      </div>
      <strong className="admkpi-value">{value}</strong>
      <div className="admkpi-foot">
        {trend && (
          <span className={`admtrend ${trend.diff > 0 ? "is-up" : trend.diff < 0 ? "is-down" : ""}`}>
            {trend.diff > 0 ? "▲" : trend.diff < 0 ? "▼" : "•"} {Math.abs(trend.diff)} vs last week
          </span>
        )}
        {sub && <span className="admkpi-sub">{sub}</span>}
      </div>
      {spark && <Sparkline data={spark} />}
    </div>
  );
}

// Things an admin should act on, most urgent first. Each row opens its section.
function Attention({ rows, onGo }) {
  const open = rows.filter((r) => r.count > 0);
  return (
    <section className="admcard admattn" aria-labelledby="attn-title">
      <header className="admcard-head">
        <h2 id="attn-title">Needs attention</h2>
        {open.length > 0 && <span className="admpill admpill--warn">{open.length}</span>}
      </header>
      {open.length === 0 ? (
        <div className="admattn-clear">
          <span className="admattn-clear-icon">
            <AdminIcon name="check" size={22} />
          </span>
          <strong>All clear</strong>
          <p>Nothing is waiting for you right now.</p>
        </div>
      ) : (
        <ul className="admattn-list">
          {open.map((r) => (
            <li key={r.key}>
              <button type="button" className={`admattn-row admattn-row--${r.tone}`} onClick={() => onGo(r.section)}>
                <span className="admattn-icon">
                  <AdminIcon name={r.icon} size={18} />
                </span>
                <span className="admattn-text">
                  <strong>{r.title}</strong>
                  {r.detail && <small>{r.detail}</small>}
                </span>
                <span className="admattn-count">{r.count}</span>
                <AdminIcon name="chevron" size={16} className="admattn-go" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// Where borrow requests are right now, as one bar split by stage.
function Pipeline({ requests }) {
  const stages = [
    { key: "pending", label: "Waiting for owner", value: requests.pending, cls: "s1" },
    { key: "accepted", label: "In progress", value: requests.accepted, cls: "s2" },
    { key: "returned", label: "Returned", value: requests.returned, cls: "s3" },
  ];
  const total = stages.reduce((t, s) => t + s.value, 0);
  return (
    <section className="admcard" aria-labelledby="pipe-title">
      <header className="admcard-head">
        <h2 id="pipe-title">Loan pipeline</h2>
        <span className="admcard-note">{plural(total, "request", "requests")}</span>
      </header>
      <div className="admpipe-bar" role="img" aria-label={stages.map((s) => `${s.label}: ${s.value}`).join(", ")}>
        {total === 0 ? (
          <span className="admpipe-empty" />
        ) : (
          stages
            .filter((s) => s.value > 0)
            .map((s) => <span key={s.key} className={`admpipe-seg admpipe-seg--${s.cls}`} style={{ flexGrow: s.value }} />)
        )}
      </div>
      <ul className="admpipe-legend">
        {stages.map((s) => (
          <li key={s.key}>
            <span className={`admpipe-key admpipe-seg--${s.cls}`} aria-hidden="true" />
            <span className="admpipe-name">{s.label}</span>
            <strong>{s.value}</strong>
            <span className="admpipe-pct">{pct(s.value, total)}%</span>
          </li>
        ))}
      </ul>
      {(requests.overdue > 0 || requests.stale_pending > 0) && (
        <p className="admpipe-warn">
          <AdminIcon name="clock" size={15} />
          {[
            requests.overdue > 0 && `${plural(requests.overdue, "loan", "loans")} past the return date`,
            requests.stale_pending > 0 && `${plural(requests.stale_pending, "request", "requests")} unanswered for 3+ days`,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      )}
    </section>
  );
}

function Meter({ label, value, total, hint }) {
  const p = pct(value, total);
  return (
    <div className="admmeter">
      <div className="admmeter-top">
        <span>{label}</span>
        <strong>{p}%</strong>
      </div>
      <div className="admmeter-track" role="progressbar" aria-valuenow={p} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
        <span style={{ width: `${p}%` }} />
      </div>
      <small>{hint}</small>
    </div>
  );
}

function Health({ checks, onGo }) {
  const count = (level) => checks.filter((c) => c.level === level).length;
  const problems = count("problem");
  const warnings = count("warning");
  const state = problems > 0 ? "problem" : warnings > 0 ? "warning" : "ok";
  const text = { ok: "All systems normal", warning: "Some things to check", problem: "Needs fixing" }[state];
  return (
    <section className="admcard" aria-labelledby="health-title">
      <header className="admcard-head">
        <h2 id="health-title">System health</h2>
        <button type="button" className="admlink" onClick={() => onGo("issues")}>
          Details
        </button>
      </header>
      <div className={`admhealth admhealth--${state}`}>
        <span className="admhealth-dot" aria-hidden="true" />
        <strong>{text}</strong>
      </div>
      <ul className="admhealth-counts">
        <li>
          <strong>{count("ok")}</strong> passing
        </li>
        <li className={warnings ? "is-warn" : ""}>
          <strong>{warnings}</strong> to check
        </li>
        <li className={problems ? "is-problem" : ""}>
          <strong>{problems}</strong> to fix
        </li>
      </ul>
    </section>
  );
}

// The dashboard home: headline numbers, what needs doing, activity and health.
export default function AdminOverview({ stats, checks, counts, onGo }) {
  const { users, items, requests } = stats;
  const [series, setSeries] = useState("requests");
  const signups = weekChange(stats.signups_14d);
  const borrows = weekChange(stats.requests_14d);
  const issueCount = checks.filter((c) => c.level !== "ok").length;

  const attention = [
    { key: "review", section: "review", icon: "box", tone: checks.find((c) => c.id === "queue")?.level === "ok" ? "info" : "warn", count: items.pending, title: "Items waiting for review", detail: items.pending ? `Oldest waiting ${ago(items.oldest_pending_at)}` : "" },
    { key: "verify", section: "verify", icon: "shield", tone: "info", count: counts.verifyPending, title: "Students to verify", detail: "Check their school ID" },
    { key: "loanrep", section: "loans", icon: "alert", tone: "danger", count: counts.loanReportsOpen, title: "Loan problems reported", detail: "Damage, no-shows, returns" },
    { key: "reports", section: "reports", icon: "flag", tone: "warn", count: counts.reportsOpen, title: "Chat messages reported", detail: "Review and pause if needed" },
    { key: "issues", section: "issues", icon: "pulse", tone: "warn", count: issueCount, title: "Health checks to look at", detail: "Overdue loans, stuck accounts, errors" },
  ];

  const chartData = series === "requests" ? stats.requests_14d : stats.signups_14d;
  const chartWeek = series === "requests" ? borrows : signups;

  return (
    <div className="admov">
      <div className="admkpis">
        <Kpi icon="users" label="Students" value={users.total} trend={signups} sub={`${users.new_7d} new this week`} spark={stats.signups_14d} />
        <Kpi icon="pulse" label="Online now" value={users.online_now} sub={`${users.active_24h} active today · ${users.active_7d} this week`} live />
        <Kpi
          icon="box"
          label="Items live"
          value={items.approved}
          sub={items.pending ? `${items.pending} waiting for review` : `${items.total} submitted in total`}
          tone={items.pending ? "warn" : ""}
        />
        <Kpi
          icon="loan"
          label="Loans in progress"
          value={requests.accepted}
          trend={borrows}
          sub={requests.overdue ? `${requests.overdue} overdue` : `${requests.returned} returned so far`}
          tone={requests.overdue ? "warn" : ""}
          spark={stats.requests_14d}
        />
      </div>

      <div className="admgrid">
        <section className="admcard admgrid-main" aria-labelledby="act-title">
          <header className="admcard-head">
            <div>
              <h2 id="act-title">Activity</h2>
              <p className="admcard-note">
                <strong>{chartWeek.thisWeek}</strong> this week ·{" "}
                <span className={`admtrend ${chartWeek.diff > 0 ? "is-up" : chartWeek.diff < 0 ? "is-down" : ""}`}>
                  {chartWeek.diff > 0 ? "+" : ""}
                  {chartWeek.diff} vs last week
                </span>
              </p>
            </div>
            <div className="admseg" role="group" aria-label="Chart data">
              <button type="button" aria-pressed={series === "requests"} onClick={() => setSeries("requests")}>
                Borrow requests
              </button>
              <button type="button" aria-pressed={series === "signups"} onClick={() => setSeries("signups")}>
                New students
              </button>
            </div>
          </header>
          <AdminChart
            title={series === "requests" ? "Borrow requests per day, last 14 days" : "New students per day, last 14 days"}
            data={chartData}
            unit={series === "requests" ? "requests" : "students"}
          />
        </section>

        <Attention rows={attention} onGo={onGo} />
      </div>

      <div className="admgrid admgrid--3">
        <Pipeline requests={requests} />

        <section className="admcard" aria-labelledby="stu-title">
          <header className="admcard-head">
            <h2 id="stu-title">Students</h2>
            <button type="button" className="admlink" onClick={() => onGo("users")}>
              View all
            </button>
          </header>
          <div className="admmeters">
            <Meter label="Email confirmed" value={users.confirmed} total={users.total} hint={`${users.unconfirmed} still to confirm`} />
            <Meter label="Active this week" value={users.active_7d} total={users.total} hint={`${users.active_7d} of ${users.total} students`} />
            <Meter label="Items approved" value={items.approved} total={items.total} hint={`${items.rejected} rejected · ${items.pending} waiting`} />
          </div>
        </section>

        <Health checks={checks} onGo={onGo} />
      </div>
    </div>
  );
}
