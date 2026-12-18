import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BrandIdentity } from "@/components/navigation/BrandIdentity";
import { HeaderFrame } from "@/components/navigation/HeaderFrame";

interface AuthHeaderProps {
  themeLayoutId?: string;
  backHref?: string;
  backLabel?: string;
}

export function AuthHeader({
  backHref = "/",
  backLabel = "Back to home",
}: AuthHeaderProps) {
  return (
    <HeaderFrame maxWidth="6xl" sticky skipToId="auth-main">
      <div className="sm:flex-1">
        <Link
          href={backHref}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-ink-muted transition-colors duration-150 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4 shrink-0" />
          <span>{backLabel}</span>
        </Link>
      </div>

      <BrandIdentity href="/" size={22} bylineVisibility="never" />

      <div className="hidden sm:block sm:flex-1" aria-hidden="true" />
    </HeaderFrame>
  );
}
