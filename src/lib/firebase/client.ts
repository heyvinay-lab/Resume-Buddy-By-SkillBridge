"use client";

import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  createUserWithEmailAndPassword,
  connectAuthEmulator,
  linkWithCredential,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  reload,
  sendEmailVerification,
  EmailAuthProvider,
  getAuth,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  initializeAuth,
  OAuthProvider,
  onIdTokenChanged,
  sendPasswordResetEmail,
  signInWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  type Auth,
  type Unsubscribe,
  type User,
  type UserCredential,
} from "firebase/auth";
import {
  authMessage,
  firebaseClientConfig,
  getFirebaseEmulatorUrl,
  isFirebaseClientConfigured,
  isFirebaseEmulatorConfigured,
} from "@/lib/firebase/config";
import {
  clearVerificationEmailCooldown,
  recordVerificationEmailSent,
} from "@/lib/auth/email-verification";
import { markPerf, PERF_MARKS } from "@/lib/perf/user-timing";

export {
  authMessage,
  isFirebaseClientConfigured,
  isFirebaseEmulatorConfigured,
};

export function getFirebaseClientApp(): FirebaseApp {
  if (!isFirebaseClientConfigured()) {
    throw new Error(
      "Firebase client environment variables are not configured."
    );
  }
  return getApps().length > 0 ? getApp() : initializeApp(firebaseClientConfig);
}

function connectLocalEmulator(auth: Auth) {
  const emulatorUrl = getFirebaseEmulatorUrl();
  if (!auth.emulatorConfig && isFirebaseEmulatorConfigured() && emulatorUrl) {
    connectAuthEmulator(auth, emulatorUrl, { disableWarnings: true });
  }
  return auth;
}

let cachedAuth: Auth | null = null;
let authLifecycleEpoch = 0;

export function bumpAuthLifecycleEpoch(): number {
  authLifecycleEpoch += 1;
  return authLifecycleEpoch;
}

export function getAuthLifecycleEpoch(): number {
  return authLifecycleEpoch;
}

export interface AuthLifecycleGuard {
  expectedUid?: string;
  isCurrent?: () => boolean;
}

function createInitializedAuth(app: FirebaseApp): Auth {
  if (cachedAuth) return cachedAuth;
  // Use initializeAuth with IndexedDB + localStorage persistence so initial hydration
  // skips eager browserPopupRedirectResolver iframe initialization; popup flows pass
  // browserPopupRedirectResolver explicitly when invoked.
  if (
    typeof initializeAuth === "function" &&
    typeof indexedDBLocalPersistence === "object" &&
    typeof browserLocalPersistence === "object"
  ) {
    try {
      cachedAuth = initializeAuth(app, {
        persistence: [indexedDBLocalPersistence, browserLocalPersistence],
      });
      return cachedAuth;
    } catch {
      cachedAuth = getAuth(app);
      return cachedAuth;
    }
  }
  cachedAuth = getAuth(app);
  return cachedAuth;
}

export function getFirebaseClientAuth(): Auth {
  markPerf(PERF_MARKS.firebaseInitStart, { once: true });
  const auth = connectLocalEmulator(createInitializedAuth(getFirebaseClientApp()));
  markPerf(PERF_MARKS.firebaseInitComplete, { once: true });
  return auth;
}

function buildGoogleProvider(loginHint?: string | null): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({
    prompt: "select_account",
    ...(loginHint ? { login_hint: loginHint } : {}),
  });
  return provider;
}

export async function confirmCurrentSignIn(password?: string) {
  const user = getFirebaseClientAuth().currentUser;
  if (!user || user.isAnonymous) {
    throw new Error("Sign in to confirm your identity.");
  }
  if (password !== undefined) {
    if (!user.email || !password) {
      throw new Error("Enter your current password to continue.");
    }
    await reauthenticateWithCredential(
      user,
      EmailAuthProvider.credential(user.email, password)
    );
  } else {
    const result = await reauthenticateWithPopup(
      user,
      buildGoogleProvider(user.email),
      browserPopupRedirectResolver
    );
    if (result.user.uid !== user.uid) {
      throw new Error("Confirm sign-in with the same Google account.");
    }
  }
  await reload(user).catch(() => {});
  await user.getIdToken(true);
}

export async function linkPasswordToCurrentUser(newPassword: string): Promise<User> {
  const auth = getFirebaseClientAuth();
  const user = auth.currentUser;
  if (!user || user.isAnonymous || !user.email) {
    throw new Error("Sign in with an email address before setting a password.");
  }
  const hasPasswordAlready = user.providerData.some(
    (provider) => provider.providerId === "password"
  );
  if (hasPasswordAlready) {
    throw new Error("Password sign-in is already enabled. Use Change password instead.");
  }

  await confirmCurrentSignIn();
  const refreshedUser = auth.currentUser ?? user;
  const credential = EmailAuthProvider.credential(refreshedUser.email ?? user.email, newPassword);
  const linked = await linkWithCredential(refreshedUser, credential);
  await reload(linked.user);
  await linked.user.getIdToken(true);
  return linked.user;
}

export async function updateCurrentUserPassword(
  currentPassword: string,
  newPassword: string
): Promise<User> {
  const auth = getFirebaseClientAuth();
  const user = auth.currentUser;
  if (!user || user.isAnonymous || !user.email) {
    throw new Error("Sign in with email and password before updating your password.");
  }

  await reauthenticateWithCredential(
    user,
    EmailAuthProvider.credential(user.email, currentPassword)
  );
  await updatePassword(user, newPassword);
  await reload(user);
  await user.getIdToken(true);
  return user;
}

export async function reloadCurrentUser(): Promise<User | null> {
  const user = getFirebaseClientAuth().currentUser;
  if (!user) return null;
  await reload(user);
  return getFirebaseClientAuth().currentUser;
}

