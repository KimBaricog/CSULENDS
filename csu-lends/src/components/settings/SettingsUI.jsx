import { Link } from "react-router-dom";
import AppHeader from "../AppHeader";
import "../style/settingsui.css";

// Building blocks for the Settings pages, laid out like a phone's settings app:
// grouped lists of rows, each with a colored icon, a value and a chevron.

const ICONS = {
  person: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
    </>
  ),
  badge: <path d="M12 3l2.4 1.8 3-.2.8 2.9 2.4 1.8-1 2.7 1 2.7-2.4 1.8-.8 2.9-3-.2L12 21l-2.4-1.8-3 .2-.8-2.9L3.4 14.7l1-2.7-1-2.7 2.4-1.8.8-2.9 3 .2zM8.5 12l2.4 2.4 4.6-4.8" />,
  lock: (
    <>
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </>
  ),
  moon: <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />,
  bell: (
    <>
      <path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z" />
      <path d="M10 20a2 2 0 0 0 4 0" />
    </>
  ),
  download: <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />,
  trash: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />,
  book: <path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 21V5M9 7h6" />,
  help: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17.5v.01" />
    </>
  ),
  bug: (
    <>
      <rect x="8" y="7" width="8" height="13" rx="4" />
      <path d="M12 7V4M9 4l1 3M15 4l-1 3M4 12h4M16 12h4M5 18l3-2M19 18l-3-2M5 6l3 2M19 6l-3 2" />
    </>
  ),
  mail: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M3 7l9 6 9-6" />
    </>
  ),
  share: (
    <>
      <circle cx="18" cy="5" r="2.5" />
      <circle cx="6" cy="12" r="2.5" />
      <circle cx="18" cy="19" r="2.5" />
      <path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4" />
    </>
  ),
  doc: <path d="M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6" />,
  shield: <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />,
  cookie: (
    <>
      <path d="M21 12a9 9 0 1 1-9-9 3 3 0 0 0 3 3 3 3 0 0 0 3 3 3 3 0 0 0 3 3z" />
      <path d="M8.5 10.5v.01M15.5 15.5v.01M10 15.5v.01" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v6M12 7.5v.01" />
    </>
  ),
  logout: <path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11" />,
  devices: (
    <>
      <rect x="2" y="5" width="13" height="10" rx="1.5" />
      <rect x="16" y="8" width="6" height="12" rx="1.5" />
      <path d="M5 19h7" />
    </>
  ),
  login: <path d="M10 4H5v16h5M14 8l4 4-4 4M18 12H8" />,
};

export function SettingsIcon({ name, tone = "gray" }) {
  return (
    <span className={`st-icon st-icon--${tone}`} aria-hidden="true">
      <svg viewBox="0 0 24 24">
        <g
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {ICONS[name]}
        </g>
      </svg>
    </span>
  );
}

const Chevron = () => (
  <svg className="st-chevron" viewBox="0 0 24 24" aria-hidden="true">
    <path
      d="M9 6l6 6-6 6"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const External = () => (
  <svg className="st-chevron" viewBox="0 0 24 24" aria-hidden="true">
    <path
      d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

// The page frame. Sub-pages pass `back` to get a back button.
export function SettingsShell({ title, subtitle, back, children }) {
  return (
    <div className="st-page">
      <AppHeader showSearch={false} />
      <main className="st-main">
        {back && (
          <Link to={back.to} className="st-back">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path
                d="M15 6l-6 6 6 6"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            {back.label}
          </Link>
        )}
        <h1 className="st-title">{title}</h1>
        {subtitle && <p className="st-subtitle">{subtitle}</p>}
        {children}
      </main>
    </div>
  );
}

// A rounded group of rows, with an optional small heading and footnote.
export function SettingsGroup({ title, footer, children }) {
  return (
    <section className="st-group">
      {title && <h2 className="st-group-title">{title}</h2>}
      <div className="st-group-card">{children}</div>
      {footer && <p className="st-group-footer">{footer}</p>}
    </section>
  );
}

// One row. It becomes a link (`to`), an outside link (`href`), a button
// (`onClick`), or plain text. `danger` makes it red; `center` centers the label.
export function SettingsRow({
  icon,
  tone,
  label,
  description,
  value,
  to,
  href,
  onClick,
  danger = false,
  center = false,
  disabled = false,
  trailing,
}) {
  const className = [
    "st-row",
    danger && "st-row--danger",
    center && "st-row--center",
    (to || href || onClick) && "st-row--action",
  ]
    .filter(Boolean)
    .join(" ");

  const content = (
    <>
      {icon && <SettingsIcon name={icon} tone={tone} />}
      <span className="st-row-text">
        <span className="st-row-label">{label}</span>
        {description && (
          <span className="st-row-description">{description}</span>
        )}
      </span>
      {value != null && <span className="st-row-value">{value}</span>}
      {trailing}
      {(to || (href && !/^https?:/.test(href))) && !center && <Chevron />}
      {href && /^https?:/.test(href) && !center && <External />}
    </>
  );

  if (to)
    return (
      <Link to={to} className={className}>
        {content}
      </Link>
    );
  if (href) {
    const external = /^https?:/.test(href);
    return (
      <a
        href={href}
        className={className}
        target={external ? "_blank" : undefined}
        rel={external ? "noreferrer" : undefined}
      >
        {content}
      </a>
    );
  }
  if (onClick)
    return (
      <button
        type="button"
        className={className}
        onClick={onClick}
        disabled={disabled}
      >
        {content}
      </button>
    );
  return <div className={className}>{content}</div>;
}
