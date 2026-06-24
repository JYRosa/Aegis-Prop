import { NavLink } from "react-router-dom";
import { useAccountRoles } from "../auth/AccountRoleContext.jsx";
import { getRoleLabel } from "../auth/roleHelpers.js";
import { ROLES, ROLE_STATUS } from "../auth/roleTypes.js";
import RoleSwitcher from "./account/RoleSwitcher.jsx";
import "./Header.css";

const ALL_ROLES = [ROLES.CUSTOMER, ROLES.LANDLORD, ROLES.REALTOR];

export default function Header() {
  const { isAuthenticated, activeRoleType, roles, logout, loading } =
    useAccountRoles();

  const ownedTypes = roles
    .filter((r) => r.status === ROLE_STATUS.ACTIVE)
    .map((r) => r.type);
  const canAddRole = ALL_ROLES.some((type) => !ownedTypes.includes(type));

  return (
    <header className="header">
      <NavLink to="/" className="header__brand" aria-label="Aegis Prop 홈">
        <svg
          className="header__logo"
          viewBox="0 0 100 100"
          role="img"
          aria-hidden="true"
        >
          <path
            d="M50 5 L10 25 L10 55 C10 75 25 90 50 98 C75 90 90 75 90 55 L90 25 Z"
            fill="#1F2937"
          />
          <path
            d="M50 25 L25 45 L25 75 L75 75 L75 45 Z"
            fill="none"
            stroke="#F9FAFB"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <circle cx="50" cy="25" r="5" fill="#F9FAFB" />
          <circle cx="25" cy="45" r="5" fill="#F9FAFB" />
          <circle cx="75" cy="45" r="5" fill="#F9FAFB" />
          <circle cx="50" cy="55" r="7" fill="#F9FAFB" />
          <line x1="25" y1="45" x2="50" y2="55" stroke="#F9FAFB" strokeWidth="2" />
          <line x1="75" y1="45" x2="50" y2="55" stroke="#F9FAFB" strokeWidth="2" />
          <line x1="50" y1="25" x2="50" y2="55" stroke="#F9FAFB" strokeWidth="2" />
        </svg>
        <span className="header__brand-name">Aegis Prop</span>
      </NavLink>
      <nav className="header__nav">
        <NavLink to="/" end className="header__link">
          홈
        </NavLink>
        <NavLink to="/community" className="header__link">
          커뮤니티
        </NavLink>
        {loading ? (
          <span className="header__role">…</span>
        ) : isAuthenticated ? (
          <>
            <span className="header__role" title="현재 활성 역할">
              {getRoleLabel(activeRoleType)}
            </span>
            <RoleSwitcher />
            {canAddRole && (
              <NavLink to="/account/roles" className="header__link">
                역할 추가
              </NavLink>
            )}
            <button
              type="button"
              className="header__link header__logout"
              onClick={logout}
            >
              로그아웃
            </button>
          </>
        ) : (
          <>
            <NavLink to="/login" className="header__link">
              로그인
            </NavLink>
            <NavLink to="/signup" className="header__link">
              회원가입
            </NavLink>
          </>
        )}
      </nav>
    </header>
  );
}
