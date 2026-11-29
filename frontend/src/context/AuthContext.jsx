import React, { createContext, useState, useEffect } from 'react';

export const AuthContext = createContext();

const customFetch = async (url, options = {}) => {
  options.credentials = 'include';
  const response = await fetch(url, options);
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const error = new Error(errorData.message || errorData.error || errorData.details || 'API Error');
    error.response = { status: response.status, data: errorData };
    throw error;
  }
  // Some endpoints like logout might return 200 OK without JSON body
  return response.text().then(text => text ? JSON.parse(text) : {});
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Initialize Auth state from cookie on initial load
  useEffect(() => {
    const controller = new AbortController();

    const fetchUser = async () => {
      try {
        // Verify cookie and fetch user details
        const data = await customFetch('http://localhost:8000/api/auth/me', { signal: controller.signal });
        setUser(data);
      } catch (error) {
        if (error.name !== 'CanceledError' && error.name !== 'AbortError') {
          console.error("Not authenticated");
        }
      }
      setLoading(false);
    };

    fetchUser();

    return () => {
      controller.abort();
    };
  }, []);

  const login = async (email, password) => {
    const data = await customFetch('http://localhost:8000/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    setUser(data);
  };

  const register = async (name, email, password) => {
    const data = await customFetch('http://localhost:8000/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password }),
    });
    setUser(data);
  };

  const logout = async () => {
    try {
      await customFetch('http://localhost:8000/api/auth/logout', { method: 'POST' });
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
