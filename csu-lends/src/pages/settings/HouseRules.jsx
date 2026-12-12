import { SettingsShell } from "../../components/settings/SettingsUI";
import { CONTACT_EMAIL, POLICIES, RULES_UPDATED } from "../../lib/policies";
import "../style/settings.css";

const BACK = { to: "/settings", label: "Settings" };

// The house rules (moved here from the old single Settings page).
export default function HouseRules() {
  return (
    <SettingsShell
      title="House rules"
      subtitle={`The rules that keep CSULends safe and fair. Last updated ${RULES_UPDATED}.`}
      back={BACK}
    >
      <div className="settings-list st-rules">
        {POLICIES.map((p, index) => (
          <details
            key={p.id}
            id={p.id}
            className="settings-policy"
            open={index === 0}
          >
            <summary>
              <span>{p.title}</span>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path
                  d="M6 9l6 6 6-6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </summary>
            <ul>
              {p.points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </details>
        ))}
      </div>

      <p className="settings-contact">
        Questions about these rules? Email{" "}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
    </SettingsShell>
  );
}
