import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { supabase } from "../lib/supabase";
import useSession from "../hooks/useSession";
import useCachedState from "../hooks/useCachedState";
import useProfile, { refreshProfile } from "../hooks/useProfile";
import AppHeader from "../components/AppHeader";
import EditProfileForm from "../components/EditProfileForm";
import MyListings from "../components/MyListings";
import ReviewList from "../components/ReviewList";
import VerificationPanel from "../components/VerificationPanel";
import VerifiedBadge from "../components/VerifiedBadge";
import Avatar from "../components/Avatar";
import {
  PlusIcon,
  RequestsIcon,
  ChatIcon,
  SettingsIcon,
  ShieldIcon,
  ProfileIcon,
  StarIcon,
  DocIcon,
} from "../components/HeaderIcons";
import "./style/profile.css";
import Icon from "../components/Icon";

const TABS = [
  { key: "lends", label: "My lends", Icon: DocIcon },
  { key: "ratings", label: "Ratings", Icon: StarIcon },
  { key: "edit", label: "Edit profile", Icon: ProfileIcon },
  { key: "verify", label: "Verification", Icon: ShieldIcon },
];

const REVIEW_COLUMNS =
  "id, rating, comment, reviewee_role, item_name, created_at, reviewer:profiles!reviewer_id(id, full_name, avatar_url)";

const NONE = [];

