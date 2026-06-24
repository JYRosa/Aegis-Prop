import { Link } from "react-router-dom";
import { useAccountRoles } from "../auth/AccountRoleContext.jsx";
import { getRoleLabel } from "../auth/roleHelpers.js";
import { ROLES, ROLE_STATUS } from "../auth/roleTypes.js";
import RoleSwitcher from "../components/account/RoleSwitcher.jsx";
import "./MyPage.css";
import "./SignupPage.css";

const ALL_ROLES = [ROLES.CUSTOMER, ROLES.LANDLORD, ROLES.REALTOR];

export default function MyPage() {
  const { isAuthenticated, user, roles, logout, loading } = useAccountRoles();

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
          <Link to="/login" className="signup-page__login-link">
            로그인하기
          </Link>
        </div>
      </div>
    );
  }

  const ownedTypes = roles
    .filter((r) => r.status === ROLE_STATUS.ACTIVE)
    .map((r) => r.type);
  const canAddRole = ALL_ROLES.some((type) => !ownedTypes.includes(type));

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

          <div className="my-page__section">
            <p className="my-page__label">활성 역할</p>
            <RoleSwitcher />
            <ul className="my-page__roles">
              {roles
                .filter((r) => r.status === ROLE_STATUS.ACTIVE)
                .map((role) => (
                  <li key={role.id}>{getRoleLabel(role.type)}</li>
                ))}
            </ul>
          </div>

          {canAddRole && (
            <Link to="/account/roles" className="signup__submit my-page__link">
              역할 추가하기
            </Link>
          )}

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
