import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  getMe,
  getToken,
  login as apiLogin,
  logoutRemote,
  register as apiRegister,
  setToken,
  setUnauthorizedHandler,
} from "./api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [bootError, setBootError] = useState("");

  const clearSession = useCallback(async () => {
    await setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearSession();
    });
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const token = await getToken();
        if (!token) {
          if (alive) setUser(null);
          return;
        }
        const me = await getMe();
        if (alive) setUser(me);
      } catch (err) {
        await setToken(null);
        if (alive) {
          setUser(null);
          if (err?.status === 0) {
            setBootError(err.message);
          }
        }
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      bootError,
      setUser,
      async login(email, password) {
        const data = await apiLogin(email, password);
        if (!data.token) {
          throw new Error("Mobile token missing. Update the backend and try again.");
        }
        await setToken(data.token);
        setUser(data);
        setBootError("");
      },
      async register(name, email, password) {
        const data = await apiRegister(name, email, password, true);
        if (!data.token) {
          throw new Error("Mobile token missing. Update the backend and try again.");
        }
        await setToken(data.token);
        setUser(data);
        setBootError("");
      },
      async logout() {
        await logoutRemote();
        await clearSession();
      },
    }),
    [user, loading, bootError, clearSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