export async function signInWithGoogle(): Promise<UserCredential> {
  const auth = getFirebaseClientAuth();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  const credential = await signInWithPopup(auth, provider, browserPopupRedirectResolver);
  bumpAuthLifecycleEpoch();
  return credential;
}

export async function signInWithGoogleCredential(
  idToken: string,
  rawNonce?: string
): Promise<UserCredential> {
  const auth = getFirebaseClientAuth();
  const credential = rawNonce
    ? new OAuthProvider("google.com").credential({ idToken, rawNonce })
    : GoogleAuthProvider.credential(idToken);
  const signedIn = await signInWithCredential(auth, credential);
  bumpAuthLifecycleEpoch();
  return signedIn;
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<UserCredential> {
  const auth = getFirebaseClientAuth();
  const credential = await signInWithEmailAndPassword(auth, email, password);
  bumpAuthLifecycleEpoch();
  return credential;
}

export async function signUpWithEmail(
  email: string,
  password: string
): Promise<UserCredential> {
  const auth = getFirebaseClientAuth();
  const credential = await createUserWithEmailAndPassword(auth, email, password);
  const signupEpoch = bumpAuthLifecycleEpoch();
  const createdUser = credential.user;
  const createdUid = createdUser.uid;
  if (createdUser.email && !createdUser.emailVerified) {
    try {
      await sendEmailVerification(createdUser);
      const current = auth.currentUser;
      if (
        authLifecycleEpoch === signupEpoch &&
        current !== null &&
        !current.isAnonymous &&
        current === createdUser &&
        current.uid === createdUid
      ) {
        recordVerificationEmailSent(createdUid);
      }
    } catch {
      // Non-fatal: keep the newly created account usable and allow resend from UI.
    }
  }
  return credential;
}

export async function sendCurrentUserEmailVerification(
  guard?: AuthLifecycleGuard
): Promise<{ alreadyVerified: boolean; stale: boolean }> {
  const auth = getFirebaseClientAuth();
  const originatingUser = auth.currentUser;
  if (!originatingUser || originatingUser.isAnonymous || !originatingUser.email) {
    throw new Error("Sign in with an email address before verifying your email.");
  }
  const originatingUid = originatingUser.uid;
  if (guard?.expectedUid && guard.expectedUid !== originatingUid) {
    return { alreadyVerified: false, stale: true };
  }
  const startEpoch = authLifecycleEpoch;
  const isStillCurrent = () => {
    if (guard?.isCurrent && !guard.isCurrent()) return false;
    if (authLifecycleEpoch !== startEpoch) return false;
    const current = auth.currentUser;
    return (
      current !== null &&
      !current.isAnonymous &&
      current === originatingUser &&
      current.uid === originatingUid
    );
  };
  if (!isStillCurrent()) {
    return { alreadyVerified: false, stale: true };
  }
  if (originatingUser.emailVerified) {
    clearVerificationEmailCooldown(originatingUid);
    return { alreadyVerified: true, stale: false };
  }
  await sendEmailVerification(originatingUser);
  if (!isStillCurrent()) {
    return { alreadyVerified: false, stale: true };
  }
  recordVerificationEmailSent(originatingUid);
  return { alreadyVerified: false, stale: false };
}

export async function refreshEmailVerificationStatus(
  guard?: AuthLifecycleGuard
): Promise<User | null> {
  const auth = getFirebaseClientAuth();
  const originatingUser = auth.currentUser;
  if (!originatingUser || originatingUser.isAnonymous) return null;
  const originatingUid = originatingUser.uid;
  if (guard?.expectedUid && guard.expectedUid !== originatingUid) {
    return null;
  }
  const startEpoch = authLifecycleEpoch;
  const isStillCurrent = () => {
    if (guard?.isCurrent && !guard.isCurrent()) return false;
    if (authLifecycleEpoch !== startEpoch) return false;
    const current = auth.currentUser;
    return (
      current !== null &&
      !current.isAnonymous &&
      current === originatingUser &&
      current.uid === originatingUid
    );
  };

  if (!isStillCurrent()) {
    return null;
  }

  await reload(originatingUser);
  if (!isStillCurrent()) {
    return null;
  }

  const current = auth.currentUser;
  if (
    current === null ||
    current.isAnonymous ||
    current !== originatingUser ||
    current.uid !== originatingUid
  ) {
    return null;
  }

  if (current.emailVerified) {
    clearVerificationEmailCooldown(originatingUid);
    await current.getIdToken(true);
    if (!isStillCurrent()) {
      return null;
    }
  }

  return auth.currentUser === originatingUser ? auth.currentUser : null;
}

export async function sendPasswordReset(email: string): Promise<void> {
  const auth = getFirebaseClientAuth();
  await sendPasswordResetEmail(auth, email);
}

export async function signOutFirebase(): Promise<void> {
  bumpAuthLifecycleEpoch();
  const auth = getFirebaseClientAuth();
  await signOut(auth);
  bumpAuthLifecycleEpoch();
}

export async function getFirebaseIdToken(
  forceRefresh = false
): Promise<string | null> {
  markPerf(PERF_MARKS.tokenRequestStart, { once: true });
  const auth = getFirebaseClientAuth();
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.isAnonymous) {
    markPerf(PERF_MARKS.tokenRequestComplete, { once: true });
    return null;
  }
  const token = await currentUser.getIdToken(forceRefresh);
  markPerf(PERF_MARKS.tokenRequestComplete, { once: true });
  return token;
}

export function subscribeToAuthState(
  listener: (user: User | null) => void
): Unsubscribe {
  const auth = getFirebaseClientAuth();
  return onIdTokenChanged(auth, listener);
}
