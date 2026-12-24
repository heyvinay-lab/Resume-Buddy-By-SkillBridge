import { MIN_PASSWORD_LENGTH } from "@/components/settings/PasswordRequirements";

export type AuthScreenMode = "signin" | "signup" | "reset" | "reset-sent";

export interface AuthValidationIssue {
  path: string[];
  message: string;
}

export type SafeParseResult<T> =
  | { success: true; data: T }
  | { success: false; error: { issues: AuthValidationIssue[] } };

export interface SignInInput {
  email: string;
  password: string;
}

export interface SignUpInput {
  email: string;
  password: string;
  confirmPassword: string;
}

export interface ResetPasswordInput {
  email: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmailInput(raw: string): string {
  return raw.trim();
}

function validateEmailValue(raw: unknown): { ok: true; value: string } | { ok: false; message: string } {
  if (typeof raw !== "string") {
    return { ok: false, message: "Enter a valid email address." };
  }
  const normalized = normalizeEmailInput(raw);
  if (normalized.length === 0 || !EMAIL_PATTERN.test(normalized)) {
    return { ok: false, message: "Enter a valid email address." };
  }
  return { ok: true, value: normalized };
}

export const emailSchema = {
  safeParse(raw: unknown): SafeParseResult<string> {
    const res = validateEmailValue(raw);
    if (!res.ok) {
      return { success: false, error: { issues: [{ path: [], message: res.message }] } };
    }
    return { success: true, data: res.value };
  },
};

export const signInSchema = {
  safeParse(input: { email?: unknown; password?: unknown }): SafeParseResult<SignInInput> {
    const issues: AuthValidationIssue[] = [];
    const emailRes = validateEmailValue(input?.email);
    if (!emailRes.ok) {
      issues.push({ path: ["email"], message: emailRes.message });
    }
    const password = typeof input?.password === "string" ? input.password : "";
    if (password.length < 1) {
      issues.push({ path: ["password"], message: "Enter your password." });
    }
    if (issues.length > 0 || !emailRes.ok) {
      return { success: false, error: { issues } };
    }
    return { success: true, data: { email: emailRes.value, password } };
  },
};

export const signUpSchema = {
  safeParse(input: {
    email?: unknown;
    password?: unknown;
    confirmPassword?: unknown;
  }): SafeParseResult<SignUpInput> {
    const issues: AuthValidationIssue[] = [];
    const emailRes = validateEmailValue(input?.email);
    if (!emailRes.ok) {
      issues.push({ path: ["email"], message: emailRes.message });
    }
    const password = typeof input?.password === "string" ? input.password : "";
    if (password.length < MIN_PASSWORD_LENGTH) {
      issues.push({
        path: ["password"],
        message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`,
      });
    }
    const confirmPassword = typeof input?.confirmPassword === "string" ? input.confirmPassword : "";
    if (confirmPassword.length < 1) {
      issues.push({ path: ["confirmPassword"], message: "Confirm your password." });
    } else if (password !== confirmPassword) {
      issues.push({ path: ["confirmPassword"], message: "Passwords do not match." });
    }
    if (issues.length > 0 || !emailRes.ok) {
      return { success: false, error: { issues } };
    }
    return {
      success: true,
      data: { email: emailRes.value, password, confirmPassword },
    };
  },
};

export const resetPasswordSchema = {
  safeParse(input: { email?: unknown }): SafeParseResult<ResetPasswordInput> {
    const emailRes = validateEmailValue(input?.email);
    if (!emailRes.ok) {
      return {
        success: false,
        error: { issues: [{ path: ["email"], message: emailRes.message }] },
      };
    }
    return { success: true, data: { email: emailRes.value } };
  },
};
