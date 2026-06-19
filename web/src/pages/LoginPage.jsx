import { useState } from "react";
import { Link } from "react-router-dom";
import styled from "styled-components";

const Wrapper = styled.div`
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 70vh;
`;

const Card = styled.form`
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  width: 100%;
  max-width: 400px;
  padding: 2.5rem 2rem;
  border-radius: 16px;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.08);
`;

const Title = styled.h1`
  margin: 0;
  text-align: center;
  font-size: 1.6rem;
  font-weight: 800;
  color: #111827;
`;

const Field = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
`;

const Label = styled.label`
  font-size: 0.9rem;
  font-weight: 600;
  color: #374151;
`;

const Input = styled.input`
  padding: 0.75rem 0.9rem;
  border-radius: 10px;
  border: 1px solid ${({ $error }) => ($error ? "#dc2626" : "#d1d5db")};
  font-size: 0.95rem;
  outline: none;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;

  &:focus {
    border-color: ${({ $error }) => ($error ? "#dc2626" : "#2563eb")};
    box-shadow: 0 0 0 3px
      ${({ $error }) =>
        $error ? "rgba(220, 38, 38, 0.15)" : "rgba(37, 99, 235, 0.15)"};
  }
`;

const ErrorMessage = styled.span`
  font-size: 0.8rem;
  color: #dc2626;
`;

const SubmitButton = styled.button`
  margin-top: 0.5rem;
  padding: 0.85rem;
  border: none;
  border-radius: 10px;
  background: #2563eb;
  color: #ffffff;
  font-size: 1rem;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.15s ease;

  &:hover {
    background: #1d4ed8;
  }
`;

const SignupRow = styled.p`
  margin: 0;
  text-align: center;
  font-size: 0.9rem;
  color: #6b7280;
`;

const SignupLink = styled(Link)`
  color: #2563eb;
  font-weight: 600;
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }
`;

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
    <Wrapper>
      <Card onSubmit={handleSubmit} noValidate>
        <Title>로그인</Title>

        <Field>
          <Label htmlFor="email">이메일</Label>
          <Input
            id="email"
            name="email"
            type="email"
            placeholder="you@example.com"
            value={form.email}
            onChange={handleChange}
            $error={Boolean(errors.email)}
            aria-invalid={Boolean(errors.email)}
          />
          {errors.email && <ErrorMessage>{errors.email}</ErrorMessage>}
        </Field>

        <Field>
          <Label htmlFor="password">비밀번호</Label>
          <Input
            id="password"
            name="password"
            type="password"
            placeholder="8자 이상 입력"
            value={form.password}
            onChange={handleChange}
            $error={Boolean(errors.password)}
            aria-invalid={Boolean(errors.password)}
          />
          {errors.password && <ErrorMessage>{errors.password}</ErrorMessage>}
        </Field>

        <SubmitButton type="submit">로그인</SubmitButton>

        <SignupRow>
          아직 회원이 아니신가요? <SignupLink to="/signup">회원가입</SignupLink>
        </SignupRow>
      </Card>
    </Wrapper>
  );
}
