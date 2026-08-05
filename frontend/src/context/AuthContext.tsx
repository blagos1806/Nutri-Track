import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { authAPI, userAPI } from '../services/api';
import { User, UserProfile } from '../types';

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  login: (token: string, user: User) => Promise<void>;
  logout: () => void;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshProfile = useCallback(async () => {
    try {
      const [meRes, profileRes] = await Promise.allSettled([
        authAPI.me(),
        userAPI.getProfile(),
      ]);
      if (meRes.status === 'fulfilled') {
        const updatedUser = meRes.value.data.user;
        setUser(updatedUser);
        localStorage.setItem('nutritrack_user', JSON.stringify(updatedUser));
      }
      if (profileRes.status === 'fulfilled') {
        setProfile(profileRes.value.data.profile);
      }
    } catch {
      // ignore
    }
  }, []);

  const login = useCallback(async (token: string, userData: User) => {
    localStorage.setItem('nutritrack_token', token);
    localStorage.setItem('nutritrack_user', JSON.stringify(userData));
    setUser(userData);
    try {
      const res = await userAPI.getProfile();
      setProfile(res.data.profile);
    } catch {
      // ignore
    }
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('nutritrack_token');
    localStorage.removeItem('nutritrack_user');
    setUser(null);
    setProfile(null);
  }, []);

  useEffect(() => {
    const token = localStorage.getItem('nutritrack_token');
    if (!token) { setLoading(false); return; }

    authAPI
      .me()
      .then(async (res) => {
        setUser(res.data.user);
        try {
          const profileRes = await userAPI.getProfile();
          setProfile(profileRes.data.profile);
        } catch { /* ignore */ }
      })
      .catch(() => {
        localStorage.removeItem('nutritrack_token');
        localStorage.removeItem('nutritrack_user');
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <AuthContext.Provider value={{ user, profile, loading, login, logout, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
