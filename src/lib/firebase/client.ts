"use client";

import { deleteApp, getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import {
  createUserWithEmailAndPassword,
  connectAuthEmulator,
  initializeAuth,
  inMemoryPersistence,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  signInWithCredential,
  updateCurrentUser,
  EmailAuthProvider,
  getAuth,
  GoogleAuthProvider,
  linkWithCredential,
  linkWithPopup,
  onIdTokenChanged,
  sendPasswordResetEmail,
  signInAnonymously,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type Auth,
  type Unsubscribe,
  type User,
  type UserCredential,
} from "firebase/auth";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export function isFirebaseClientConfigured(): boolean {
  return Boolean(
    firebaseConfig.apiKey &&
      firebaseConfig.authDomain &&
      firebaseConfig.projectId &&
      firebaseConfig.appId
  );
}

export function getFirebaseClientApp(): FirebaseApp {
  if (!isFirebaseClientConfigured()) {
    throw new Error(
      "Firebase client environment variables are not configured."
    );
  }
  return getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
}

const emulatorUrl = process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL;
function connectLocalEmulator(auth: Auth) {
  if (!auth.emulatorConfig && firebaseConfig.projectId?.startsWith("demo-") && emulatorUrl &&
    /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(emulatorUrl)) {
    connectAuthEmulator(auth, emulatorUrl, { disableWarnings: true });
  }
  return auth;
}

export function getFirebaseClientAuth(): Auth {
  return connectLocalEmulator(getAuth(getFirebaseClientApp()));
}

async function adoptExistingAccount(
  guest: User,
  authenticate: (auth: Auth) => Promise<UserCredential>,
): Promise<UserCredential> {
  const guestToken = await guest.getIdToken(true);
  const temporary = initializeApp(firebaseConfig, `resume-upgrade-${crypto.randomUUID()}`);
  try {
    const destinationAuth = connectLocalEmulator(initializeAuth(temporary, { persistence: inMemoryPersistence }));
    const signedIn = await authenticate(destinationAuth);
    if (signedIn.user.isAnonymous || signedIn.user.uid === guest.uid) {
      throw new Error("Sign in to a permanent account to transfer this guest workspace.");
    }
    const destinationToken = await signedIn.user.getIdToken();
    const headers = { "Content-Type": "application/json", Authorization: `Bearer ${destinationToken}` };
    const body = JSON.stringify({ guest_token: guestToken });
    const response = await fetch("/api/account/merge", { method: "POST", headers, body });
    if (!response.ok) {
      const payload = await response.json().catch(() => null);
      throw new Error(payload?.error || "Could not transfer this guest workspace. Try again.");
    }
    const auth = getFirebaseClientAuth();
    await updateCurrentUser(auth, signedIn.user);
    void fetch("/api/account/merge", { method: "DELETE", headers, body, keepalive: true }).catch(() => {});
    if (!auth.currentUser) throw new Error("Sign in again to access the transferred resumes.");
    return { ...signedIn, user: auth.currentUser };
  } finally {
    await deleteApp(temporary);
  }
}

function firebaseErrorCode(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
}

export async function confirmCurrentSignIn(password?: string) {
  const user = getFirebaseClientAuth().currentUser;
  if (!user || user.isAnonymous) return;
  if (password && user.email) {
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
  } else {
    await reauthenticateWithPopup(user, new GoogleAuthProvider());
  }
  await user.getIdToken(true);
}

export function authMessage(error: unknown): string {
  switch (firebaseErrorCode(error)) {
    case "auth/popup-closed-by-user": return "The sign-in window was closed. Try again when ready.";
    case "auth/popup-blocked": return "Allow popups for this site to sign in with Google.";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found": return "Check your email and password and try again.";
    case "auth/weak-password": return "Choose a stronger password.";
    case "auth/too-many-requests": return "Too many attempts. Try again later.";
    case "auth/network-request-failed": return "Could not reach the sign-in service. Check your connection.";
    case "auth/account-exists-with-different-credential": return "Use the sign-in method already linked to this email.";
    case "auth/email-already-in-use": return "An account already uses this email. Sign in to continue.";
    default: return error instanceof Error && !firebaseErrorCode(error)
      ? error.message : "Sign-in could not be completed. Try again.";
  }
}

export async function signInWithGoogle(): Promise<UserCredential> {
  const auth = getFirebaseClientAuth();
  if (auth.currentUser?.isAnonymous) return upgradeGuestWithGoogle();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  return signInWithPopup(auth, provider);
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<UserCredential> {
  const auth = getFirebaseClientAuth();
  if (auth.currentUser?.isAnonymous) {
    return adoptExistingAccount(auth.currentUser, (destination) => signInWithEmailAndPassword(destination, email, password));
  }
  return signInWithEmailAndPassword(auth, email, password);
}

export async function signUpWithEmail(
  email: string,
  password: string
): Promise<UserCredential> {
  const auth = getFirebaseClientAuth();
  if (auth.currentUser?.isAnonymous) return upgradeGuestWithEmail(email, password);
  return createUserWithEmailAndPassword(auth, email, password);
}

export async function sendPasswordReset(email: string): Promise<void> {
  const auth = getFirebaseClientAuth();
  await sendPasswordResetEmail(auth, email);
}

export async function signInAsGuest(): Promise<UserCredential> {
  const auth = getFirebaseClientAuth();
  if (auth.currentUser) return { user: auth.currentUser, operationType: "signIn", providerId: null };
  return signInAnonymously(auth);
}

/**
 * Links an active anonymous guest session to Google Sign-In so the user keeps
 * the exact same Firebase UID (`profiles.id`) and all existing Master Bank data.
 * Falls back to normal Google Sign-In if no anonymous user is active.
 */
export async function upgradeGuestWithGoogle(): Promise<UserCredential> {
  const auth = getFirebaseClientAuth();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });

  if (auth.currentUser?.isAnonymous) {
    const guest = auth.currentUser;
    try {
      const linked = await linkWithPopup(guest, provider);
      await linked.user.getIdToken(true);
      return linked;
    } catch (error) {
      if (firebaseErrorCode(error) !== "auth/credential-already-in-use") throw error;
      const credential = GoogleAuthProvider.credentialFromError(error as Parameters<typeof GoogleAuthProvider.credentialFromError>[0]);
      if (!credential) throw error;
      return adoptExistingAccount(guest, (destination) => signInWithCredential(destination, credential));
    }
  }
  return signInWithPopup(auth, provider);
}

