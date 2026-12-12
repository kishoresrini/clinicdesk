import { createContext, useContext, useEffect, useState } from 'react';
import api from './api';

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!localStorage.getItem('cd_token'));

  useEffect(() => {
    if (!localStorage.getItem('cd_token')) return;
    api.get('/me/').then((r) => setUser(r.data)).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const login = async (username, password) => {
    const r = await api.post('/auth/login/', { username, password });
    localStorage.setItem('cd_token', r.data.access);
    const me = await api.get('/me/');
    setUser(me.data);
  };

  const logout = () => {
    localStorage.removeItem('cd_token');
    setUser(null);
  };

  return <AuthCtx.Provider value={{ user, loading, login, logout }}>{children}</AuthCtx.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthCtx);
