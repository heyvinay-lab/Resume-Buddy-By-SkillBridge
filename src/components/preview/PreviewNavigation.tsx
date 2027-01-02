"use client";

import { SharedHeader } from "@/components/navigation/SharedHeader";

interface PreviewNavigationProps {
  authenticated?: boolean;
  onAuthChange?: (signedIn: boolean) => void;
}

export function PreviewNavigation({
  authenticated: _authenticated = false,
  onAuthChange,
}: PreviewNavigationProps) {
  void _authenticated;
  return <SharedHeader onAuthChange={onAuthChange} />;
}
