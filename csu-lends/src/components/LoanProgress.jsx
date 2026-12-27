import { LOAN_STEPS } from "../lib/loanProgress";
import "./style/loansteps.css";
import Icon from "./Icon";

// Request - Agreement - Pickup - Return, with the current step highlighted.
export function LoanProgress({ step }) {
  return (
    <ol className="loanbar" aria-label="Loan progress">
      {LOAN_STEPS.map((label, index) => {
        const state = index < step ? "done" : index === step ? "now" : "later";
        return (
          <li key={label} className={`is-${state}`} aria-current={state === "now" ? "step" : undefined}>
            <span className="loanbar-dot" aria-hidden="true">{state === "done" ? <Icon name="check" /> : index + 1}</span>
            {label}
            {state === "done" && <span className="loansteps-sr"> (done)</span>}
          </li>
        );
      })}
    </ol>
  );
}

// The next step in one line. children: its button, if there is something to do.
export function NextStep({ progress, children }) {
  return (
    <div className={`nextstep ${progress.yours ? "is-yours" : ""}`}>
      <p>
        <strong>{progress.yours ? "Your turn" : "Waiting"}</strong>
        {progress.text}
      </p>
      {children}
    </div>
  );
}
