"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  FileText,
  HelpCircle,
  LayoutTemplate,
  Monitor,
  Moon,
  Plus,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  Sun,
  UserRound,
  X,
} from "lucide-react";
import { useOptionalAuth } from "@/components/auth/AuthProvider";
import { useOptionalQueryClient } from "@/components/providers/QueryProvider";
import { useOptionalTheme } from "@/components/theme/ThemeProvider";
import { useDialogA11y } from "@/hooks/useDialogA11y";
import { queryKeys } from "@/lib/query/query-keys";
import type { ResumeListItem } from "@/types/resume";

interface PaletteItem {
  id: string;
  group: "Studio" | "Resumes" | "Navigate" | "Appearance";
  label: string;
  hint?: string;
  keywords: string;
  icon: typeof FileText;
  run: () => void;
}

export function CommandPaletteDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const pathname = usePathname() ?? "/";
  const auth = useOptionalAuth();
  const uid = auth?.user?.uid ?? null;
  const queryClient = useOptionalQueryClient();
  const themeCtx = useOptionalTheme();

  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);

  const dialogRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const listId = useId();

  useDialogA11y({
    open,
    onClose,
    containerRef: dialogRef,
    initialFocusRef: inputRef,
  });

  const inStudio = pathname.startsWith("/resumes/");

  const items = useMemo<PaletteItem[]>(() => {
    const entries: PaletteItem[] = [];

    if (inStudio) {
      const dispatchStudio = (action: string) => {
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("rb-studio-command", { detail: { action } }));
        }
        onClose();
      };
      entries.push(
        {
          id: "studio-edit",
          group: "Studio",
          label: "Switch to Edit panel",
          hint: "Content",
          keywords: "edit sections summary experience projects studio",
          icon: FileText,
          run: () => dispatchStudio("open-edit"),
        },
        {
          id: "studio-design",
          group: "Studio",
          label: "Open Design & Page Fit",
          hint: "Typography",
          keywords: "design template typography auto fit compact layout",
          icon: LayoutTemplate,
          run: () => dispatchStudio("open-design"),
        },
        {
          id: "studio-ai",
          group: "Studio",
          label: "Open AI Edits",
          hint: "Tailor",
          keywords: "ai edits suggestions cut one page rewrite",
          icon: Sparkles,
          run: () => dispatchStudio("open-ai"),
        },
        {
          id: "studio-ats",
          group: "Studio",
          label: "Open ATS & Job Match",
          hint: "Score",
          keywords: "ats score compatibility keywords job description check",
          icon: ShieldCheck,
          run: () => dispatchStudio("open-ats"),
        },
        {
          id: "studio-pdf",
          group: "Studio",
          label: "Print / Save as PDF",
          hint: "A4 / Letter",
          keywords: "export print pdf download a4 letter",
          icon: FileText,
          run: () => dispatchStudio("export-pdf"),
        }
      );
    }

    const go = (href: string) => {
      onClose();
      router.push(href);
    };

    if (uid && queryClient) {
      const cached = queryClient.getQueryData<{ resumes?: ResumeListItem[] }>(
        queryKeys.resumes(uid)
      );
      const cachedResumes = cached?.resumes ?? [];
      for (const resume of cachedResumes.slice(0, 8)) {
        entries.push({
          id: `resume-${resume.id}`,
          group: "Resumes",
          label: resume.title || "Untitled Resume",
          hint: resume.kind === "base" ? "Base" : "Tailored",
          keywords: `${resume.title} ${resume.job_title ?? ""} resume open edit`,
          icon: FileText,
          run: () => go(`/resumes/${resume.id}`),
        });
      }
    }

    if (uid) {
      entries.push(
        {
          id: "nav-dashboard",
          group: "Navigate",
          label: "My Resumes",
          hint: "/dashboard",
          keywords: "dashboard my resumes home list",
          icon: FileText,
          run: () => go("/dashboard"),
        },
        {
          id: "nav-profile",
          group: "Navigate",
          label: "Career Profile",
          hint: "/profile",
          keywords: "career profile master bank bio education skills projects",
          icon: UserRound,
          run: () => go("/profile"),
        },
        {
          id: "nav-create",
          group: "Navigate",
          label: "Create New Resume",
          hint: "/create",
          keywords: "create new resume draft blank",
          icon: Plus,
          run: () => go("/create"),
        },
        {
          id: "nav-tailor",
          group: "Navigate",
          label: "Tailor Resume for Job",
          hint: "/tailor",
          keywords: "tailor job description match",
          icon: Sparkles,
          run: () => go("/tailor"),
        },
        {
          id: "nav-onboarding",
          group: "Navigate",
          label: "Guided Onboarding Builder",
          hint: "/onboarding",
          keywords: "onboarding import guided builder",
          icon: Sparkles,
          run: () => go("/onboarding"),
        },
        {
          id: "nav-preview",
          group: "Navigate",
          label: "Template Gallery & Preview",
          hint: "/preview",
          keywords: "template preview sample portfolio classic",
          icon: LayoutTemplate,
          run: () => go("/preview"),
        },
        {
          id: "nav-settings",
          group: "Navigate",
          label: "Account Settings",
          hint: "/settings",
          keywords: "account settings security password links",
          icon: Settings2,
          run: () => go("/settings"),
        },
        {
          id: "nav-help",
          group: "Navigate",
          label: "Help Center",
          hint: "/help",
          keywords: "help faq support guide troubleshooting",
          icon: HelpCircle,
          run: () => go("/help"),
        }
      );
    } else {
      entries.push(
        {
          id: "pub-preview",
          group: "Navigate",
          label: "Templates & Sample Resume",
          hint: "/preview",
          keywords: "templates preview sample",
          icon: LayoutTemplate,
          run: () => go("/preview"),
        },
        {
          id: "pub-examples",
          group: "Navigate",
          label: "Resume Examples",
          hint: "/resume-examples",
          keywords: "examples roles",
          icon: FileText,
          run: () => go("/resume-examples"),
        },
        {
          id: "pub-guides",
          group: "Navigate",
          label: "Resume Writing Guides",
          hint: "/guides",
          keywords: "guides tips ats",
          icon: FileText,
          run: () => go("/guides"),
        },
        {
          id: "pub-help",
          group: "Navigate",
          label: "Help Center",
          hint: "/help",
          keywords: "help faq",
          icon: HelpCircle,
          run: () => go("/help"),
        },
        {
          id: "pub-signin",
          group: "Navigate",
          label: "Sign in",
          hint: "/sign-in",
          keywords: "sign in login account google email",
          icon: UserRound,
          run: () => go("/sign-in"),
        }
      );
    }

    if (themeCtx) {
      entries.push(
        {
          id: "theme-light",
          group: "Appearance",
          label: "Switch theme to Light",
          hint: themeCtx.theme === "light" ? "Active" : undefined,
          keywords: "theme appearance light mode day bright",
          icon: Sun,
          run: () => {
            themeCtx.setTheme("light");
            onClose();
          },
        },
        {
          id: "theme-dark",
          group: "Appearance",
          label: "Switch theme to Dark",
          hint: themeCtx.theme === "dark" ? "Active" : undefined,
          keywords: "theme appearance dark mode night",
          icon: Moon,
          run: () => {
            themeCtx.setTheme("dark");
            onClose();
          },
        },
        {
          id: "theme-system",
          group: "Appearance",
          label: "Use System theme",
          hint: themeCtx.theme === "system" ? "Active" : undefined,
          keywords: "theme appearance system auto os",
          icon: Monitor,
          run: () => {
            themeCtx.setTheme("system");
            onClose();
          },
        }
      );
    }

    return entries;
  }, [inStudio, uid, queryClient, themeCtx, onClose, router]);

  const filtered = useMemo(() => {
    const tokens = query
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
    if (tokens.length === 0) return items;
    return items.filter((item) => {
      const hay = `${item.group} ${item.label} ${item.hint ?? ""} ${item.keywords}`.toLowerCase();
      return tokens.every((tok) => hay.includes(tok));
    });
  }, [items, query]);

  const safeIndex =
    filtered.length === 0 ? -1 : Math.min(Math.max(selectedIndex, 0), filtered.length - 1);

  useEffect(() => {
    if (safeIndex < 0 || !listRef.current) return;
    const active = listRef.current.querySelector<HTMLElement>(
      `[data-palette-index="${safeIndex}"]`
    );
    active?.scrollIntoView({ block: "nearest" });
  }, [safeIndex]);

  if (!open) return null;

  const activeItem = safeIndex >= 0 ? filtered[safeIndex] : undefined;

  return (
    <div
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[90] flex items-start justify-center bg-black/50 px-4 pt-[12vh] backdrop-blur-xs print:hidden"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            if (filtered.length > 0) {
              setSelectedIndex((prev) => (prev + 1) % filtered.length);
            }
          } else if (event.key === "ArrowUp") {
            event.preventDefault();
            if (filtered.length > 0) {
              setSelectedIndex((prev) => (prev - 1 + filtered.length) % filtered.length);
            }
          } else if (event.key === "Home") {
            event.preventDefault();
            setSelectedIndex(0);
          } else if (event.key === "End") {
            event.preventDefault();
            if (filtered.length > 0) setSelectedIndex(filtered.length - 1);
          } else if (event.key === "Enter" && activeItem) {
            event.preventDefault();
            activeItem.run();
          }
        }}
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-elevated shadow-2xl dark:border-white/[0.12] dark:bg-[#14141B]"
      >
        <h2 id={titleId} className="sr-only">
          Quick command palette
        </h2>

        <div className="flex items-center gap-2.5 border-b border-border/80 px-4 py-3 dark:border-white/[0.08]">
          <Search aria-hidden="true" className="size-4 shrink-0 text-ink-muted" />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={activeItem ? `${listId}-${activeItem.id}` : undefined}
            aria-label="Type a command or search workspace"
            placeholder="Jump to a page, resume, or action…"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setSelectedIndex(0);
            }}
            className="min-w-0 flex-1 bg-transparent text-sm text-ink placeholder:text-ink-muted/70 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="inline-flex size-8 items-center justify-center rounded-lg text-ink-muted transition hover:bg-canvas hover:text-ink dark:hover:bg-white/[0.08]"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>

        <div
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label="Commands"
          className="max-h-[340px] overflow-y-auto p-2"
        >
          {filtered.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-ink-muted">
              No matching commands for &ldquo;{query.trim()}&rdquo;.
            </p>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === safeIndex;
              const showGroupHeader = idx === 0 || filtered[idx - 1]?.group !== item.group;
              return (
                <div key={item.id}>
                  {showGroupHeader ? (
                    <p className="px-2.5 pt-2 pb-1 text-[10px] font-semibold tracking-wider text-ink-muted uppercase">
                      {item.group}
                    </p>
                  ) : null}
                  <button
                    id={`${listId}-${item.id}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    data-palette-index={idx}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    onClick={() => item.run()}
                    className={`flex min-h-10 w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-xs transition-colors ${
                      isSelected
                        ? "bg-accent-soft text-accent dark:bg-emerald-500/20 dark:text-emerald-200"
                        : "text-ink hover:bg-canvas dark:hover:bg-white/[0.05]"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5 font-medium">
                      <Icon aria-hidden="true" className="size-4 shrink-0 opacity-80" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.hint ? (
                      <span className="shrink-0 text-[11px] text-ink-muted">{item.hint}</span>
                    ) : null}
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-border/80 bg-canvas/60 px-4 py-2 text-[11px] text-ink-muted dark:border-white/[0.08] dark:bg-white/[0.02]">
          <span>↑↓ Navigate · Enter Run</span>
          <span>Esc Close · Ctrl+K</span>
        </div>
      </div>
    </div>
  );
}
