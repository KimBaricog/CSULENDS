import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { supabase } from "../lib/supabase";
import useSession from "../hooks/useSession";
import useCachedState from "../hooks/useCachedState";
import useStudentSummaries from "../hooks/useStudentSummaries";
import AppHeader from "../components/AppHeader";
import RequestCard from "../components/RequestCard";
import RatingModal from "../components/RatingModal";
import ChatModal from "../components/ChatModal";
import ReceiptModal from "../components/ReceiptModal";
import ConditionCheckModal from "../components/ConditionCheckModal";
import LoanReportModal from "../components/LoanReportModal";
import { useAppData } from "../context/AppData";
import "./style/requests.css";
import { askConfirm } from "../lib/confirm";
import HowItWorks from "../components/HowItWorks";
import Reveal from "../components/Reveal";
import { SkeletonRows } from "../components/Skeleton";
import Icon from "../components/Icon";
import { autoConfirmText } from "../lib/loanProgress";

const TABS = [
  { key: "borrowing", label: "Borrowing", hint: "Items you asked for" },
  { key: "lending", label: "Lending", hint: "Requests for your items" },
];

const FILTERS = [
  { key: "all", label: "All" },
  { key: "pending", label: "Waiting" },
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

const NONE = [];
const NO_ROWS = {};

const BASE_COLUMNS =
  "id, item_id, borrower_id, start_date, end_date, total_fee, status, message, created_at";

export default function Requests() {
  const { session } = useSession();
  const userId = session?.user?.id;

  // Links can open the Lending tab with /requests?tab=lending.
  const [searchParams, setSearchParams] = useSearchParams();
  const [tab, setTab] = useState(
    searchParams.get("tab") === "lending" ? "lending" : "borrowing",
  );
  const [filter, setFilter] = useState("all");
  const [requests, setRequests, cached] = useCachedState(
    `requests:${userId}:${tab}`,
    NONE,
  );
  const [fetching, setLoading] = useState(true);
  const loading = fetching && !cached;
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const { chats, unreadChats, refreshChats, notifications, refreshPickups } = useAppData();
  const latestNotificationId = notifications[0]?.id;

  useEffect(() => {
    if (!userId) {
      setLoading(false);
      return undefined;
    }
    let active = true;
    setLoading(true);
    setError("");

    const itemFields =
      "name, photo_url, pickup_spot, fee_per_day, owner_id, owner:profiles!owner_id(full_name, avatar_url)";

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
              `${BASE_COLUMNS}, item:items!inner(${itemFields}), borrower:profiles!borrower_id(full_name, program, avatar_url)`,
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
        } else {
          setRequests(data || []);
        }
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [tab, userId, setRequests]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(""), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  // Requests on my items that need a reply, so the Lending tab shows them even while closed.
  const [lendingWaiting, setLendingWaiting] = useCachedState(`lending-waiting:${userId}`, 0);
  useEffect(() => {
    if (!userId) return undefined;
    let active = true;
    supabase
      .from("borrow_requests")
      .select("id, item:items!inner(owner_id)", { count: "exact", head: true })
      .eq("item.owner_id", userId)
      .eq("status", "pending")
      .then(({ count, error: countError }) => {
        if (active && !countError) setLendingWaiting(count ?? 0);
      });
    return () => {
      active = false;
    };
  }, [userId, tab, latestNotificationId, setLendingWaiting]);

  const changeTab = (key) => {
    setTab(key);
    setFilter("all");
    if (askedId) setSearchParams({}, { replace: true }); // they chose to look elsewhere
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
  const [startAgreement, setStartAgreement] = useState(false);
  const openChat = (request, withAgreement = false) => {
    setStartAgreement(withAgreement);
    setChatFor(request);
  };
  const [receiptFor, setReceiptFor] = useState(null);
  const [receipts, setReceipts] = useCachedState(`receipts:${userId}`, NO_ROWS);
  // { [requestId]: true } when an agreement was sent but not answered yet.
  const [sentAgreements, setSentAgreements] = useCachedState(`sent-agreements:${userId}:${tab}`, NO_ROWS);
  const agreedIds = requests
    .filter((r) => r.status === "accepted" || r.status === "returned")
    .map((r) => r.id)
    .join(",");

  // ---------- Safe handover: check-ins, in-person checks, problem reports ----------
  const [checkins, setCheckins] = useCachedState(`checkins:${userId}`, NO_ROWS);
  const [checkFor, setCheckFor] = useState(null); // { request, kind: "pickup" | "return" }
  const [reportFor, setReportFor] = useState(null); // { request, reason, intro, afterReport }

  // { [requestId]: true } once we know how far that loan is. Until then its card must
  // not name a next step, because it could be the wrong one.
  const [stepsKnown, setStepsKnown] = useCachedState(`steps-known:${userId}`, NO_ROWS);
  const [stepsFailed, setStepsFailed] = useState(false);

  // Loads the agreements and check-ins of my loans together.
  const loadSteps = useCallback(async () => {
    if (!agreedIds) return;
    const ids = agreedIds.split(",").map(Number);
    const [agreements, checkinRows] = await Promise.all([
      supabase.from("agreements").select("*").in("request_id", ids).in("status", ["accepted", "proposed"]),
      supabase.from("loan_checkins").select("*").in("request_id", ids),
    ]);
    if (agreements.error || checkinRows.error) {
      console.error("Could not load loan steps:", agreements.error || checkinRows.error);
      setStepsFailed(true);
      return;
    }
    const accepted = {};
    const sent = {};
    agreements.data.forEach((agreement) => {
      if (agreement.status === "accepted") accepted[agreement.request_id] = agreement;
      else sent[agreement.request_id] = true;
    });
    const steps = Object.fromEntries(checkinRows.data.map((row) => [row.request_id, row]));
    setSentAgreements(sent);
    setReceipts((current) => ({ ...current, ...accepted }));
    setCheckins((current) => ({ ...current, ...steps }));
    setStepsKnown((current) => ({ ...current, ...Object.fromEntries(ids.map((id) => [id, true])) }));
    setStepsFailed(false);
  }, [agreedIds, setReceipts, setSentAgreements, setCheckins, setStepsKnown]);

  // Reload when a notification or chat message arrives: the other student may have just
  // checked in, or sent or accepted an agreement.
  useEffect(() => {
    loadSteps();
  }, [loadSteps, latestNotificationId, unreadChats]);

  // Returns null on success, or a message for the card / popup.
  const checkin = async (request, step) => {
    const { data, error: rpcError } = await supabase.rpc("loan_checkin", {
      p_request: request.id,
      p_step: step,
    });
    if (rpcError) {
      return rpcError.code === "P0001"
        ? rpcError.message
        : "Could not save. Please try again.";
    }
    setCheckins((current) => ({ ...current, [request.id]: data }));
    if (step === "received") refreshPickups();
    if (step === "handed_over") {
      // They are still together, so this is the best moment to confirm.
      const borrower = request.borrower?.full_name?.split(" ")[0] || "the borrower";
      askConfirm({
        title: data.pickup_problem_at
          ? `${borrower} reported a problem before`
          : `Ask ${borrower} to confirm now, before you leave.`,
        message: data.pickup_problem_at ? "An admin will check it." : autoConfirmText(data),
        confirmText: "OK",
        cancelText: "",
      });
    }
    const messages = {
      received: "Pickup confirmed. Enjoy, and return it on time.",
      returned: "Saved. The lender will check the item and confirm.",
    };
    if (messages[step]) setNotice(messages[step]);
    return null;
  };

  // Asks the borrower again to confirm the pickup.
  const remind = async (request) => {
    const { data, error: rpcError } = await supabase.rpc("remind_pickup", { p_request: request.id });
    if (rpcError) {
      return rpcError.code === "P0001" ? rpcError.message : "Could not send. Please try again.";
    }
    setCheckins((current) => ({ ...current, [request.id]: data }));
    setNotice("Reminder sent.");
    return null;
  };

  const openCheck = async (request, kind) => {
    const pickedUp = checkins[request.id]?.received_at || checkins[request.id]?.handed_over_at;
    // The loan never happened (no-show): nothing to compare, just close it.
    if (kind === "return" && !pickedUp) {
      const ok = await askConfirm({
        title: "Close this loan?",
        message:
          "Use this only if the item never left your hands. If the borrower did not show up, report a problem instead.",
        confirmText: "Close loan",
        cancelText: "Go back",
      });
      if (!ok) return;
      const message = await changeStatus(request, "returned");
      if (message) setNotice(message);
      return;
    }
    setCheckFor({ request, kind });
  };

  // reason "pickup": the borrower answered "No, there's a problem" to "Did you get it?".
  const report = (request, reason, extra = {}) => {
    const c = checkins[request.id];
    const canSayNotReceived =
      tab === "borrowing" && Boolean(c?.auto_confirm_at) && (!c.received_at || c.received_auto);
    if (reason !== "pickup") return setReportFor({ request, reason, canSayNotReceived, ...extra });
    return setReportFor({
      request,
      reason: canSayNotReceived ? "not_received" : "condition_mismatch",
      canSayNotReceived,
      intro: canSayNotReceived
        ? "Send this and the pickup will not confirm by itself. An admin will check."
        : undefined,
    });
  };

  // The "Did you get it?" banner links here with ?pickup=<request> or ?problem=<request>.
  const pickupId = searchParams.get("pickup");
  const problemId = searchParams.get("problem");
  const askedId = Number(pickupId || problemId);
  useEffect(() => {
    if (!askedId) return;
    if (tab !== "borrowing") {
      setTab("borrowing");
      return;
    }
    const request = requests.find((r) => r.id === askedId);
    if (!request || !stepsKnown[askedId] || !checkins[askedId]?.handed_over_at) return; // still loading
    setSearchParams({}, { replace: true });
    if (request.status !== "accepted" || checkins[askedId].received_at) return; // already answered
    if (pickupId) setCheckFor({ request, kind: "pickup" });
    else report(request, "pickup");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [askedId, pickupId, tab, requests, stepsKnown, checkins]);

  // In-person check: pickup (borrower) or return (lender).
  const confirmCheck = async () => {
    const { request, kind } = checkFor;
    if (kind === "pickup") {
      const message = await checkin(request, "received");
      if (!message) setCheckFor(null);
      return message;
    }
    const message = (await checkin(request, "return_ok")) || (await changeStatus(request, "returned"));
    if (!message) {
      setCheckFor(null);
      setNotice("Return confirmed. Thanks for lending!");
    }
    return message;
  };

  const problemCheck = async () => {
    const { request, kind } = checkFor;
    setCheckFor(null);
    if (kind === "pickup") {
      report(request, "condition_mismatch", {
        intro:
          "Do not take the item if it does not match the agreement. Tell us what is different. The loan stays open until you sort it out with the lender or an admin.",
      });
    } else {
      report(request, "damaged", {
        intro:
          "Describe what is damaged or missing and add photos. The return is saved with your report, and an admin will contact you both.",
        afterReport: async () => {
          const message = await checkin(request, "return_problem");
          if (!message) await changeStatus(request, "returned");
        },
      });
    }
    return null;
  };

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
  const waitingFor = {
    borrowing: 0, // nothing for the borrower to do while waiting
    lending: tab === "lending" && !loading ? counts.pending : lendingWaiting,
  };
  const currentTab = TABS.find((t) => t.key === tab);

  return (
    <div className="reqp-page">
      <AppHeader showSearch={false} />

      <main className="reqp-main">
        <header className="reqp-head">
          <h1>My requests</h1>
          <p>Everything you borrow and lend.</p>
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
              {waitingFor[t.key] > 0 && (
                <em className="reqp-badge" aria-label={`${waitingFor[t.key]} need your reply`}>
                  {waitingFor[t.key]}
                </em>
              )}
            </button>
          ))}
        </div>

        {tab === "borrowing" && waitingFor.lending > 0 && (
          <button type="button" className="reqp-alert" onClick={() => changeTab("lending")}>
            <span aria-hidden="true">!</span>
            {waitingFor.lending === 1
              ? "Someone wants to borrow your item."
              : `${waitingFor.lending} requests need your reply.`}
            <strong>Reply</strong>
          </button>
        )}

        <HowItWorks mode={tab} />

        {requests.length > 3 && (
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
          <SkeletonRows count={3} square lines={3} />
        )}

        {error && (
          <p className="reqp-state reqp-state--error" role="alert">
            {error}
          </p>
        )}

        {!loading && !error && requests.length === 0 && (
          <div className="reqp-state">
            <span className="reqp-state-icon" aria-hidden="true">
              <Icon name={tab === "borrowing" ? "search" : "box"} size={26} />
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
          <Reveal className="reqp-list" step={5} auto={false} resetKey={`${tab}-${filter}`} noun="more">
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
                onOpenChat={openChat}
                receipt={receipts[request.id]}
                stepsKnown={Boolean(stepsKnown[request.id])}
                stepsFailed={stepsFailed}
                agreementSent={Boolean(sentAgreements[request.id])}
                onOpenReceipt={setReceiptFor}
                checkin={checkins[request.id]}
                onCheckin={checkin}
                onRemind={remind}
                onOpenCheck={openCheck}
                onReport={report}
              />
            ))}
          </Reveal>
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
          startAgreement={startAgreement}
          onAgreementChanged={loadSteps}
        />
      )}

      {checkFor && (
        <ConditionCheckModal
          agreement={receipts[checkFor.request.id]}
          title={checkFor.kind === "pickup" ? "Check the item before you take it" : "Check the returned item"}
          intro={
            checkFor.kind === "pickup"
              ? "Look at the item in person and compare it with what the lender wrote and photographed. Confirm only if it matches."
              : "Compare the item with how it was when you lent it. Confirm only if it came back the same."
          }
          confirmLabel={checkFor.kind === "pickup" ? "It matches. I received it" : "Same condition. Confirm return"}
          problemLabel={checkFor.kind === "pickup" ? "It does not match" : "It is damaged or something is missing"}
          onConfirm={confirmCheck}
          onProblem={problemCheck}
          onClose={() => setCheckFor(null)}
        />
      )}

      {reportFor && (
        <LoanReportModal
          request={reportFor.request}
          role={tab === "lending" ? "lender" : "borrower"}
          defaultReason={reportFor.reason}
          intro={reportFor.intro}
          canSayNotReceived={reportFor.canSayNotReceived}
          onClose={() => setReportFor(null)}
          onDone={async () => {
            const after = reportFor.afterReport;
            setReportFor(null);
            if (after) await after();
            loadSteps();
            refreshPickups();
            setNotice("Report sent. An admin will review it and contact you.");
          }}
        />
      )}

      {receiptFor && (
        <ReceiptModal
          checkin={checkins[receiptFor.request_id]}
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
