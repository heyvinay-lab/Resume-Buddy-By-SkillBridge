import { authMessage, firebaseErrorCode } from "@/lib/firebase/config";

export type AuthActionKind = "email" | "signup" | "google" | "one-tap" | "reset";

export function formatAuthError(error: unknown, action: AuthActionKind): string {
  const code = firebaseErrorCode(error);

  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Email or password is incorrect. Please try again.";
    case "auth/network-request-failed":
      return "You're offline. Check your connection and try again.";
    case "auth/popup-closed-by-user":
      return "Google sign-in was cancelled.";
    case "auth/popup-blocked":
      return "Pop-up was blocked. Allow pop-ups or use email below.";
    case "auth/operation-not-allowed":
    case "auth/unauthorized-domain":
      return action === "google" || action === "one-tap"
        ? "Google sign-in is unavailable right now. Try another sign-in method."
        : "This sign-in option is unavailable right now. Please try again later.";
    case "auth/too-many-requests":
      return "Too many attempts. Please wait before trying again.";
    case "auth/user-token-expired":
      return "Your session has expired. Sign in again to continue.";
    case "auth/email-already-in-use":
      return "This email can't be used to register. Try signing in or resetting your password.";
    case "auth/invalid-email":
      return "Enter a valid email address.";
    case "auth/weak-password":
    case "auth/password-does-not-meet-requirements":
      return "Choose a stronger password of at least 8 characters.";
    default: {
      if (typeof code === "string") {
        return "We couldn't complete your request. Please try again.";
      }
      const fallback = authMessage(error, "We couldn't complete your request. Please try again.");
      return /auth\//i.test(fallback)
        ? "We couldn't complete your request. Please try again."
        : fallback;
    }
  }
}
