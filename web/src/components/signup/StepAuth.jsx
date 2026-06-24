import { useState } from "react";
import { isCustomerRole } from "../../auth/roleHelpers.js";
import {
  mockSimpleAuth,
  mockSocialAuth,
  mockDidAuth,
} from "./signupApi.js";

const SIMPLE_PROVIDERS = [
  { id: "pass", label: "PASS", tone: "pass" },
  { id: "toss", label: "토스", tone: "toss" },
];

const SOCIAL_PROVIDERS = [
  { id: "google", label: "Google", tone: "google" },
  { id: "kakao", label: "카카오", tone: "kakao" },
  { id: "naver", label: "네이버", tone: "naver" },
];

/** Step 2 — 역할별 맞춤 인증 UI (회원가입/로그인 공용) */
export default function StepAuth({
  roleType,
  mode = "signup",
  onSuccess,
  onBack,
  onEmailLogin,
}) {
  const [loading, setLoading] = useState("");
  const [error, setError] = useState("");

  const isCustomer = isCustomerRole(roleType);
  const isLogin = mode === "login";

  const copy = isLogin
    ? {
        easyBadge: "간편 로그인",
        easyTitle: "빠르고 간편하게 로그인하기",
        easyDesc:
          "민간 간편인증 또는 소셜 계정으로 바로 로그인할 수 있습니다.",
        secureTitle: "정부 공인 DID 보안 인증이 필요합니다",
        secureDesc:
          "행정안전부 모바일 신분증(DID)으로 본인을 확인합니다.",
      }
    : {
        easyBadge: "간편 가입",
        easyTitle: "빠르고 간편하게 시작하기",
        easyDesc:
          "민간 간편인증 또는 소셜 계정으로 빠르게 가입할 수 있습니다.",
        secureTitle: "정부 공인 DID 보안 인증이 필요합니다",
        secureDesc:
          "행정안전부 모바일 신분증(DID)으로 본인을 확인합니다.",
      };

  /** 간편인증 / 소셜 / DID Mock 호출 후 Step 3으로 전달 */
  const runAuth = async (type, provider) => {
    setLoading(provider);
    setError("");

    try {
      let result;
      if (type === "simple") result = await mockSimpleAuth(provider);
      else if (type === "social") result = await mockSocialAuth(provider);
      else result = await mockDidAuth();

      if (result.success) onSuccess(result);
      else setError("인증에 실패했습니다. 다시 시도해 주세요.");
    } catch {
      setError("인증 중 오류가 발생했습니다.");
    } finally {
      setLoading("");
    }
  };

  return (
    <div
      className={`signup__step signup__step--auth${
        isCustomer ? " signup__step--auth-simple" : " signup__step--auth-did"
      }`}
    >
      <button type="button" className="signup__back" onClick={onBack}>
        ← 이전
      </button>

      {isCustomer ? (
        <>
          <div className="signup__step-head">
            <span className="signup__badge signup__badge--easy">
              {copy.easyBadge}
            </span>
            <h2 className="signup__step-title">{copy.easyTitle}</h2>
            <p className="signup__step-desc">{copy.easyDesc}</p>
          </div>

          <div className="signup__auth-section">
            <p className="signup__auth-label">민간 간편인증</p>
            <div className="signup__auth-row">
              {SIMPLE_PROVIDERS.map(({ id, label, tone }) => (
                <button
                  key={id}
                  type="button"
                  className={`signup__auth-btn signup__auth-btn--${tone}`}
                  disabled={Boolean(loading)}
                  onClick={() => runAuth("simple", id)}
                >
                  {loading === id ? "인증 중…" : label}
                </button>
              ))}
            </div>
          </div>

          <div className="signup__auth-section">
            <p className="signup__auth-label">소셜 로그인</p>
            <div className="signup__auth-row signup__auth-row--triple">
              {SOCIAL_PROVIDERS.map(({ id, label, tone }) => (
                <button
                  key={id}
                  type="button"
                  className={`signup__auth-btn signup__auth-btn--${tone}`}
                  disabled={Boolean(loading)}
                  onClick={() => runAuth("social", id)}
                >
                  {loading === id ? "…" : label}
                </button>
              ))}
            </div>
          </div>

          {isLogin && onEmailLogin && (
            <button
              type="button"
              className="signup__email-link"
              onClick={onEmailLogin}
            >
              이메일로 로그인하기
            </button>
          )}
        </>
      ) : (
        <>
          <div className="signup__step-head">
            <span className="signup__badge signup__badge--secure">보안 필수</span>
            <h2 className="signup__step-title signup__step-title--did">
              {copy.secureTitle}
            </h2>
            <p className="signup__step-desc">{copy.secureDesc}</p>
          </div>

          <div className="signup__did-panel">
            <div className="signup__did-icon" aria-hidden="true">
              🛡
            </div>
            <button
              type="button"
              className="signup__did-btn"
              disabled={Boolean(loading)}
              onClick={() => runAuth("did", "did")}
            >
              {loading === "did"
                ? "DID 인증 진행 중…"
                : "정부 모바일 신분증(DID)으로 인증"}
            </button>
          </div>

          <p className="signup__tooltip" title="DID 인증 안내">
            부동산 사기 방지를 위해 집주인과 중개사는{" "}
            <strong>국가 공인 DID 인증</strong>이 필수입니다.
          </p>
        </>
      )}

      {error && <p className="signup__error signup__error--center">{error}</p>}
    </div>
  );
}
