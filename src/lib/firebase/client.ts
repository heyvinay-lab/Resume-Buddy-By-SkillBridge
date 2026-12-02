"use client";

import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  getAuth,
  GoogleAuthProvider,
  linkWithCredential,
  linkWithPopup,
  onAuthStateChanged,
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

export function getFirebaseClientAuth(): Auth {
  return getAuth(getFirebaseClientApp());
}

export async function signInWithGoogle(): Promise<UserCredential> {
  const auth = getFirebaseClientAuth();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  return signInWithPopup(auth, provider);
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

export async function signInAsGuest(): Promise<UserCredential> {
  const auth = getFirebaseClientAuth();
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
    return linkWithPopup(auth.currentUser, provider);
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
    return linkWithCredential(auth.currentUser, credential);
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
  return onAuthStateChanged(auth, listener);
}
