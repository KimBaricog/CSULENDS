import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import useSession from "../hooks/useSession";
import useStudentSummaries from "../hooks/useStudentSummaries";
import AppHeader from "../components/AppHeader";
import RequestCard from "../components/RequestCard";
import RatingModal from "../components/RatingModal";
import ChatModal from "../components/ChatModal";
import ReceiptModal from "../components/ReceiptModal";
import { useAppData } from "../context/AppData";
import "./style/requests.css";

const TABS = [
  { key: "borrowing", label: "Borrowing", hint: "Things you asked to borrow" },
  { key: "lending", label: "Lending", hint: "Requests on your items" },
];

const FILTERS = [
  { key: "all", label: "All" },
  { key: "pending", label: "Pending" },
  { key: "accepted", label: "Accepted" },
  { key: "returned", label: "Returned" },
  { key: "closed", label: "Closed" }, // declined or cancelled
];

const matchesFilter = (request, filter) => {
  if (filter === "all") return true;
  if (filter === "closed")
    return request.status === "declined" || request.status === "cancelled";
  return request.status === filter;
};

const BASE_COLUMNS =
  "id, item_id, borrower_id, start_date, end_date, total_fee, status, message, created_at";

export default function Requests() {
  const { session } = useSession();
  const userId = session?.user?.id;

  const [tab, setTab] = useState("borrowing");
  const [filter, setFilter] = useState("all");
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const { chats, refreshChats } = useAppData();

  useEffect(() => {
    if (!userId) {
      setLoading(false);
      return undefined;
    }
    let active = true;
    setLoading(true);
    setError("");

    const itemFields =
      "name, photo_url, pickup_spot, fee_per_day, owner_id, owner:profiles!owner_id(full_name)";

    // Borrowing: requests I made. Lending: requests on items I own.
    const query =
      tab === "borrowing"
        ? supabase
            .from("borrow_requests")
            .select(`${BASE_COLUMNS}, item:items(${itemFields})`)
            .eq("borrower_id", userId)
        : supabase
            .from("borrow_requests")
            .select(
              `${BASE_COLUMNS}, item:items!inner(${itemFields}), borrower:profiles!borrower_id(full_name, program)`,
            )
            .eq("item.owner_id", userId);

    query
      .order("created_at", { ascending: false })
      .limit(100)
      .then(({ data, error: fetchError }) => {
        if (!active) return;
        if (fetchError) {
          console.error("Could not load requests:", fetchError);
          setError(
            `Could not load your requests (${fetchError.code || "error"}). Please refresh the page.`,
          );
          setRequests([]);
        } else {
          setRequests(data || []);
        }
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [tab, userId]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(""), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  const changeTab = (key) => {
    setTab(key);
    setFilter("all");
  };

  // Returns null on success, or a message to show on the card.
  const changeStatus = async (request, newStatus) => {
    const { data, error: updateError } = await supabase
      .from("borrow_requests")
      .update({ status: newStatus })
      .eq("id", request.id)
      .select("id, status");

    if (updateError) {
      // 23P01 = the dates clash with another accepted loan of the same item.
      if (updateError.code === "23P01")
        return "These dates overlap with another accepted request for this item.";
      return updateError.message?.includes("not allowed")
        ? "This request has already changed. Refresh the page."
        : "Could not save. Please try again.";
    }
    if (!data || data.length === 0)
      return "Could not save. Please refresh the page.";

    setRequests((current) =>
      current.map((r) =>
        r.id === request.id ? { ...r, status: newStatus } : r,
      ),
    );
    const messages = {
      accepted: "Request accepted. A chat is now open with the borrower.",
      declined: "Request declined.",
      cancelled: "Request cancelled.",
      returned: "Marked as returned. The chat will be deleted in 24 hours.",
    };
    setNotice(messages[newStatus] || "Saved.");
    if (newStatus === "accepted" || newStatus === "returned") refreshChats();
    return null;
  };

  // The other person in each request (the owner when I borrow, the borrower when I lend).
  const otherIdOf = (request) =>
    tab === "lending" ? request.borrower_id : request.item?.owner_id;
  const summaries = useStudentSummaries(requests.map(otherIdOf));

  // Chat window, and the receipts (accepted agreements) for my accepted and returned loans.
  const [chatFor, setChatFor] = useState(null);
  const [receiptFor, setReceiptFor] = useState(null);
  const [receipts, setReceipts] = useState({});
  const agreedIds = requests
    .filter((r) => r.status === "accepted" || r.status === "returned")
    .map((r) => r.id)
    .join(",");

  const loadReceipts = useCallback(async () => {
    if (!agreedIds) return;
    const { data } = await supabase
      .from("agreements")
      .select("*")
      .in("request_id", agreedIds.split(",").map(Number))
      .eq("status", "accepted");
    const map = {};
    (data || []).forEach((agreement) => {
      map[agreement.request_id] = agreement;
    });
    setReceipts((current) => ({ ...current, ...map }));
  }, [agreedIds]);

  useEffect(() => {
    loadReceipts();
  }, [loadReceipts]);

  // Ratings I have already given for finished loans, and the rating popup.
  const [myReviews, setMyReviews] = useState({});
  const [ratingFor, setRatingFor] = useState(null);
  const returnedIds = requests
    .filter((r) => r.status === "returned")
    .map((r) => r.id)
    .join(",");

  useEffect(() => {
    if (!userId || !returnedIds) return undefined;
    let active = true;
    supabase
      .from("reviews")
      .select("id, request_id, rating, comment")
      .eq("reviewer_id", userId)
      .in("request_id", returnedIds.split(",").map(Number))
      .then(({ data }) => {
        if (!active || !data) return;
        setMyReviews((current) => {
          const next = { ...current };
          data.forEach((row) => {
            next[row.request_id] = row;
          });
          return next;
        });
      });
    return () => {
      active = false;
    };
  }, [userId, returnedIds]);

  // Open requests first, then finished ones.
  const sorted = useMemo(() => {
    const rank = {
      pending: 0,
      accepted: 1,
      returned: 2,
      declined: 3,
      cancelled: 3,
    };
    return [...requests].sort(
      (a, b) => (rank[a.status] ?? 9) - (rank[b.status] ?? 9),
    );
  }, [requests]);

  const counts = useMemo(() => {
    const result = {};
    FILTERS.forEach((f) => {
      result[f.key] = requests.filter((r) => matchesFilter(r, f.key)).length;
    });
    return result;
  }, [requests]);

  const visible = sorted.filter((r) => matchesFilter(r, filter));
  const waitingCount = counts.pending;
  const currentTab = TABS.find((t) => t.key === tab);

  return (
    <div className="reqp-page">
      <AppHeader showSearch={false} />

      <main className="reqp-main">
        <header className="reqp-head">
          <h1>My requests</h1>
          <p>
            Track what you are borrowing and what classmates ask to borrow from
            you.
          </p>
        </header>

        <div className="reqp-tabs" role="tablist" aria-label="Request type">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              className={tab === t.key ? "is-on" : ""}
              onClick={() => changeTab(t.key)}
            >
              <strong>{t.label}</strong>
              <span>{t.hint}</span>
              {tab === t.key && waitingCount > 0 && (
                <em className="reqp-badge">{waitingCount}</em>
              )}
            </button>
          ))}
        </div>

        {!loading && !error && waitingCount > 0 && (
          <div className="reqp-alert" role="status">
            <span aria-hidden="true">!</span>
            {tab === "lending"
              ? `${waitingCount} ${waitingCount === 1 ? "request needs" : "requests need"} your reply.`
              : `${waitingCount} ${waitingCount === 1 ? "request is" : "requests are"} waiting for a reply.`}
          </div>
        )}

        {requests.length > 0 && (
          <div
            className="reqp-filters"
            role="group"
            aria-label="Filter by status"
          >
            {FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                className={filter === f.key ? "is-on" : ""}
                aria-pressed={filter === f.key}
                onClick={() => setFilter(f.key)}
              >
                {f.label}
                <span>{counts[f.key]}</span>
              </button>
            ))}
          </div>
        )}

        {loading && (
          <div className="reqp-list" aria-busy="true" aria-label="Loading">
            {[0, 1, 2].map((n) => (
              <div key={n} className="reqp-skeleton" />
            ))}
          </div>
        )}

        {error && (
          <p className="reqp-state reqp-state--error" role="alert">
            {error}
          </p>
        )}

        {!loading && !error && requests.length === 0 && (
          <div className="reqp-state">
            <span className="reqp-state-icon" aria-hidden="true">
              {tab === "borrowing" ? "🔍" : "📦"}
            </span>
            {tab === "borrowing" ? (
              <>
                <h2>You have not asked to borrow anything yet</h2>
                <p>Find something you need and send a request.</p>
                <Link to="/browse" className="reqp-action">
                  Browse items
                </Link>
              </>
            ) : (
              <>
                <h2>No one has asked to borrow your items yet</h2>
                <p>Requests on your approved items show up here.</p>
                <Link to="/lend" className="reqp-action">
                  + Lend an item
                </Link>
              </>
            )}
          </div>
        )}

        {!loading && !error && requests.length > 0 && visible.length === 0 && (
          <div className="reqp-state">
            <h2>Nothing here</h2>
            <p>
              No {FILTERS.find((f) => f.key === filter)?.label.toLowerCase()}{" "}
              requests in {currentTab.label.toLowerCase()}.
            </p>
            <button
              type="button"
              className="reqp-action"
              onClick={() => setFilter("all")}
            >
              Show all
            </button>
          </div>
        )}

        {!loading && (
          <div className="reqp-list">
            {visible.map((request) => (
              <RequestCard
                key={request.id}
                request={request}
                mode={tab}
                onChangeStatus={changeStatus}
                summary={summaries[otherIdOf(request)]}
                myReview={myReviews[request.id]}
                onRate={setRatingFor}
                chat={chats[request.id]}
                onOpenChat={setChatFor}
                receipt={receipts[request.id]}
                onOpenReceipt={setReceiptFor}
              />
            ))}
          </div>
        )}
      </main>

      {/* Toast: always rendered so screen readers announce changes. */}
      <p
        className={`reqp-toast ${notice ? "is-on" : ""}`}
        role="status"
        aria-live="polite"
      >
        {notice}
      </p>

      {chatFor && chats[chatFor.id] && (
        <ChatModal
          request={requests.find((r) => r.id === chatFor.id) || chatFor}
          mode={tab}
          chat={chats[chatFor.id]}
          onClose={() => setChatFor(null)}
          onAgreementChanged={loadReceipts}
        />
      )}

      {receiptFor && (
        <ReceiptModal
          agreement={receiptFor}
          onClose={() => setReceiptFor(null)}
        />
      )}

      {ratingFor && (
        <RatingModal
          request={ratingFor}
          otherName={
            (tab === "lending"
              ? ratingFor.borrower?.full_name
              : ratingFor.item?.owner?.full_name) || "this student"
          }
          role={tab === "lending" ? "borrower" : "lender"}
          existing={myReviews[ratingFor.id] || null}
          onClose={() => setRatingFor(null)}
          onSaved={(row) => {
            setMyReviews((current) => ({ ...current, [row.request_id]: row }));
            setRatingFor(null);
            setNotice("Thanks for rating!");
          }}
        />
      )}
    </div>
  );
}
