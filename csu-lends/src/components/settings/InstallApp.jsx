import { useState } from "react";
import { openInstallBox, useInstallWay } from "../../lib/install";
import { SettingsGroup, SettingsRow } from "./SettingsUI";

const STEPS = {
  iphone: [
    "Tap Share, the square with an arrow pointing up.",
    "Scroll down and tap Add to Home Screen.",
    "Tap Add.",
  ],
  android: [
    "Open the browser menu, the three dots.",
    "Tap Install app or Add to Home screen.",
  ],
  computer: ["Click the install icon at the end of the address bar."],
  otherapp: [
    "You opened CSULends inside another app. Tap the menu, the three dots.",
    "Choose Open in browser.",
    "Go to Settings there and tap Install CSULends again.",
  ],
};

// Puts CSULends on the home screen. Hidden once it is installed, or if the browser can't.
export default function InstallApp() {
  const way = useInstallWay();
  const [open, setOpen] = useState(false);
  if (way === "installed" || way === "none") return null;

  const steps = open && STEPS[way];

  return (
    <SettingsGroup title="App">
      <SettingsRow
        icon="download"
        tone="blue"
        label="Install CSULends"
        description="Open it from your home screen, like an app."
        value={way === "button" ? null : open ? "Hide" : "Show how"}
        onClick={() => (way === "button" ? openInstallBox().catch(() => {}) : setOpen(!open))}
      />
      {steps && (
        <div className="st-block" role="status">
          <ol>
            {steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </div>
      )}
    </SettingsGroup>
  );
}
