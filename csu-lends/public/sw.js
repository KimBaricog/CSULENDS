// Receives pushes while the app is closed and shows a system notification.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) =>
  event.waitUntil(self.clients.claim()),
);

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }

  event.waitUntil(
    (async () => {
      // If the student is already looking at the app, the in-app bell covers it.
      const windows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      if (windows.some((w) => w.visibilityState === "visible" && w.focused))
        return;

      // Chat pushes are grouped per chat (their link names the chat); others by kind.
      const isChat = typeof data.link === "string" && data.link.startsWith("/chats?open=");
      const tag = isChat ? data.link : data.tag || undefined;

      await self.registration.showNotification(data.title || "CSULends", {
        body: data.body || "",
        icon: "/icons/icon-192.png", // phones cannot show SVG notification icons
        badge: "/icons/badge-96.png", // white-only icon for the Android status bar
        tag, // same tag replaces the older notification
        renotify: Boolean(isChat), // still buzz when a chat's notification is replaced
        data: { link: data.link || "/notifications" },
      });
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const link = event.notification.data?.link || "/notifications";

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      const existing = windows[0];
      if (existing) {
        await existing.focus();
        if ("navigate" in existing) await existing.navigate(link);
        return;
      }
      await self.clients.openWindow(link);
    })(),
  );
});
