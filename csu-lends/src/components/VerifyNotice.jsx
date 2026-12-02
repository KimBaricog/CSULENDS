import { Link } from "react-router-dom";
import useSession from "../hooks/useSession";
import useProfile from "../hooks/useProfile";
import "./style/verifynotice.css";

// Shows only to logged-in students who are not verified yet.
// action: what they can't do, e.g. "borrow items", "lend items", "borrow or lend items".
export default function VerifyNotice({
  action = "borrow or lend items",
  compact = false,
}) {
  const { session } = useSession();
  const { profile, loading } = useProfile();

  if (!session || loading || profile?.is_verified) return null;

  return (
    <div
      className={`verify-notice ${compact ? "verify-notice--compact" : ""}`}
      role="status"
    >
      <span className="verify-notice-icon" aria-hidden="true">
        !
      </span>
      <p>
        <strong>You cannot {action} yet.</strong> Please verify that you are a
        CSU student first.
      </p>
      <Link to="/profile?tab=verify" className="verify-notice-btn">
        Verify now
      </Link>
    </div>
  );
}
