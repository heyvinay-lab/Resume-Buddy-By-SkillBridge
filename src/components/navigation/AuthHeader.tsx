import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BrandIdentity } from "@/components/navigation/BrandIdentity";
import { HeaderFrame } from "@/components/navigation/HeaderFrame";
import { ThemeSwitcher } from "@/components/navigation/ThemeSwitcher";

interface AuthHeaderProps {
  themeLayoutId?: string;
  backHref?: string;
  backLabel?: string;
}

export function AuthHeader({
  themeLayoutId = "auth-theme-pill",
  backHref = "/",
  backLabel = "Back to home",
}: AuthHeaderProps) {
  return (
    <HeaderFrame maxWidth="6xl" sticky skipToId="auth-main">
      <Link
        href={backHref}
        className="inline-flex min-h-10 items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-sm font-medium text-ink-muted transition-colors duration-150 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
      >
        <ArrowLeft aria-hidden="true" className="h-4 w-4 shrink-0" />
        <span>{backLabel}</span>
      </Link>

      <div className="hidden sm:block">
        <BrandIdentity href="/" size={28} bylineVisibility="never" />
      </div>

      <ThemeSwitcher layoutId={themeLayoutId} />
    </HeaderFrame>
  );
}
