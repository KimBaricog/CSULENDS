import { Link } from "react-router-dom";
import { useAppData } from "../context/AppData";
import { autoConfirmText } from "../lib/loanProgress";
import Icon from "./Icon";
import "./style/pickupprompt.css";

// "Did you get the Tripod?" at the top of every page, until the borrower answers.
export default function PickupPrompt() {
  const { pickups } = useAppData();
  if (pickups.length === 0) return null;

  const { request_id: id, request, ...checkin } = pickups[0];
  const lender = request.item?.owner?.full_name?.split(" ")[0] || "The lender";

  return (
    <section className="pickup" aria-label="Confirm your pickup">
      <div className="pickup-inner">
        <span className="pickup-icon" aria-hidden="true">
          <Icon name="box" size={22} />
        </span>
        <p>
          <strong>Did you get the {request.item?.name || "item"}?</strong>
          {lender} says you have it. {autoConfirmText(checkin)}
          {pickups.length > 1 && ` (${pickups.length - 1} more after this)`}
        </p>
        <div className="pickup-actions">
          <Link to={`/requests?pickup=${id}`} className="pickup-btn pickup-btn--yes">
            Yes, I got it
          </Link>
          <Link to={`/requests?problem=${id}`} className="pickup-btn">
            No, there's a problem
          </Link>
        </div>
      </div>
    </section>
  );
}
