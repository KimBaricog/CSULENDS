// Text of the Privacy Policy, Terms and Conditions and Cookie Policy.
// Each section's body is a list of blocks:
//   "text"                      a paragraph
//   { list: ["...", ...] }      a bulleted list
//   { table: { head, rows } }   a table
//   { houseRules: true }        the house rules from lib/policies.js
// When you change a document, update its `updated` date.

import { CONTACT_EMAIL } from "./policies";

export const LEGAL_UPDATED = "December 29, 2026";

const contactLine = `Email ${CONTACT_EMAIL}. We aim to reply within 15 days.`;

export const PRIVACY = {
  path: "/privacy",
  title: "Privacy Policy",
  updated: LEGAL_UPDATED,
  intro:
    "This policy explains what information CSULends collects, why, who can see it, and the choices you have. We follow the Data Privacy Act of 2012 (Republic Act No. 10173) of the Philippines.",
  sections: [
    {
      id: "who-we-are",
      title: "Who we are",
      body: [
        "CSULends (\"we\", \"us\") is an app that helps students of Caraga State University lend and borrow items with each other. We decide how the information in the app is used, and we are responsible for protecting it.",
        `For any privacy question or request: ${contactLine}`,
      ],
    },
    {
      id: "what-we-collect",
      title: "What we collect",
      body: [
        "We collect what the app needs to work and, only if you agree, a few usage counts:",
        {
          list: [
            "Account details: your name, email address and program. If you sign in with Google, we receive your name, email address and Google profile picture from Google. We never see your Google password.",
            "Profile details: your profile photo or avatar, and the short bio you choose to add.",
            "Verification: the photo of your school ID and your class schedule or registration form that you upload to prove you are a CSU student.",
            "Listings: item names, descriptions, photos, categories, condition, fees, pickup spots and loan limits.",
            "Borrowing activity: requests, dates, fees, agreements (receipts), item condition notes and photos, when you confirmed the condition, pickup and return, problem reports about a loan, and the ratings and reviews you give and receive.",
            "Chats: messages and photos you send in a loan chat, and any message you report.",
            "Notifications: the notifications we send you. If you turn on push notifications, we also store a technical address for your device so we can deliver them.",
            "Technical information: when you were last active (so admins can see who is online), and error reports that include the page you were on and your browser type. Our hosting providers also keep standard server logs, such as IP addresses.",
            "Usage counts, only if you said yes: page visits (the page, the site you came from, your country, and your type of device and browser), and searches that found nothing. We save these without your name or account.",
          ],
        },
      ],
    },
    {
      id: "why",
      title: "Why we use it",
      body: [
        {
          list: [
            "To run the app: create your account, show listings, send and track requests, open chats, and send notifications. We need this to provide the service you signed up for.",
            "To keep the community safe: verify that users are CSU students, review listings, handle reports, and act on rule-breaking. This is our legitimate interest in a safe and trustworthy app.",
            "To fix problems: error reports help us find and fix bugs.",
            "To improve the app: if you agree, usage counts show us which pages students use and which items they look for but cannot find. We also add up records the app already keeps, such as how many students finished a loan.",
            "Push notifications are sent only if you turn them on. You can turn them off at any time in Settings.",
          ],
        },
        "We do not sell your information, use it for advertising, or build marketing profiles.",
      ],
    },
    {
      id: "who-can-see",
      title: "Who can see your information",
      body: [
        {
          list: [
            "Other students can see your name, program, profile photo, bio, verified badge, ratings and reviews, and your approved listings. They can also see the dates your items are borrowed, but not who borrowed them.",
            "The other student in a loan can see the request, its dates and fee, your messages in that chat, the agreement receipt with its condition photos, and the pickup and return check-ins.",
            "Other students cannot see your email address or your verification photos.",
            "Admins can see what they need to run the app, including verification photos while they are being reviewed, messages that someone reported, and the details of a loan that someone reported.",
          ],
        },
      ],
    },
    {
      id: "providers",
      title: "Services we use",
      body: [
        "We use a few trusted companies to run the app. They handle your information only to provide their service to us:",
        {
          list: [
            "Supabase: our database, login system and file storage.",
            "Vercel: hosts the website and, only if you agree, counts page visits (Vercel Web Analytics).",
            "Google: only if you choose \"Continue with Google\" to sign in. The Google button image is also loaded from Google's servers.",
            "Your browser's push service (for example Google, Apple or Mozilla): only if you turn on push notifications.",
          ],
        },
        "These services may store information on servers outside the Philippines. We choose providers that protect data with industry-standard security.",
      ],
    },
    {
      id: "how-long",
      title: "How long we keep it",
      body: [
        {
          list: [
            "Chats and chat photos are deleted 24 hours after the item is marked as returned.",
            "Verification photos are deleted after an admin approves or rejects your request. We keep only the decision.",
            "When you delete a listing, it is hidden from everyone. We keep a record of it so past requests, receipts and ratings still make sense.",
            "Searches that found nothing are deleted after 90 days. They are saved as a word and a count, so we cannot tell who searched. Page visit counts are kept by Vercel for as long as our plan allows.",
            "Error reports are kept only as long as we need them to fix problems.",
            "Your account information is kept while your account is active. You can delete your account at any time in Settings, under Delete account.",
            "When you delete your account, we remove your profile details, photos, listings, notifications and verification records, and sign you out everywhere. Past loans, receipts and ratings stay for the other students, shown as \"Deleted user\", so their history stays accurate.",
          ],
        },
      ],
    },
    {
      id: "rights",
      title: "Your rights",
      body: [
        "Under the Data Privacy Act, you have the right to:",
        {
          list: [
            "be informed about how your information is used (this policy);",
            "access the information we hold about you and get a copy of it (Settings, Download your data);",
            "correct information that is wrong or out of date (you can edit most of it yourself in Profile);",
            "object to how we use your information, or withdraw your consent (for usage counts: Settings, Count my visits);",
            "have your information deleted or blocked, including deleting your account (Settings, Delete account);",
            "get your information in a format you can take elsewhere;",
            "claim damages, and file a complaint with the National Privacy Commission (privacy.gov.ph).",
          ],
        },
        `To use any of these rights, ${contactLine.charAt(0).toLowerCase()}${contactLine.slice(1)} We may ask you to confirm it is really you.`,
      ],
    },
    {
      id: "security",
      title: "How we protect it",
      body: [
        "All connections to CSULends are encrypted (HTTPS). Database rules make sure each student can only read and change what they are allowed to. Verification photos are kept in private storage that only admins can open. No system is perfectly secure, so if we learn of a breach that affects you, we will tell you and the National Privacy Commission as the law requires.",
      ],
    },
    {
      id: "changes",
      title: "Changes to this policy",
      body: [
        "If we change this policy, we will update the date at the top. If a change is significant, we will also tell you in the app.",
      ],
    },
  ],
};

