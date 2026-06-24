import { MIN_PASSWORD_LENGTH, ROLES } from "../../auth/index.js";

/** Step 3 — 추가 정보 입력 유효성 검사 */
export function validateProfileForm(form, roleType) {
  const errors = {};

  const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

  // 공인중개사: 자격증 번호 + 국토부 DB 진위 확인
  if (roleType === ROLES.REALTOR) {
    if (!form.licenseNumber.trim()) {
      errors.licenseNumber = "공인중개사 자격증 번호를 입력해 주세요.";
    } else if (!form.licenseVerified) {
      errors.licenseNumber = "국토부 DB 진위 확인을 완료해 주세요.";
    }
  }

  return errors;
}
