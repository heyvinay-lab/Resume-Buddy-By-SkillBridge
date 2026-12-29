import type { Metadata } from "next";
import { EmailVerificationNotice } from "@/components/auth/EmailVerificationNotice";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <EmailVerificationNotice />
    </>
  );
}
