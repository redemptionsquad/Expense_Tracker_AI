import { useState, useEffect } from 'react';
import {
  getCurrentUser,
  loginUser,
  registerUser,
  logoutUser,
} from '../api';
import { AuthContext } from './auth-context';

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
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
        if (error.name !== 'CanceledError' && error.name !== 'AbortError') {
          // A 401 here just means there is no active session.
          setUser(null);
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    fetchUser();

    return () => {
      controller.abort();
    };
  }, []);

  const login = async (email, password) => {
    const data = await loginUser(email, password);
    setUser(data);
    return data;
  };

  const register = async (name, email, password) => {
    const data = await registerUser(name, email, password);
    setUser(data);
    return data;
  };

  const logout = async () => {
    try {
      await logoutUser();
    } catch (error) {
      console.error('Logout request failed:', error.message);
    } finally {
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, login, register, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
};
