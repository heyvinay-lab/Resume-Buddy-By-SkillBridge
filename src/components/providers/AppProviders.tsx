"use client";

import { useEffect, type ReactNode } from "react";
import { AuthProvider } from "@/components/auth/AuthProvider";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { CommandPalette } from "@/components/navigation/CommandPalette";
import { MotionRoot } from "@/components/ui/MotionPrimitives";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { markPerf, PERF_MARKS } from "@/lib/perf/user-timing";

export function AppProviders({ children }: { children: ReactNode }) {
  markPerf(PERF_MARKS.appBootstrap, { once: true });
  markPerf(PERF_MARKS.hydrationStart, { once: true });

  useEffect(() => {
    markPerf(PERF_MARKS.hydrationComplete, { once: true });
  }, []);

  return (
    <MotionRoot>
      <QueryProvider>
        <ToastProvider>
          <AuthProvider>
            {children}
            <CommandPalette />
          </AuthProvider>
        </ToastProvider>
      </QueryProvider>
    </MotionRoot>
  );
}
