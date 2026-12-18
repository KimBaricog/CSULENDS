import { useState } from "react";

// Bar chart of a daily count: one bar per day, hover or focus a bar for its exact number.
// data = [{ day: "2026-10-25", count: 3 }, ...]. One series, so no legend; the title names it.
const formatDay = (value, opts = { month: "short", day: "numeric" }) =>
  new Date(`${value}T00:00:00`).toLocaleDateString(undefined, opts);

// A tidy top for the scale: 1, 2, 5, 10, 20, 50...
function niceMax(n) {
  if (n <= 4) return Math.max(1, n);
  const pow = 10 ** Math.floor(Math.log10(n));
  const step = [1, 2, 5, 10].find((s) => s * pow >= n);
  return step * pow;
}

export default function AdminChart({ title, data = [], unit = "" }) {
  const [hover, setHover] = useState(null);
  const top = niceMax(Math.max(0, ...data.map((p) => p.count)));
  const ticks = [top, top / 2, 0].map((t) => (Number.isInteger(t) ? t : t.toFixed(1)));
  const point = hover !== null ? data[hover] : null;

  return (
    <figure className="admchart">
      <div className="admchart-plot">
        <div className="admchart-yaxis" aria-hidden="true">
          {ticks.map((t) => (
            <span key={t}>{t}</span>
          ))}
        </div>

        <div className="admchart-area" onMouseLeave={() => setHover(null)}>
          <div className="admchart-grid" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>

          <div className="admchart-bars">
            {data.map((p, i) => (
              <button
                key={p.day}
                type="button"
                className={`admchart-col ${hover === i ? "is-hover" : ""}`}
                onMouseEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                aria-label={`${formatDay(p.day)}: ${p.count}${unit ? ` ${unit}` : ""}`}
              >
                <span
                  className="admchart-bar"
                  style={{ height: p.count > 0 ? `${Math.max(3, (p.count / top) * 100)}%` : 0 }}
                />
              </button>
            ))}
          </div>

          {point && (
            <div
              className="admchart-tip"
              role="status"
              style={{ left: `${((hover + 0.5) / data.length) * 100}%` }}
            >
              <span>{formatDay(point.day, { weekday: "short", month: "short", day: "numeric" })}</span>
              <strong>
                {point.count} {unit}
              </strong>
            </div>
          )}
        </div>
      </div>

      {data.length > 0 && (
        <div className="admchart-xaxis" aria-hidden="true">
          <span>{formatDay(data[0].day)}</span>
          <span>{formatDay(data[Math.floor(data.length / 2)].day)}</span>
          <span>Today</span>
        </div>
      )}

      {/* The same numbers as a table, for screen readers. */}
      <table className="admchart-table">
        <caption>{title}</caption>
        <tbody>
          {data.map((p) => (
            <tr key={p.day}>
              <th scope="row">{formatDay(p.day)}</th>
              <td>{p.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

// A tiny trend line for a stat card. Decoration only: the card states the number.
export function Sparkline({ data = [] }) {
  if (data.length < 2) return null;
  const max = Math.max(1, ...data.map((p) => p.count));
  const pts = data
    .map((p, i) => `${(i / (data.length - 1)) * 100},${30 - (p.count / max) * 26 - 2}`)
    .join(" ");
  return (
    <svg className="admspark" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true">
      <polyline points={`0,30 ${pts} 100,30`} className="admspark-fill" />
      <polyline points={pts} className="admspark-line" />
    </svg>
  );
}
