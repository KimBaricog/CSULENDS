import { useState } from "react";
import { getThemePref, setThemePref } from "../lib/theme";
import "./style/themepicker.css";

const OPTIONS = [
  {
    value: "system",
    label: "System",
    hint: "Match my device",
    icon: (
      <>
        <rect x="3" y="4" width="18" height="12" rx="2" />
        <path d="M8 20h8M12 16v4" />
      </>
    ),
  },
  {
    value: "light",
    label: "Light",
    hint: "Always light",
    icon: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </>
    ),
  },
  {
    value: "dark",
    label: "Dark",
    hint: "Always dark",
    icon: <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />,
  },
];

// Light / dark / system switch. Saved in this browser.
export default function ThemePicker() {
  const [pref, setPref] = useState(getThemePref);

  const choose = (value) => {
    setPref(value);
    setThemePref(value);
  };

  return (
    <fieldset className="theme-picker">
      <legend className="theme-picker-sr">Theme</legend>
      {OPTIONS.map((option) => (
        <label
          key={option.value}
          className={`theme-option ${pref === option.value ? "is-on" : ""}`}
        >
          <input
            type="radio"
            name="theme"
            value={option.value}
            checked={pref === option.value}
            onChange={() => choose(option.value)}
          />
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <g
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {option.icon}
            </g>
          </svg>
          <strong>{option.label}</strong>
          <span>{option.hint}</span>
        </label>
      ))}
    </fieldset>
  );
}
