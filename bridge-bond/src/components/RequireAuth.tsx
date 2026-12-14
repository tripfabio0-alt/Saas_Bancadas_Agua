import { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";

const AUTH_KEYS = [
  "isAuthenticated",
  "currentUser",
  "currentPass",
  "userRole",
  "userCanEdit",
];

export function clearAuthSession() {
  for (const key of AUTH_KEYS) {
    localStorage.removeItem(key);
  }
  sessionStorage.removeItem("tempAdmin");
}

export function isUserAuthenticated(): boolean {
  const flag = localStorage.getItem("isAuthenticated");
  const user = (localStorage.getItem("currentUser") || "").trim();
  return flag === "true" && user.length > 0;
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const location = useLocation();

  if (!isUserAuthenticated()) {
    const target = `${location.pathname}${location.search || ""}`;
    return <Navigate to="/login" replace state={{ from: target }} />;
  }

  return <>{children}</>;
}
