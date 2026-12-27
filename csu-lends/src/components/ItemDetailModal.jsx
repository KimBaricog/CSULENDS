import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import useSession from "../hooks/useSession";
import useProfile from "../hooks/useProfile";
import useStudentSummaries from "../hooks/useStudentSummaries";
import useItemLoans from "../hooks/useItemLoans";
import TrustCard from "./TrustCard";
import Photo from "./Photo";
import VerifyNotice from "./VerifyNotice";
import { formatFee } from "../lib/itemOptions";
import {
  addDaysText,
  availabilityOf,
  formatShortDate,
} from "../lib/availability";
import "./style/itemdetailmodal.css";
import { createPortal } from "react-dom";
import Icon from "./Icon";
// Dates are plain "YYYY-MM-DD" text, in the student's own time zone.
const toInputDate = (date) =>
  new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);

const addDays = (date, amount) => {
  const next = new Date(date);
  next.setDate(next.getDate() + amount);
  return next;
};

const daysBetween = (start, end) =>
  Math.round((new Date(end) - new Date(start)) / 86400000);

const formatDay = (value) =>
  new Date(`${value}T00:00:00`).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

function shortName(fullName) {
  if (!fullName) return "a classmate";
  const parts = fullName.trim().split(/\s+/);
  return parts.length === 1
    ? parts[0]
    : `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}

const FactIcon = ({ children }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <g
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </g>
  </svg>
);

// Popup with the item's details and the "Request to borrow" form.
export default function ItemDetailModal({ item, onClose }) {
  const { session } = useSession();
  const userId = session?.user?.id;
  const { profile, loading: profileLoading } = useProfile();
  const isVerified = Boolean(profile?.is_verified);
  const needsVerification = Boolean(userId) && !profileLoading && !isVerified;
  const closeRef = useRef(null);

  const todayText = toInputDate(new Date());
  const [start, setStart] = useState(todayText);
  const [end, setEnd] = useState(toInputDate(addDays(new Date(), 1)));
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  const summaries = useStudentSummaries([item.owner_id]);
  const lender = summaries[item.owner_id];

  // Is it lent out right now, and which dates are already booked?
  const itemLoans = useItemLoans([item.id]);
  const loans = itemLoans[String(item.id)];
  const availability = availabilityOf(loans, todayText);
  const bookedLoans = (loans || []).filter((loan) => loan.end_date >= todayText);
  const datesTouched = useRef(false);

  // While it is borrowed, suggest the first free day as the pickup date.
  const suggestedStart = availability.availableOn;
  useEffect(() => {
    if (!suggestedStart || datesTouched.current) return;
    setStart(suggestedStart);
    setEnd(addDaysText(suggestedStart, 1));
  }, [suggestedStart]);
  const isOwner = item.owner_id === userId;
  const loanDays = Math.max(1, daysBetween(start, end));
  const total = item.fee_per_day * loanDays;
  const free = item.fee_per_day === 0;

  // Escape closes the photo viewer first, then the popup. The page behind stops scrolling.
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key !== "Escape") return;
      if (previewOpen) setPreviewOpen(false);
      else onClose();
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [onClose, previewOpen]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  const handleStartChange = (value) => {
    datesTouched.current = true;
    setStart(value);
    if (value && end < value) setEnd(value);
  };

  const handleRequest = async (event) => {
    event.preventDefault();
    setError("");

    if (!userId) return setError("Please log in to request this item.");
    if (!isVerified)
      return setError("Only verified students can borrow items.");
    if (!start || !end)
      return setError("Choose a pickup date and a return date.");
    if (end < start)
      return setError("The return date must be after the pickup date.");
    if (loanDays > item.max_days)
      return setError(
        `This item can only be borrowed for up to ${item.max_days} days.`,
      );
    const clash = bookedLoans.find(
      (loan) => start <= loan.end_date && end >= loan.start_date,
    );
    if (clash)
      return setError(
        `Someone already has it from ${formatShortDate(clash.start_date)} to ${formatShortDate(clash.end_date)}. Choose other dates.`,
      );

    setBusy(true);
    const { error: insertError } = await supabase
      .from("borrow_requests")
      .insert({
        item_id: item.id,
        borrower_id: userId,
        start_date: start,
        end_date: end,
        message: message.trim() || null,
      });
    setBusy(false);

    if (insertError) {
      if (insertError.code === "23505") {
        setError("You already have a request waiting for this item.");
      } else if (insertError.code === "42501") {
        setError("Only verified students can borrow items.");
      } else if (insertError.code === "P0001") {
        setError(insertError.message); // our own rules, written in plain words
      } else {
        setError("We could not send your request. Please try again.");
      }
      return;
    }

    setSent(true);
  };

  return (
    <div
      className="detail-overlay"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className="detail-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="detail-title"
      >
        <span className="detail-grabber" aria-hidden="true" />

        <button
          ref={closeRef}
          type="button"
          className="detail-close"
          onClick={onClose}
          aria-label="Close"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M6 6l12 12M18 6L6 18"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </svg>
        </button>

        <button
          type="button"
          className="detail-photo"
          onClick={() => setPreviewOpen(true)}
          aria-label={`View a larger photo of ${item.name}`}
        >
          <Photo src={item.photo_url} alt={item.name} eager />
          <span className="detail-photo-hint">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path
                d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            Enlarge
          </span>
        </button>

        <div className="detail-body">
          <div className="detail-top">
            <div>
              <span className="detail-chip">{item.category}</span>
              <h2 id="detail-title">{item.name}</h2>
            </div>
            <span className={`detail-fee ${free ? "detail-fee--free" : ""}`}>
              {formatFee(item.fee_per_day)}
            </span>
          </div>

          {item.description && (
            <p className="detail-description">{item.description}</p>
          )}

          {availability.borrowed && (
            <div className="detail-availability" role="status">
              <strong>Currently borrowed</strong>
              <span>
                {availability.overdue
                  ? "It should be back soon. The borrower is late returning it."
                  : `Available again on ${formatShortDate(availability.availableOn)}. You can still request it for later dates.`}
              </span>
            </div>
          )}

          {bookedLoans.length > 0 && !sent && (
            <p className="detail-booked">
              <span>Already booked:</span>{" "}
              {bookedLoans
                .map(
                  (loan) =>
                    `${formatShortDate(loan.start_date)} – ${formatShortDate(loan.end_date)}`,
                )
                .join(", ")}
            </p>
          )}

          <TrustCard
            role="lender"
            name={item.owner?.full_name}
            summary={lender}
            studentId={item.owner_id}
            avatarUrl={item.owner?.avatar_url}
          />
          <ul className="detail-facts">
            <li>
              <FactIcon>
                <path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9 6.8 19.6l1-5.8L3.5 9.2l5.9-.9z" />
              </FactIcon>
              <div>
                <span>Condition</span>
                <strong>{item.condition}</strong>
              </div>
            </li>
            <li>
              <FactIcon>
                <path d="M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11z" />
                <circle cx="12" cy="10" r="2.5" />
              </FactIcon>
              <div>
                <span>Pickup</span>
                <strong>{item.pickup_spot}</strong>
              </div>
            </li>
            <li>
              <FactIcon>
                <rect x="4" y="5" width="16" height="15" rx="2" />
                <path d="M4 10h16M9 3v4M15 3v4" />
              </FactIcon>
              <div>
                <span>Longest loan</span>
                <strong>
                  {item.max_days} {item.max_days === 1 ? "day" : "days"}
                </strong>
              </div>
            </li>
          </ul>

          {sent ? (
            <div className="detail-sent" role="status">
              <span className="detail-sent-icon" aria-hidden="true">
                <Icon name="check" />
              </span>
              <strong>Request sent!</strong>
              <p>
                {shortName(item.owner?.full_name)} will accept or decline it.
                Follow it on your Requests page.
              </p>
              <div className="detail-actions">
                <Link to="/requests" className="detail-btn detail-btn--primary">
                  View my requests
                </Link>
                <button
                  type="button"
                  className="detail-btn detail-btn--plain"
                  onClick={onClose}
                >
                  Keep browsing
                </button>
              </div>
            </div>
          ) : isOwner ? (
            <p className="detail-note">
              This is your item, so you cannot request it.
            </p>
          ) : !session ? (
            <div className="detail-guest">
              <strong>Want to borrow this?</strong>
              <p>Log in or create an account to send a request.</p>
              <div className="detail-actions">
                <Link to="/login" className="detail-btn detail-btn--primary">
                  Log in
                </Link>
                <Link to="/signup" className="detail-btn detail-btn--plain">
                  Sign up
                </Link>
              </div>
            </div>
          ) : needsVerification ? (
            <VerifyNotice action="borrow items" compact />
          ) : (
            <form className="detail-form" onSubmit={handleRequest} noValidate>
              <h3>Request to borrow</h3>

              <div className="detail-dates">
                <label>
                  <span>Pick up</span>
                  <input
                    type="date"
                    min={todayText}
                    value={start}
                    onChange={(e) => handleStartChange(e.target.value)}
                  />
                </label>
                <label>
                  <span>Return by</span>
                  <input
                    type="date"
                    min={start || todayText}
                    value={end}
                    onChange={(e) => {
                      datesTouched.current = true;
                      setEnd(e.target.value);
                    }}
                  />
                </label>
              </div>

              <label className="detail-message">
                <span>
                  Message to the owner <em>(optional)</em>
                </span>
                <textarea
                  rows={2}
                  maxLength={200}
                  placeholder="e.g. I can pick it up around 3 PM"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                />
              </label>

              <div className="detail-total">
                <span>
                  {item.fee_per_day > 0
                    ? `₱${item.fee_per_day}/day × ${loanDays} ${loanDays === 1 ? "day" : "days"}`
                    : "No fee"}
                  <small>
                    {start && end
                      ? `${formatDay(start)} to ${formatDay(end)}`
                      : ""}
                  </small>
                </span>
                <strong>{item.fee_per_day > 0 ? `₱${total}` : "Free"}</strong>
              </div>

              {error && (
                <p className="detail-error" role="alert">
                  {error}
                </p>
              )}

              <button
                type="submit"
                className="detail-btn detail-btn--primary detail-btn--full"
                disabled={busy}
              >
                {busy ? "Sending..." : "Request to borrow"}
              </button>
              <p className="detail-hint">
                {item.fee_per_day > 0
                  ? "The owner confirms first. You pay the fee in cash at pickup."
                  : "The owner confirms first."}
              </p>
            </form>
          )}
        </div>
      </div>

      {previewOpen &&
        createPortal(
          <div
            className="image-preview"
            role="dialog"
            aria-modal="true"
            aria-label="Photo"
            onMouseDown={(e) =>
              e.target === e.currentTarget && setPreviewOpen(false)
            }
          >
            <button
              type="button"
              id="img-close"
              onClick={() => setPreviewOpen(false)}
              aria-label="Close photo"
            >
              <Icon name="close" />
            </button>
            <img src={item.photo_url} alt={item.name} />
          </div>,
          document.body,
        )}
    </div>
  );
}
