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
  signInWithGoogleCredential,
  signOutFirebase,
  signUpWithEmail,
  subscribeToAuthState,
} from "@/lib/firebase/client";
import {
  cancelGoogleOneTapPrompt,
  clearOneTapCooldown,
  disableGoogleOneTapAutoSelect,
  ONE_TAP_SIGNOUT_COOLDOWN_MS,
  setOneTapCooldown,
} from "@/lib/auth/one-tap";
import { writeAuthHint } from "@/lib/auth/session-hint";

export interface AuthContextValue {
  user: User | null;
  loading: boolean;
  isConfigured: boolean;
  signInGoogle: () => Promise<void>;
  signInGoogleCredential: (idToken: string, rawNonce?: string) => Promise<void>;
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
    cancelGoogleOneTapPrompt();
    clearOneTapCooldown();
    await signInWithGoogle();
  }, []);

  const signInGoogleCredential = useCallback(
    async (idToken: string, rawNonce?: string) => {
      clearOneTapCooldown();
      await signInWithGoogleCredential(idToken, rawNonce);
    },
    []
  );

  const signInEmail = useCallback(async (email: string, password: string) => {
    cancelGoogleOneTapPrompt();
    await signInWithEmail(email, password);
  }, []);

  const signUpEmail = useCallback(async (email: string, password: string) => {
    cancelGoogleOneTapPrompt();
    await signUpWithEmail(email, password);
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    await sendPasswordReset(email);
  }, []);

  const logout = useCallback(async () => {
    disableGoogleOneTapAutoSelect();
    setOneTapCooldown(ONE_TAP_SIGNOUT_COOLDOWN_MS);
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
      signInGoogleCredential,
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
      signInGoogleCredential,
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
