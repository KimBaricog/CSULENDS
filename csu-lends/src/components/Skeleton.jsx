import "./style/skeleton.css";

const range = (n) => Array.from({ length: n }, (_, i) => i);

// Grey shapes with a moving shine, shown while something loads.
// They match the size of what is coming, so the page does not jump when it arrives.

// A single bar. Pass width/height (e.g. "60%", 14) to shape it.
export function SkeletonLine({ width = "100%", height = 14, className = "" }) {
  return <span className={`sk sk-line ${className}`} style={{ width, height }} aria-hidden="true" />;
}

// Item cards: photo, title, price and lender. Use inside an existing grid.
export function SkeletonItemCards({ count = 4 }) {
  return (
    <>
      {range(count).map((n) => (
        <div key={n} className="sk-card" aria-hidden="true">
          <span className="sk sk-photo" />
          <div className="sk-card-body">
            <span className="sk sk-line" style={{ width: "75%", height: 16 }} />
            <span className="sk sk-line" style={{ width: "40%", height: 14 }} />
            <span className="sk-row">
              <span className="sk sk-circle" style={{ width: 24, height: 24 }} />
              <span className="sk sk-line" style={{ width: "45%", height: 12 }} />
            </span>
          </div>
        </div>
      ))}
    </>
  );
}

// A whole grid of item cards.
export function SkeletonItemGrid({ count = 8, className = "" }) {
  return (
    <div className={`sk-grid ${className}`} aria-busy="true" aria-label="Loading items">
      <SkeletonItemCards count={count} />
    </div>
  );
}

// List rows: optional picture on the left, two or three lines of text.
export function SkeletonRows({ count = 5, avatar = true, square = false, lines = 2, className = "" }) {
  return (
    <div className={`sk-rows ${className}`} aria-busy="true" aria-label="Loading">
      {range(count).map((n) => (
        <div key={n} className="sk-rowcard" aria-hidden="true">
          {avatar && <span className={`sk ${square ? "sk-thumb" : "sk-circle"}`} />}
          <span className="sk-lines">
            <span className="sk sk-line" style={{ width: `${55 + ((n * 17) % 30)}%`, height: 15 }} />
            {lines > 1 && <span className="sk sk-line" style={{ width: `${70 + ((n * 11) % 25)}%`, height: 12 }} />}
            {lines > 2 && <span className="sk sk-line" style={{ width: "35%", height: 12 }} />}
          </span>
        </div>
      ))}
    </div>
  );
}
