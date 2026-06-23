// ============================================================
// MarketBook — Auth Context
// ============================================================

import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import { getDB } from '../db/database';
import type { Merchant } from '../types';

interface AuthContextValue {
  merchant: Merchant | null;
  isLoading: boolean;
  token: string | null;
  requestOtp: (phone: string) => Promise<void>;
  verifyOtp: (phone: string, otp: string, displayName?: string, marketName?: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [merchant, setMerchant] = useState<Merchant | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Check for existing session on mount
  useEffect(() => {
    (async () => {
      try {
        const storedToken = localStorage.getItem('marketbook_token');
        const storedMerchant = localStorage.getItem('marketbook_merchant');
        
        if (storedToken && storedMerchant) {
          setToken(storedToken);
          setMerchant(JSON.parse(storedMerchant));
        }
      } catch (error) {
        console.error('[Auth] Failed to restore session:', error);
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  const requestOtp = useCallback(async (phone: string) => {
    const res = await fetch('/api/auth/request-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone }),
    });
    
    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.error || 'Failed to request OTP');
    }
  }, []);

  const verifyOtp = useCallback(async (phone: string, otp: string, displayName?: string, marketName?: string) => {
    const res = await fetch('/api/auth/verify-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone, otp, displayName, marketName }),
    });
    
    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.error || 'Failed to verify OTP');
    }

    const data = await res.json();
    
    // Save to local storage
    localStorage.setItem('marketbook_token', data.token);
    localStorage.setItem('marketbook_merchant', JSON.stringify(data.merchant));
    
    setToken(data.token);
    setMerchant(data.merchant);
  }, []);

  const logout = useCallback(async () => {
    setMerchant(null);
    setToken(null);
    localStorage.removeItem('marketbook_token');
    localStorage.removeItem('marketbook_merchant');
  }, []);

  return (
    <AuthContext.Provider value={{ merchant, isLoading, token, requestOtp, verifyOtp, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
