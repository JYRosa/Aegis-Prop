import { useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import FormField from "../components/signup/FormField.jsx";
import { useAccountRoles } from "../auth/AccountRoleContext.jsx";
import { getSafeNextPath, withNextQuery } from "../auth/redirect.js";
import { validateLoginForm } from "../auth/validateAuth.js";
import { ApiError } from "../api/client.js";
import "./SignupPage.css";
import "./LoginPage.css";

const INITIAL_FORM = {
  email: "",
  password: "",
};

export default function LoginPage() {
  const { login, isAuthenticated, loading } = useAccountRoles();
  const [searchParams] = useSearchParams();
  const nextPath = getSafeNextPath(searchParams.get("next"));
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!loading && isAuthenticated) {
    return <Navigate to={nextPath} replace />;
  }

  const inputClass = (field) =>
    `signup__input${errors[field] ? " is-error" : ""}`;

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = validateLoginForm(form);
    setErrors(nextErrors);
    setFormError("");

    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);

    try {
      await login({
        email: form.email.trim(),
        password: form.password,
      });
    } catch (error) {
      setFormError(
        error instanceof ApiError ? error.message : "로그인에 실패했습니다.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="signup-page login-page">
      <div className="signup-page__inner">
        <header className="signup-page__header">
          <div>
            <span className="signup-page__eyebrow">Aegis Property</span>
            <h1 className="signup-page__title gradient-text">로그인</h1>
          </div>
          <Link to={withNextQuery("/signup", nextPath)} className="signup-page__login-link">
            회원가입
          </Link>
        </header>

        {formError && (
          <p className="signup__error signup__error--center">{formError}</p>
        )}

        <form
          className="signup__step signup__step--profile"
          onSubmit={handleSubmit}
          noValidate
        >
          <div className="signup__step-head">
            <span className="signup__badge signup__badge--easy">이메일 로그인</span>
            <h2 className="signup__step-title">계정으로 로그인하세요</h2>
            <p className="signup__step-desc">
              가입한 이메일과 비밀번호를 입력해 주세요.
            </p>
          </div>

          <FormField id="email" label="이메일" error={errors.email}>
            <input
              id="email"
              name="email"
              type="email"
              className={inputClass("email")}
              placeholder="you@example.com"
              value={form.email}
              onChange={handleChange}
              autoComplete="email"
              aria-invalid={Boolean(errors.email)}
            />
          </FormField>

          <FormField id="password" label="비밀번호" error={errors.password}>
            <input
              id="password"
              name="password"
              type="password"
              className={inputClass("password")}
              placeholder="비밀번호"
              value={form.password}
              onChange={handleChange}
              autoComplete="current-password"
              aria-invalid={Boolean(errors.password)}
            />
          </FormField>

          <button type="submit" className="signup__submit" disabled={submitting}>
            {submitting ? "로그인 중…" : "로그인"}
          </button>
        </form>
      </div>
    </div>
  );
}
