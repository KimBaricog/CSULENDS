import { version } from "../../package.json";
import { CONTACT_EMAIL } from "./policies";

/* global __BUILD_DATE__ */
export const APP_VERSION = version;
export const BUILD_DATE =
  typeof __BUILD_DATE__ !== "undefined" ? __BUILD_DATE__ : "dev";

// A mailto: link that opens an email with the details we need to fix a problem.
export function problemReportLink() {
  const body = [
    "What happened?",
    "",
    "",
    "What did you expect to happen?",
    "",
    "",
    "---",
    `App version: ${APP_VERSION} (${BUILD_DATE})`,
    `Browser: ${navigator.userAgent}`,
    `Screen: ${window.innerWidth}x${window.innerHeight}`,
  ].join("\n");
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
    "CSULends problem report",
  )}&body=${encodeURIComponent(body)}`;
}

// Opens the phone's share sheet, or copies the link where sharing isn't available.
// Returns "shared", "copied" or "cancelled".
export async function shareApp() {
  const url = `${window.location.origin}/landingpage`;
  const text =
    "Borrow and lend things with other Caraga State University students on CSULends.";
  if (navigator.share) {
    try {
      await navigator.share({ title: "CSULends", text, url });
      return "shared";
    } catch {
      return "cancelled";
    }
  }
  await navigator.clipboard.writeText(url);
  return "copied";
}
