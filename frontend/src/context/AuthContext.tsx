import { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import type { AuthContextValue, User } from '../types';
import { getMe, loginRequest, registerRequest, logoutRequest } from '../api';

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();

    const fetchUser = async () => {
      try {
        const data = await getMe({ signal: controller.signal });
        setUser(data as User);
      } catch (error) {
        const err = error as { name?: string };
        if (err.name !== 'CanceledError' && err.name !== 'AbortError') {
          console.error('Not authenticated');
        }
      }
      setLoading(false);
    };

    void fetchUser();

    return () => {
      controller.abort();
    };
  }, []);

  const login = async (email: string, password: string) => {
    const data = await loginRequest(email, password);
    setUser(data as User);
  };

  const register = async (name: string, email: string, password: string) => {
    const data = await registerRequest(name, email, password);
    setUser(data as User);
  };

  const logout = async () => {
    try {
      await logoutRequest();
    } catch (err) {
      console.error(err);
    }
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, register, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
};

export { AuthContext };
