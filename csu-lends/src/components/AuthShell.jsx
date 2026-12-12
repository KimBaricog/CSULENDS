import { Link } from "react-router-dom";
import Visual from "./Visual.jsx";
import "../pages/style/login.css";

// The same frame the login page uses: top bar, form on the left, picture on the right.
export default function AuthShell({ children, navText, navLink, navLabel }) {
  return (
    <div className="login-page">
      <header className="login-nav">
        <Link to="/" className="login-brand">
          <span className="login-brand-dot">
            <img src="/csu-icon.svg" alt="CSU icon" />
          </span>
          CSULends
        </Link>
        {navLink && (
          <div className="login-nav-right">
            {navText && <span className="login-nav-text">{navText}</span>}
            <Link to={navLink} className="login-btn-outline">
              {navLabel}
            </Link>
          </div>
        )}
      </header>

      <main className="login-split">
        <section className="login-form-side">{children}</section>
        <aside className="login-visual" aria-hidden="true">
          <Visual />
        </aside>
      </main>
    </div>
  );
}
