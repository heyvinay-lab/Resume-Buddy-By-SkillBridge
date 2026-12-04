import type { Metadata } from "next";
import { AuthProvider } from "@/components/auth/AuthProvider";
import { MotionRoot } from "@/components/ui/MotionPrimitives";
import { ToastProvider } from "@/components/ui/ToastProvider";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return <MotionRoot><ToastProvider><AuthProvider>{children}</AuthProvider></ToastProvider></MotionRoot>;
}
