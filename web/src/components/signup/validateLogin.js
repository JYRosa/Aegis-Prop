import { MIN_PASSWORD_LENGTH } from "../../auth/authFlowConstants.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** 로그인 — 이메일/비밀번호 유효성 검사 */
export function validateLoginCredentials({ email, password }) {
  const errors = {};

  if (!email) {
    errors.email = "이메일을 입력해 주세요.";
  } else if (!EMAIL_REGEX.test(email)) {
    errors.email = "올바른 이메일 형식이 아닙니다.";
  }

  if (!password) {
    errors.password = "비밀번호를 입력해 주세요.";
  } else if (password.length < MIN_PASSWORD_LENGTH) {
    errors.password = `비밀번호는 최소 ${MIN_PASSWORD_LENGTH}자 이상이어야 합니다.`;
  }

  return errors;
}