/**
 * Links an active anonymous guest session to Email/Password credentials while
 * preserving the same Firebase UID.
 */
export async function upgradeGuestWithEmail(
  email: string,
  password: string
): Promise<UserCredential> {
  const auth = getFirebaseClientAuth();
  if (auth.currentUser?.isAnonymous) {
    const credential = EmailAuthProvider.credential(email, password);
    const guest = auth.currentUser;
    try {
      const linked = await linkWithCredential(guest, credential);
      await linked.user.getIdToken(true);
      return linked;
    } catch (error) {
      const code = firebaseErrorCode(error);
      if (code !== "auth/email-already-in-use" && code !== "auth/credential-already-in-use") throw error;
      return adoptExistingAccount(guest, (destination) => signInWithEmailAndPassword(destination, email, password));
    }
  }
  return createUserWithEmailAndPassword(auth, email, password);
}

export async function signOutFirebase(): Promise<void> {
  const auth = getFirebaseClientAuth();
  await signOut(auth);
}

export async function getFirebaseIdToken(
  forceRefresh = false
): Promise<string | null> {
  const auth = getFirebaseClientAuth();
  const currentUser = auth.currentUser;
  if (!currentUser) return null;
  return currentUser.getIdToken(forceRefresh);
}

export function subscribeToAuthState(
  listener: (user: User | null) => void
): Unsubscribe {
  const auth = getFirebaseClientAuth();
  return onIdTokenChanged(auth, listener);
}
