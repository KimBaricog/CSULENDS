import { Link } from "react-router-dom";
import { initialOf, memberSince } from "../lib/people";
import VerifiedBadge from "./VerifiedBadge";
import Avatar from "./Avatar";
import "./style/trustcard.css";

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// Shows who someone is and what they have actually done on CSULends.
export default function TrustCard({
  name,
  program,
  summary,
  role = "lender",
  compact = false,
  studentId,
  avatarUrl,
}) {
  const shownName = summary?.full_name || name || "A classmate";
  const shownProgram = summary?.program || program;
  const shownAvatar = summary?.avatar_url || avatarUrl || "";
  const chips = [];

  if (summary) {
    chips.push(
      summary.rating_count > 0
        ? {
            text: `★ ${Number(summary.rating_avg).toFixed(1)} (${summary.rating_count})`,
            rating: true,
          }
        : { text: "No ratings yet" },
    );

    if (summary.is_verified)
      chips.push({ text: "Verified student", verified: true });

    if (summary.email_verified)
      chips.push({ text: "Email verified", good: true });

    chips.push({ text: `Member since ${memberSince(summary.member_since)}` });

    if (role === "lender") {
      chips.push({
        text: `${count(summary.items_shared, "item", "items")} shared`,
      });
      chips.push(
        summary.loans_as_lender > 0
          ? {
              text: `${count(summary.loans_as_lender, "loan", "loans")} completed`,
              good: true,
            }
          : { text: "No completed loans yet" },
      );
    } else {
      chips.push(
        summary.loans_as_borrower > 0
          ? {
              text: `Returned ${count(summary.loans_as_borrower, "borrowed item", "borrowed items")}`,
              good: true,
            }
          : { text: "First-time borrower" },
      );
    }
  }

  const chipList = chips.length > 0 && (
    <ul className="trust-chips">
      {chips.map((chip) => (
        <li
          key={chip.text}
          className={`trust-chip ${chip.good ? "trust-chip--good" : ""} ${chip.rating ? "trust-chip--rating" : ""} ${chip.verified ? "trust-chip--verified" : ""}`}
        >
          {chip.text}
        </li>
      ))}
    </ul>
  );

  if (compact) return chipList || null;

  return (
    <div className="trust">
      <Avatar
        url={shownAvatar}
        name={shownName}
        size={48}
        className="trust-avatar"
      />

      <div className="trust-body">
        <span className="trust-role">
          {role === "lender" ? "Lender" : "Borrower"}
        </span>

        <span className="trust-namerow">
          {studentId ? (
            <Link
              to={`/students/${studentId}`}
              className="trust-name trust-name--link"
            >
              {shownName}
            </Link>
          ) : (
            <strong className="trust-name">{shownName}</strong>
          )}
          {summary?.is_verified && <VerifiedBadge size="sm" />}
        </span>

        {shownProgram && <span className="trust-program">{shownProgram}</span>}

        {chipList}

        {studentId && (
          <Link to={`/students/${studentId}`} className="trust-more">
            See profile, items and ratings
          </Link>
        )}
      </div>
    </div>
  );
}
