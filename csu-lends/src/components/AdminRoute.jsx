import { Navigate, Outlet } from "react-router-dom";
import useProfile from "../hooks/useProfile";
import SplashScreen from "./SplashScreen";

export default function AdminRoute() {
  const { profile, loading } = useProfile();

  if (loading) return <SplashScreen />;

  return profile?.is_admin ? <Outlet /> : <Navigate to="/browse" replace />;
}
