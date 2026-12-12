import { useState } from "react";
import "./style/loansteps.css";
import { askConfirm } from "../lib/confirm";

const RETURN_WAIT_DAYS = 3; // after this, the borrower can report an unconfirmed return

const formatStamp = (value) =>
  new Date(value).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

const daysSince = (value) => (Date.now() - new Date(value).getTime()) / 86400000;

function Step({ number, title, state, children }) {
  return (
    <li className={`loansteps-step is-${state}`}>
      <span className="loansteps-dot" aria-hidden="true">
        {state === "done" ? "✓" : number}
      </span>
      <div className="loansteps-body">
        <strong>
          {title}
          <span className="loansteps-sr">
            {state === "done" ? " (done)" : state === "now" ? " (current step)" : " (later)"}
          </span>
        </strong>
        {children}
      </div>
    </li>
  );
}

// The safe-handover steps of one accepted loan: agreement, pickup, return.
// receipt: the accepted agreement (or undefined). checkin: the loan_checkins row.
// onCheckin(step) returns null or an error message.
// onOpenCheck("pickup" | "return") opens the in-person condition check.
// onReport(reason) opens the problem report form.
export default function LoanSteps({ request, lending, receipt, checkin, otherFirstName, onCheckin, onOpenCheck, onReport }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const c = checkin || {};
  const agreed = Boolean(receipt);
  const pickedUp = Boolean(c.handed_over_at && c.received_at);

  const run = async (step, question) => {
    if (question && !(await askConfirm(question))) return;
    setBusy(true);
    setError("");
    const message = await onCheckin(step);
    if (message) setError(message);
    setBusy(false);
  };

  // A finished loan: a one-line summary.
  if (request.status === "returned") {
    return (
      <div className="loansteps loansteps--done">
        <p>
          {c.return_checked_at
            ? c.return_condition_ok
              ? "✓ Returned and checked: same condition as the agreement."
              : "Returned. The lender reported a problem with the condition."
            : "✓ Returned."}
        </p>
        <button type="button" className="loansteps-link" onClick={() => onReport(lending ? "damaged" : "other")}>
          Report a problem
        </button>
      </div>
    );
  }

  const pickupState = !agreed ? "later" : pickedUp ? "done" : "now";
  const returnState = pickedUp ? "now" : "later";
  const returnWaiting =
    !lending && c.returned_claimed_at && daysSince(c.returned_claimed_at) >= RETURN_WAIT_DAYS;

  return (
    <div className="loansteps">
      <ol>
        <Step number={1} title="Agreement" state={agreed ? "done" : "now"}>
          {agreed ? (
            <p>Accepted. Receipt {receipt.receipt_code}.</p>
          ) : lending ? (
            <p>Open the chat and send the agreement. Describe the condition and add photos.</p>
          ) : (
            <p>In the chat, review the item&apos;s condition, then accept the agreement.</p>
          )}
        </Step>

        <Step number={2} title="Pickup" state={pickupState}>
          {!agreed ? (
            <p>After the agreement is accepted.</p>
          ) : (
            <>
              <ul className="loansteps-checks">
                <li className={c.handed_over_at ? "is-on" : ""}>
                  {lending ? "You" : otherFirstName} handed it over
                  {c.handed_over_at && <span> · {formatStamp(c.handed_over_at)}</span>}
                </li>
                <li className={c.received_at ? "is-on" : ""}>
                  {lending ? otherFirstName : "You"} checked it and received it
                  {c.received_at && <span> · {formatStamp(c.received_at)}</span>}
                </li>
              </ul>
              <div className="loansteps-actions">
                {lending && !c.handed_over_at && (
                  <button
                    type="button"
                    className="loansteps-btn"
                    disabled={busy}
                    onClick={() => run("handed_over", { title: "Did you hand the item over?", message: "The borrower will be asked to confirm they received it.", confirmText: "Yes, handed over", cancelText: "Not yet" })}
                  >
                    I handed it over
                  </button>
                )}
                {!lending && !c.received_at && (
                  <button type="button" className="loansteps-btn" disabled={busy} onClick={() => onOpenCheck("pickup")}>
                    Check the item and confirm pickup
                  </button>
                )}
              </div>
            </>
          )}
        </Step>

        <Step number={3} title="Return" state={returnState}>
          {!pickedUp && !lending && <p>After you pick it up. Return it by the end date.</p>}
          {!pickedUp && lending && <p>When it comes back, check it against the agreement.</p>}

          {pickedUp && !lending && (
            <>
              {c.returned_claimed_at ? (
                <p>
                  You returned it {formatStamp(c.returned_claimed_at)}. Waiting for {otherFirstName} to check it.
                </p>
              ) : (
                <div className="loansteps-actions">
                  <button
                    type="button"
                    className="loansteps-btn"
                    disabled={busy}
                    onClick={() => run("returned", { title: "Did you give the item back?", message: "The lender will be asked to check it and confirm.", confirmText: "Yes, returned", cancelText: "Not yet" })}
                  >
                    I returned it
                  </button>
                </div>
              )}
              {returnWaiting && (
                <p className="loansteps-warn">
                  It has been {RETURN_WAIT_DAYS}+ days.{" "}
                  <button type="button" className="loansteps-link" onClick={() => onReport("return_not_confirmed")}>
                    Ask an admin for help
                  </button>
                </p>
              )}
            </>
          )}

          {pickedUp && lending && (
            <>
              {c.returned_claimed_at && (
                <p>{otherFirstName} says they returned it {formatStamp(c.returned_claimed_at)}.</p>
              )}
              <div className="loansteps-actions">
                <button type="button" className="loansteps-btn" disabled={busy} onClick={() => onOpenCheck("return")}>
                  Check the item and confirm return
                </button>
              </div>
            </>
          )}

          {!pickedUp && lending && agreed && (
            <button type="button" className="loansteps-link" onClick={() => onOpenCheck("return")}>
              The loan did not happen? Close it
            </button>
          )}
        </Step>
      </ol>

      {error && <p className="loansteps-error" role="alert">{error}</p>}

      <button type="button" className="loansteps-link" onClick={() => onReport(lending ? "not_returned" : "condition_mismatch")}>
        Report a problem
      </button>
    </div>
  );
}
