export {
  getFirebaseClientApp,
  getFirebaseClientAuth,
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
} from "./client";

export interface AuthUserSummary {
  uid: string;
  email: string | null;
  displayName: string | null;
}

export const AUTH_MODULE_READY = true;
