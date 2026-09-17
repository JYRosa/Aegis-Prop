export const MIN_PASSWORD_LENGTH = 8;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateSignupForm(form) {
  const errors = {};

  if (!form.name?.trim()) {
    errors.name = "이름을 입력해 주세요.";
  }

  if (!form.nickname?.trim()) {
    errors.nickname = "닉네임을 입력해 주세요.";
  } else if (
    form.nickname.trim().length < 2 ||
    form.nickname.trim().length > 20
  ) {
    errors.nickname = "닉네임은 2자 이상 20자 이하여야 합니다.";
  }

  if (!form.email?.trim()) {
    errors.email = "이메일을 입력해 주세요.";
  } else if (!EMAIL_REGEX.test(form.email.trim())) {
    errors.email = "올바른 이메일 형식이 아닙니다.";
  }

  if (!form.password) {
    errors.password = "비밀번호를 입력해 주세요.";
  } else if (form.password.length < MIN_PASSWORD_LENGTH) {
    errors.password = `비밀번호는 최소 ${MIN_PASSWORD_LENGTH}자 이상이어야 합니다.`;
  }

  if (!form.confirmPassword) {
    errors.confirmPassword = "비밀번호 확인을 입력해 주세요.";
  } else if (form.password !== form.confirmPassword) {
    errors.confirmPassword = "비밀번호가 일치하지 않습니다.";
  }

  return errors;
}

export function validateLoginForm(form) {
  const errors = {};

  if (!form.email?.trim()) {
    errors.email = "이메일을 입력해 주세요.";
  } else if (!EMAIL_REGEX.test(form.email.trim())) {
    errors.email = "올바른 이메일 형식이 아닙니다.";
  }

  if (!form.password) {
    errors.password = "비밀번호를 입력해 주세요.";
  }

  return errors;
}
