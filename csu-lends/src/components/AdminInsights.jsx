import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

const PERIODS = [
  { days: 30, label: "Last 30 days" },
  { days: null, label: "All time" },
];

const STEPS = [
  ["joined", "Joined"],
  ["verified", "Got verified"],
  ["requested", "Asked to borrow"],
  ["accepted", "Request accepted"],
  ["finished", "Finished a loan"],
];

const pct = (part, whole) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

// The step where the most students stop, in one sentence.
function biggestDrop(steps) {
  let worst = null;
  STEPS.slice(1).forEach(([key, label], index) => {
    const lost = steps[STEPS[index][0]] - steps[key];
    if (lost > 0 && (!worst || lost > worst.lost)) worst = { lost, label, from: STEPS[index][1] };
  });
  return worst && `Most stop between "${worst.from}" and "${worst.label}": ${worst.lost} ${worst.lost === 1 ? "student" : "students"}.`;
}

// A list with bars. rows: [{ name, value, note }]
function BarList({ rows, empty }) {
  if (rows.length === 0) return <p className="admins-empty">{empty}</p>;
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul className="admins-bars">
      {rows.map((r) => (
        <li key={r.name}>
          <div>
            <span>{r.name}</span>
            <strong>{r.value}</strong>
          </div>
          <span className="admins-track" aria-hidden="true">
            <span style={{ width: `${(r.value / max) * 100}%` }} />
          </span>
          {r.note && <small>{r.note}</small>}
        </li>
      ))}
    </ul>
  );
}

const listedNote = (row) => (row.listed > 0 ? `${row.listed} listed now` : "None listed now");

// Where students stop on the way to a first loan, and what they want.
// Needs supabase/sql/insights.sql.
export default function AdminInsights() {
  const [days, setDays] = useState(30);
  const [result, setResult] = useState({ days: undefined, data: null, error: "" });

  useEffect(() => {
    let active = true;
    supabase.rpc("admin_insights", { p_days: days }).then(({ data, error }) => {
      if (!active) return;
      if (error) console.error("Could not load insights:", error);
      setResult({
        days,
        data: data || null,
        error: !error
          ? ""
          : error.code === "PGRST202"
            ? "Insights are not set up yet. Run insights.sql in the Supabase SQL Editor."
            : "Could not load the insights. Please try again.",
      });
    });
    return () => {
      active = false;
    };
  }, [days]);

  const { data, error } = result;
  const loading = result.days !== days;

  return (
    <div className="admins" aria-busy={loading}>
      <div className="admseg" role="group" aria-label="Period">
        {PERIODS.map((p) => (
          <button key={p.label} type="button" aria-pressed={days === p.days} onClick={() => setDays(p.days)}>
            {p.label}
          </button>
        ))}
      </div>

      {!loading && error && (
        <p className="admin-state admin-state--error" role="alert">
          {error}
        </p>
      )}
      {!data && loading && <p className="admin-state">Loading...</p>}

      {data && (
        <div className={`admins-grid ${loading ? "is-loading" : ""}`}>
          <section className="admcard admins-wide" aria-labelledby="ins-steps">
            <header className="admcard-head">
              <div>
                <h2 id="ins-steps">Steps to a first loan</h2>
                <p className="admcard-note">
                  {days ? `Students who joined in the last ${days} days` : "All students"}
                </p>
              </div>
            </header>
            <ol className="admins-steps">
              {STEPS.map(([key, label]) => (
                <li key={key}>
                  <span>{label}</span>
                  <strong>{data.steps[key]}</strong>
                  <span className="admins-track" aria-hidden="true">
                    <span style={{ width: `${pct(data.steps[key], data.steps.joined)}%` }} />
                  </span>
                  <small>{pct(data.steps[key], data.steps.joined)}%</small>
                </li>
              ))}
            </ol>
            {biggestDrop(data.steps) && <p className="admins-tip">{biggestDrop(data.steps)}</p>}
          </section>

          <section className="admcard" aria-labelledby="ins-items">
            <header className="admcard-head">
              <h2 id="ins-items">Most requested items</h2>
            </header>
            <BarList
              rows={data.items.map((r) => ({ name: r.name, value: r.requests, note: listedNote(r) }))}
              empty="No requests in this period."
            />
          </section>

          <section className="admcard" aria-labelledby="ins-cats">
            <header className="admcard-head">
              <h2 id="ins-cats">Requests by category</h2>
            </header>
            <BarList
              rows={data.categories.map((r) => ({ name: r.name, value: r.requests, note: listedNote(r) }))}
              empty="No requests in this period."
            />
          </section>

          <section className="admcard" aria-labelledby="ins-missed">
            <header className="admcard-head">
              <div>
                <h2 id="ins-missed">Searches that found nothing</h2>
                <p className="admcard-note">
                  Only from students who agreed{days ? "" : ", last 90 days"}
                </p>
              </div>
            </header>
            <BarList
              rows={data.missed.map((r) => ({ name: r.term, value: r.times }))}
              empty="Nothing here yet."
            />
          </section>
        </div>
      )}

      <p className="admins-more">
        Visitors are counted in your Vercel project, under Analytics.
      </p>
    </div>
  );
}
