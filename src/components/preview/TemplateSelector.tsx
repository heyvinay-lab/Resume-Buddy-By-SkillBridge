"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Check, ChevronDown } from "lucide-react";
import {
  getAvailableTemplates,
  type ResumeTemplateSpec,
} from "@/components/templates/registry";
import type { ActiveResumeTemplateId } from "@/types/resume";

interface TemplateThumbnailProps {
  selected: boolean;
}

function TemplateThumbnail({ selected }: TemplateThumbnailProps) {
  return (
    <div
      aria-hidden="true"
      className={`flex h-12 w-9 shrink-0 flex-col gap-1 rounded-md border bg-white p-1.5 dark:bg-elevated ${
        selected
          ? "border-brand ring-1 ring-brand/35"
          : "border-border dark:border-white/[0.12]"
      }`}
    >
      <div className="h-1.5 w-6 rounded-[2px] bg-slate-900/80 dark:bg-white/80" />
      <div className="h-px w-full bg-slate-200 dark:bg-white/[0.12]" />
      <div className="grid flex-1 grid-cols-[1.5fr_1fr] gap-1 pt-0.5">
        <div className="space-y-1">
          <div className="h-1 w-full rounded-[1px] bg-slate-500/45" />
          <div className="h-1 w-4/5 rounded-[1px] bg-slate-500/30" />
          <div className="h-1 w-full rounded-[1px] bg-slate-500/30" />
        </div>
        <div className="space-y-1">
          <div className="h-1 w-full rounded-[1px] bg-[#7F13EC]/45" />
          <div className="h-1 w-4/5 rounded-[1px] bg-slate-500/30" />
        </div>
      </div>
    </div>
  );
}

interface TemplateSelectorProps {
  selectedId: ActiveResumeTemplateId;
  onSelect: (templateId: ActiveResumeTemplateId) => void;
  templates?: readonly ResumeTemplateSpec[];
}

export function TemplateSelector({
  selectedId,
  onSelect,
  templates = getAvailableTemplates(),
}: TemplateSelectorProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  const activeSpec =
    templates.find((item) => item.id === selectedId) ?? templates[0];

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const focusOptionAt = (index: number) => {
    if (!listRef.current) return;
    const items = Array.from(
      listRef.current.querySelectorAll<HTMLButtonElement>('[role="option"]')
    );
    items[index]?.focus();
  };

  const handleTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      window.requestAnimationFrame(() => focusOptionAt(0));
    }
  };

  const handleListKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!listRef.current) return;
    const items = Array.from(
      listRef.current.querySelectorAll<HTMLButtonElement>('[role="option"]')
    );
    if (!items.length) return;
    const idx = items.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === "ArrowDown") {
      event.preventDefault();
      items[(idx + 1) % items.length]?.focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      items[(idx - 1 + items.length) % items.length]?.focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      items[0]?.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      items[items.length - 1]?.focus();
    }
  };

  return (
    <div ref={rootRef} className="relative inline-block">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-label={`Select resume template: ${activeSpec.shortName}`}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={handleTriggerKeyDown}
        className="-ml-1.5 inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-transparent px-2 py-1 text-[14px] font-medium text-[var(--text-secondary)] transition-colors duration-150 hover:bg-black/[0.04] hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60 sm:min-h-8 sm:px-1.5 sm:py-0.5 sm:text-[15px] dark:hover:bg-white/[0.06]"
      >
        <span className="truncate">{activeSpec.shortName}</span>
        <ChevronDown
          aria-hidden="true"
          className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div
          id={listboxId}
          ref={listRef}
          role="listbox"
          aria-label="Available resume templates"
          onKeyDown={handleListKeyDown}
          className="absolute left-0 top-full z-50 mt-2 w-[min(21rem,calc(100vw-2rem))] rounded-2xl border border-border bg-elevated p-1.5 shadow-[var(--shadow-dropdown)] dark:border-white/[0.1]"
        >
          {templates.map((spec) => {
            const selected = spec.id === activeSpec.id;
            return (
              <button
                key={spec.id}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => {
                  onSelect(spec.id);
                  setOpen(false);
                  triggerRef.current?.focus();
                }}
                className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60 ${
                  selected
                    ? "bg-accent-soft dark:bg-emerald-500/15"
                    : "hover:bg-canvas dark:hover:bg-white/[0.05]"
                }`}
              >
                <TemplateThumbnail selected={selected} />

                <div className="min-w-0 flex-1">
                  <div
                    className={`truncate text-sm font-medium ${
                      selected
                        ? "text-accent dark:text-emerald-200"
                        : "text-ink"
                    }`}
                  >
                    {spec.shortName}
                  </div>
                  <div className="mt-0.5 truncate text-xs text-ink-muted">
                    {spec.category} · {spec.supportedPaperSizes.map((p) => p.toUpperCase()).join(" / ")}
                  </div>
                </div>

                {selected && (
                  <Check
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0 text-accent dark:text-emerald-300"
                  />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
