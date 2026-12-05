export {
  getFirebaseClientApp,
  getFirebaseClientAuth,
  getFirebaseIdToken,
  isFirebaseClientConfigured,
  sendPasswordReset,
  signInWithEmail,
  signInWithGoogle,
  signOutFirebase,
  signUpWithEmail,
  subscribeToAuthState,
} from "./client";

export interface AuthUserSummary {
  uid: string;
  email: string | null;
  displayName: string | null;
}

export const AUTH_MODULE_READY = true;
