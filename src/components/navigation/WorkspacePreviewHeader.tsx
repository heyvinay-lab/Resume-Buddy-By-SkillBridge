"use client";

import type { ReactNode } from "react";
import { AuthProvider, useAuth } from "@/components/auth/AuthProvider";
import { WorkspaceHeader } from "@/components/navigation/WorkspaceHeader";
import { ToastProvider } from "@/components/ui/ToastProvider";

function PreviewHeaderInner({ fallback }: { fallback: ReactNode }) {
  const { user, loading } = useAuth();
  if (!loading && !user) {
    return <>{fallback}</>;
  }
  return <WorkspaceHeader />;
}

export function WorkspacePreviewHeader({
  fallback = null,
}: {
  fallback?: ReactNode;
}) {
  return (
    <ToastProvider>
      <AuthProvider>
        <PreviewHeaderInner fallback={fallback} />
      </AuthProvider>
    </ToastProvider>
  );
}
