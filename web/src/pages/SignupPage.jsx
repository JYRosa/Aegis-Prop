import { useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import FormField from "../components/signup/FormField.jsx";
import { useAccountRoles } from "../auth/AccountRoleContext.jsx";
import { getSafeNextPath, loginPath } from "../auth/redirect.js";
import { validateSignupForm } from "../auth/validateAuth.js";
import { ApiError } from "../api/client.js";
import "./SignupPage.css";

const INITIAL_FORM = {
  name: "",
  nickname: "",
  email: "",
  password: "",
  confirmPassword: "",
};

export default function SignupPage() {
  const { signup, isAuthenticated, loading } = useAccountRoles();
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
    const nextErrors = validateSignupForm(form);
    setErrors(nextErrors);
    setFormError("");

    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);

    try {
      await signup({
        name: form.name.trim(),
        nickname: form.nickname.trim(),
        email: form.email.trim(),
        password: form.password,
      });
    } catch (error) {
      setFormError(
        error instanceof ApiError ? error.message : "회원가입에 실패했습니다.",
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
            <span className="signup-page__eyebrow">Aegis Property</span>
            <h1 className="signup-page__title">회원가입</h1>
          </div>
          <Link to={loginPath(nextPath)} className="signup-page__login-link">
            로그인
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
            <span className="signup__badge signup__badge--easy">이메일 가입</span>
            <h2 className="signup__step-title">계정 정보를 입력해 주세요</h2>
            <p className="signup__step-desc">
              이메일과 비밀번호로 가입하면 계약서 분석을 바로 이용할 수 있습니다.
            </p>
          </div>

          <FormField id="name" label="이름" error={errors.name}>
            <input
              id="name"
              name="name"
              type="text"
              className={inputClass("name")}
              placeholder="이름"
              value={form.name}
              onChange={handleChange}
              autoComplete="name"
              aria-invalid={Boolean(errors.name)}
            />
          </FormField>

          <FormField id="nickname" label="닉네임" error={errors.nickname}>
            <input
              id="nickname"
              name="nickname"
              type="text"
              className={inputClass("nickname")}
              placeholder="커뮤니티에 표시될 닉네임"
              value={form.nickname}
              onChange={handleChange}
              autoComplete="nickname"
              aria-invalid={Boolean(errors.nickname)}
            />
          </FormField>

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
              placeholder="8자 이상 입력"
              value={form.password}
              onChange={handleChange}
              autoComplete="new-password"
              aria-invalid={Boolean(errors.password)}
            />
          </FormField>

          <FormField
            id="confirmPassword"
            label="비밀번호 확인"
            error={errors.confirmPassword}
          >
            <input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              className={inputClass("confirmPassword")}
              placeholder="비밀번호를 한 번 더 입력"
              value={form.confirmPassword}
              onChange={handleChange}
              autoComplete="new-password"
              aria-invalid={Boolean(errors.confirmPassword)}
            />
          </FormField>

          <button type="submit" className="signup__submit" disabled={submitting}>
            {submitting ? "가입 중…" : "회원가입"}
          </button>
        </form>
      </div>
    </div>
  );
}
