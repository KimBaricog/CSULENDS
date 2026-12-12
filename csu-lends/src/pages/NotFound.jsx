import { Link, useNavigate } from "react-router-dom";
import AuthShell from "../components/AuthShell.jsx";

// Shown for any link that doesn't lead anywhere.
export default function NotFound() {
  const navigate = useNavigate();
  const canGoBack = window.history.length > 1;

  return (
    <AuthShell>
      <div className="login-form">
        <span className="auth-badge" aria-hidden="true">?</span>
        <h1 className="login-title">We couldn't find that page</h1>
        <p className="login-subtitle">
          The link may be old, or the item may have been removed by its owner.
        </p>
        <Link to="/browse" className="login-submit auth-linksubmit">
          Go to Browse
        </Link>
        {canGoBack && (
          <button type="button" className="auth-secondary" onClick={() => navigate(-1)}>
            Go back
          </button>
        )}
      </div>
    </AuthShell>
  );
}
