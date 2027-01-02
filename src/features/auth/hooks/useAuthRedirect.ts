"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { resolvePostAuthDestination } from "@/lib/auth/resolve-post-auth-client";

export function useAuthRedirect(returnTo: string) {
  const router = useRouter();
  const [redirecting, setRedirecting] = useState(false);

  const navigateAfterAuth = useCallback(async () => {
    setRedirecting(true);
    try {
      const destination = await resolvePostAuthDestination(returnTo);
      router.replace(destination);
    } catch {
      setRedirecting(false);
    }
  }, [returnTo, router]);

  return {
    redirecting,
    navigateAfterAuth,
  };
}
