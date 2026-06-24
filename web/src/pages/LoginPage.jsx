import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AuthProgress, { LOGIN_LABELS } from "../components/signup/SignupProgress.jsx";
import StepRoleSelect from "../components/signup/StepRoleSelect.jsx";
import StepAuth from "../components/signup/StepAuth.jsx";
import LoginStepCredentials from "../components/login/LoginStepCredentials.jsx";
import { LOGIN_STEPS } from "../auth/authFlowConstants.js";
import { useAccountRoles } from "../auth/AccountRoleContext.jsx";
import { useLoginFlow } from "../auth/useLoginFlow.js";
import { isCustomerRole } from "../auth/roleHelpers.js";
import { getActiveRoleTypes } from "../auth/roleModel.js";
import { ApiError } from "../api/client.js";
import "../pages/SignupPage.css";
import "./LoginPage.css";

export default function LoginPage() {
  const navigate = useNavigate();
  const { login, account: sessionAccount } = useAccountRoles();
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const {
    step,
    roleType,
    auth,
    credentials,
    errors,
    needsCredentials,
    selectRole,
    handleAuthSuccess,
    handleEmailLogin,
    handleCredentialsChange,
    handleCredentialsSubmit,
    goBack,
  } = useLoginFlow();

  const onAuthSuccess = (result) => {
    const completedAccount = handleAuthSuccess(result);
    if (completedAccount) {
      // 고객 간편인증 — 추후 소셜 API 연동 전까지 이메일 로그인 유도
      handleEmailLogin();
    }
  };

  const onCredentialsSubmit = async (event) => {
    event.preventDefault();
    setFormError("");

    const completedAccount = handleCredentialsSubmit(event);
    if (!completedAccount) return;

    setSubmitting(true);

    try {
      await login({
        email: credentials.email.trim(),
        password: credentials.password,
      });
      navigate("/community");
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
          <Link to="/signup" className="signup-page__login-link">
            회원가입
          </Link>
        </header>

        <AuthProgress
          step={step}
          labels={LOGIN_LABELS}
          ariaLabel="로그인 진행 단계"
        />

        {formError && (
          <p className="signup__error signup__error--center">{formError}</p>
        )}

        <div className="signup-page__bento" key={step}>
          {step === LOGIN_STEPS.ROLE && (
            <StepRoleSelect
              mode="login"
              onSelect={selectRole}
              ownedRoleTypes={getActiveRoleTypes(sessionAccount)}
            />
          )}

          {step === LOGIN_STEPS.AUTH && roleType && (
            <StepAuth
              roleType={roleType}
              mode="login"
              onSuccess={onAuthSuccess}
              onBack={goBack}
              onEmailLogin={
                isCustomerRole(roleType) ? handleEmailLogin : undefined
              }
            />
          )}

          {needsCredentials && roleType && (
            <LoginStepCredentials
              roleType={roleType}
              auth={auth}
              form={credentials}
              errors={errors}
              onChange={handleCredentialsChange}
              onSubmit={onCredentialsSubmit}
              onBack={goBack}
              submitting={submitting}
            />
          )}
        </div>
      </div>
    </div>
  );
}
