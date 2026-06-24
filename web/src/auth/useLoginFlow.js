import { useCallback, useState } from "react";
import { validateLoginCredentials } from "../components/signup/validateLogin.js";
import {
  INITIAL_AUTH,
  INITIAL_CREDENTIALS,
  LOGIN_STEPS,
} from "./authFlowConstants.js";
import {
  activateRole,
  addRole,
  createAccountState,
  getActiveRole,
  updateRole,
} from "./roleModel.js";
import { isCustomerRole } from "./roleHelpers.js";
import { ROLE_STATUS } from "./roleTypes.js";

/**
 * 로그인 플로우 — 선택한 역할을 roles[]에 담아 인증합니다.
 * 통합 계정 로그인 시 서버가 반환한 전체 roles[]로 교체할 수 있습니다.
 */
export function useLoginFlow() {
  const [step, setStep] = useState(LOGIN_STEPS.ROLE);
  const [account, setAccount] = useState(() => createAccountState());
  const [credentials, setCredentials] = useState(INITIAL_CREDENTIALS);
  const [errors, setErrors] = useState({});

  const pendingRole = getActiveRole(account);
  const roleType = pendingRole?.type ?? null;

  const selectRole = useCallback((type) => {
    const { account: nextAccount } = addRole(createAccountState(), type, {
      status: ROLE_STATUS.PENDING,
    });
    setAccount(nextAccount);
    setCredentials(INITIAL_CREDENTIALS);
    setErrors({});
    setStep(LOGIN_STEPS.AUTH);
  }, []);

  const buildLoginAccount = useCallback(
    (email) => {
      if (!pendingRole) return account;

      const withAuth = updateRole(account, pendingRole.id, {
        status: ROLE_STATUS.ACTIVE,
      });

      return {
        ...withAuth,
        email: email ?? withAuth.email,
        activeRoleId: pendingRole.id,
      };
    },
    [account, pendingRole],
  );

  const handleAuthSuccess = useCallback(
    (result) => {
      if (!pendingRole) return null;

      if (isCustomerRole(roleType)) {
        const withAuth = updateRole(account, pendingRole.id, {
          auth: {
            verified: true,
            method: result.method,
            name: result.name,
            birthDate: result.birthDate,
          },
        });
        return activateRole(
          { ...withAuth, activeRoleId: pendingRole.id },
          pendingRole.id,
        );
      }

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
      setStep(LOGIN_STEPS.CREDENTIALS);
      return null;
    },
    [pendingRole, roleType, account],
  );

  const handleEmailLogin = useCallback(() => {
    if (!pendingRole) return;

    setAccount((prev) =>
      updateRole(prev, pendingRole.id, { auth: { ...INITIAL_AUTH } }),
    );
    setCredentials(INITIAL_CREDENTIALS);
    setErrors({});
    setStep(LOGIN_STEPS.CREDENTIALS);
  }, [pendingRole]);

  const handleCredentialsChange = useCallback(
    (event) => {
      const { name, value } = event.target;
      const next = { ...credentials, [name]: value };
      setCredentials(next);

      if (errors[name]) {
        setErrors(validateLoginCredentials(next));
      }
    },
    [credentials, errors],
  );

  const handleCredentialsSubmit = useCallback(
    (event) => {
      event.preventDefault();
      const nextErrors = validateLoginCredentials(credentials);
      setErrors(nextErrors);

      if (Object.keys(nextErrors).length > 0) return null;

      return buildLoginAccount(credentials.email);
    },
    [credentials, buildLoginAccount],
  );

  const goBack = useCallback(() => {
    if (step === LOGIN_STEPS.AUTH) {
      setStep(LOGIN_STEPS.ROLE);
      setAccount(createAccountState());
      setCredentials(INITIAL_CREDENTIALS);
      setErrors({});
    } else if (step === LOGIN_STEPS.CREDENTIALS) {
      if (!pendingRole) return;

      setAccount((prev) =>
        updateRole(prev, pendingRole.id, { auth: { ...INITIAL_AUTH } }),
      );
      setCredentials(INITIAL_CREDENTIALS);
      setErrors({});
      setStep(LOGIN_STEPS.AUTH);
    }
  }, [step, pendingRole]);

  const needsCredentials =
    step === LOGIN_STEPS.CREDENTIALS &&
    roleType &&
    (!isCustomerRole(roleType) || !pendingRole?.auth?.verified);

  return {
    step,
    account,
    pendingRole,
    roleType,
    auth: pendingRole?.auth,
    credentials,
    errors,
    needsCredentials,
    selectRole,
    handleAuthSuccess,
    handleEmailLogin,
    handleCredentialsChange,
    handleCredentialsSubmit,
    goBack,
    buildLoginAccount,
  };
}
