"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { User } from "firebase/auth";
import {
  getFirebaseIdToken,
  isFirebaseClientConfigured,
  sendPasswordReset,
  signInAsGuest,
  signInWithEmail,
  signInWithGoogle,
  signOutFirebase,
  signUpWithEmail,
  subscribeToAuthState,
  upgradeGuestWithEmail,
  upgradeGuestWithGoogle,
} from "@/lib/firebase/client";

export interface AuthContextValue {
  user: User | null;
  loading: boolean;
  isConfigured: boolean;
  isGuest: boolean;
  signInGoogle: () => Promise<void>;
  signInEmail: (email: string, password: string) => Promise<void>;
  signUpEmail: (email: string, password: string) => Promise<void>;
  signInGuest: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  linkGoogle: () => Promise<void>;
  linkEmail: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  getToken: (forceRefresh?: boolean) => Promise<string | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const isConfigured = isFirebaseClientConfigured();
  const [user, setUser] = useState<User | null>(null);
  const [isGuest, setIsGuest] = useState(false);
  const [loading, setLoading] = useState<boolean>(() => isConfigured);

  useEffect(() => {
    if (!isConfigured) {
      return;
    }

    const unsubscribe = subscribeToAuthState((nextUser) => {
      setUser(nextUser);
      setIsGuest(Boolean(nextUser?.isAnonymous));
      setLoading(false);
    });

    return () => unsubscribe();
  }, [isConfigured]);

  const signInGoogle = useCallback(async () => {
    await signInWithGoogle();
  }, []);

  const signInEmail = useCallback(async (email: string, password: string) => {
    await signInWithEmail(email, password);
  }, []);

  const signUpEmail = useCallback(async (email: string, password: string) => {
    await signUpWithEmail(email, password);
  }, []);

  const signInGuest = useCallback(async () => {
    await signInAsGuest();
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    await sendPasswordReset(email);
  }, []);

  const linkGoogle = useCallback(async () => {
    const cred = await upgradeGuestWithGoogle();
    setUser(cred.user);
    setIsGuest(cred.user.isAnonymous);
  }, []);

  const linkEmail = useCallback(async (email: string, password: string) => {
    const cred = await upgradeGuestWithEmail(email, password);
    setUser(cred.user);
    setIsGuest(cred.user.isAnonymous);
  }, []);

  const logout = useCallback(async () => {
    await signOutFirebase();
    setUser(null);
    setIsGuest(false);
  }, []);

  const getToken = useCallback(async (forceRefresh = false) => {
    if (!isConfigured) return null;
    return getFirebaseIdToken(forceRefresh);
  }, [isConfigured]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      isConfigured,
      isGuest,
      signInGoogle,
      signInEmail,
      signUpEmail,
      signInGuest,
      resetPassword,
      linkGoogle,
      linkEmail,
      logout,
      getToken,
    }),
    [
      user,
      loading,
      isConfigured,
      isGuest,
      signInGoogle,
      signInEmail,
      signUpEmail,
      signInGuest,
      resetPassword,
      linkGoogle,
      linkEmail,
      logout,
      getToken,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider.");
  }
  return ctx;
}
