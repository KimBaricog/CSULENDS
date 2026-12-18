// Full-screen loading screen with the logo. Its styles live in index.html,
// so the very first screen (before the app's code loads) looks exactly the same.
export default function SplashScreen() {
  return (
    <div className="splash" role="status">
      <svg className="splash-logo" viewBox="0 0 512 512" aria-hidden="true">
        <rect width="512" height="512" rx="120" fill="#D8F05A" />
        <path d="M341 171 A120 120 0 1 0 341 341" fill="none" stroke="#12202E" strokeWidth="40" strokeLinecap="round" />
        <polygon points="368,314 362,362 320,320" fill="#12202E" stroke="#12202E" strokeWidth="12" strokeLinejoin="round" />
        <circle cx="374" cy="236" r="24" fill="#2557E8" />
      </svg>
      <p className="splash-name">CSULends</p>
      <div className="splash-bar" />
      <span className="splash-sr">Loading CSULends</span>
    </div>
  );
}
