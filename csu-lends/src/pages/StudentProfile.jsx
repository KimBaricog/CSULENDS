import { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { addAvatars } from "../lib/avatars";
import useSession from "../hooks/useSession";
import useCachedState from "../hooks/useCachedState";
import AppHeader from "../components/AppHeader";
import ProfileHeader from "../components/ProfileHeader";
import ReviewList from "../components/ReviewList";
import ItemCard from "../components/Itemcard";
import ItemDetailModal from "../components/ItemDetailModal";
import { ITEM_STATUS } from "../lib/itemOptions";
import useItemLoans from "../hooks/useItemLoans";
import { availabilityOf } from "../lib/availability";
import "./style/profile.css";
import Reveal from "../components/Reveal";
import { SkeletonItemGrid, SkeletonLine, SkeletonRows } from "../components/Skeleton";

const ITEM_COLUMNS =
  "id, owner_id, name, description, category, condition, pickup_spot, max_days, fee_per_day, " +
  "photo_url, created_at, owner:profiles!owner_id(full_name)";

const REVIEW_COLUMNS =
  "id, rating, comment, reviewee_role, item_name, created_at, reviewer:profiles!reviewer_id(id, full_name, avatar_url)";

const EMPTY = { summary: null, items: [], reviews: [] };

// Another student's public profile: who they are, what they lend, and what people say.
export default function StudentProfile() {
  const { id } = useParams();
  const { session } = useSession();
  const userId = session?.user?.id;
  const isSelf = Boolean(id) && id === userId;

  const [data, setData, cached] = useCachedState(`student:${id}`, EMPTY);
  const { summary, items, reviews } = data;
  const [fetching, setLoading] = useState(true);
  const loading = fetching && !cached;
  const [selectedItem, setSelectedItem] = useState(null);
  const itemLoans = useItemLoans(items.map((item) => item.id));

  useEffect(() => {
    if (!id || isSelf) return undefined;
    let active = true;
    setLoading(true);

    Promise.all([
      supabase.rpc("student_summaries", { uids: [id] }),
      supabase
        .from("items")
        .select(ITEM_COLUMNS)
        .eq("owner_id", id)
        .eq("status", ITEM_STATUS.APPROVED)
        .is("deleted_at", null)
        .order("created_at", { ascending: false }),
      supabase
        .from("reviews")
        .select(REVIEW_COLUMNS)
        .eq("reviewee_id", id)
        .order("created_at", { ascending: false })
        .limit(50),
    ]).then(async ([summaryResult, itemsResult, reviewsResult]) => {
      const [withPicture] = await addAvatars(summaryResult.data || []);
      if (!active) return;
      // If part of a refresh fails, keep what was already on screen.
      setData((current) => ({
        summary: summaryResult.error ? current.summary : withPicture || null,
        items: itemsResult.error ? current.items : itemsResult.data || [],
        reviews: reviewsResult.error ? current.reviews : reviewsResult.data || [],
      }));
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [id, isSelf, setData]);

  // Your own profile has its own page, with editing.
  if (isSelf) return <Navigate to="/profile" replace />;

  return (
    <div className="profile-page">
      <AppHeader showSearch={false} />

      <main className="profile-main">
        {loading && (
          <div aria-busy="true" aria-label="Loading profile">
            <SkeletonRows count={1} lines={3} />
            <SkeletonLine width={180} height={20} className="sk-heading" />
            <SkeletonItemGrid count={4} className="profile-grid" />
          </div>
        )}

        {!loading && !summary && (
          <p className="profile-state">We could not find this student.</p>
        )}

        {!loading && summary && (
          <>
            <ProfileHeader summary={summary} />

            <h2 className="profile-section">
              Items {summary.full_name.split(" ")[0]} lends
              <span className="profile-count">{items.length}</span>
            </h2>
            {items.length === 0 ? (
              <p className="reviews-empty">No items available right now.</p>
            ) : (
              <Reveal className="profile-grid" step={8} noun="more items">
                {items.map((item) => (
                  <ItemCard
                    key={item.id}
                    item={item}
                    onSelect={setSelectedItem}
                    availability={availabilityOf(itemLoans[String(item.id)])}
                  />
                ))}
              </Reveal>
            )}

            <h2 className="profile-section">
              Ratings
              <span className="profile-count">{summary.rating_count}</span>
            </h2>
            <ReviewList reviews={reviews} emptyText="No ratings yet." />
          </>
        )}
      </main>

      {selectedItem && (
        <ItemDetailModal
          item={selectedItem}
          onClose={() => setSelectedItem(null)}
        />
      )}
    </div>
  );
}
