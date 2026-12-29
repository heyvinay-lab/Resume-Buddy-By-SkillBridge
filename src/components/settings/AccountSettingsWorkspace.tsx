"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { SecondaryPageLayout } from "@/components/layout/SecondaryPageLayout";
import { useOptionalQueryClient } from "@/components/providers/QueryProvider";
import { AccountIdentityCard } from "@/components/settings/AccountIdentityCard";
import { AppearanceSettings } from "@/components/settings/AppearanceSettings";
import { ChangePasswordDialog } from "@/components/settings/ChangePasswordDialog";
import { DeleteAccountDialog } from "@/components/settings/DeleteAccountDialog";
import { DeleteAccountSection } from "@/components/settings/DeleteAccountSection";
import { PublishedLinksSettings } from "@/components/settings/PublishedLinksSettings";
import { SecuritySettings } from "@/components/settings/SecuritySettings";
import { SetPasswordDialog } from "@/components/settings/SetPasswordDialog";
import { useToast } from "@/components/ui/ToastProvider";
import { apiFetch } from "@/lib/api/client";
import { authMessage, confirmCurrentSignIn } from "@/lib/firebase/client";
import { queryKeys } from "@/lib/query/query-keys";

export interface AccountOverviewResponse {
  status: string;
  isAnonymous: boolean;
  emailVerified: boolean;
  providers: string[];
  hasPassword: boolean;
  publishedLinksCount: number | null;
}

