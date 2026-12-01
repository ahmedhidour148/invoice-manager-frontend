import { createContext, useContext, useState } from 'react';
import { api } from './api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('token'));
  const [email, setEmail] = useState(() => localStorage.getItem('email') || '');

  const saveSession = (newToken, userEmail) => {
    if (newToken) localStorage.setItem('token', newToken);
    if (userEmail) {
      localStorage.setItem('email', userEmail);
      setEmail(userEmail);
    }
    setToken(newToken);
  };

  const clearSession = () => {
    localStorage.removeItem('token');
    setToken(null);
  };

  // Logout is POST /logout in the current backend contract.
  const logout = async () => {
    try {
      await api('/logout', { method: 'POST' });
    } catch {
      /* token already invalid — clear locally anyway */
    }
    clearSession();
  };

  return (
    <AuthContext.Provider value={{ token, email, saveSession, clearSession, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
