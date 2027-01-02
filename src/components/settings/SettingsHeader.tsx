"use client";

import { SecondaryPageHeader } from "@/components/layout/SecondaryPageLayout";

export function SettingsHeader({
  skipToId = "settings-main",
}: {
  skipToId?: string;
}) {
  return (
    <SecondaryPageHeader
      title="Account Settings"
      skipToId={skipToId}
      skipLabel="Skip to account settings"
      backExcludePrefix="/settings"
      backFallback="/dashboard"
    />
  );
}
