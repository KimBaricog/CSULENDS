import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import useSession from "../hooks/useSession";
import useCachedState from "../hooks/useCachedState";
import { countMissedSearch } from "../lib/analytics";
import { getCached, setCached } from "../lib/pageCache";
import useStudentSummaries from "../hooks/useStudentSummaries";
import useItemLoans from "../hooks/useItemLoans";
import { availabilityOf } from "../lib/availability";
import AppHeader from "../components/AppHeader";
import AccountSheet from "../components/AccountSheet";
import BrowseFilters from "../components/BrowseFilters";
import ItemCard from "../components/Itemcard";
import ItemDetailModal from "../components/ItemDetailModal";
import { CATEGORIES, ITEM_STATUS, MAX_FEE } from "../lib/itemOptions";
import BrowseSkeletal from "../components/skeletal-loading/BrowseSkeletal";
import "./style/browse.css";
import NotificationBell from "../components/NotificationBell";
import { useAppData } from "../context/AppData";
import { SkeletonItemCards, SkeletonItemGrid } from "../components/Skeleton";

const PAGE_SIZE = 12; // items fetched per request
const COUNT_LIMIT = 1000; // max rows scanned for the category counts

const NO_COUNTS = {};

const SORTS = {
  newest: "Newest first",
  feeLow: "Fee: low to high",
  feeHigh: "Fee: high to low",
  name: "Name: A to Z",
};

const DEFAULT_FILTERS = {
  category: "All",
  freeOnly: false,
  maxFee: MAX_FEE,
  pickups: [],
};

const ITEM_COLUMNS =
  "id, owner_id, name, description, category, condition, pickup_spot, max_days, fee_per_day, " +
  "photo_url, created_at, owner:profiles!items_owner_id_fkey(id, full_name, avatar_url)";

// Search words match the name, description or category (done by the database).
function applySearch(query, search) {
  // Remove characters that have a special meaning inside a PostgREST filter.
  const words = search.replace(/[,()%*\\]/g, " ").trim();
  if (!words) return query;
  return query.or(
    `name.ilike.%${words}%,description.ilike.%${words}%,category.ilike.%${words}%`,
  );
}

// The sidebar filters.
function applyFilters(query, filters) {
  if (filters.category !== "All")
    query = query.eq("category", filters.category);
  if (filters.freeOnly) query = query.eq("fee_per_day", 0);
  query = query.lte("fee_per_day", filters.maxFee);
  if (filters.pickups.length > 0)
    query = query.in("pickup_spot", filters.pickups);
  return query;
}

// Sorting. "id" is the last tiebreaker so pages never repeat or skip items.
function applySort(query, sort) {
  if (sort === "feeLow")
    query = query.order("fee_per_day", { ascending: true });
  else if (sort === "feeHigh")
    query = query.order("fee_per_day", { ascending: false });
  else if (sort === "name") query = query.order("name", { ascending: true });
  else query = query.order("created_at", { ascending: false });
  return query.order("id", { ascending: true });
}

// The remembered list for one combination of search, filters and sort.
const listKey = (search, filters, sort) =>
  `browse:${JSON.stringify([search, filters, sort])}`;

