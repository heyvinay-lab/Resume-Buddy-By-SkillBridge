import { StatusPill } from "@/components/ui/status-pill";

export function SiteHeader() {
  return (
    <header className="border-b border-border bg-surface/80 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <div className="flex items-baseline gap-3">
          <span className="font-display text-lg font-bold tracking-tight text-ink">
            Resume Buddy
          </span>
          <span className="font-mono text-xs text-ink-muted">
            by SkillBridge
          </span>
        </div>

        <div className="flex items-center gap-3">
          <StatusPill label="Phase 0 Scaffold" active />
          <span className="hidden font-mono text-xs text-ink-muted sm:inline">
            $0/mo stack
          </span>
        </div>
      </div>
    </header>
  );
}
