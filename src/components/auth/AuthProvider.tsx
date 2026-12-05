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
  signInWithEmail,
  signInWithGoogle,
  signOutFirebase,
  signUpWithEmail,
  subscribeToAuthState,
} from "@/lib/firebase/client";
import { writeAuthHint } from "@/lib/auth/session-hint";

export interface AuthContextValue {
  user: User | null;
  loading: boolean;
  isConfigured: boolean;
  signInGoogle: () => Promise<void>;
  signInEmail: (email: string, password: string) => Promise<void>;
  signUpEmail: (email: string, password: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  getToken: (forceRefresh?: boolean) => Promise<string | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const isConfigured = isFirebaseClientConfigured();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(() => isConfigured);

  useEffect(() => {
    if (!isConfigured) {
      return;
    }

    const unsubscribe = subscribeToAuthState((nextUser) => {
      if (nextUser?.isAnonymous) {
        setUser(null);
        setLoading(false);
        writeAuthHint(false);
        void signOutFirebase().catch(() => {});
        return;
      }
      setUser(nextUser);
      writeAuthHint(Boolean(nextUser));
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

  const resetPassword = useCallback(async (email: string) => {
    await sendPasswordReset(email);
  }, []);

  const logout = useCallback(async () => {
    await signOutFirebase();
    setUser(null);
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
      signInGoogle,
      signInEmail,
      signUpEmail,
      resetPassword,
      logout,
      getToken,
    }),
    [
      user,
      loading,
      isConfigured,
      signInGoogle,
      signInEmail,
      signUpEmail,
      resetPassword,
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
