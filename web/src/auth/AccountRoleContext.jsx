import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";
import {
  activateRole,
  addRole,
  createAccountState,
  getActiveRole,
  getRoleByType,
  hasRoleType,
  switchActiveRole,
  updateRole,
} from "./roleModel.js";
import { ROLE_STATUS } from "./roleTypes.js";

const AccountRoleContext = createContext(null);

/**
 * 통합 계정 + 다중 역할 전역 상태.
 * 로그인 후 roles[] 배열과 activeRoleId로 역할 전환을 지원합니다.
 */
export function AccountRoleProvider({ children }) {
  const [account, setAccount] = useState(() => createAccountState());
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  const activeRole = useMemo(() => getActiveRole(account), [account]);

  const login = useCallback((nextAccount) => {
    setAccount(nextAccount);
    setIsAuthenticated(true);
  }, []);

  const logout = useCallback(() => {
    setAccount(createAccountState());
    setIsAuthenticated(false);
  }, []);

  const switchRole = useCallback((roleId) => {
    setAccount((prev) => switchActiveRole(prev, roleId));
  }, []);

  /** 기존 통합 계정에 새 역할 멤버십 추가 (추후 '역할 추가' UI용) */
  const addRoleToAccount = useCallback((roleType, overrides = {}) => {
    let createdRole = null;

    setAccount((prev) => {
      const result = addRole(prev, roleType, {
        status: ROLE_STATUS.PENDING,
        ...overrides,
      });
      createdRole = result.role;
      return result.account;
    });

    return createdRole;
  }, []);

  const updateAccountRole = useCallback((roleId, patch) => {
    setAccount((prev) => updateRole(prev, roleId, patch));
  }, []);

  const activateAccountRole = useCallback((roleId) => {
    setAccount((prev) => activateRole(prev, roleId));
  }, []);

  const value = useMemo(
    () => ({
      account,
      roles: account.roles,
      activeRole,
      activeRoleId: account.activeRoleId,
      activeRoleType: activeRole?.type ?? null,
      isAuthenticated,
      login,
      logout,
      switchRole,
      addRoleToAccount,
      updateAccountRole,
      activateAccountRole,
      hasRoleType: (roleType) => hasRoleType(account, roleType),
      getRoleByType: (roleType) => getRoleByType(account, roleType),
    }),
    [
      account,
      activeRole,
      isAuthenticated,
      login,
      logout,
      switchRole,
      addRoleToAccount,
      updateAccountRole,
      activateAccountRole,
    ],
  );

  return (
    <AccountRoleContext.Provider value={value}>
      {children}
    </AccountRoleContext.Provider>
  );
}

export function useAccountRoles() {
  const context = useContext(AccountRoleContext);

  if (!context) {
    throw new Error("useAccountRoles must be used within AccountRoleProvider");
  }

  return context;
}
