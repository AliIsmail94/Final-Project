import React, { createContext, useContext, useState } from 'react';
import api, { SESSION_KEY } from '../utils/api';

// Who is signed in. The server returns a token (POST /auth/login); it is kept in
// sessionStorage so a page refresh keeps the admin signed in until the tab is closed.
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [admin, setAdmin] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem(SESSION_KEY));
    } catch {
      return null;
    }
  });

  // Resolves true for a valid administrator, false for wrong details or a driver
  // account. Throws when the server cannot be reached.
  const login = async (email, password) => {
    let data;
    try {
      ({ data } = await api.post('/auth/login', { login: email.trim(), password }));
    } catch (err) {
      if (err.response) return false;
      throw err;
    }
    if (data.user.role !== 'admin') return false;
    const session = { id: data.user.id, username: data.user.email, name: data.user.fullName, token: data.token };
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } catch {
      // Storage blocked (private mode): stay signed in for this page only.
    }
    setAdmin(session);
    return true;
  };

  const logout = () => {
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore
    }
    setAdmin(null);
  };

  return <AuthContext.Provider value={{ admin, login, logout }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
