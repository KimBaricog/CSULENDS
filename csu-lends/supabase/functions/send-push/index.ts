// @ts-nocheck
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3";

webpush.setVapidDetails(
  Deno.env.get("VAPID_SUBJECT") ?? "mailto:admin@example.com",
  Deno.env.get("VAPID_PUBLIC_KEY")!,
  Deno.env.get("VAPID_PRIVATE_KEY")!,
);

Deno.serve(async (req) => {
  // Only the database webhook knows this secret.
  if (req.headers.get("x-webhook-secret") !== Deno.env.get("WEBHOOK_SECRET"))
    return new Response("unauthorized", { status: 401 });

  const { record } = await req.json(); // the new row in public.notifications
  if (!record?.user_id) return new Response("no recipient");

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  const { data: subs } = await supabase
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .eq("user_id", record.user_id);

  const payload = JSON.stringify({
    title: record.title,
    body: record.body,
    link: record.link || "/notifications",
    tag: record.kind || undefined,
  });

  await Promise.all(
    (subs ?? []).map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          payload,
          { TTL: 60 * 60 * 24 },
        );
      } catch (e) {
        // 404 / 410 = the device unsubscribed, so clean it up.
        if (e.statusCode === 404 || e.statusCode === 410)
          await supabase.from("push_subscriptions").delete().eq("id", s.id);
      }
    }),
  );

  return new Response("sent");
});
