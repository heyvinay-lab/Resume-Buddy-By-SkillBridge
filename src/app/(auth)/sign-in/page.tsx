import { SignInPage } from "@/components/auth/SignInPage";
import type { AuthScreenMode } from "@/features/auth/schemas/authSchemas";
import type { AuthSessionReason } from "@/features/auth/services/authContextCopy";
import { resolveSignInReturn } from "@/lib/auth/return-path";

export const metadata = { title: "Sign in" };

function parseInitialMode(raw?: string): AuthScreenMode {
  if (raw === "signup") return "signup";
  if (raw === "reset") return "reset";
  return "signin";
}

function parseSessionReason(raw?: string): AuthSessionReason {
  return raw === "expired" ? "expired" : null;
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; mode?: string; reason?: string }>;
}) {
  const params = await searchParams;
  return (
    <SignInPage
      returnTo={resolveSignInReturn(params.next)}
      initialMode={parseInitialMode(params.mode)}
      sessionReason={parseSessionReason(params.reason)}
    />
  );
}
