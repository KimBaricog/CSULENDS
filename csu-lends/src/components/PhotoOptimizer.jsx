import { useState } from "react";
import useSession from "../hooks/useSession";
import { optimizeItemPhotos } from "../lib/optimizePhotos";

const mb = (bytes) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

// Admin tool: shrinks item photos that were uploaded too big and adds missing
// blurry previews, so Browse loads faster.
export default function PhotoOptimizer() {
  const { session } = useSession();
  const [progress, setProgress] = useState(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");

  const run = async () => {
    setRunning(true);
    setError("");
    try {
      await optimizeItemPhotos(session.user.id, setProgress);
    } catch (e) {
      console.error(e);
      setError("Could not load the items. Please try again.");
    }
    setRunning(false);
  };

  const p = progress;
  return (
    <section className="photoopt">
      <h2 className="adminsection-title">Photo size</h2>
      <p className="photoopt-text">
        Shrinks item photos over 400 KB to a fast-loading size (about 1000 px) and adds the
        blurry preview shown while a photo loads. Keep this tab open while it runs. Photos that
        are already done are skipped.
      </p>
      <div className="photoopt-row">
        <button type="button" onClick={run} disabled={running || !session}>
          {running ? "Optimizing photos..." : "Optimize photos"}
        </button>
        {p && (
          <span className="photoopt-status" role="status">
            {running
              ? `${p.done} of ${p.total} checked${p.current ? ` · ${p.current}` : ""}`
              : `Done: ${p.shrunk} shrunk, ${p.blurred} previews added, ${mb(p.saved)} saved${p.failed ? `, ${p.failed} failed` : ""}.`}
          </span>
        )}
      </div>
      {running && p && (
        <progress className="photoopt-bar" max={p.total || 1} value={p.done} />
      )}
      {!running && p?.reason && (
        <p className="admin-state admin-state--error" role="alert">Reason: {p.reason}</p>
      )}
      {error && <p className="admin-state admin-state--error" role="alert">{error}</p>}
    </section>
  );
}
