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

const TOKEN_KEY = "aegis_token";

const AccountRoleContext = createContext(null);

function toUser(payload) {
  if (!payload?.id) return null;
  return {
    id: payload.id,
    email: payload.email ?? "",
    name: payload.name ?? "",
    nickname: payload.nickname ?? "",
  };
}

export function AccountRoleProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(localStorage.getItem(TOKEN_KEY)));

  const isAuthenticated = Boolean(token && user);

  const applySession = useCallback((nextToken, nextUser) => {
    setToken(nextToken);
    setUser(toUser(nextUser));
    localStorage.setItem(TOKEN_KEY, nextToken);
  }, []);

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }

    let cancelled = false;

    (async () => {
      try {
        const res = await userApi.getMe(token);
        if (!cancelled) setUser(toUser(res.data));
      } catch {
        if (!cancelled) clearSession();
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [token, clearSession]);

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

  const updateProfile = useCallback(
    async ({ nickname }) => {
      const res = await userApi.updateMe(token, nickname);
      setUser(toUser(res.data));
      return res.data;
    },
    [token],
  );

  const deleteAccount = useCallback(async () => {
    const res = await userApi.deleteMe(token);
    clearSession();
    return res;
  }, [token, clearSession]);

  const logout = useCallback(() => {
    clearSession();
  }, [clearSession]);

  const value = useMemo(
    () => ({
      token,
      user,
      isAuthenticated,
      loading,
      login,
      signup,
      updateProfile,
      deleteAccount,
      logout,
    }),
    [
      token,
      user,
      isAuthenticated,
      loading,
      login,
      signup,
      updateProfile,
      deleteAccount,
      logout,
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
