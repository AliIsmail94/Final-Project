import React, { createContext, useContext, useState } from 'react';
import { admins } from '../data/DummyData';
import { request } from '../utils/api';

// Who is signed in. Kept in sessionStorage so a page refresh keeps the admin
// signed in until the tab is closed. Later the server will return a JWT here.
const AuthContext = createContext(null);
const KEY = 'parkvision_admin';

export function AuthProvider({ children }) {
  const [admin, setAdmin] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem(KEY));
    } catch {
      return null;
    }
  });

  // Resolves true when the username and password match an admin (POST /auth/login).
  const login = async (username, password) => {
    const found = await request(() =>
      admins.find((a) => a.username === username.trim() && a.password === password)
    );
    if (!found) return false;
    const session = { id: found.id, username: found.username };
    try {
      sessionStorage.setItem(KEY, JSON.stringify(session));
    } catch {
      // Storage blocked (private mode): stay signed in for this page only.
    }
    setAdmin(session);
    return true;
  };

  const logout = () => {
    try {
      sessionStorage.removeItem(KEY);
    } catch {
      // ignore
    }
    setAdmin(null);
  };

  return <AuthContext.Provider value={{ admin, login, logout }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