export const TERMS = {
  path: "/terms",
  title: "Terms and Conditions",
  updated: LEGAL_UPDATED,
  intro:
    "These terms are the agreement between you and CSULends when you use the app. Please read them. By creating an account or using CSULends, you agree to them.",
  sections: [
    {
      id: "about",
      title: "What CSULends is",
      body: [
        "CSULends helps students of Caraga State University find, lend and borrow items from each other. We provide the app only. We are not a party to any loan, we do not own the items, and we do not process payments.",
      ],
    },
    {
      id: "account",
      title: "Your account",
      body: [
        {
          list: [
            "You must be a student of Caraga State University to create an account.",
            "Give true and current information, and keep only one account.",
            "Keep your login private. You are responsible for what happens on your account.",
            "Only verified students can lend or borrow. We may refuse or remove verification if information is false.",
          ],
        },
      ],
    },
    {
      id: "content",
      title: "Your listings and content",
      body: [
        "You own the photos, descriptions, messages and reviews you post. By posting them, you allow CSULends to store them and show them to other users inside the app, only as needed to run the service.",
        "You are responsible for what you post. It must be accurate and legal, and it must not break the house rules below. Admins may review, reject or remove content that does.",
      ],
    },
    {
      id: "loans",
      title: "Loans between students",
      body: [
        {
          list: [
            "Each loan is an agreement between the lender and the borrower. The agreement receipt in the app records what you both accepted.",
            "Lenders are responsible for describing their items honestly. Borrowers are responsible for the item while they have it, including loss or damage, and for returning it on time.",
            "Fees, if any, are paid in cash at pickup, directly between students.",
            "Disagreements are between the students involved. We may look at reports and act under these terms, but we are not required to settle disputes or pay for any loss.",
          ],
        },
      ],
    },
    {
      id: "house-rules",
      title: "House rules",
      body: [
        "These rules are part of these terms. You can also read them in Settings.",
        { houseRules: true },
      ],
    },
    {
      id: "not-allowed",
      title: "Using the app fairly",
      body: [
        "You must not:",
        {
          list: [
            "try to get around the app's security or access rules, or access other people's accounts or data;",
            "copy or collect other users' information, for example with bots or scripts;",
            "use the app for any business, advertising or purpose other than lending between students;",
            "interfere with the app or overload it.",
          ],
        },
      ],
    },
    {
      id: "ending",
      title: "Suspension and closing your account",
      body: [
        "We may warn you, remove content, remove your verification, or suspend or close your account if you break these terms or put other users at risk.",
        "You can stop using CSULends at any time, and delete your account in Settings, under Delete account. Active loans must be finished first, so no one is left without their item.",
      ],
    },
    {
      id: "disclaimer",
      title: "Disclaimer and limits of responsibility",
      body: [
        "CSULends is provided \"as is\". We do our best to keep it working, but it may sometimes be unavailable or change. We do not guarantee the condition, safety or legality of any item, or the behavior of any user.",
        "As far as the law allows, CSULends is not responsible for loss, damage, injury or disputes that come from loans or meetups between students. Nothing in these terms limits rights you have under Philippine law that cannot be limited.",
      ],
    },
    {
      id: "changes",
      title: "Changes and governing law",
      body: [
        "We may update these terms. We will change the date at the top, and tell you in the app if a change is significant. Using CSULends after a change means you accept the new terms.",
        "These terms are governed by the laws of the Republic of the Philippines.",
        `Questions? ${contactLine}`,
      ],
    },
  ],
};