export default function Browse() {
  const { session } = useSession();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [sort, setSort] = useState("newest");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const [accountOpen, setAccountOpen] = useState(false);

  // Coming back to Browse shows the last list right away; it then refreshes quietly.
  const cacheKey = listKey(debouncedSearch, filters, sort);
  const [remembered] = useState(() => getCached(cacheKey));
  const [items, setItems] = useState(remembered?.items || []);
  const [total, setTotal] = useState(remembered?.total || 0); // how many items match in the database
  const [categoryCounts, setCategoryCounts] = useCachedState(
    `browse-counts:${debouncedSearch}`,
    NO_COUNTS,
  );
  const [loading, setLoading] = useState(!remembered); // first page / after a filter change
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");

  const requestId = useRef(0); // lets us ignore out-of-date responses
  const sentinelRef = useRef(null);

  const { unreadNotifications } = useAppData();

  const lenderSummaries = useStudentSummaries(
    items.map((item) => item.owner_id),
  );
  const itemLoans = useItemLoans(items.map((item) => item.id));

  const displayName =
    session?.user?.user_metadata?.full_name || session?.user?.email || "";
  const initial = displayName ? displayName.trim()[0].toUpperCase() : "?";

  // Wait until the person stops typing before searching, so we don't query on every key.
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  // Builds the query for one page of items. The status filter matters: the database
  // lets students see their own pending items too, so we ask for approved ones only.
  const fetchItems = useCallback(
    (offset, size = PAGE_SIZE) => {
      let query = supabase
        .from("items")
        .select(ITEM_COLUMNS, { count: "exact" })
        .eq("status", ITEM_STATUS.APPROVED)
        .is("deleted_at", null);
      query = applySearch(query, debouncedSearch);
      query = applyFilters(query, filters);
      query = applySort(query, sort);
      return query.range(offset, offset + size - 1);
    },
    [debouncedSearch, filters, sort],
  );

  // Load the first page whenever the search, filters or sort change.
  useEffect(() => {
    const id = ++requestId.current;
    setLoadingMore(false);
    setError("");

    // Seen this list before: show it now, then refresh everything that was on screen.
    const known = getCached(cacheKey);
    const size = Math.max(PAGE_SIZE, known?.items.length || 0);
    setLoading(!known);
    if (known) {
      setItems(known.items);
      setTotal(known.total);
    }

    fetchItems(0, size)
      .then(({ data, count, error: fetchError }) => {
        if (id !== requestId.current) return;
        if (fetchError) {
          setError("Could not load items. Please refresh the page.");
        } else {
          const fresh = data || [];
          const freshTotal = count ?? fresh.length;
          // Keep any page that was loaded by scrolling during the refresh.
          const freshIds = new Set(fresh.map((item) => item.id));
          const extra = (getCached(cacheKey)?.items || [])
            .slice(size)
            .filter((item) => !freshIds.has(item.id));
          const next = [...fresh, ...extra];
          setItems(next);
          setTotal(freshTotal);
          setCached(cacheKey, { items: next, total: freshTotal });
        }
        setLoading(false);
      })
      .catch(() => {
        if (id !== requestId.current) return;
        setError("Could not load items. Please refresh the page.");
        setLoading(false);
      });
  }, [fetchItems, cacheKey]);

  // Load the next page.
  const loadMore = useCallback(async () => {
    if (loading || loadingMore || items.length >= total) return;
    const id = requestId.current;
    setLoadingMore(true);
    try {
      const { data, error: fetchError } = await fetchItems(items.length);
      if (id !== requestId.current) return;
      if (fetchError) setError("Could not load more items.");
      else {
        // Based on the remembered list, which a refresh may have just updated.
        const current = getCached(cacheKey)?.items || items;
        const ids = new Set(current.map((item) => item.id));
        const next = [...current, ...(data || []).filter((item) => !ids.has(item.id))];
        setItems(next);
        setCached(cacheKey, { items: next, total });
      }
    } catch {
      if (id === requestId.current) setError("Could not load more items.");
    } finally {
      if (id === requestId.current) setLoadingMore(false);
    }
  }, [loading, loadingMore, items, total, fetchItems, cacheKey]);

  // Auto-load more when the bottom of the list scrolls into view.
  const hasMore = items.length < total;
  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || loading || error || !hasMore) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) loadMore();
      },
      { rootMargin: "400px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [loading, error, hasMore, loadMore]);

  // Category counts for the sidebar. This only downloads the category column,
  // so it stays small. It follows the search words, like before.
  useEffect(() => {
    let active = true;
    applySearch(
      supabase
        .from("items")
        .select("category")
        .eq("status", ITEM_STATUS.APPROVED)
        .is("deleted_at", null),
      debouncedSearch,
    )
      .limit(COUNT_LIMIT)
      .then(({ data }) => {
        if (!active || !data) return;
        const counts = { All: data.length };
        CATEGORIES.forEach((name) => {
          counts[name] = data.filter((row) => row.category === name).length;
        });
        setCategoryCounts(counts);
      });
    return () => {
      active = false;
    };
  }, [debouncedSearch, setCategoryCounts]);

  // Phones: the page behind the open filter sheet must not scroll.
  useEffect(() => {
    if (!filtersOpen) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [filtersOpen]);

  const updateFilters = (changes) =>
    setFilters((current) => ({ ...current, ...changes }));
  const clearFilters = () => {
    setFilters(DEFAULT_FILTERS);
    setSearch("");
    setDebouncedSearch("");
  };

  const hasActiveFilters =
    search.trim() !== "" ||
    filters.category !== "All" ||
    filters.freeOnly ||
    filters.maxFee < MAX_FEE ||
    filters.pickups.length > 0;

  // A search that found nothing tells us what students want. Wait until they stop typing.
  const missedSearch =
    !loading && !error && total === 0 && filters === DEFAULT_FILTERS && search === debouncedSearch
      ? search
      : "";
  useEffect(() => {
    if (!missedSearch) return undefined;
    const timer = setTimeout(() => countMissedSearch(missedSearch), 2000);
    return () => clearTimeout(timer);
  }, [missedSearch]);

  // The Filters button counts only the filters that live inside the panel
  // (the category chips are always visible on phones).
  const panelFilterCount =
    (filters.freeOnly ? 1 : 0) +
    (filters.maxFee < MAX_FEE ? 1 : 0) +
    (filters.pickups.length > 0 ? 1 : 0);

  return (
    <div className="browse-page">
      <AppHeader searchValue={search} onSearchChange={setSearch} />

      <main className="browse-layout">
        {filtersOpen && (
          <div
            className="browse-backdrop"
            onClick={() => setFiltersOpen(false)}
          />
        )}

        <aside className={`browse-sidebar ${filtersOpen ? "is-open" : ""}`}>
          <div className="browse-sheet-head">
            <h2>Filters</h2>
            <button type="button" onClick={() => setFiltersOpen(false)}>
              Done
            </button>
          </div>
          <BrowseFilters
            filters={filters}
            onChange={updateFilters}
            categoryCounts={categoryCounts}
            hasActiveFilters={hasActiveFilters}
            onClear={clearFilters}
          />
        </aside>

        <section className="browse-content">
          <div className="browse-heading">
            <div>
              <span className="browse-eyebrow"></span>
              <h1>What do you need?</h1>
              {/* A <div>, not a <p>: the skeleton renders <div>s, which can't go inside a <p>.
                  If your CSS targets ".browse-heading p", change it to ".browse-subtitle". */}
              <div className="browse-subtitle">
                {loading ? (
                  <BrowseSkeletal BrowserText={true} />
                ) : (
                  `${total} ${total === 1 ? "item" : "items"} shared by students.`
                )}
              </div>
            </div>

            {session && (
              <Link to="/notifications" className="browse-heading-bell">
                <NotificationBell />
              </Link>
            )}
          </div>

          <div className="browse-controls">
            <button
              type="button"
              className="browse-filter-toggle"
              aria-expanded={filtersOpen}
              onClick={() => setFiltersOpen((open) => !open)}
            >
              Filters{panelFilterCount > 0 ? ` (${panelFilterCount})` : ""}
            </button>

            <label className="browse-sort">
              <span className="browse-sr-only">Sort items</span>
              <select value={sort} onChange={(e) => setSort(e.target.value)}>
                {Object.entries(SORTS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Phones only: search and category chips, as in the app design. */}
          <div className="browse-mobile-search">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <g
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="M20 20l-4-4" />
              </g>
            </svg>
            <input
              type="search"
              placeholder="Search rackets, calculators..."
              aria-label="Search items"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="browse-chips" role="group" aria-label="Category">
            {["All", ...CATEGORIES].map((name) => (
              <button
                key={name}
                type="button"
                className={filters.category === name ? "is-on" : ""}
                aria-pressed={filters.category === name}
                onClick={() => updateFilters({ category: name })}
              >
                {name}
              </button>
            ))}
          </div>

          {error && (
            <p className="browse-state browse-state--error" role="alert">
              {error}
            </p>
          )}

          {!loading && !error && total === 0 && !hasActiveFilters && (
            <div className="browse-state">
              <h2>No items yet</h2>
              <p>Be the first to share something with your classmates.</p>
              <Link to="/lend" className="browse-action">
                + Lend an item
              </Link>
            </div>
          )}

          {!loading && !error && total === 0 && hasActiveFilters && (
            <div className="browse-state">
              <h2>Nothing matches your filters</h2>
              <p>Try a different search, or clear the filters.</p>
              <button
                type="button"
                className="browse-action"
                onClick={clearFilters}
              >
                Clear filters
              </button>
            </div>
          )}

          {loading && items.length === 0 && !error && (
            <SkeletonItemGrid count={8} className="browse-grid" />
          )}

          <div className="browse-grid">
            {items.map((item, index) => (
              <ItemCard
                key={item.id}
                eager={index < 4}
                item={item}
                onSelect={setSelectedItem}
                lenderSummary={lenderSummaries[item.owner_id]}
                availability={availabilityOf(itemLoans[String(item.id)])}
              />
            ))}
            {loadingMore && <SkeletonItemCards count={4} />}
          </div>

          {/* Scrolling near this marker loads the next page. */}
          {!loading && hasMore && (
            <>
              <div ref={sentinelRef} aria-hidden="true" />
              <div style={{ textAlign: "center", padding: "24px 0" }}>
                <button
                  type="button"
                  className="browse-action"
                  onClick={loadMore}
                  disabled={loadingMore}
                >
                  {loadingMore ? "Loading..." : "Load more"}
                </button>
              </div>
            </>
          )}
        </section>
      </main>

      {selectedItem && (
        <ItemDetailModal
          item={selectedItem}
          onClose={() => setSelectedItem(null)}
        />
      )}

      {session && (
        <AccountSheet
          open={accountOpen}
          onClose={() => setAccountOpen(false)}
        />
      )}
    </div>
  );
}
