"use client";

import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import {
  createUserWithEmailAndPassword,
  connectAuthEmulator,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  EmailAuthProvider,
  getAuth,
  GoogleAuthProvider,
  OAuthProvider,
  onIdTokenChanged,
  sendPasswordResetEmail,
  signInWithCredential,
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

export function isFirebaseEmulatorConfigured(): boolean {
  return Boolean(
    firebaseConfig.projectId?.startsWith("demo-") &&
      emulatorUrl &&
      /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(emulatorUrl)
  );
}

function connectLocalEmulator(auth: Auth) {
  if (!auth.emulatorConfig && isFirebaseEmulatorConfigured() && emulatorUrl) {
    connectAuthEmulator(auth, emulatorUrl, { disableWarnings: true });
  }
  return auth;
}

export function getFirebaseClientAuth(): Auth {
  return connectLocalEmulator(getAuth(getFirebaseClientApp()));
}

function firebaseErrorCode(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
}

export async function confirmCurrentSignIn(password?: string) {
  const user = getFirebaseClientAuth().currentUser;
  if (!user) return;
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
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  return signInWithPopup(auth, provider);
}

export async function signInWithGoogleCredential(
  idToken: string,
  rawNonce?: string
): Promise<UserCredential> {
  const auth = getFirebaseClientAuth();
  const credential = rawNonce
    ? new OAuthProvider("google.com").credential({ idToken, rawNonce })
    : GoogleAuthProvider.credential(idToken);
  return signInWithCredential(auth, credential);
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<UserCredential> {
  const auth = getFirebaseClientAuth();
  return signInWithEmailAndPassword(auth, email, password);
}

export async function signUpWithEmail(
  email: string,
  password: string
): Promise<UserCredential> {
  const auth = getFirebaseClientAuth();
  return createUserWithEmailAndPassword(auth, email, password);
}

export async function sendPasswordReset(email: string): Promise<void> {
  const auth = getFirebaseClientAuth();
  await sendPasswordResetEmail(auth, email);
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
  if (!currentUser || currentUser.isAnonymous) return null;
  return currentUser.getIdToken(forceRefresh);
}

export function subscribeToAuthState(
  listener: (user: User | null) => void
): Unsubscribe {
  const auth = getFirebaseClientAuth();
  return onIdTokenChanged(auth, listener);
}
