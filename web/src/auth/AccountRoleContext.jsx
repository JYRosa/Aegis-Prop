import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import * as authApi from "../api/authApi.js";
import * as userApi from "../api/userApi.js";
import { apiUserToAccount } from "../utils/accountMapper.js";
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

const TOKEN_KEY = "aegis_token";

const AccountRoleContext = createContext(null);

/**
 * 통합 계정 + 다중 역할 전역 상태.
 * JWT 토큰과 백엔드 API를 연동합니다.
 */
export function AccountRoleProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [account, setAccount] = useState(() => createAccountState());
  const [loading, setLoading] = useState(Boolean(localStorage.getItem(TOKEN_KEY)));

  const isAuthenticated = Boolean(token && account.userId);
  const activeRole = useMemo(() => getActiveRole(account), [account]);

  const applySession = useCallback((nextToken, user) => {
    setToken(nextToken);
    setAccount(apiUserToAccount(user));
    localStorage.setItem(TOKEN_KEY, nextToken);
  }, []);

  /** 앱 기동 시 토큰으로 세션 복원 */
  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }

    let cancelled = false;

    (async () => {
      try {
        const res = await userApi.getMe(token);
        if (!cancelled) setAccount(apiUserToAccount(res.data));
      } catch {
        if (!cancelled) {
          localStorage.removeItem(TOKEN_KEY);
          setToken(null);
          setAccount(createAccountState());
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [token]);

  const login = useCallback(
    async (credentials) => {
      const res = await authApi.login(credentials);
      applySession(res.data.token, res.data.user);
      return res.data;
    },
    [applySession],
  );

  const signup = useCallback(
    async (payload) => {
      const res = await authApi.signup(payload);
      applySession(res.data.token, res.data.user);
      return res.data;
    },
    [applySession],
  );

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setAccount(createAccountState());
  }, []);

  const switchRole = useCallback((roleId) => {
    setAccount((prev) => switchActiveRole(prev, roleId));
  }, []);

  /** 로컬 UI용 역할 추가 (인증 플로우) */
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

  /** API — 통합 계정에 역할 추가 */
  const addRolesViaApi = useCallback(
    async (apiRoles) => {
      if (!token) throw new Error("로그인이 필요합니다.");

      const res = await userApi.addRoles(token, apiRoles);
      applySession(res.data.token, res.data.user);
      return res.data;
    },
    [token, applySession],
  );

  const updateAccountRole = useCallback((roleId, patch) => {
    setAccount((prev) => updateRole(prev, roleId, patch));
  }, []);

  const activateAccountRole = useCallback((roleId) => {
    setAccount((prev) => activateRole(prev, roleId));
  }, []);

  const value = useMemo(
    () => ({
      token,
      account,
      user: account.userId
        ? {
            id: account.userId,
            email: account.email,
            name: activeRole?.auth?.name,
            roles: account.roles.map((r) => r.type),
          }
        : null,
      roles: account.roles,
      activeRole,
      activeRoleId: account.activeRoleId,
      activeRoleType: activeRole?.type ?? null,
      isAuthenticated,
      loading,
      login,
      signup,
      logout,
      switchRole,
      addRoleToAccount,
      addRolesViaApi,
      updateAccountRole,
      activateAccountRole,
      hasRoleType: (roleType) => hasRoleType(account, roleType),
      getRoleByType: (roleType) => getRoleByType(account, roleType),
    }),
    [
      token,
      account,
      activeRole,
      isAuthenticated,
      loading,
      login,
      signup,
      logout,
      switchRole,
      addRoleToAccount,
      addRolesViaApi,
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
