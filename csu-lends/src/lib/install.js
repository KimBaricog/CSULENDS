import { useSyncExternalStore } from "react";

// Adding CSULends to the home screen. Android and computers can open the install box
// from a button; Apple does not allow that, so iPhones get the steps instead.
const ua = navigator.userAgent;
const isApple =
  /iphone|ipad|ipod/i.test(ua) ||
  (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1); // newer iPads say they are a Mac
const isAndroid = /android/i.test(ua);
export const onPhone = isApple || isAndroid;
const inOtherApp = /FBAN|FBAV|FB_IAB|Instagram|Messenger/i.test(ua); // opened inside Facebook etc.

let installBox = null; // the browser's install box, ready to open
let offered = false;
let installed =
  Boolean(window.matchMedia?.("(display-mode: standalone)").matches) || navigator.standalone === true;
const listeners = new Set();

// "installed" | "button" | "otherapp" | "iphone" | "android" | "computer" | "none"
function currentWay() {
  if (installed) return "installed";
  if (installBox) return "button";
  if (inOtherApp) return "otherapp";
  if (isApple) return "iphone";
  if (isAndroid) return "android";
  return offered ? "computer" : "none";
}

let way = currentWay();
const update = () => {
  way = currentWay();
  listeners.forEach((listener) => listener());
};

// The browser offers this once, early, so main.jsx loads this file at the start.
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installBox = event;
  offered = true;
  update();
});
window.addEventListener("appinstalled", () => {
  installed = true;
  update();
});

export async function openInstallBox() {
  const box = installBox;
  if (!box) return;
  installBox = null; // it can only be opened once
  try {
    await box.prompt();
    const { outcome } = await box.userChoice;
    if (outcome === "accepted") installed = true;
  } finally {
    update();
  }
}

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useInstallWay = () => useSyncExternalStore(subscribe, () => way);
