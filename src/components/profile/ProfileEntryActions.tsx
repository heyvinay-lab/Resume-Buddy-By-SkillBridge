"use client";

import {
  ArrowDown,
  ArrowUp,
  Copy,
  Edit3,
  MoreHorizontal,
  Trash2,
} from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";

interface ProfileEntryActionsProps {
  entryTitle: string;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onEdit: () => void;
  onDuplicate?: () => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onDelete: () => void;
}

export function ProfileEntryActions({
  entryTitle,
  canMoveUp,
  canMoveDown,
  onEdit,
  onDuplicate,
  onMoveUp,
  onMoveDown,
  onDelete,
}: ProfileEntryActionsProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (
        menuRef.current?.contains(event.target as Node) ||
        triggerRef.current?.contains(event.target as Node)
      ) {
        return;
      }
      setMenuOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setMenuOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  const handleMenuKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(
      menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? []
    );
    if (items.length === 0) return;

    const currentIdx = items.findIndex((el) => el === document.activeElement);
    if (event.key === "ArrowDown") {
      event.preventDefault();
      items[(currentIdx + 1) % items.length]?.focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      items[(currentIdx - 1 + items.length) % items.length]?.focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      items[0]?.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      items[items.length - 1]?.focus();
    }
  };

  return (
    <div className="flex shrink-0 items-center gap-1.5">
      <button
        type="button"
        onClick={onEdit}
        aria-label={`Edit ${entryTitle}`}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-ink transition duration-150 hover:border-accent/45 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent dark:border-white/[0.1] dark:hover:text-emerald-300"
      >
        <Edit3 aria-hidden="true" className="size-3.5" />
        <span>Edit</span>
      </button>

      <div className="relative">
        <button
          ref={triggerRef}
          type="button"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          aria-label={`More actions for ${entryTitle}`}
          onClick={() => setMenuOpen((prev) => !prev)}
          className="inline-flex size-9 items-center justify-center rounded-lg border border-border bg-surface text-ink-muted transition duration-150 hover:border-accent/40 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent dark:border-white/[0.1]"
        >
          <MoreHorizontal aria-hidden="true" className="size-4" />
        </button>

        {menuOpen ? (
          <div
            ref={menuRef}
            role="menu"
            aria-label={`Actions for ${entryTitle}`}
            onKeyDown={handleMenuKeyDown}
            className="absolute top-full right-0 z-30 mt-1.5 w-44 rounded-xl border border-border bg-elevated p-1.5 shadow-lg dark:border-white/[0.12] dark:shadow-[0_18px_40px_-12px_rgba(0,0,0,0.85)]"
          >
            {onDuplicate ? (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onDuplicate();
                }}
                className="flex min-h-9 w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs font-medium text-ink transition hover:bg-canvas focus-visible:bg-canvas focus-visible:outline-none dark:hover:bg-white/[0.06]"
              >
                <Copy aria-hidden="true" className="size-3.5 text-ink-muted" />
                <span>Duplicate</span>
              </button>
            ) : null}

            {onMoveUp ? (
              <button
                type="button"
                role="menuitem"
                disabled={!canMoveUp}
                onClick={() => {
                  setMenuOpen(false);
                  onMoveUp();
                }}
                className="flex min-h-9 w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs font-medium text-ink transition hover:bg-canvas focus-visible:bg-canvas focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-white/[0.06]"
              >
                <ArrowUp aria-hidden="true" className="size-3.5 text-ink-muted" />
                <span>Move up</span>
              </button>
            ) : null}

            {onMoveDown ? (
              <button
                type="button"
                role="menuitem"
                disabled={!canMoveDown}
                onClick={() => {
                  setMenuOpen(false);
                  onMoveDown();
                }}
                className="flex min-h-9 w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs font-medium text-ink transition hover:bg-canvas focus-visible:bg-canvas focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-white/[0.06]"
              >
                <ArrowDown aria-hidden="true" className="size-3.5 text-ink-muted" />
                <span>Move down</span>
              </button>
            ) : null}

            {onDuplicate || onMoveUp || onMoveDown ? (
              <div
                role="separator"
                className="my-1 border-t border-border/75 dark:border-white/[0.08]"
              />
            ) : null}

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                onDelete();
              }}
              className="flex min-h-9 w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs font-semibold text-rose-700 transition hover:bg-rose-50 focus-visible:bg-rose-50 focus-visible:outline-none dark:text-rose-300 dark:hover:bg-rose-500/15 dark:focus-visible:bg-rose-500/15"
            >
              <Trash2 aria-hidden="true" className="size-3.5" />
              <span>Delete</span>
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
