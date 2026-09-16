import { Link } from "react-router-dom";
import { useAccountRoles } from "../auth/AccountRoleContext.jsx";
import { loginPath } from "../auth/redirect.js";
import "./MyPage.css";
import "./SignupPage.css";

export default function MyPage() {
  const { isAuthenticated, user, logout, loading } = useAccountRoles();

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
      <div className="signup-page">
        <div className="signup-page__inner">
          <h1 className="signup-page__title gradient-text">마이페이지</h1>
          <p className="signup__step-desc">로그인 후 이용할 수 있습니다.</p>
          <Link to={loginPath("/account")} className="signup-page__login-link">
            로그인하기
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="signup-page my-page">
      <div className="signup-page__inner">
        <header className="signup-page__header">
          <div>
            <span className="signup-page__eyebrow">Account</span>
            <h1 className="signup-page__title gradient-text">마이페이지</h1>
          </div>
        </header>

        <div className="signup__step my-page__card">
          <div className="my-page__profile">
            <p className="my-page__name">{user?.name ?? "회원"}</p>
            <p className="my-page__email">{user?.email ?? "-"}</p>
          </div>

          <button
            type="button"
            className="signup__back my-page__logout"
            onClick={logout}
          >
            로그아웃
          </button>
        </div>
      </div>
    </div>
  );
}
