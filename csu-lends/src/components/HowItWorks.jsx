import { useState } from "react";
import "./style/howitworks.css";
import Icon from "./Icon";

const STEPS = {
  borrowing: [
    ["send", "Ask to borrow"],
    ["document", "Accept the agreement"],
    ["pin", "Meet and pick up"],
    ["return", "Return on time"],
  ],
  lending: [
    ["userCheck", "Accept a request"],
    ["document", "Send the agreement"],
    ["pin", "Meet and hand over"],
    ["boxCheck", "Check the return"],
  ],
};

export function HowSteps({ mode = "borrowing" }) {
  return (
    <ol className="howto-steps">
      {STEPS[mode].map(([icon, label]) => (
        <li key={label}>
          <span>
            <Icon name={icon} size={20} />
          </span>
          {label}
        </li>
      ))}
    </ol>
  );
}

const KEY = "csulends-howto-closed";
const wasClosed = () => {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
};

// Open the first time; once the student closes it, it stays closed until they tap it.
export default function HowItWorks({ mode }) {
  const [open, setOpen] = useState(() => !wasClosed());

  const toggle = () => {
    try {
      if (open) localStorage.setItem(KEY, "1");
    } catch {
      // Private browsing: it simply opens again next time.
    }
    setOpen(!open);
  };

  return (
    <section className="howto">
      <button type="button" className="howto-toggle" aria-expanded={open} onClick={toggle}>
        How {mode} works
        <span aria-hidden="true">{open ? "Hide" : "Show"}</span>
      </button>
      {open && <HowSteps mode={mode} />}
    </section>
  );
}
