import { BrowserRouter, Routes, Route, Link } from "react-router-dom";
import "./App.css";
import LandingPage from "./pages/LandingPage";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Browse from "./pages/Browse";
import Lend from "./pages/Lend";
import Requests from "./pages/Requests";
import Profile from "./pages/Profile";
import StudentProfile from "./pages/StudentProfile";
import Notifications from "./pages/Notifications";
import AdminPanel from "./pages/AdminPanel";
import ProtectedRoute from "./components/ProtectedRoute";
import AdminRoute from "./components/AdminRoute";
import AppLayout from "./components/AppLayout";
import Chats from "./pages/Chats";
import Settings from "./pages/Settings";
import AppearanceSettings from "./pages/settings/AppearanceSettings";
import NotificationSettings from "./pages/settings/NotificationSettings";
import SecuritySettings from "./pages/settings/SecuritySettings";
import DeleteAccount from "./pages/settings/DeleteAccount";
import HouseRules from "./pages/settings/HouseRules";
import LegalPage from "./pages/LegalPage";
import { COOKIES, PRIVACY, TERMS } from "./lib/legal";

// Temporary page for routes you have not built yet.
function ComingSoon({ title }) {
  return (
    <div style={{ padding: "80px 24px", textAlign: "center" }}>
      <h1>{title}</h1>
      <p>This page is coming soon.</p>
      <Link to="/">Back to home</Link>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/settings" element={<Settings />} />
        <Route path="/settings/appearance" element={<AppearanceSettings />} />
        <Route path="/settings/rules" element={<HouseRules />} />
        {/* Public so it can still show "deleted" after signing the student out. */}
        <Route path="/settings/delete-account" element={<DeleteAccount />} />
        <Route element={<ProtectedRoute />}>
          <Route
            path="/settings/notifications"
            element={<NotificationSettings />}
          />
          <Route path="/settings/security" element={<SecuritySettings />} />
        </Route>
        <Route path="/terms" element={<LegalPage doc={TERMS} />} />
        <Route path="/privacy" element={<LegalPage doc={PRIVACY} />} />
        <Route path="/cookies" element={<LegalPage doc={COOKIES} />} />
        <Route path="/" element={<Browse />} />
        <Route path="/landingpage" element={<LandingPage />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route
          path="/forgot-password"
          element={<ComingSoon title="Forgot password" />}
        />
        {/* Everything below needs a login. AppLayout adds the bottom bar, notifications, and chat counts. */}
        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route path="/browse" element={<Browse />} />
            <Route path="/lend" element={<Lend />} />
            <Route path="/requests" element={<Requests />} />
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/students/:id" element={<StudentProfile />} />
            <Route element={<AdminRoute />}>
              <Route path="/admin" element={<AdminPanel />} />
            </Route>
            <Route path="/chats" element={<Chats />} />
          </Route>
        </Route>
        <Route path="*" element={<ComingSoon title="Page not found" />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
