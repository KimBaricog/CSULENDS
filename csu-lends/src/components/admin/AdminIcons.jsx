// Line icons for the admin dashboard. 24×24, drawn with the current text color.
const paths = {
  grid: "M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z",
  box: "M3 7.5 12 3l9 4.5v9L12 21l-9-4.5zM3 7.5 12 12l9-4.5M12 12v9",
  shield: "M12 3 4.5 6v5.5c0 4.6 3.2 8.3 7.5 9.5 4.3-1.2 7.5-4.9 7.5-9.5V6zM8.5 12l2.5 2.5 4.5-5",
  flag: "M5 21V4M5 4h11l-2 4 2 4H5",
  alert: "M12 3 2 20h20zM12 10v4M12 17.5v.5",
  users: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21c0-3.9 3.1-7 7-7s7 3.1 7 7M16 3.5a4 4 0 0 1 0 7.5M18.5 14.5c2 .9 3.5 3 3.5 5.5",
  pulse: "M3 12h4l2-6 4 12 2-6h6",
  refresh: "M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7",
  chart: "M4 20h16M7 16v-5M12 16V6M17 16v-8",
  back: "M15 5l-7 7 7 7",
  chevron: "M9 5l7 7-7 7",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2",
  check: "M5 12.5l4.5 4.5L19 7.5",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4.4 3.6-8 8-8s8 3.6 8 8",
  loan: "M4 8h13l-3-3M20 16H7l3 3",
};

export default function AdminIcon({ name, size = 20, className = "" }) {
  return (
    <svg
      className={`admicon ${className}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name] || paths.grid} />
    </svg>
  );
}
