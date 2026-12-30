import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { GameRatesMap, MarketGameDefinition } from '@matka-king/shared';
import {
  clearStoredTokens,
  getStoredTokens,
  loadSavedBaseUrl,
  mobileFetch,
  storeTokens,
} from '../api/client';

export interface UserProfile {
  userId: number;
  fullName: string;
  mobile: string;
  walletBalance: string;
  referralCode?: string;
}

export interface BootstrapData {
  brand: { brandName: string; tagline: string; brandColor: string; logoUrl: string | null; apkUrl?: string };
  auth: { mode: 'demo' | 'msg91' | 'firebase'; otpEnabled: boolean; demoMode: boolean };
  rates: GameRatesMap;
  games: MarketGameDefinition[];
  terms: { autoDep: string; manualDep: string; minWth: string; maxWth: string; noticeText: string; customTerms: string };
  availability: { paused: boolean; message: string };
  announcements: Array<{ id: number; title: string; message: string; created_at: string }>;
  istDate: string;
}

export interface MarketItem {
  market_id: number;
  market_name: string;
  category: 'day' | 'night';
  open_time: string;
  close_time: string;
  result: string;
  status: 'running' | 'closed';
  availability: { openAllowed: boolean; closeAllowed: boolean; openDeclared: boolean; reason: string | null };
}

interface AuthContextValue {
  user: UserProfile | null;
  accessToken: string | null;
  bootstrap: BootstrapData | null;
  markets: MarketItem[];
  locked: boolean;
  initializing: boolean;
  refreshMarkets: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  refreshBootstrap: () => Promise<void>;
  completeAuth: (accessToken: string, refreshToken: string, user: UserProfile) => Promise<void>;
  unlockWithPin: (mpin: string) => Promise<void>;
  unlockBiometric: () => void;
  logout: () => Promise<void>;
  updateLocalBalance: (bal: string) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [bootstrap, setBootstrap] = useState<BootstrapData | null>(null);
  const [markets, setMarkets] = useState<MarketItem[]>([]);
  const [locked, setLocked] = useState(false);
  const [initializing, setInitializing] = useState(true);

  const refreshBootstrap = useCallback(async () => {
    const res = await mobileFetch<{ data: BootstrapData }>('/api/v1/public/bootstrap');
    setBootstrap(res.data);
  }, []);

  const refreshMarkets = useCallback(async () => {
    const res = await mobileFetch<{ data: MarketItem[] }>('/api/v1/public/markets');
    setMarkets(res.data);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!accessToken) return;
    const res = await mobileFetch<{ user: UserProfile }>('/api/v1/auth/me', { token: accessToken });
    setUser(res.user);
  }, [accessToken]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      await loadSavedBaseUrl();
      // Start public data immediately in background — never block first paint on network
      const publicTask = Promise.allSettled([refreshBootstrap(), refreshMarkets()]);

      const stored = await getStoredTokens();
      if (stored.accessToken && stored.refreshToken) {
        try {
          const refreshed = await mobileFetch<{ accessToken: string; refreshToken: string }>('/api/v1/auth/refresh', {
            method: 'POST',
            body: JSON.stringify({ refreshToken: stored.refreshToken }),
          });
          const me = await mobileFetch<{ user: UserProfile }>('/api/v1/auth/me', {
            token: refreshed.accessToken,
          });
          if (mounted) {
            await storeTokens(refreshed.accessToken, refreshed.refreshToken, me.user.mobile);
            setAccessToken(refreshed.accessToken);
            setUser(me.user);
            setLocked(true); // Returning user unlocks smoothly with MPIN or Biometrics
          }
        } catch {
          await clearStoredTokens();
        }
      }
      // Show app shell immediately once local auth check completes
      if (mounted) setInitializing(false);
      await publicTask;
    })();
    return () => {
      mounted = false;
    };
  }, [refreshBootstrap, refreshMarkets]);

  const completeAuth = useCallback(async (newAccess: string, newRefresh: string, profile: UserProfile) => {
    await storeTokens(newAccess, newRefresh, profile.mobile);
    setAccessToken(newAccess);
    setUser(profile);
    setLocked(false);
  }, []);

  const unlockWithPin = useCallback(
    async (mpin: string) => {
      const mobile = user?.mobile || (await getStoredTokens()).mobile;
      if (!mobile) throw new Error('Session missing');
      const res = await mobileFetch<{ accessToken: string; refreshToken: string; user: UserProfile }>(
        '/api/v1/auth/login',
        { method: 'POST', body: JSON.stringify({ mobile, mpin }) }
      );
      await completeAuth(res.accessToken, res.refreshToken, res.user);
    },
    [user, completeAuth]
  );

  const unlockBiometric = useCallback(() => {
    setLocked(false);
  }, []);

  const logout = useCallback(async () => {
    const stored = await getStoredTokens();
    if (stored.refreshToken) {
      await mobileFetch('/api/v1/auth/logout', {
        method: 'POST',
        body: JSON.stringify({ refreshToken: stored.refreshToken }),
      }).catch(() => {});
    }
    await clearStoredTokens();
    setUser(null);
    setAccessToken(null);
    setLocked(false);
  }, []);

  const updateLocalBalance = useCallback((bal: string) => {
    setUser((prev) => (prev ? { ...prev, walletBalance: bal } : prev));
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        accessToken,
        bootstrap,
        markets,
        locked,
        initializing,
        refreshMarkets,
        refreshProfile,
        refreshBootstrap,
        completeAuth,
        unlockWithPin,
        unlockBiometric,
        logout,
        updateLocalBalance,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be inside AuthProvider');
  return ctx;
}
