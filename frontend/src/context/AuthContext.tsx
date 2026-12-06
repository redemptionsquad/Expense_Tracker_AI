import { useContext, useState, useEffect, type ReactNode } from 'react';
import {
  getCurrentUser,
  loginUser,
  registerUser,
  logoutUser,
} from '../api';
import { AuthContext } from './auth-context';
import type { AuthContextValue, User } from '../types';

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Initialize auth state from the httpOnly cookie on first load.
  useEffect(() => {
    const controller = new AbortController();

    const fetchUser = async () => {
      try {
        const data = await getCurrentUser({ signal: controller.signal });
        if (controller.signal.aborted) return;
        setUser(data);
      } catch (error) {
        if (controller.signal.aborted) return;
        const err = error as { name?: string };
        if (err.name !== 'CanceledError' && err.name !== 'AbortError') {
          // A 401 here just means there is no active session.
          setUser(null);
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    void fetchUser();

    return () => {
      controller.abort();
    };
  }, []);

  const login = async (email: string, password: string) => {
    const data = await loginUser(email, password);
    setUser(data);
  };

  const register = async (
    name: string,
    email: string,
    password: string,
    acceptPrivacy = false,
  ) => {
    const data = await registerUser(name, email, password, acceptPrivacy);
    setUser(data);
  };

  const logout = async () => {
    try {
      await logoutUser();
    } catch (error) {
      console.error('Logout request failed:', (error as Error).message);
    } finally {
      setUser(null);
    }
  };

  const refreshUser = async () => {
    const data = await getCurrentUser();
    setUser(data);
  };

  const value: AuthContextValue = {
    user,
    login,
    register,
    logout,
    loading,
    refreshUser,
    setUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
};

export { AuthContext };
