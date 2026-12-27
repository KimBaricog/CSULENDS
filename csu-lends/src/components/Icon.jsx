// The app's line icons, drawn in the text color and as big as the text around them.
// Use these instead of emojis, which look different on every phone.
//   <Icon name="check" />   <Icon name="search" size={24} />
const PATHS = {
  check: <path d="M4 12.5l5.5 5.5L20 7" strokeWidth="3.2" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-4-4" />
    </>
  ),
  box: (
    <>
      <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" />
      <path d="M4 7.5l8 4.5 8-4.5M12 12v9M8 5.25l8 4.5" />
    </>
  ),
  boxCheck: (
    <>
      <path d="M20 11V7.5L12 3 4 7.5v9l8 4.5M4 7.5l8 4.5 8-4.5M12 12v9" />
      <path d="M15 18l2 2 4-4" />
    </>
  ),
  camera: (
    <>
      <path d="M3 8h4l2-3h6l2 3h4v11H3z" />
      <circle cx="12" cy="13" r="3.5" />
    </>
  ),
  document: (
    <>
      <path d="M6 3h8l4 4v14H6z" />
      <path d="M14 3v4h4M9.5 12h5M9.5 16h5" />
    </>
  ),
  trash: <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" />,
  mail: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M4 7l8 6 8-6" />
    </>
  ),
  send: <path d="M21 3L10 14M21 3l-7 18-4-7-7-4z" />,
  pin: (
    <>
      <path d="M12 21c-4-4.5-7-7.6-7-11a7 7 0 0 1 14 0c0 3.4-3 6.5-7 11z" />
      <circle cx="12" cy="10" r="2.5" />
    </>
  ),
  return: <path d="M9 5L4 10l5 5M4 10h10a6 5 0 0 1 0 10h-3" />,
  userCheck: (
    <>
      <circle cx="9" cy="8" r="4" />
      <path d="M2.5 20c.7-4.5 12.3-4.5 13 0M16 11l2 2 4-4" />
    </>
  ),
};

export default function Icon({ name, size = "1em", className = "" }) {
  return (
    <svg className={`icon ${className}`} viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {PATHS[name]}
      </g>
    </svg>
  );
}
