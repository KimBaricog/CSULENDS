import "./style/skeleton.css";

// Goes under a list that uses useReveal(). Scrolling near it shows the next batch;
// (auto={false} turns that off, leaving only the button.)
// The button does the same for keyboard users and when scrolling isn't possible.
export default function ShowMore({ reveal, noun = "more", auto = true }) {
  if (!reveal.hasMore) return null;
  return (
    <div className="showmore">
      {auto && (
        <div key={reveal.limit} ref={reveal.observeEnd} className="showmore-sentinel" aria-hidden="true" />
      )}
      <button type="button" className="showmore-btn" onClick={reveal.showMore}>
        {auto ? "Show" : "View"} {noun} ({reveal.remaining})
      </button>
    </div>
  );
}
