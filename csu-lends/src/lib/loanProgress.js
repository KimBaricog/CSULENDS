import { formatDay } from "./chat";

// The one flow every loan follows. The Requests cards, the chat window and the chat
// list all read it from here, so they always tell the student the same next step.
export const LOAN_STEPS = ["Request", "Agreement", "Pickup", "Return"];

// "none" | "sent" | "accepted", from the agreements of one request.
export function agreementStage(agreements) {
  if (agreements.some((a) => a.status === "accepted")) return "accepted";
  return agreements.some((a) => a.status === "proposed") ? "sent" : "none";
}

// Whole days from today to a date like "2026-12-29" (negative once it has passed).
export function daysUntil(date) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((new Date(`${date}T00:00:00`) - today) / 86400000);
}

// The item is with the borrower and has not been given back yet.
export const isOut = (request, checkin) =>
  request.status === "accepted" && Boolean(checkin?.received_at) && !checkin.returned_claimed_at;

export function dueLabel(request) {
  const days = daysUntil(request.end_date);
  if (days < 0) return { text: "Overdue", late: true };
  if (days === 0) return { text: "Due today", late: true };
  if (days === 1) return { text: "Due tomorrow", late: false };
  return { text: `Due in ${days} days`, late: false };
}

const REMIND_EVERY_HOURS = 3; // the database checks this too

// "Dec 28, 9:09 PM"
const formatTime = (value) =>
  new Date(value).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

// When an unanswered pickup confirms by itself. Empty when pickup_confirm.sql is not installed.
export function autoConfirmText(checkin) {
  if (!checkin?.auto_confirm_at) return "";
  return new Date(checkin.auto_confirm_at) <= new Date()
    ? "It will confirm by itself soon."
    : `It confirms by itself ${formatTime(checkin.auto_confirm_at)}.`;
}

export const remindedRecently = (checkin) =>
  Boolean(checkin?.reminded_at) &&
  Date.now() - new Date(checkin.reminded_at).getTime() < REMIND_EVERY_HOURS * 3600000;

// Where a loan is and what happens next:
//   step   index in LOAN_STEPS (4 = finished)
//   yours  true when this student has to do something
//   text   the next step in one line; short: the same for small spaces
//   action what the button should do, or null when there is only waiting
// Returns null for declined and cancelled requests.
export function loanProgress({ request, lending, name, agreement, checkin }) {
  const c = checkin || {};
  const spot = request.item?.pickup_spot || "the pickup spot";
  const fee = request.total_fee > 0 ? `₱${request.total_fee}` : "";
  const wait = (step, text) => ({ step, yours: false, text, short: "", action: null });
  const todo = (step, text, short, action) => ({ step, yours: true, text, short, action });

  if (request.status === "returned") return wait(4, "All done.");
  if (request.status === "pending") {
    return lending
      ? todo(0, `Accept or decline ${name}'s request.`, "Reply to the request", "reply")
      : wait(0, `Waiting for ${name} to reply.`);
  }
  if (request.status !== "accepted") return null;

  // Checking the item on receiving it completes the pickup.
  if (c.received_at) {
    if (lending) {
      return c.returned_claimed_at
        ? todo(3, `${name} returned it. Check the item.`, "Confirm the return", "check-return")
        : { ...wait(3, `${name} has the item until ${formatDay(request.end_date)}.`), action: "check-return" };
    }
    return c.returned_claimed_at
      ? wait(3, `Waiting for ${name} to confirm the return.`)
      : todo(3, `Return it to ${name} by ${formatDay(request.end_date)}.`, `Return by ${formatDay(request.end_date)}`, "returned");
  }

  if (agreement === "accepted") {
    if (c.handed_over_at && c.pickup_problem_at) {
      return lending
        ? wait(2, `${name} reported a problem. An admin will check.`)
        : { ...wait(2, "You reported a problem. An admin will check."), action: "check-pickup" };
    }
    const auto = autoConfirmText(c);
    if (c.handed_over_at) {
      return lending
        ? {
            ...wait(2, `Waiting for ${name} to confirm the pickup. ${auto}`.trim()),
            action: auto ? "remind" : null,
          }
        : todo(2, `Did you get the item from ${name}? ${auto}`.trim(), "Confirm the pickup", "confirm-pickup");
    }
    if (lending) {
      return todo(2, `Meet ${name} at ${spot}${fee && ` and collect ${fee} cash`}.`, "Hand over the item", "handed_over");
    }
    return todo(2, `Meet ${name} at ${spot}${fee && ` with ${fee} cash`}.`, "Pick up the item", "check-pickup");
  }

  if (agreement === "sent") {
    return lending
      ? wait(1, `Waiting for ${name} to accept the agreement.`)
      : todo(1, "Check the agreement, then accept it.", "Accept the agreement", "open-agreement");
  }
  return lending
    ? todo(1, `Send ${name} the agreement.`, "Send the agreement", "send-agreement")
    : wait(1, `Waiting for ${name} to send the agreement.`);
}
