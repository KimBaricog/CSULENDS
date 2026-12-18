import "./style/skeleton.css";

// Goes under a list that uses useReveal(). Scrolling near it shows the next batch;
// the button does the same for keyboard users and when scrolling isn't possible.
export default function ShowMore({ reveal, noun = "more" }) {
  if (!reveal.hasMore) return null;
  return (
    <div className="showmore">
      <div key={reveal.limit} ref={reveal.observeEnd} className="showmore-sentinel" aria-hidden="true" />
      <button type="button" className="showmore-btn" onClick={reveal.showMore}>
        Show {noun} ({reveal.remaining})
      </button>
    </div>
  );
}