export default function Profile() {
  const { session } = useSession();
  const { profile } = useProfile();
  const userId = session?.user?.id;
  const email = session?.user?.email;

  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get("tab");
  const tab = TABS.some((t) => t.key === requestedTab) ? requestedTab : "lends";
  const setTab = (key) => setSearchParams({ tab: key }, { replace: true });

  const [summary, setSummary] = useCachedState(`my-summary:${userId}`, null);
  const [reviews, setReviews, reviewsCached] = useCachedState(`my-reviews:${userId}`, NONE);
  const [reviewsFetching, setReviewsLoading] = useState(true);
  const reviewsLoading = reviewsFetching && !reviewsCached;
  const [listingCount, setListingCount] = useCachedState(`my-listing-count:${userId}`, null);
  const [loadError, setLoadError] = useState("");

  const name =
    profile?.full_name ||
    session?.user?.user_metadata?.full_name ||
    email ||
    "Student";
  const initial = name.trim()[0]?.toUpperCase() || "?";
  const program = profile?.program || "";
  const verified = Boolean(summary?.is_verified ?? profile?.is_verified);
  const notVerified = Boolean(summary || profile) && !verified;

  const loadSummary = useCallback(async () => {
    if (!userId) return;
    const { data, error } = await supabase.rpc("student_summaries", {
      uids: [userId],
    });
    if (error) {
      console.error("Could not load profile:", error);
      setLoadError(
        "Could not load your profile details. Please refresh the page.",
      );
      return;
    }
    setLoadError("");
    setSummary((data || [])[0] || null);
  }, [userId, setSummary]);

  // Shows the new name or picture in the header too, not only on this page.
  const handleSaved = () => {
    loadSummary();
    refreshProfile(userId);
  };

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  useEffect(() => {
    if (!userId) return undefined;
    let active = true;
    supabase
      .from("reviews")
      .select(REVIEW_COLUMNS)
      .eq("reviewee_id", userId)
      .order("created_at", { ascending: false })
      .limit(50)
      .then(({ data, error }) => {
        if (!active) return;
        if (!error) setReviews(data || []);
        setReviewsLoading(false);
      });
    supabase
      .from("items")
      .select("id", { count: "exact", head: true })
      .eq("owner_id", userId)
      .is("deleted_at", null)
      .then(({ count, error }) => {
        if (active && !error) setListingCount(count ?? 0);
      });
    return () => {
      active = false;
    };
  }, [userId, setReviews, setListingCount]);

  const ratingCount = summary?.rating_count || 0;
  const ratingAvg =
    ratingCount > 0 ? Number(summary.rating_avg).toFixed(1) : "–";

  const steps = useMemo(
    () => [
      {
        key: "verify",
        done: verified,
        title: "Verify you are a CSU student",
        hint: "Required to borrow or lend.",
        action: () => setTab("verify"),
        cta: "Verify",
      },
      {
        key: "program",
        done: Boolean(program),
        title: "Add your program",
        hint: "Helps classmates trust you.",
        action: () => setTab("edit"),
        cta: "Add",
      },
      {
        key: "lend",
        done: (listingCount || 0) > 0,
        title: "Lend your first item",
        hint: "Share something you are not using.",
        to: "/lend",
        cta: "Lend",
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [verified, program, listingCount],
  );
  const doneCount = steps.filter((s) => s.done).length;
  const ready = Boolean(profile) && listingCount !== null;
  const showChecklist = ready && doneCount < steps.length;

  return (
    <div className="profile-page">
      <AppHeader showSearch={false} />

      <main className="profile-main">
        {loadError && (
          <p className="profile-error" role="alert">
            {loadError}
          </p>
        )}

        {/* ---------- Hero ---------- */}
        <section className="pf-hero" aria-label="Your profile">
          <div className="pf-cover" aria-hidden="true" />
          <div className="pf-hero-body">
            <Avatar
              url={profile?.avatar_url}
              name={name}
              size={100}
              className="pf-avatar"
            />

            <div className="pf-id">
              <h1>
                {name}
                {verified && <VerifiedBadge size="md" />}
              </h1>
              <p>
                {program || "No program added yet"}
                {email && <span> · {email}</span>}
              </p>
              <span className={`pf-status ${verified ? "pf-status--ok" : ""}`}>
                {verified ? "Verified CSU student" : "Not verified"}
              </span>
            </div>

            <button
              type="button"
              className="profile-btn profile-btn--outline pf-edit"
              onClick={() => setTab("edit")}
            >
              Edit profile
            </button>
          </div>

          <dl className="pf-stats">
            <div>
              <dt>Rating</dt>
              <dd>
                {ratingAvg}
                {ratingCount > 0 && <small> ★</small>}
              </dd>
            </div>
            <div>
              <dt>Reviews</dt>
              <dd>{ratingCount}</dd>
            </div>
            <div>
              <dt>Listings</dt>
              <dd>{listingCount ?? "–"}</dd>
            </div>
          </dl>
        </section>

        {/* ---------- Quick actions ---------- */}
        <nav className="pf-actions" aria-label="Quick actions">
          <Link to="/lend" className="pf-action pf-action--main">
            <PlusIcon />
            Lend an item
          </Link>
          <Link to="/requests" className="pf-action">
            <RequestsIcon />
            Requests
          </Link>
          <Link to="/chats" className="pf-action">
            <ChatIcon />
            Chats
          </Link>
          <Link to="/settings" className="pf-action">
            <SettingsIcon />
            Settings
          </Link>
        </nav>

        {/* ---------- Setup checklist ---------- */}
        {showChecklist && (
          <section className="pf-checklist" aria-label="Finish setting up">
            <div className="pf-checklist-head">
              <div>
                <h2>Finish setting up</h2>
                <p>
                  {doneCount} of {steps.length} done
                </p>
              </div>
              <div
                className="pf-progress"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={steps.length}
                aria-valuenow={doneCount}
              >
                <span
                  style={{ width: `${(doneCount / steps.length) * 100}%` }}
                />
              </div>
            </div>
            <ul>
              {steps.map((s) => (
                <li key={s.key} className={s.done ? "is-done" : ""}>
                  <span className="pf-check" aria-hidden="true">
                    {s.done ? <Icon name="check" /> : ""}
                  </span>
                  <div>
                    <strong>{s.title}</strong>
                    <span>{s.hint}</span>
                  </div>
                  {!s.done &&
                    (s.to ? (
                      <Link to={s.to} className="pf-step-btn">
                        {s.cta}
                      </Link>
                    ) : (
                      <button
                        type="button"
                        className="pf-step-btn"
                        onClick={s.action}
                      >
                        {s.cta}
                      </button>
                    ))}
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* ---------- Tabs ---------- */}
        <nav
          className="profile-tabs"
          role="tablist"
          aria-label="Profile sections"
        >
          {TABS.map(({ key, label, Icon }) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              className={tab === key ? "is-on" : ""}
              onClick={() => setTab(key)}
            >
              <Icon />
              <span>{label}</span>
              {key === "ratings" && ratingCount > 0 && (
                <span className="profile-count">{ratingCount}</span>
              )}
              {key === "verify" && notVerified && (
                <span className="profile-dot" aria-label="Not verified yet" />
              )}
            </button>
          ))}
        </nav>

        {/* ---------- Panels ---------- */}
        <div className="profile-panel">
          {tab === "lends" && (
            <section>
              <p className="profile-note">
                Everything you have shared. Other students only see items an
                admin has approved.
              </p>
              <div className="pf-card">
                <MyListings />
              </div>
            </section>
          )}

          {tab === "ratings" && (
            <section>
              <p className="profile-note">
                After a loan is marked as returned, you and the other student
                can rate each other from the Requests page.
              </p>
              <div className="pf-card">
                <ReviewList
                  reviews={reviews}
                  loading={reviewsLoading}
                  emptyText="No one has rated you yet. Ratings appear after your first completed loan."
                />
              </div>
            </section>
          )}

          {tab === "verify" && (
            <section>
              <div
                className={`pf-verifycard ${verified ? "pf-verifycard--ok" : ""}`}
                role="status"
              >
                <span aria-hidden="true">{verified ? <Icon name="check" /> : "!"}</span>
                <div>
                  <strong>
                    {verified ? "You are verified" : "You are not verified yet"}
                  </strong>
                  <p>
                    {verified
                      ? "You can borrow and lend items."
                      : "Verify that you are a CSU student to borrow or lend items."}
                  </p>
                </div>
              </div>
              <div className="pf-card">
                <VerificationPanel
                  userId={userId}
                  isVerified={verified}
                  onChanged={loadSummary}
                />
              </div>
            </section>
          )}

          {tab === "edit" && (
            <section>
              <div className="pf-card">
                <EditProfileForm
                  userId={userId}
                  summary={summary}
                  onSaved={handleSaved}
                  key={summary?.id || "new"}
                />
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
