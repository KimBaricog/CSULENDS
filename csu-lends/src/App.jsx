import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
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
import ProtectedRoute from "./components/ProtectedRoute";
import AdminRoute from "./components/AdminRoute";
import AppLayout from "./components/AppLayout";
import Chats from "./pages/Chats";
import Settings from "./pages/Settings";
import AppearanceSettings from "./pages/settings/AppearanceSettings";
import NotificationSettings from "./pages/settings/NotificationSettings";
import HouseRules from "./pages/settings/HouseRules";
import NotFound from "./pages/NotFound";
import SplashScreen from "./components/SplashScreen";
import ConsentBox from "./components/ConsentBox";
import InstallTip from "./components/InstallTip";
import RouteEffects from "./components/RouteEffects";
import { COOKIES, PRIVACY, TERMS } from "./lib/legal";

// Pages most visits never open are downloaded only when needed, so the app starts
// faster. The everyday pages above stay in the main file, so switching is instant.
const AdminPanel = lazy(() => import("./pages/AdminPanel"));
const LegalPage = lazy(() => import("./pages/LegalPage"));
const SecuritySettings = lazy(() => import("./pages/settings/SecuritySettings"));
const DeleteAccount = lazy(() => import("./pages/settings/DeleteAccount"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));

const later = (page) => <Suspense fallback={<SplashScreen />}>{page}</Suspense>;

function App() {
  return (
    <BrowserRouter>
      <RouteEffects />
      <Routes>
        <Route path="/settings" element={<Settings />} />
        <Route path="/settings/appearance" element={<AppearanceSettings />} />
        <Route path="/settings/rules" element={<HouseRules />} />
        {/* Public so it can still show "deleted" after signing the student out. */}
        <Route path="/settings/delete-account" element={later(<DeleteAccount />)} />
        <Route element={<ProtectedRoute />}>
          <Route
            path="/settings/notifications"
            element={<NotificationSettings />}
          />
          <Route path="/settings/security" element={later(<SecuritySettings />)} />
        </Route>
        <Route path="/terms" element={later(<LegalPage doc={TERMS} />)} />
        <Route path="/privacy" element={later(<LegalPage doc={PRIVACY} />)} />
        <Route path="/cookies" element={later(<LegalPage doc={COOKIES} />)} />
        <Route path="/" element={<Browse />} />
        <Route path="/landingpage" element={<LandingPage />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/forgot-password" element={later(<ForgotPassword />)} />
        <Route path="/reset-password" element={later(<ResetPassword />)} />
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
              <Route path="/admin" element={later(<AdminPanel />)} />
            </Route>
            <Route path="/chats" element={<Chats />} />
          </Route>
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
      <ConsentBox />
      <InstallTip />
    </BrowserRouter>
  );
}

export default App;
