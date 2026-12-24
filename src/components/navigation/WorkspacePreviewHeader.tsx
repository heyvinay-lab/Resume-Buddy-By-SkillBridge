"use client";

import { SharedHeader } from "@/components/navigation/SharedHeader";

export function WorkspacePreviewHeader({
  fallback: _fallback = null,
  onAuthChange,
}: {
  fallback?: React.ReactNode;
  onAuthChange?: (signedIn: boolean) => void;
}) {
  void _fallback;
  return <SharedHeader onAuthChange={onAuthChange} />;
}
