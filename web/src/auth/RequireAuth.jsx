import { Navigate, useLocation } from "react-router-dom";
import { useAccountRoles } from "./AccountRoleContext.jsx";
import { loginPath } from "./redirect.js";
import "../pages/SignupPage.css";

export default function RequireAuth({ children }) {
  const { isAuthenticated, loading } = useAccountRoles();
  const location = useLocation();

  if (loading) {
    return (
      <div className="signup-page">
        <div className="signup-page__inner">
          <p className="signup__step-desc">불러오는 중…</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <Navigate
        to={loginPath(`${location.pathname}${location.search}`)}
        replace
      />
    );
  }

  return children;
}
