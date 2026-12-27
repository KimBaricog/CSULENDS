import { useState } from "react";
import "./style/loansteps.css";
import { askConfirm } from "../lib/confirm";
import { remindedRecently } from "../lib/loanProgress";
import { LoanProgress, NextStep } from "./LoanProgress";

const RETURN_WAIT_DAYS = 3; // after this, the borrower can report an unconfirmed return

const daysSince = (value) => (Date.now() - new Date(value).getTime()) / 86400000;

// The progress bar and the one next step of a request.
// progress: from loanProgress(). checkin: the loan_checkins row.
// onCheckin(step) returns null or an error message.
// onOpenCheck("pickup" | "return") opens the in-person condition check.
// onRemind() asks the borrower again to confirm the pickup; returns null or an error message.
// name: the other student's first name.
// onOpenChat(startAgreement) opens the chat. onReport(reason) opens the problem report form.
export default function LoanSteps({ request, lending, name, progress, checkin, onCheckin, onRemind, onOpenCheck, onOpenChat, onReport }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const c = checkin || {};

  const save = async (work) => {
    setBusy(true);
    setError("");
    const message = await work();
    if (message) setError(message);
    setBusy(false);
  };
  const run = async (step, question) => {
    if (await askConfirm(question)) await save(() => onCheckin(step));
  };

  if (request.status === "returned") {
    const problem = c.return_checked_at && !c.return_condition_ok;
    return (
      <div className="loansteps">
        <LoanProgress step={progress.step} />
        <div className="loansteps-links">
          <span>{problem ? "Returned with a problem reported" : "Returned"}</span>
          <button type="button" className="loansteps-link" onClick={() => onReport(lending ? "damaged" : "other")}>
            Report a problem
          </button>
        </div>
      </div>
    );
  }

  const reminded = remindedRecently(c);

  // Each action and its button. "reply" has its own Accept and Decline buttons on the card.
  const buttons = {
    "send-agreement": onOpenChat && ["Write agreement", () => onOpenChat(true)],
    "open-agreement": onOpenChat && ["View agreement", () => onOpenChat(false)],
    handed_over: [
      "I handed it over",
      () => run("handed_over", { title: "Did you hand the item over?", confirmText: "Yes, handed over", cancelText: "Not yet" }),
    ],
    "check-pickup": [c.pickup_problem_at ? "I got it now" : "Check item and confirm pickup", () => onOpenCheck("pickup")],
    "confirm-pickup": ["Yes, I got it", () => onOpenCheck("pickup")],
    remind: onRemind && [reminded ? "Reminder sent" : `Remind ${name}`, () => save(onRemind)],
    returned: [
      "I returned it",
      () => run("returned", { title: "Did you give the item back?", confirmText: "Yes, returned", cancelText: "Not yet" }),
    ],
    "check-return": [progress.yours ? "Check item and confirm return" : "I got it back", () => onOpenCheck("return")],
  };
  const button = buttons[progress.action];
  const accepted = request.status === "accepted";
  const returnWaiting =
    !lending && c.returned_claimed_at && daysSince(c.returned_claimed_at) >= RETURN_WAIT_DAYS;

  return (
    <div className="loansteps">
      <LoanProgress step={progress.step} />
      <NextStep progress={progress}>
        {button && (
          <button
            type="button"
            className={`loansteps-btn ${progress.yours ? "" : "loansteps-btn--plain"}`}
            disabled={busy || (progress.action === "remind" && reminded)}
            onClick={button[1]}
          >
            {busy ? "Saving..." : button[0]}
          </button>
        )}
        {progress.action === "confirm-pickup" && (
          <button type="button" className="loansteps-btn loansteps-btn--plain" disabled={busy} onClick={() => onReport("pickup")}>
            No, there's a problem
          </button>
        )}
      </NextStep>

      {error && <p className="loansteps-error" role="alert">{error}</p>}

      {c.received_auto && !c.returned_claimed_at && (
        <p className="loansteps-note">Pickup confirmed automatically</p>
      )}

      {accepted && (
        <div className="loansteps-links">
          {returnWaiting ? (
            <button type="button" className="loansteps-link" onClick={() => onReport("return_not_confirmed")}>
              Not confirmed yet? Ask an admin
            </button>
          ) : progress.action === "confirm-pickup" || (!lending && c.pickup_problem_at && !c.received_at) ? null : (
            <button type="button" className="loansteps-link" onClick={() => onReport(lending ? "not_returned" : "condition_mismatch")}>
              Report a problem
            </button>
          )}
          {lending && progress.step === 2 && (
            <button type="button" className="loansteps-link" onClick={() => onOpenCheck("return")}>
              {c.handed_over_at ? "I got it back" : "Loan did not happen? Close it"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
