"use client";

import { useEffect, useRef } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import {
  cancelGoogleOneTapPrompt,
  generateOneTapNonce,
  getGoogleOneTapClientId,
  loadGoogleOneTapScript,
  ONE_TAP_DISMISS_COOLDOWN_MS,
  readOneTapCooldownUntil,
  setOneTapCooldown,
  shouldInitializeGoogleOneTap,
} from "@/lib/auth/one-tap";
import { isFirebaseEmulatorConfigured } from "@/lib/firebase/client";

interface GoogleOneTapProps {
  disabled?: boolean;
  onCredential: (idToken: string, rawNonce?: string) => void | Promise<void>;
}

let activePromptOwner = 0;

export function GoogleOneTap({ disabled = false, onCredential }: GoogleOneTapProps) {
  const { user, loading, isConfigured } = useAuth();
  const onCredentialRef = useRef(onCredential);

  useEffect(() => {
    onCredentialRef.current = onCredential;
  }, [onCredential]);

  useEffect(() => {
    const clientId = getGoogleOneTapClientId();
    const eligible = shouldInitializeGoogleOneTap({
      clientId,
      isConfigured,
      loading,
      hasUser: Boolean(user),
      isEmulator: isFirebaseEmulatorConfigured(),
      disabled,
      cooldownUntil: readOneTapCooldownUntil(),
    });

    if (!eligible || !clientId) {
      return;
    }

    let cancelled = false;
    const ownerId = ++activePromptOwner;
    let rawNonce: string | undefined;

    const timerId = window.setTimeout(() => {
      void (async () => {
        try {
          const [gsi, noncePair] = await Promise.all([
            loadGoogleOneTapScript(),
            generateOneTapNonce(),
          ]);

          if (cancelled || ownerId !== activePromptOwner) {
            return;
          }

          rawNonce = noncePair?.rawNonce;
          gsi.initialize({
            client_id: clientId,
            ...(noncePair ? { nonce: noncePair.hashedNonce } : {}),
            auto_select: false,
            cancel_on_tap_outside: true,
            context: "signin",
            itp_support: true,
            use_fedcm_for_prompt: true,
            callback: (response) => {
              if (!response.credential) return;
              void onCredentialRef.current(response.credential, rawNonce);
            },
          });

          gsi.prompt((notification) => {
            if (cancelled || ownerId !== activePromptOwner) return;
            if (notification.isDismissedMoment?.()) {
              const reason = notification.getDismissedReason?.();
              if (reason && reason !== "credential_returned") {
                setOneTapCooldown(ONE_TAP_DISMISS_COOLDOWN_MS);
              }
            }
          });
        } catch {
          // Non-fatal: manual Continue with Google and Email remain active.
        }
      })();
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
      if (ownerId === activePromptOwner) {
        cancelGoogleOneTapPrompt();
      }
    };
  }, [disabled, isConfigured, loading, user]);

  return null;
}
