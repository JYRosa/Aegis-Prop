import FormField from "../signup/FormField.jsx";
import { getRoleLabel } from "../../auth/roleHelpers.js";

/** Step 3 — 이메일/비밀번호 로그인 */
export default function LoginStepCredentials({
  roleType,
  auth,
  form,
  errors,
  onChange,
  onSubmit,
  onBack,
  submitting = false,
}) {
  const inputClass = (field) =>
    `signup__input${errors[field] ? " is-error" : ""}`;

  const showVerifiedInfo = auth?.verified && auth.name;

  return (
    <form
      className="signup__step signup__step--profile"
      onSubmit={onSubmit}
      noValidate
    >
      <button type="button" className="signup__back" onClick={onBack}>
        ← 이전
      </button>

      <div className="signup__step-head">
        <span className="signup__badge signup__badge--easy">로그인</span>
        <h2 className="signup__step-title">계정 정보를 입력해 주세요</h2>
        <p className="signup__step-desc">
          {getRoleLabel(roleType)} 역할로 통합 계정에 로그인합니다.
        </p>
      </div>

      {showVerifiedInfo && (
        <div className="signup__verified-grid">
          <FormField label="이름" htmlFor="login-name">
            <input
              id="login-name"
              className="signup__input signup__input--readonly"
              value={auth.name}
              readOnly
              tabIndex={-1}
            />
          </FormField>
          <FormField label="생년월일" htmlFor="login-birth">
            <input
              id="login-birth"
              className="signup__input signup__input--readonly"
              value={auth.birthDate}
              readOnly
              tabIndex={-1}
            />
          </FormField>
        </div>
      )}

      <FormField label="이메일" htmlFor="email" error={errors.email}>
        <input
          id="email"
          name="email"
          type="email"
          className={inputClass("email")}
          placeholder="you@example.com"
          value={form.email}
          onChange={onChange}
          autoComplete="email"
          aria-invalid={Boolean(errors.email)}
        />
      </FormField>

      <FormField label="비밀번호" htmlFor="password" error={errors.password}>
        <input
          id="password"
          name="password"
          type="password"
          className={inputClass("password")}
          placeholder="8자 이상 입력"
          value={form.password}
          onChange={onChange}
          autoComplete="current-password"
          aria-invalid={Boolean(errors.password)}
        />
      </FormField>

      <button type="submit" className="signup__submit" disabled={submitting}>
        {submitting ? "로그인 중…" : "로그인"}
      </button>
    </form>
  );
}
