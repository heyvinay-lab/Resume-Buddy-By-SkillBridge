"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import { AuthCard } from "@/components/auth/AuthCard";
import { ThemeSwitcher } from "@/components/theme/ThemeSwitcher";
import { BrandMark } from "@/components/ui/MotionPrimitives";
import { EDITORIAL_TRANSITION } from "@/lib/motion";

export function AuthGateView({
  themeLayoutId = "authgate-theme-pill",
  children,
}: {
  themeLayoutId?: string;
  children?: ReactNode;
}) {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-x-hidden bg-canvas px-4 pt-20 pb-12 text-ink">
      <header className="fixed inset-x-0 top-0 z-30 flex items-center justify-between bg-canvas/75 px-6 py-4 backdrop-blur-md">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-medium text-ink-muted transition-colors hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to home</span>
        </Link>

        <ThemeSwitcher layoutId={themeLayoutId} />
      </header>

      <motion.main
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={EDITORIAL_TRANSITION}
        className="relative z-10 w-full max-w-md space-y-6"
      >
        <div className="flex justify-center">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 rounded-xl px-2 py-1 transition hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
          >
            <BrandMark size={34} />
            <div className="flex items-baseline gap-1.5 text-left">
              <span className="font-display text-2xl font-bold tracking-tight text-ink">
                Resume Buddy
              </span>
              <span className="text-xs font-medium text-ink-muted">
                by SkillBridge
              </span>
            </div>
          </Link>
        </div>

        {children ?? <AuthCard />}
      </motion.main>
    </div>
  );
}
