import { ROLE_CARDS } from "../../auth/roleTypes.js";

/** Step 1 — 역할 선택 카드 (회원가입/로그인 공용) */
export default function StepRoleSelect({
  onSelect,
  mode = "signup",
  ownedRoleTypes = [],
}) {
  const isLogin = mode === "login";
  const ownedSet = new Set(ownedRoleTypes);

  return (
    <div className="signup__step signup__step--role">
      <div className="signup__step-head">
        <h2 className="signup__step-title">
          {isLogin ? "어떤 역할로 로그인하시나요?" : "어떤 역할로 가입하시나요?"}
        </h2>
        <p className="signup__step-desc">
          역할에 따라 인증 방식과 이용 가능한 서비스가 달라집니다.
          {ownedRoleTypes.length > 0 &&
            " 이미 보유한 역할은 추후 계정 설정에서 추가할 수 있습니다."}
        </p>
      </div>

      <div className="signup__role-grid">
        {ROLE_CARDS.map(({ value, title, subtitle, desc, icon }) => {
          const isOwned = ownedSet.has(value);

          return (
            <button
              key={value}
              type="button"
              className={`signup__role-card signup__role-card--${icon}${
                isOwned ? " signup__role-card--owned" : ""
              }`}
              onClick={() => onSelect(value)}
              disabled={isOwned}
              aria-disabled={isOwned}
            >
            <span className="signup__role-icon" aria-hidden="true">
              {icon === "home" && "⌂"}
              {icon === "badge" && "◆"}
              {icon === "key" && "⎔"}
            </span>
            <span className="signup__role-sub">{subtitle}</span>
            <span className="signup__role-title">{title}</span>
            <span className="signup__role-desc">{desc}</span>
            {isOwned && (
              <span className="signup__role-owned">보유 중</span>
            )}
          </button>
          );
        })}
      </div>
    </div>
  );
}
