import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import useSession from "../hooks/useSession";
import useProfile from "../hooks/useProfile";
import Avatar from "../components/Avatar";
import VerifiedBadge from "../components/VerifiedBadge";
import {
  SettingsGroup,
  SettingsRow,
  SettingsShell,
} from "../components/settings/SettingsUI";
import { setUsageChoice, useUsageChoice } from "../lib/analytics";
import { getLastPage } from "../lib/lastPage";
import InstallApp from "../components/settings/InstallApp";
import { getThemePref } from "../lib/theme";
import { downloadMyData } from "../lib/account";
import { CONTACT_EMAIL } from "../lib/policies";
import {
  APP_VERSION,
  BUILD_DATE,
  problemReportLink,
  shareApp,
} from "../lib/appInfo";

const THEME_LABELS = { system: "System", light: "Light", dark: "Dark" };

// The Settings home: grouped rows that open the detail pages.
export default function Settings() {
  const navigate = useNavigate();
  const { session } = useSession();
  const { profile } = useProfile();
  const user = session?.user;

  const [downloading, setDownloading] = useState(false);
  const [toast, setToast] = useState("");
  const counting = useUsageChoice() === "yes";

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(""), 3000);
    return () => clearTimeout(timer);
  }, [toast]);

  const name =
    profile?.full_name || user?.user_metadata?.full_name || "Student";

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadMyData(user);
      setToast("Your data was downloaded.");
    } catch {
      setToast("Could not prepare your data. Please try again.");
    }
    setDownloading(false);
  };

  const handleShare = async () => {
    try {
      const result = await shareApp();
      if (result === "copied") setToast("Link copied. Paste it to a classmate.");
    } catch {
      setToast("Could not share the link.");
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/");
  };

  const back = { to: getLastPage() || (user ? "/browse" : "/"), label: "Back" };

  return (
    <SettingsShell title="Settings" back={back}>
      {user ? (
        <SettingsGroup>
          <Link to="/profile" className="st-profile">
            <Avatar url={profile?.avatar_url} name={name} size={56} />
            <div className="st-profile-text">
              <div className="st-profile-name">
                <span>{name}</span>
                {profile?.is_verified && <VerifiedBadge size="sm" />}
              </div>
              <div className="st-profile-sub">
                {[user.email, profile?.program].filter(Boolean).join(" · ")}
              </div>
              <div className="st-profile-sub">Profile, photo and bio</div>
            </div>
            <svg className="st-chevron" viewBox="0 0 24 24" aria-hidden="true">
              <path
                d="M9 6l6 6-6 6"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </Link>
        </SettingsGroup>
      ) : (
        <SettingsGroup footer="Log in to lend, borrow and manage your account.">
          <SettingsRow
            icon="login"
            tone="blue"
            label="Log in or sign up"
            to="/login"
          />
        </SettingsGroup>
      )}

      {user && (
        <SettingsGroup title="Account">
          <SettingsRow
            icon="badge"
            tone="blue"
            label="Verification"
            value={profile?.is_verified ? "Verified" : "Not verified"}
            to={profile?.is_verified ? "/profile" : "/profile?tab=verify"}
          />
          <SettingsRow
            icon="lock"
            tone="gray"
            label="Sign-in and security"
            to="/settings/security"
          />
        </SettingsGroup>
      )}

      <InstallApp />

      <SettingsGroup title="Preferences">
        <SettingsRow
          icon="moon"
          tone="ink"
          label="Appearance"
          value={THEME_LABELS[getThemePref()]}
          to="/settings/appearance"
        />
        {user && (
          <SettingsRow
            icon="bell"
            tone="red"
            label="Notifications"
            to="/settings/notifications"
          />
        )}
        <SettingsRow
          icon="info"
          tone="teal"
          label="Count my visits"
          description="Which pages and searches are used. No names."
          value={counting ? "On" : "Off"}
          onClick={() => setUsageChoice(counting ? "no" : "yes")}
        />
      </SettingsGroup>

      {user && (
        <SettingsGroup
          title="Privacy and data"
          footer="Your download includes your profile, listings, requests, receipts, ratings and notifications."
        >
          <SettingsRow
            icon="download"
            tone="green"
            label="Download your data"
            value={downloading ? "Preparing..." : null}
            onClick={handleDownload}
            disabled={downloading}
          />
          <SettingsRow
            icon="trash"
            tone="red"
            label="Delete account"
            to="/settings/delete-account"
          />
        </SettingsGroup>
      )}

      <SettingsGroup title="Help and support">
        <SettingsRow
          icon="book"
          tone="orange"
          label="House rules and safety"
          to="/settings/rules"
        />
        <SettingsRow
          icon="help"
          tone="teal"
          label="Questions and answers"
          href="/landingpage#faq"
        />
        <SettingsRow
          icon="bug"
          tone="purple"
          label="Report a problem"
          href={problemReportLink()}
        />
        <SettingsRow
          icon="mail"
          tone="blue"
          label="Contact us"
          href={`mailto:${CONTACT_EMAIL}`}
        />
        <SettingsRow
          icon="share"
          tone="green"
          label="Invite classmates"
          onClick={handleShare}
        />
      </SettingsGroup>

      <SettingsGroup title="Legal">
        <SettingsRow
          icon="doc"
          tone="gray"
          label="Terms and Conditions"
          to="/terms"
        />
        <SettingsRow
          icon="shield"
          tone="gray"
          label="Privacy Policy"
          to="/privacy"
        />
        <SettingsRow
          icon="cookie"
          tone="gray"
          label="Cookie Policy"
          to="/cookies"
        />
      </SettingsGroup>

      <SettingsGroup
        title="About"
        footer="CSULends · Students lending to students at Caraga State University."
      >
        <SettingsRow
          icon="info"
          tone="gray"
          label="Version"
          value={`${APP_VERSION} (${BUILD_DATE})`}
        />
      </SettingsGroup>

      {user && (
        <SettingsGroup>
          <SettingsRow label="Log out" danger center onClick={handleLogout} />
        </SettingsGroup>
      )}

      <p
        className={`st-toast ${toast ? "is-on" : ""}`}
        role="status"
        aria-live="polite"
      >
        {toast}
      </p>
    </SettingsShell>
  );
}
