import { Link } from "react-router-dom";
import { setUsageChoice, useUsageChoice } from "../lib/analytics";
import "./style/consentbox.css";

// Asks once, before anything is counted. Nothing is sent until the student says yes.
export default function ConsentBox() {
  const choice = useUsageChoice();
  if (choice) return null;

  return (
    <section className="consent" aria-labelledby="consent-title">
      <h2 id="consent-title">Can we count your visit?</h2>
      <p>
        It shows us which pages and searches students use. No names, no ads.{" "}
        <Link to="/cookies#usage">What we count</Link>
      </p>
      <div className="consent-actions">
        <button type="button" onClick={() => setUsageChoice("no")}>
          No, thanks
        </button>
        <button type="button" onClick={() => setUsageChoice("yes")}>
          Yes, that's okay
        </button>
      </div>
    </section>
  );
}
