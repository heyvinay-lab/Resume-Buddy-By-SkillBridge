"use client";

import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { AuthCard } from "@/components/auth/AuthCard";
import { AuthHeader } from "@/components/navigation/AuthHeader";
import { BrandIdentity } from "@/components/navigation/BrandIdentity";
import { EDITORIAL_TRANSITION } from "@/lib/motion";

export function AuthGateView({
  themeLayoutId = "authgate-theme-pill",
  children,
}: {
  themeLayoutId?: string;
  children?: ReactNode;
}) {
  return (
    <div className="relative flex min-h-screen flex-col overflow-x-hidden bg-canvas text-ink">
      <AuthHeader themeLayoutId={themeLayoutId} />

      <motion.main
        id="auth-main"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={EDITORIAL_TRANSITION}
        className="relative z-10 mx-auto flex w-full max-w-md flex-1 flex-col justify-center space-y-6 px-4 py-10 sm:py-12"
      >
        <div className="flex justify-center">
          <BrandIdentity href="/" size={34} bylineVisibility="always" animateLogo="entrance" />
        </div>

        {children ?? <AuthCard />}
      </motion.main>
    </div>
  );
}
