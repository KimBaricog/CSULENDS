import { useSyncExternalStore } from "react";
import { inject } from "@vercel/analytics";
import { supabase } from "./supabase";

// Counting visits and searches, only after the student said yes in the box
// (components/ConsentBox.jsx). They can change it in Settings.
const KEY = "csulends-usage-counts"; // "yes" | "no"; missing = not asked yet

const read = () => {
  try {
    return localStorage.getItem(KEY) || "";
  } catch {
    return "";
  }
};

let choice = read();
let started = false;
const listeners = new Set();
const searched = new Set(); // count each search once per visit

// What we send: the page, without anything that points to a person or a loan.
export function cleanUrl(value) {
  const url = new URL(value);
  const path = url.pathname.replace(/^\/students\/.+/, "/students/one");
  return url.origin + path; // no ?details and no #tokens
}

export function startAnalytics() {
  if (started || choice !== "yes" || !import.meta.env.PROD) return;
  started = true;
  inject({
    beforeSend: (event) =>
      // Also stops it right away when the student turns it off.
      choice !== "yes" || new URL(event.url).pathname.startsWith("/admin")
        ? null
        : { ...event, url: cleanUrl(event.url) },
  });
}

export function setUsageChoice(value) {
  choice = value;
  try {
    localStorage.setItem(KEY, value);
  } catch {
    // Private mode: the choice lasts until the page is closed.
  }
  listeners.forEach((listener) => listener());
  startAnalytics();
}

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useUsageChoice = () => useSyncExternalStore(subscribe, () => choice);

// A search that found nothing. Saved without who searched (supabase/sql/insights.sql).
export function countMissedSearch(text) {
  const term = text.trim().toLowerCase();
  if (choice !== "yes" || term.length < 3 || searched.has(term)) return;
  searched.add(term);
  supabase.rpc("log_missed_search", { p_term: term }).then(() => {}, () => {});
}
