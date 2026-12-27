// The last page before Settings, so its Back button returns there and not to a
// settings page. Kept in memory only.
const SKIP = ["/settings", "/terms", "/privacy", "/cookies", "/login", "/signup", "/forgot-password", "/reset-password"];

let lastPage = "";

export function rememberPage(pathname, search) {
  if (!SKIP.some((path) => pathname.startsWith(path))) lastPage = pathname + search;
}

export const getLastPage = () => lastPage;
