import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AuthProgress, { SIGNUP_LABELS } from "../components/signup/SignupProgress.jsx";
import StepRoleSelect from "../components/signup/StepRoleSelect.jsx";
import StepAuth from "../components/signup/StepAuth.jsx";
import StepProfile from "../components/signup/StepProfile.jsx";
import { STEPS } from "../auth/authFlowConstants.js";
import { useAccountRoles } from "../auth/AccountRoleContext.jsx";
import { useSignupFlow } from "../auth/useSignupFlow.js";
import { getActiveRoleTypes } from "../auth/roleModel.js";
import { buildSignupPayload } from "../utils/accountMapper.js";
import { ApiError } from "../api/client.js";
import "./SignupPage.css";

export default function SignupPage() {
  const navigate = useNavigate();
  const { signup, account: sessionAccount } = useAccountRoles();
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const {
    step,
    roleType,
    auth,
    profile,
    errors,
    selectRole,
    handleAuthSuccess,
    handleProfileChange,
    handleLicenseVerified,
    handleSubmit,
    goBack,
  } = useSignupFlow();

  const onSubmit = async (event) => {
    const completedAccount = handleSubmit(event);
    if (!completedAccount || !auth || !roleType) return;

    setFormError("");
    setSubmitting(true);

    try {
      await signup(buildSignupPayload({ auth, profile, roleType }));
      navigate("/community");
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
            <h1 className="signup-page__title gradient-text">회원가입</h1>
          </div>
          <Link to="/login" className="signup-page__login-link">
            로그인
          </Link>
        </header>

        <AuthProgress
          step={step}
          labels={SIGNUP_LABELS}
          ariaLabel="회원가입 진행 단계"
        />

        {formError && (
          <p className="signup__error signup__error--center">{formError}</p>
        )}

        <div className="signup-page__bento" key={step}>
          {step === STEPS.ROLE && (
            <StepRoleSelect
              onSelect={selectRole}
              ownedRoleTypes={getActiveRoleTypes(sessionAccount)}
            />
          )}

          {step === STEPS.AUTH && roleType && (
            <StepAuth
              roleType={roleType}
              onSuccess={handleAuthSuccess}
              onBack={goBack}
            />
          )}

          {step === STEPS.PROFILE && roleType && auth?.verified && (
            <StepProfile
              roleType={roleType}
              auth={auth}
              form={profile}
              errors={errors}
              onChange={handleProfileChange}
              onLicenseVerified={handleLicenseVerified}
              onSubmit={onSubmit}
              onBack={goBack}
              submitting={submitting}
            />
          )}
        </div>
      </div>
    </div>
  );
}
