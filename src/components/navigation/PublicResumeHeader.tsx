import Link from "next/link";
import { BrandIdentity } from "@/components/navigation/BrandIdentity";
import { HeaderFrame } from "@/components/navigation/HeaderFrame";
import { ThemeSwitcher } from "@/components/navigation/ThemeSwitcher";
import { PrintResumeButton } from "@/components/resumes/PrintResumeButton";

interface PublicResumeHeaderProps {
  candidateName?: string | null;
  allowPdf: boolean;
}

export function PublicResumeHeader({
  candidateName,
  allowPdf,
}: PublicResumeHeaderProps) {
  const safeTitle = candidateName?.trim() || "Shared resume";

  return (
    <HeaderFrame maxWidth="public" sticky={false} skipToId="public-resume-document">
      <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden sm:gap-3">
        <BrandIdentity
          href="/"
          size={26}
          bylineVisibility="never"
          wordmarkClassName="max-[419px]:sr-only"
          className="shrink-0"
        />
        <div className="min-w-0 flex-1 border-l border-border/80 pl-2 sm:pl-3 dark:border-white/[0.1]">
          <p className="truncate font-display text-xs font-bold tracking-tight text-ink min-[360px]:text-sm sm:text-base">
            {safeTitle}
          </p>
          <p className="hidden text-[11px] font-medium text-ink-muted sm:block">
            Shared via{" "}
            <Link href="/" className="underline-offset-2 hover:text-ink hover:underline">
              Resume Buddy by SkillBridge
            </Link>
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <ThemeSwitcher layoutId="public-resume-theme-pill" compact />
        {allowPdf ? <PrintResumeButton /> : null}
      </div>
    </HeaderFrame>
  );
}
