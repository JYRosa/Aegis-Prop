import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAccountRoles } from "../auth/AccountRoleContext.jsx";
import { ROLE_CARDS, ROLE_STATUS } from "../auth/roleTypes.js";
import { frontRoleToApi } from "../utils/accountMapper.js";
import { ApiError } from "../api/client.js";
import "./SignupPage.css";

export default function AddRolePage() {
  const navigate = useNavigate();
  const { isAuthenticated, roles, addRolesViaApi } = useAccountRoles();

  const ownedTypes = roles
    .filter((r) => r.status === ROLE_STATUS.ACTIVE)
    .map((r) => r.type);

  const available = ROLE_CARDS.filter((card) => !ownedTypes.includes(card.value));

  const [selected, setSelected] = useState([]);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!isAuthenticated) {
    return (
      <div className="signup-page">
        <div className="signup-page__inner">
          <h1 className="signup-page__title">역할 추가</h1>
          <p className="signup__step-desc">로그인 후 이용할 수 있습니다.</p>
          <Link to="/login" className="signup-page__login-link">
            로그인하기
          </Link>
        </div>
      </div>
    );
  }

  if (available.length === 0) {
    return (
      <div className="signup-page">
        <div className="signup-page__inner">
          <h1 className="signup-page__title">역할 추가</h1>
          <p className="signup__step-desc">이미 모든 역할을 보유하고 있습니다.</p>
          <Link to="/community" className="signup-page__login-link">
            커뮤니티로 돌아가기
          </Link>
        </div>
      </div>
    );
  }

  const toggle = (value) => {
    setSelected((prev) =>
      prev.includes(value) ? prev.filter((r) => r !== value) : [...prev, value],
    );
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (!selected.length) {
      setError("추가할 역할을 선택해 주세요.");
      return;
    }

    setSubmitting(true);

    try {
      await addRolesViaApi(selected.map(frontRoleToApi));
      navigate("/community");
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "역할 추가에 실패했습니다.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="signup-page">
      <div className="signup-page__inner">
        <header className="signup-page__header">
          <div>
            <span className="signup-page__eyebrow">Account</span>
            <h1 className="signup-page__title gradient-text">역할 추가</h1>
          </div>
          <Link to="/community" className="signup-page__login-link">
            취소
          </Link>
        </header>

        <p className="signup__step-desc">
          통합 계정에 새 역할을 추가합니다.
        </p>

        <form className="signup__step" onSubmit={handleSubmit}>
          <div className="signup__role-grid">
            {available.map(({ value, title, subtitle, desc, icon }) => (
              <label
                key={value}
                className={`signup__role-card signup__role-card--${icon}${
                  selected.includes(value) ? " signup__role-card--selected" : ""
                }`}
              >
                <input
                  type="checkbox"
                  checked={selected.includes(value)}
                  onChange={() => toggle(value)}
                  hidden
                />
                <span className="signup__role-sub">{subtitle}</span>
                <span className="signup__role-title">{title}</span>
                <span className="signup__role-desc">{desc}</span>
              </label>
            ))}
          </div>

          {error && <p className="signup__error signup__error--center">{error}</p>}

          <button type="submit" className="signup__submit" disabled={submitting}>
            {submitting ? "추가 중…" : "역할 추가"}
          </button>
        </form>
      </div>
    </div>
  );
}
