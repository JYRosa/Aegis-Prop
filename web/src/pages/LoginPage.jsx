import { useState } from "react";
import { Link } from "react-router-dom";
import "./LoginPage.css";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;

export default function LoginPage() {
  const [form, setForm] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState({ email: "", password: "" });

  const validate = ({ email, password }) => {
    const nextErrors = { email: "", password: "" };

    if (!email) {
      nextErrors.email = "이메일을 입력해 주세요.";
    } else if (!EMAIL_REGEX.test(email)) {
      nextErrors.email = "올바른 이메일 형식이 아닙니다.";
    }

    if (!password) {
      nextErrors.password = "비밀번호를 입력해 주세요.";
    } else if (password.length < MIN_PASSWORD_LENGTH) {
      nextErrors.password = `비밀번호는 최소 ${MIN_PASSWORD_LENGTH}자 이상이어야 합니다.`;
    }

    return nextErrors;
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    const nextForm = { ...form, [name]: value };
    setForm(nextForm);

    if (errors[name]) {
      setErrors(validate(nextForm));
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const nextErrors = validate(form);
    setErrors(nextErrors);

    const hasError = Object.values(nextErrors).some(Boolean);
    if (hasError) return;

    // TODO: 실제 로그인 API 연동
    console.log("로그인 시도:", form);
  };

  return (
    <div className="login">
      <form className="login__card" onSubmit={handleSubmit} noValidate>
        <div className="login__head">
          <span className="login__eyebrow">Aegis Property</span>
          <h1 className="login__title gradient-text">다시 오신 걸 환영합니다</h1>
        </div>

        <div className="login__field">
          <label className="login__label" htmlFor="email">
            이메일
          </label>
          <input
            id="email"
            name="email"
            type="email"
            className={`login__input${errors.email ? " is-error" : ""}`}
            placeholder="you@example.com"
            value={form.email}
            onChange={handleChange}
            aria-invalid={Boolean(errors.email)}
          />
          {errors.email && <span className="login__error">{errors.email}</span>}
        </div>

        <div className="login__field">
          <label className="login__label" htmlFor="password">
            비밀번호
          </label>
          <input
            id="password"
            name="password"
            type="password"
            className={`login__input${errors.password ? " is-error" : ""}`}
            placeholder="8자 이상 입력"
            value={form.password}
            onChange={handleChange}
            aria-invalid={Boolean(errors.password)}
          />
          {errors.password && (
            <span className="login__error">{errors.password}</span>
          )}
        </div>

        <button type="submit" className="login__submit">
          로그인
        </button>

        <p className="login__signup">
          아직 회원이 아니신가요?{" "}
          <Link to="/signup" className="login__signup-link">
            회원가입
          </Link>
        </p>
      </form>
    </div>
  );
}