export function AccountSettingsWorkspace() {
  const {
    user,
    logout,
    linkPassword,
    changePassword,
    resetPassword,
    sendVerificationEmail,
    refreshEmailVerification,
  } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();
  const queryClient = useOptionalQueryClient();

  const [signingOut, setSigningOut] = useState(false);
  const [setPasswordOpen, setSetPasswordOpen] = useState(false);
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [securityBusy, setSecurityBusy] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const uid = user?.uid ?? null;

  const settingsQuery = useQuery({
    queryKey: uid ? queryKeys.settings(uid) : ["user", "__none__", "settings"],
    queryFn: ({ signal }) => apiFetch<AccountOverviewResponse>("/api/account", { signal }),
    enabled: Boolean(user),
    staleTime: 10 * 60_000,
  });

  const accountInfo = settingsQuery.data ?? null;
  const accountLoading = settingsQuery.isPending;

  const setAccountInfo = useCallback(
    (updater: (prev: AccountOverviewResponse | null) => AccountOverviewResponse | null) => {
      if (!uid || !queryClient) return;
      queryClient.setQueryData<AccountOverviewResponse | null>(
        queryKeys.settings(uid),
        (prev) => updater(prev ?? null)
      );
    },
    [uid, queryClient]
  );

  const loadAccountOverview = useCallback(async () => {
    if (!uid || !queryClient) return;
    await queryClient.invalidateQueries({ queryKey: queryKeys.settings(uid) });
  }, [uid, queryClient]);

  const clientProviders = new Set(
    (user?.providerData ?? [])
      .map((provider) => provider.providerId)
      .filter((id): id is string => Boolean(id))
  );
  const serverProviders = new Set(accountInfo?.providers ?? []);

  const hasGoogle =
    clientProviders.has("google.com") || serverProviders.has("google.com");
  const hasPassword =
    clientProviders.has("password") ||
    serverProviders.has("password") ||
    Boolean(accountInfo?.hasPassword);
  const isAnonymous = Boolean(user?.isAnonymous ?? accountInfo?.isAnonymous);
  const emailVerified = Boolean(
    user?.emailVerified || accountInfo?.emailVerified
  );

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await logout();
      showToast({ type: "info", message: "Signed out." });
      router.replace("/sign-in");
    } catch (err) {
      showToast({
        type: "error",
        message: authMessage(err, "Could not sign out cleanly. Try again."),
      });
    } finally {
      setSigningOut(false);
    }
  };

  const handleLinkPassword = async (newPassword: string) => {
    setSecurityBusy(true);
    try {
      await linkPassword(newPassword);
      setAccountInfo((prev) =>
        prev
          ? {
              ...prev,
              hasPassword: true,
              providers: Array.from(new Set([...prev.providers, "password"])),
            }
          : prev
      );
      setSetPasswordOpen(false);
      showToast({ type: "success", message: "Password set successfully." });
      void loadAccountOverview();
    } finally {
      setSecurityBusy(false);
    }
  };

  const handleChangePassword = async (
    currentPassword: string,
    newPassword: string
  ) => {
    setSecurityBusy(true);
    try {
      await changePassword(currentPassword, newPassword);
      setChangePasswordOpen(false);
      showToast({ type: "success", message: "Password updated successfully." });
      void loadAccountOverview();
    } finally {
      setSecurityBusy(false);
    }
  };

  const handleSendReset = async (targetEmail: string) => {
    await resetPassword(targetEmail);
    showToast({
      type: "success",
      message: "Password reset email sent.",
    });
  };

  const handleConfirmDelete = async (password?: string) => {
    setDeleteBusy(true);
    try {
      await confirmCurrentSignIn(password);
      const result = await apiFetch<{ status: string }>("/api/account", {
        method: "DELETE",
        body: JSON.stringify({ confirmation: "DELETE" }),
      });
      await logout().catch(() => {});
      setDeleteDialogOpen(false);
      showToast({
        type: "success",
        message:
          result.status === "deleted"
            ? "Account deleted."
            : "Workspace data deleted. Sign-in cleanup is pending.",
      });
      router.replace("/");
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <>
      <SecondaryPageLayout
        title="Account Settings"
        skipToId="settings-main"
        skipLabel="Skip to account settings"
        backExcludePrefix="/settings"
        backFallback="/dashboard"
      >
        <div className="space-y-5">
          {settingsQuery.isError && !accountInfo ? (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-ink dark:border-amber-400/30 dark:bg-amber-400/10"
            >
              <span className="font-medium">
                We couldn&apos;t load your latest account details. Your session stays active — retry whenever ready.
              </span>
              <button
                type="button"
                onClick={() => void loadAccountOverview()}
                className="inline-flex min-h-9 shrink-0 items-center justify-center rounded-full border border-border bg-surface px-3.5 text-xs font-semibold text-ink transition-colors hover:border-accent/45 hover:text-accent dark:border-white/[0.12] dark:hover:text-emerald-300"
              >
                Try again
              </button>
            </div>
          ) : null}

          <AccountIdentityCard
            uid={user?.uid}
            displayName={user?.displayName}
            email={user?.email}
            photoURL={user?.photoURL}
            emailVerified={emailVerified}
            isAnonymous={isAnonymous}
            hasGoogle={hasGoogle}
            hasPassword={hasPassword}
            signingOut={signingOut}
            onSignOut={handleSignOut}
            onSendVerification={sendVerificationEmail}
            onRefreshVerification={refreshEmailVerification}
            onEmailVerified={() => {
              setAccountInfo((prev) =>
                prev ? { ...prev, emailVerified: true } : prev
              );
              showToast({ type: "success", message: "Email verified." });
              void loadAccountOverview();
            }}
          />

          <SecuritySettings
            email={user?.email}
            hasGoogle={hasGoogle}
            hasPassword={hasPassword}
            isAnonymous={isAnonymous}
            busy={securityBusy}
            onOpenSetPassword={() => setSetPasswordOpen(true)}
            onOpenChangePassword={() => setChangePasswordOpen(true)}
          />

          <AppearanceSettings />

          <PublishedLinksSettings
            publishedLinksCount={accountInfo?.publishedLinksCount}
            loading={accountLoading}
          />

          <DeleteAccountSection
            onOpenDelete={() => setDeleteDialogOpen(true)}
            disabled={deleteBusy}
          />
        </div>
      </SecondaryPageLayout>

      <SetPasswordDialog
        open={setPasswordOpen}
        email={user?.email ?? ""}
        busy={securityBusy}
        onClose={() => setSetPasswordOpen(false)}
        onSubmit={handleLinkPassword}
      />

      <ChangePasswordDialog
        open={changePasswordOpen}
        email={user?.email ?? ""}
        busy={securityBusy}
        onClose={() => setChangePasswordOpen(false)}
        onSubmit={handleChangePassword}
        onSendReset={handleSendReset}
      />

      <DeleteAccountDialog
        open={deleteDialogOpen}
        hasPassword={hasPassword}
        hasGoogle={hasGoogle}
        busy={deleteBusy}
        onClose={() => setDeleteDialogOpen(false)}
        onConfirmDelete={handleConfirmDelete}
      />
    </>
  );
}
