import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import useSession from "../hooks/useSession";
import useProfile from "../hooks/useProfile";
import AppHeader from "../components/AppHeader";
import { MAX_FEE } from "../lib/itemOptions";
import "./style/settings.css";
import PushToggle from "../components/PushToggle";

const UPDATED = "December 3, 2026";
const CONTACT_EMAIL = "kimbaricog4@gmail.com"; // change this

const POLICIES = [
  {
    id: "eligibility",
    title: "Who can use CSULends",
    points: [
      "CSULends is for students of Caraga State University.",
      "Anyone can browse items. You need an account to request or lend.",
      "Only verified students can borrow or lend. Verify your account in Profile, under Verification.",
      "Give accurate information. Fake or shared accounts may be removed.",
    ],
  },
  {
    id: "lending",
    title: "Lending rules",
    points: [
      "Every item is checked by an admin before it appears on Browse.",
      "Only lend items that belong to you or that you are allowed to lend.",
      "Use a clear, honest photo and description, and pick the right condition.",
      "You choose the pickup spot and the longest loan. You can accept or decline any request.",
      "Mark the item as returned in Requests once you get it back.",
    ],
  },
  {
    id: "borrowing",
    title: "Borrowing rules",
    points: [
      "Send a request with your pickup and return dates. The owner confirms first.",
      "Return the item on time, in the condition you received it.",
      "You are responsible for the item while you have it, including loss or damage.",
      "Cancel a request as soon as your plans change so others can borrow it.",
    ],
  },
  {
    id: "fees",
    title: "Fees and payment",
    points: [
      `Lenders may charge a small fee per day, up to ₱${MAX_FEE} a day, or lend for free.`,
      "Fees are paid in cash at pickup. CSULends does not process payments.",
      "Never send money online or share bank or e-wallet details in chat.",
      "Report anyone who asks for payment outside of cash at pickup.",
    ],
  },
  {
    id: "prohibited",
    title: "Prohibited items and conduct",
    points: [
      "No weapons, drugs, alcohol, vapes, adult material, or anything illegal or unsafe.",
      "No stolen, counterfeit, or school-restricted items, and no items that are not yours to lend.",
      "No harassment, hate, threats, scams, spam, or impersonation.",
      "Do not post other people's personal information or photos without permission.",
    ],
  },
  {
    id: "chat",
    title: "Chats and messages",
    points: [
      "A chat opens when a lender accepts a request, so you can arrange the pickup.",
      "Chats are temporary. They are deleted 24 hours after the item is returned. Save any photos you need before then.",
      "Your agreement receipt is kept after the chat is deleted.",
      "Send photos only, no videos. Keep messages respectful and about the loan.",
      "You can report a message. Admins may review reported messages.",
    ],
  },
  {
    id: "ratings",
    title: "Ratings and reviews",
    points: [
      "After an item is returned, the borrower and the lender can rate each other.",
      "Be honest and fair. Do not post abusive, false, or personal content in reviews.",
      "Admins may remove reviews that break these rules.",
    ],
  },
  {
    id: "privacy",
    title: "Privacy and your data",
    points: [
      "We collect what the app needs to work: your name, email, program, profile details, listings, requests, messages, ratings, and verification information.",
      "Other students can see your name, program, ratings, verified badge, and your approved listings. They cannot see your email.",
      "Verification information is used only to confirm that you are a CSU student and is visible only to admins.",
      "Chat messages and photos are deleted after the chat closes. We do not sell your data.",
      `To ask about or delete your data, contact ${CONTACT_EMAIL}.`,
    ],
  },
  {
    id: "safety",
    title: "Safety tips",
    points: [
      "Meet at the pickup spot listed on the item, during the day, and in a public place on campus.",
      "Check the item together at pickup and at return.",
      "If something feels wrong, do not go ahead. Report it.",
    ],
  },
  {
    id: "enforcement",
    title: "Reports and enforcement",
    points: [
      "Admins can approve, reject, or remove listings, and review reports.",
      "Breaking these rules can lead to a warning, removal of content, loss of verification, or account suspension.",
      "If you think a decision was a mistake, contact us and we will take another look.",
    ],
  },
  {
    id: "liability",
    title: "Responsibility and disclaimer",
    points: [
      "CSULends only helps students find and arrange loans with each other. We are not a party to any loan.",
      "Lenders and borrowers are responsible for their own items, agreements, and meetups.",
      "We do not guarantee the condition of items or the behavior of users, and we are not liable for loss, damage, or disputes between students.",
      "The app is provided as is and may change or be unavailable at times.",
    ],
  },
  {
    id: "changes",
    title: "Changes to these policies",
    points: [
      "We may update these policies. The date at the top shows the latest update.",
      "Using CSULends after a change means you accept the updated policies.",
    ],
  },
];

export default function Settings() {
  const navigate = useNavigate();
  const { session } = useSession();
  const { profile } = useProfile();
  const user = session?.user;

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/");
  };

  return (
    <div className="settings-page">
      <AppHeader showSearch={false} />

      <main className="settings-main">
        <h1>Settings</h1>
        <p className="settings-sub">
          Your account and the rules that keep CSULends safe and fair.
        </p>
        {user && <PushToggle />}
        {user && (
          <section className="settings-card" aria-labelledby="account-title">
            <h2 id="account-title">Account</h2>
            <dl className="settings-account">
              <div>
                <dt>Name</dt>
                <dd>
                  {profile?.full_name ||
                    user.user_metadata?.full_name ||
                    "Student"}
                </dd>
              </div>
              <div>
                <dt>Email</dt>
                <dd>{user.email}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>
                  {profile?.is_verified ? (
                    <span className="settings-pill settings-pill--ok">
                      Verified
                    </span>
                  ) : (
                    <span className="settings-pill">Not verified</span>
                  )}
                </dd>
              </div>
            </dl>

            <div className="settings-actions">
              <Link
                to="/profile"
                className="settings-btn settings-btn--primary"
              >
                Edit profile
              </Link>
              {profile && !profile.is_verified && (
                <Link
                  to="/profile?tab=verify"
                  className="settings-btn settings-btn--outline"
                >
                  Get verified
                </Link>
              )}
              <button
                type="button"
                className="settings-btn settings-btn--outline"
                onClick={handleLogout}
              >
                Log out
              </button>
            </div>
          </section>
        )}

        <section aria-labelledby="policies-title">
          <div className="settings-policies-head">
            <h2 id="policies-title">Policies</h2>
            <span>Last updated {UPDATED}</span>
          </div>

          <nav className="settings-jump" aria-label="Jump to a policy">
            {POLICIES.map((p) => (
              <a key={p.id} href={`#${p.id}`}>
                {p.title}
              </a>
            ))}
          </nav>

          <div className="settings-list">
            {POLICIES.map((p, index) => (
              <details
                key={p.id}
                id={p.id}
                className="settings-policy"
                open={index === 0}
              >
                <summary>
                  <span>{p.title}</span>
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      d="M6 9l6 6 6-6"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </summary>
                <ul>
                  {p.points.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              </details>
            ))}
          </div>
        </section>

        <p className="settings-contact">
          Questions about these policies? Email{" "}
          <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
        </p>
      </main>
    </div>
  );
}
