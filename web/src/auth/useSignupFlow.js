import { useCallback, useState } from "react";
import { validateProfileForm } from "../components/signup/validateSignup.js";
import { STEPS } from "./authFlowConstants.js";
import {
  activateRole,
  addRole,
  createAccountState,
  getActiveRole,
  updateRole,
} from "./roleModel.js";
import { ROLE_STATUS } from "./roleTypes.js";

/**
 * 회원가입 플로우 — 통합 계정의 roles[] 모델을 사용합니다.
 * 가입 중에는 PENDING 역할 1개를 배열에 담아 진행합니다.
 */
export function useSignupFlow() {
  const [step, setStep] = useState(STEPS.ROLE);
  const [account, setAccount] = useState(() => createAccountState());
  const [errors, setErrors] = useState({});

  const pendingRole = getActiveRole(account);
  const roleType = pendingRole?.type ?? null;

  const selectRole = useCallback((type) => {
    const { account: nextAccount } = addRole(createAccountState(), type, {
      status: ROLE_STATUS.PENDING,
    });
    setAccount(nextAccount);
    setErrors({});
    setStep(STEPS.AUTH);
  }, []);

  const handleAuthSuccess = useCallback(
    (result) => {
      if (!pendingRole) return;

      setAccount((prev) =>
        updateRole(prev, pendingRole.id, {
          auth: {
            verified: true,
            method: result.method,
            name: result.name,
            birthDate: result.birthDate,
          },
        }),
      );
      setStep(STEPS.PROFILE);
    },
    [pendingRole],
  );

  const handleProfileChange = useCallback(
    (event) => {
      if (!pendingRole) return;

      const { name, value } = event.target;
      const nextProfile = { ...pendingRole.profile, [name]: value };

      setAccount((prev) =>
        updateRole(prev, pendingRole.id, { profile: nextProfile }),
      );

      if (errors[name]) {
        setErrors(validateProfileForm(nextProfile, roleType));
      }
    },
    [pendingRole, roleType, errors],
  );

  const handleLicenseVerified = useCallback(
    (verified) => {
      if (!pendingRole) return;

      setAccount((prev) =>
        updateRole(prev, pendingRole.id, {
          profile: { ...pendingRole.profile, licenseVerified: verified },
        }),
      );
    },
    [pendingRole],
  );

  const buildCompletedAccount = useCallback(() => {
    if (!pendingRole) return account;

    return activateRole(account, pendingRole.id);
  }, [account, pendingRole]);

  const handleSubmit = useCallback(
    (event) => {
      event.preventDefault();
      if (!pendingRole) return;

      const profile = pendingRole.profile;
      const nextErrors = validateProfileForm(profile, roleType);
      setErrors(nextErrors);

      if (Object.keys(nextErrors).length > 0) return;

      return buildCompletedAccount();
    },
    [pendingRole, roleType, buildCompletedAccount],
  );

  const goBack = useCallback(() => {
    if (step === STEPS.AUTH) {
      setStep(STEPS.ROLE);
      setAccount(createAccountState());
      setErrors({});
    } else if (step === STEPS.PROFILE) {
      if (!pendingRole) return;

      setAccount((prev) =>
        updateRole(prev, pendingRole.id, {
          auth: { verified: false, method: "", name: "", birthDate: "" },
          profile: {
            password: "",
            confirmPassword: "",
            licenseNumber: "",
            licenseVerified: false,
          },
        }),
      );
      setErrors({});
      setStep(STEPS.AUTH);
    }
  }, [step, pendingRole]);

  return {
    step,
    account,
    pendingRole,
    roleType,
    auth: pendingRole?.auth,
    profile: pendingRole?.profile ?? {},
    errors,
    selectRole,
    handleAuthSuccess,
    handleProfileChange,
    handleLicenseVerified,
    handleSubmit,
    goBack,
    buildCompletedAccount,
  };
}
