import { supabase } from "./supabase";

// ---------- Download my data ----------

// Everything CSULends holds about the signed-in student, as one JSON file.
// The database rules decide what each query may return, so it only ever
// contains this student's own records.
export async function downloadMyData(user) {
  const uid = user.id;

  const [
    profile,
    items,
    borrowing,
    lending,
    reviewsGiven,
    reviewsReceived,
    notifications,
    verification,
    loanReports,
  ] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", uid).maybeSingle(),
    supabase.from("items").select("*").eq("owner_id", uid),
    supabase.from("borrow_requests").select("*").eq("borrower_id", uid),
    supabase
      .from("borrow_requests")
      .select("*, item:items!inner(name, owner_id)")
      .eq("item.owner_id", uid),
    supabase.from("reviews").select("*").eq("reviewer_id", uid),
    supabase.from("reviews").select("*").eq("reviewee_id", uid),
    supabase.from("notifications").select("*").eq("user_id", uid),
    supabase
      .from("verification_requests")
      .select("id, status, rejection_reason, created_at, reviewed_at")
      .eq("user_id", uid),
    supabase.from("loan_reports").select("*").eq("reporter_id", uid),
  ]);

  const requestIds = [...(borrowing.data || []), ...(lending.data || [])].map(
    (request) => request.id,
  );
  const [agreements, checkins] = requestIds.length
    ? await Promise.all([
        supabase.from("agreements").select("*").in("request_id", requestIds),
        supabase.from("loan_checkins").select("*").in("request_id", requestIds),
      ])
    : [{ data: [] }, { data: [] }];

  const data = {
    exported_at: new Date().toISOString(),
    about:
      "Your CSULends data. Chats are not included: they are deleted 24 hours after a loan ends.",
    account: {
      id: uid,
      email: user.email,
      created_at: user.created_at,
      sign_in_methods: (user.identities || []).map((i) => i.provider),
    },
    profile: profile.data,
    listings: items.data || [],
    requests_you_made: borrowing.data || [],
    requests_on_your_items: lending.data || [],
    agreements: agreements.data || [],
    pickup_and_return_checkins: checkins.data || [],
    loan_problem_reports: loanReports.data || [],
    reviews_you_gave: reviewsGiven.data || [],
    reviews_about_you: reviewsReceived.data || [],
    notifications: notifications.data || [],
    verification_requests: verification.data || [],
  };

  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `csulends-data-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---------- Delete my account ----------

// Accepted loans that are not returned yet. While there are any, the account
// cannot be deleted (the database checks this too).
export async function findActiveLoans(uid) {
  const [asBorrower, asLender] = await Promise.all([
    supabase
      .from("borrow_requests")
      .select("id, end_date, item:items(name)")
      .eq("borrower_id", uid)
      .eq("status", "accepted"),
    supabase
      .from("borrow_requests")
      .select("id, end_date, item:items!inner(name, owner_id)")
      .eq("item.owner_id", uid)
      .eq("status", "accepted"),
  ]);
  if (asBorrower.error || asLender.error) throw new Error("check failed");
  return [...(asBorrower.data || []), ...(asLender.data || [])];
}

// "https://…/storage/v1/object/public/item-photos/<path>" -> "<path>"
const storagePath = (url, bucket) => {
  const marker = `/object/public/${bucket}/`;
  const index = url ? url.indexOf(marker) : -1;
  return index >= 0 ? decodeURIComponent(url.slice(index + marker.length).split(/[?#]/)[0]) : null;
};

// Anonymizes the account (see supabase/sql/delete_account.sql), then removes the
// student's photos from storage and signs out on this device.
// Throws an Error with a message that can be shown to the student.
export async function deleteMyAccount(uid) {
  // Note the photo paths first: the database step removes the rows that list them.
  const [items, verification] = await Promise.all([
    supabase.from("items").select("photo_url").eq("owner_id", uid),
    supabase
      .from("verification_requests")
      .select("id_path, schedule_path")
      .eq("user_id", uid),
  ]);
  const itemPhotos = (items.data || [])
    .map((item) => storagePath(item.photo_url, "item-photos"))
    .filter(Boolean);
  const verificationPhotos = (verification.data || [])
    .flatMap((row) => [row.id_path, row.schedule_path])
    .filter(Boolean);

  const { error } = await supabase.rpc("delete_my_account");
  if (error) {
    // P0001 = our own rule (e.g. an active loan), already written in plain words.
    throw new Error(
      error.code === "P0001"
        ? error.message
        : "We could not delete your account. Please try again, or contact us.",
    );
  }

  // The account is gone; photo clean-up is best effort and never blocks.
  await Promise.allSettled([
    supabase.storage.from("avatars").remove([`${uid}/avatar.png`]),
    itemPhotos.length && supabase.storage.from("item-photos").remove(itemPhotos),
    verificationPhotos.length &&
      supabase.storage.from("verification-docs").remove(verificationPhotos),
  ]);

  await supabase.auth.signOut({ scope: "local" }).catch(() => {});
}
