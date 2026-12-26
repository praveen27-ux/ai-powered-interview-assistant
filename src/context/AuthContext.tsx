import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  apiRequest,
  getRefreshToken,
  registerAuthFailureHandler,
  setAuthTokens,
} from '../lib/api';

export type UserRole = 'CANDIDATE' | 'RECRUITER' | 'ADMIN';

export interface AuthUser {
  id: number;
  email: string;
  fullName: string;
  role: UserRole;
  isDemo: boolean;
}

interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

interface AuthContextValue {
  user: AuthUser | null;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (payload: {
    email: string;
    password: string;
    fullName: string;
    role: 'CANDIDATE' | 'RECRUITER';
  }) => Promise<AuthUser>;
  loginDemo: (role: 'CANDIDATE' | 'RECRUITER') => Promise<AuthUser>;
  claimAdmin: (payload: {
    email: string;
    fullName: string;
    password: string;
  }) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);

  const clearSession = useCallback(() => {
    setAuthTokens(null, null);
    setUser(null);
  }, []);

  useEffect(() => {
    registerAuthFailureHandler(clearSession);
  }, [clearSession]);

  const applySession = (res: AuthResponse): AuthUser => {
    setAuthTokens(res.accessToken, res.refreshToken);
    setUser(res.user);
    return res.user;
  };

  const login = async (email: string, password: string): Promise<AuthUser> => {
    const res = await apiRequest<AuthResponse>('/api/v1/auth/login', {
      method: 'POST',
      body: { email, password },
      skipAuth: true,
    });
    return applySession(res);
  };

  const register = async (payload: {
    email: string;
    password: string;
    fullName: string;
    role: 'CANDIDATE' | 'RECRUITER';
  }): Promise<AuthUser> => {
    const res = await apiRequest<AuthResponse>('/api/v1/auth/register', {
      method: 'POST',
      body: payload,
      skipAuth: true,
    });
    return applySession(res);
  };

  const loginDemo = async (role: 'CANDIDATE' | 'RECRUITER'): Promise<AuthUser> => {
    const res = await apiRequest<AuthResponse>('/api/v1/auth/demo', {
      method: 'POST',
      body: { role },
      skipAuth: true,
    });
    return applySession(res);
  };

  const claimAdmin = async (payload: {
    email: string;
    fullName: string;
    password: string;
  }): Promise<AuthUser> => {
    const res = await apiRequest<AuthResponse>('/api/v1/auth/claim-admin', {
      method: 'POST',
      body: payload,
      skipAuth: true,
    });
    return applySession(res);
  };

  const logout = async (): Promise<void> => {
    try {
      await apiRequest('/api/v1/auth/logout', {
        method: 'POST',
        body: { refreshToken: getRefreshToken() },
      });
    } catch {
      // Ignore network errors during logout
    }
    clearSession();
  };

  const refreshUser = async (): Promise<void> => {
    try {
      const data = await apiRequest<{ user: AuthUser }>('/api/v1/auth/me');
      setUser(data.user);
    } catch {
      clearSession();
    }
  };

  return (
    <AuthContext.Provider
      value={{ user, login, register, loginDemo, claimAdmin, logout, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