export const COOKIES = {
  path: "/cookies",
  title: "Cookie Policy",
  updated: "January 2, 2027",
  intro:
    "This policy explains what CSULends stores in your browser. In short: we only store what the app needs to work and open quickly, plus the choices you make, such as your theme. If you agree, we also count visits, without cookies. We do not use advertising or tracking cookies.",
  sections: [
    {
      id: "what",
      title: "Cookies and browser storage",
      body: [
        "Cookies and \"local storage\" are small pieces of information a website saves in your browser. CSULends does not set cookies of its own. It uses your browser's local storage instead, which works in a similar way, so this policy covers both.",
      ],
    },
    {
      id: "list",
      title: "What we store",
      body: [
        {
          table: {
            head: ["Name", "What it does", "Type", "How long"],
            rows: [
              [
                "sb-…-auth-token",
                "Keeps you logged in.",
                "Strictly necessary",
                "Until you log out or the session ends",
              ],
              [
                "csulends-saved-pages",
                "Keeps a copy of the pages you last saw, such as listings, your requests, notifications and profile, so they show right away next time. Chats are not saved here.",
                "Functional (opens faster)",
                "Until you log out. Not used after 7 days without a visit",
              ],
              [
                "csulends-cleanup-at",
                "Remembers when old chats were last cleaned up, so it happens at most once an hour.",
                "Strictly necessary",
                "Stays until you clear your browser data",
              ],
              [
                "csulends-theme",
                "Remembers your Light or Dark theme choice. Only saved if you pick one.",
                "Preference (you ask for it)",
                "Until you choose System again or clear your browser data",
              ],
              [
                "csulends-usage-counts",
                "Remembers if you said yes or no to counting your visits, so we do not ask again.",
                "Strictly necessary",
                "Stays until you clear your browser data",
              ],
              [
                "csulends-howto-closed",
                "Remembers that you closed the \"How it works\" steps.",
                "Preference (you ask for it)",
                "Until you open them again or clear your browser data",
              ],
              [
                "csulends-install-tip",
                "Remembers that you closed the tip about adding CSULends to your home screen.",
                "Preference (you ask for it)",
                "Until you close the tab, or until you clear your browser data if you chose \"Don't show this again\"",
              ],
              [
                "csulends-reloaded-at",
                "Stops the page from reloading again and again after an update.",
                "Strictly necessary",
                "Until you close the tab",
              ],
              [
                "Service worker and push subscription",
                "Delivers push notifications. Only set up if you turn notifications on.",
                "Preference (you ask for it)",
                "Until you turn notifications off",
              ],
            ],
          },
        },
      ],
    },
    {
      id: "third-party",
      title: "Other websites",
      body: [
        "When you choose \"Continue with Google\", you go to Google's sign-in page. Google may use its own cookies there under Google's privacy policy. CSULends has no ads and no social media trackers.",
      ],
    },
    {
      id: "usage",
      title: "Counting visits, only if you agree",
      body: [
        "The first time you open CSULends, we ask if we can count your visit. Until you say yes, nothing is counted. The app works the same if you say no.",
        "If you say yes, we count:",
        {
          list: [
            "Page visits, with Vercel Web Analytics: the page you opened, the site you came from, your country, and your type of device and browser. It does not use cookies. We remove anything in the page address that points to a student, a loan or a login.",
            "Searches that found nothing: only the words and how many times they were searched, never who searched. We skip searches that look like an email address or a phone or student number, and delete them after 90 days.",
          ],
        },
        "You can change your answer at any time in Settings, under Count my visits. Your answer is saved on this device, so we ask again on a new one. Everything else we store is needed for the app to work or open quickly, or saved because you asked for it.",
      ],
    },
    {
      id: "control",
      title: "How to remove it",
      body: [
        "You can clear this information at any time in your browser settings, by clearing site data for CSULends. This will log you out and reset your theme to System. You can turn off push notifications in Settings.",
        `Questions? ${contactLine}`,
      ],
    },
  ],
};

export const LEGAL_DOCS = [TERMS, PRIVACY, COOKIES];
