import { Link } from "react-router-dom";
import AuthProgress, { LOGIN_LABELS } from "../components/signup/SignupProgress.jsx";
import StepRoleSelect from "../components/signup/StepRoleSelect.jsx";
import StepAuth from "../components/signup/StepAuth.jsx";
import LoginStepCredentials from "../components/login/LoginStepCredentials.jsx";
import { LOGIN_STEPS } from "../auth/authFlowConstants.js";
import { useAccountRoles } from "../auth/AccountRoleContext.jsx";
import { useLoginFlow } from "../auth/useLoginFlow.js";
import { isCustomerRole } from "../auth/roleHelpers.js";
import { getActiveRoleTypes } from "../auth/roleModel.js";
import "../pages/SignupPage.css";
import "./LoginPage.css";

export default function LoginPage() {
  const { login, account: sessionAccount } = useAccountRoles();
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

  const completeLogin = (completedAccount) => {
    // TODO: 로그인 API — 서버 응답의 roles[]로 통합 계정 상태 교체
    console.log("로그인 완료:", completedAccount);
    login(completedAccount);
  };

  const onAuthSuccess = (result) => {
    const completedAccount = handleAuthSuccess(result);
    if (completedAccount) {
      completeLogin(completedAccount);
    }
  };

  const onCredentialsSubmit = (event) => {
    const completedAccount = handleCredentialsSubmit(event);
    if (completedAccount) {
      completeLogin(completedAccount);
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
            />
          )}
        </div>
      </div>
    </div>
  );
}
