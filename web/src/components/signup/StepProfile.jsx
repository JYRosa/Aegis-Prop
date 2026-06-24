import { useState } from "react";
import FormField from "./FormField.jsx";
import { ROLES } from "../../auth/roleTypes.js";
import { verifyRealtorLicense } from "./signupApi.js";

/** Step 3 — 인증 완료 후 추가 정보 입력 */
export default function StepProfile({
  roleType,
  auth,
  form,
  errors,
  onChange,
  onLicenseVerified,
  onSubmit,
  onBack,
  submitting = false,
}) {
  const [licenseStatus, setLicenseStatus] = useState({ loading: false, message: "" });

  const inputClass = (field) =>
    `signup__input${errors[field] ? " is-error" : ""}`;

  /** 국토부 DB 자격증 진위 확인 Mock */
  const handleLicenseVerify = async () => {
    if (!form.licenseNumber.trim()) {
      setLicenseStatus({ loading: false, message: "자격증 번호를 먼저 입력해 주세요." });
      return;
    }

    setLicenseStatus({ loading: true, message: "" });

    try {
      const result = await verifyRealtorLicense(form.licenseNumber);
      onLicenseVerified(result.success);
      setLicenseStatus({ loading: false, message: result.message });
    } catch {
      setLicenseStatus({
        loading: false,
        message: "확인 중 오류가 발생했습니다.",
      });
    }
  };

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
        <span className="signup__badge signup__badge--done">인증 완료</span>
        <h2 className="signup__step-title">추가 정보를 입력해 주세요</h2>
        <p className="signup__step-desc">
          인증된 정보는 수정할 수 없으며, 비밀번호만 설정하면 가입이 완료됩니다.
        </p>
      </div>

      <div className="signup__profile-grid">
        <FormField id="verifiedName" label="이름 (인증됨)">
          <input
            id="verifiedName"
            type="text"
            className="signup__input signup__input--readonly"
            value={auth.name}
            readOnly
            aria-readonly="true"
          />
        </FormField>

        <FormField id="verifiedBirth" label="생년월일 (인증됨)">
          <input
            id="verifiedBirth"
            type="text"
            className="signup__input signup__input--readonly"
            value={auth.birthDate}
            readOnly
            aria-readonly="true"
          />
        </FormField>

        <FormField id="email" label="이메일" error={errors.email}>
          <input
            id="email"
            name="email"
            type="email"
            className={inputClass("email")}
            placeholder="you@example.com"
            value={form.email ?? ""}
            onChange={onChange}
            autoComplete="email"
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
            onChange={onChange}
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
            placeholder="비밀번호 재입력"
            value={form.confirmPassword}
            onChange={onChange}
          />
        </FormField>
      </div>

      {roleType === ROLES.REALTOR && (
        <div className="signup__extra signup__extra--realtor">
          <FormField
            id="licenseNumber"
            label="공인중개사 자격증 번호"
            error={errors.licenseNumber}
          >
            <div className="signup__inline">
              <input
                id="licenseNumber"
                name="licenseNumber"
                type="text"
                className={`signup__input signup__input--inline${
                  errors.licenseNumber ? " is-error" : ""
                }`}
                placeholder="자격증 번호 입력"
                value={form.licenseNumber}
                onChange={(event) => {
                  onChange(event);
                  onLicenseVerified(false);
                  setLicenseStatus({ loading: false, message: "" });
                }}
              />
              <button
                type="button"
                className="signup__action-btn"
                onClick={handleLicenseVerify}
                disabled={licenseStatus.loading}
              >
                {licenseStatus.loading ? "확인 중…" : "국토부 DB 진위 확인"}
              </button>
            </div>
          </FormField>
          {licenseStatus.message && (
            <p
              className={`signup__status${
                form.licenseVerified ? " signup__status--success" : ""
              }`}
            >
              {licenseStatus.message}
            </p>
          )}
        </div>
      )}

      {roleType === ROLES.LANDLORD && (
        <p className="signup__notice signup__notice--secure">
          추후 전자계약 시 <strong>등기부등본 소유주 정보</strong>와 대조됩니다.
          허위 정보 입력 시 계약 및 매물 등록이 제한될 수 있습니다.
        </p>
      )}

      <button type="submit" className="signup__submit" disabled={submitting}>
        {submitting ? "가입 중…" : "회원가입 완료"}
      </button>
    </form>
  );
}
