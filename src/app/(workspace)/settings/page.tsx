"use client";

import { AppShell } from "@/components/layout/AppShell";
import { AccountSettingsWorkspace } from "@/components/settings/AccountSettingsWorkspace";

export default function SettingsPage() {
  return (
    <AppShell
      title="Account Settings"
      hidePageHeader
      hideWorkspaceNav
    >
      <AccountSettingsWorkspace />
    </AppShell>
  );
}
