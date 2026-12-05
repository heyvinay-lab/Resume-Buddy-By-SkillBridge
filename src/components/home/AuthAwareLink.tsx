"use client";

import Link from "next/link";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { useSyncExternalStore } from "react";
import { buildSignInHref } from "@/lib/auth/return-path";
import { readAuthHint, subscribeAuthHint } from "@/lib/auth/session-hint";

interface AuthAwareLinkProps
  extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> {
  /** Destination when the visitor is already signed in. */
  href: string;
  /** Optional override for the `?next=` target after sign-in when signed out. */
  signInNext?: string;
  prefetch?: boolean;
  children: ReactNode;
}

/**
 * Navigation link that routes signed-out visitors directly to `/sign-in?next=...`
 * while letting signed-in members navigate straight to the protected destination.
 */
export function AuthAwareLink({
  href,
  signInNext,
  prefetch = false,
  children,
  ...rest
}: AuthAwareLinkProps) {
  const isSignedIn = useSyncExternalStore(
    subscribeAuthHint,
    readAuthHint,
    () => false
  );

  const resolvedHref = isSignedIn ? href : buildSignInHref(signInNext ?? href);

  return (
    <Link href={resolvedHref} prefetch={prefetch} {...rest}>
      {children}
    </Link>
  );
}
