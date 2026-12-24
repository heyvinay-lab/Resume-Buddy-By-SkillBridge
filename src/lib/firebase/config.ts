export const firebaseClientConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
} as const;

export function isFirebaseClientConfigured(): boolean {
  return Boolean(
    firebaseClientConfig.apiKey &&
      firebaseClientConfig.authDomain &&
      firebaseClientConfig.projectId &&
      firebaseClientConfig.appId
  );
}

const emulatorUrl = process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL;

export function getFirebaseEmulatorUrl(): string | undefined {
  return emulatorUrl;
}

export function isFirebaseEmulatorConfigured(): boolean {
  return Boolean(
    firebaseClientConfig.projectId?.startsWith("demo-") &&
      emulatorUrl &&
      /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(emulatorUrl)
  );
}

export function firebaseErrorCode(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error
    ? error.code
    : undefined;
}

export function authMessage(
  error: unknown,
  fallback = "Sign-in could not be completed. Try again."
): string {
  switch (firebaseErrorCode(error)) {
    case "auth/popup-closed-by-user":
      return "The sign-in window was closed. Try again when ready.";
    case "auth/popup-blocked":
      return "Allow popups for this site to continue with Google.";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Check your email and current password and try again.";
    case "auth/weak-password":
    case "auth/password-does-not-meet-requirements":
      return "Choose a stronger password that meets the password requirements.";
    case "auth/too-many-requests":
      return "Too many attempts. Please wait a moment before trying again.";
    case "auth/network-request-failed":
      return "Could not reach the authentication service. Check your connection.";
    case "auth/account-exists-with-different-credential":
      return "Use the sign-in method already linked to this email.";
    case "auth/email-already-in-use":
      return "An account already uses this email. Sign in to continue.";
    case "auth/requires-recent-login":
      return "For security, confirm your sign-in again before continuing.";
    case "auth/provider-already-linked":
      return "Email and password sign-in is already enabled on this account.";
    case "auth/credential-already-in-use":
      return "This credential is already linked to another account.";
    case "auth/user-mismatch":
    case "auth/user-token-expired":
      return "Confirm sign-in using the same email address for this account.";
    case "auth/invalid-email":
      return "Enter a valid email address.";
    case "auth/missing-password":
      return "Enter your password to continue.";
    case "auth/operation-not-allowed":
      return "This authentication option is currently unavailable.";
    default:
      return error instanceof Error && !firebaseErrorCode(error)
        ? error.message
        : fallback;
  }
}
