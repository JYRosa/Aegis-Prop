import { NavLink, useLocation } from "react-router-dom";
import { useAccountRoles } from "../auth/AccountRoleContext.jsx";
import { loginPath } from "../auth/redirect.js";
import {
  CommunityIcon,
  FileSearchIcon,
  HomeIcon,
  LoginIcon,
  LogoutIcon,
  MyPageIcon,
} from "./icons.jsx";
import "./Header.css";

function NavPill({ to, end, label, icon: Icon, onClick, iconOnly = false }) {
  const pillClass = iconOnly ? " header__nav-pill--icon-only" : "";

  const className = ({ isActive } = {}) =>
    `header__nav-pill${pillClass}${isActive ? " header__nav-pill--active" : ""}`;

  const content = (
    <>
      <Icon className="header__nav-pill-icon" aria-hidden="true" />
      {!iconOnly && (
        <span className="header__nav-pill-label">{label}</span>
      )}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        className={`header__nav-pill header__nav-pill--btn${pillClass}`}
        onClick={onClick}
        aria-label={label}
        title={label}
      >
        {content}
      </button>
    );
  }

  return (
    <NavLink
      to={to}
      end={end}
      className={className}
      aria-label={label}
      title={label}
    >
      {content}
    </NavLink>
  );
}

function AuthNavPill() {
  const { pathname, search } = useLocation();
  const isActive = pathname === "/login" || pathname === "/signup";
  const next = `${pathname}${search}`;

  return (
    <NavLink
      to={loginPath(next)}
      className={`header__nav-pill${isActive ? " header__nav-pill--active" : ""}`}
      aria-label="로그인"
      title="로그인 / 회원가입"
    >
      <LoginIcon className="header__nav-pill-icon" aria-hidden="true" />
      <span className="header__nav-pill-label">로그인</span>
    </NavLink>
  );
}

export default function Header() {
  const { isAuthenticated, logout, loading } = useAccountRoles();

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

      <nav className="header__nav" aria-label="주요 메뉴">
        <NavPill to="/" end label="홈" icon={HomeIcon} iconOnly />

        <NavPill
          to="/analyze"
          label="계약서 분석"
          icon={FileSearchIcon}
          iconOnly
        />

        <NavPill
          to="/community"
          label="커뮤니티"
          icon={CommunityIcon}
          iconOnly
        />

        {!loading && isAuthenticated && (
          <NavPill
            to="/account"
            label="마이페이지"
            icon={MyPageIcon}
            iconOnly
          />
        )}

        {!loading &&
          (isAuthenticated ? (
            <NavPill label="로그아웃" icon={LogoutIcon} onClick={logout} />
          ) : (
            <AuthNavPill />
          ))}
      </nav>
    </header>
  );
}
