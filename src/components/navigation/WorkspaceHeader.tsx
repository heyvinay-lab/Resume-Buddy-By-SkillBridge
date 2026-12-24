"use client";

import {
  SharedHeader,
  WORKSPACE_NAV_ITEMS,
  isWorkspaceNavActive,
} from "@/components/navigation/SharedHeader";

export { WORKSPACE_NAV_ITEMS, isWorkspaceNavActive };

export function WorkspaceHeader({
  maxWidth = "wide",
  skipToId = "main-content",
}: {
  maxWidth?: "6xl" | "7xl" | "wide";
  skipToId?: string;
}) {
  return <SharedHeader maxWidth={maxWidth} skipToId={skipToId} />;
}
