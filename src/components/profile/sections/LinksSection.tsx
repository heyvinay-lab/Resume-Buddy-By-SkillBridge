"use client";

import {
  Briefcase,
  Code2,
  ExternalLink,
  GitBranch,
  Globe,
  Info,
  Link2,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { formatLinkLabel, normalizeImportedUrl, safeResumeUrl } from "@/lib/resume/links";
import { safeRandomUuid } from "@/lib/uuid";
import { ProfileSectionHeader } from "../ProfileSectionHeader";
import {
  countPrimaryAndSocialLinks,
  normalizeUrlInput,
  validateUrlField,
  type ProfileDraft,
} from "../profile-sections";

interface LinksSectionProps {
  draft: ProfileDraft;
  onChange: (updater: (prev: ProfileDraft) => ProfileDraft) => void;
  portfolioError: string | null;
  githubError: string | null;
  linkedinError: string | null;
  socialLinkErrors: Record<string, string | null>;
  isDirty: boolean;
  isSaving: boolean;
  hasAnyLinkErrors: boolean;
  addingLink: boolean;
  onAddingLinkChange: (open: boolean) => void;
  focusAddSignal: number;
  onSaveNow: () => void;
  onReset: () => void;
}

const PLATFORM_PRESETS = [
  "X",
  "Behance",
  "Dribbble",
  "Kaggle",
  "LeetCode",
  "Google Scholar",
  "Other",
] as const;

const inputClass =
  "h-11 w-full rounded-[10px] border border-border bg-surface px-3.5 text-[15px] text-ink placeholder:text-ink-muted/60 transition focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/20 dark:border-white/[0.1] dark:bg-[#0B0B0F] dark:focus-visible:border-emerald-400";

function PlatformIcon({ label }: { label: string }) {
  const lower = label.toLowerCase();
  if (lower.includes("github")) return <GitBranch aria-hidden="true" className="size-4 shrink-0 text-ink-muted" />;
  if (lower.includes("linkedin")) return <Briefcase aria-hidden="true" className="size-4 shrink-0 text-ink-muted" />;
  if (lower.includes("leetcode") || lower.includes("kaggle") || lower.includes("code")) {
    return <Code2 aria-hidden="true" className="size-4 shrink-0 text-ink-muted" />;
  }
  return <Link2 aria-hidden="true" className="size-4 shrink-0 text-ink-muted" />;
}

export function LinksSection({
  draft,
  onChange,
  portfolioError,
  githubError,
  linkedinError,
  socialLinkErrors,
  isDirty,
  isSaving,
  hasAnyLinkErrors,
  addingLink,
  onAddingLinkChange,
  focusAddSignal,
  onSaveNow,
  onReset,
}: LinksSectionProps) {
  const [qrHelpOpen, setQrHelpOpen] = useState(false);
  const [selectedPlatform, setSelectedPlatform] = useState<string>("X");
  const [customLabel, setCustomLabel] = useState("");
  const [newUrl, setNewUrl] = useState("");
  const [newUrlError, setNewUrlError] = useState<string | null>(null);

  const platformSelectRef = useRef<HTMLSelectElement>(null);
  const newUrlInputRef = useRef<HTMLInputElement>(null);
  const qrHelpTriggerRef = useRef<HTMLButtonElement>(null);
  const qrHelpPopoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (focusAddSignal > 0 && addingLink) {
      requestAnimationFrame(() => platformSelectRef.current?.focus());
    }
  }, [focusAddSignal, addingLink]);

  useEffect(() => {
    if (!qrHelpOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (
        qrHelpPopoverRef.current?.contains(e.target as Node) ||
        qrHelpTriggerRef.current?.contains(e.target as Node)
      ) {
        return;
      }
      setQrHelpOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setQrHelpOpen(false);
        qrHelpTriggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [qrHelpOpen]);

  const handlePrimaryBlur = (field: "portfolio_url" | "github_url" | "linkedin_url") => {
    const raw = draft[field];
    const normalized = normalizeUrlInput(raw);
    if (normalized !== raw.trim()) {
      onChange((prev) => ({ ...prev, [field]: normalized }));
    } else if (raw !== raw.trim()) {
      onChange((prev) => ({ ...prev, [field]: raw.trim() }));
    }
  };

  const handleAddLink = () => {
    const urlErr = validateUrlField(newUrl);
    if (!newUrl.trim() || urlErr) {
      setNewUrlError(urlErr ?? "Enter a valid website URL.");
      requestAnimationFrame(() => newUrlInputRef.current?.focus());
      return;
    }

    const normalizedUrl = normalizeImportedUrl(newUrl);
    if (!normalizedUrl) {
      setNewUrlError("Enter a valid HTTP, HTTPS, or mailto link.");
      requestAnimationFrame(() => newUrlInputRef.current?.focus());
      return;
    }

    const existingUrls = [
      draft.portfolio_url,
      draft.github_url,
      draft.linkedin_url,
      ...draft.social_links.map((s) => s.url),
    ]
      .map((u) => normalizeImportedUrl(u)?.toLowerCase())
      .filter(Boolean);

    if (existingUrls.includes(normalizedUrl.toLowerCase())) {
      setNewUrlError("This link URL already exists in your profile.");
      requestAnimationFrame(() => newUrlInputRef.current?.focus());
      return;
    }

    const resolvedLabel =
      selectedPlatform === "Other" ? customLabel.trim() || "Website" : selectedPlatform;

    onChange((prev) => ({
      ...prev,
      social_links: [
        ...prev.social_links,
        {
          id: safeRandomUuid(),
          label: resolvedLabel.slice(0, 60),
          url: normalizedUrl,
        },
      ],
    }));

    onAddingLinkChange(false);
    setSelectedPlatform("X");
    setCustomLabel("");
    setNewUrl("");
    setNewUrlError(null);
  };

  const renderPrimaryRow = (opts: {
    id: string;
    label: string;
    field: "portfolio_url" | "github_url" | "linkedin_url";
    value: string;
    placeholder: string;
    error: string | null;
    icon: "globe" | "github" | "linkedin";
    withQrHelp?: boolean;
  }) => {
    const normalizedPreview = normalizeImportedUrl(opts.value);
    const safeHref = normalizedPreview ? safeResumeUrl(normalizedPreview) : undefined;
    return (
      <div key={opts.id}>
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <div className="relative inline-flex items-center gap-1.5">
            <label htmlFor={opts.id} className="text-sm font-medium text-ink">
              {opts.label}
            </label>
            {opts.withQrHelp ? (
              <>
                <button
                  ref={qrHelpTriggerRef}
                  type="button"
                  aria-label="How Portfolio URL works with resume QR code"
                  aria-expanded={qrHelpOpen}
                  aria-controls="portfolio-qr-help"
                  onClick={() => setQrHelpOpen((prev) => !prev)}
                  className="inline-flex size-6 items-center justify-center rounded-md text-ink-muted transition hover:bg-canvas hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <Info aria-hidden="true" className="size-3.5" />
                </button>
                {qrHelpOpen ? (
                  <div
                    ref={qrHelpPopoverRef}
                    id="portfolio-qr-help"
                    role="dialog"
                    aria-label="Portfolio QR code details"
                    className="absolute top-full left-0 z-30 mt-1.5 w-64 rounded-xl border border-border bg-elevated p-3 text-xs leading-relaxed text-ink-muted shadow-lg dark:border-white/[0.12]"
                  >
                    Your Portfolio URL automatically generates the scannable QR code shown on
                    A4 resumes created from your Career Profile.
                  </div>
                ) : null}
              </>
            ) : null}
          </div>

          {safeHref ? (
            <a
              href={safeHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline dark:text-emerald-300"
            >
              <span>{formatLinkLabel(safeHref)}</span>
              <ExternalLink aria-hidden="true" className="size-3" />
            </a>
          ) : null}
        </div>

        <div className="relative">
          <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-muted">
            {opts.icon === "globe" ? (
              <Globe aria-hidden="true" className="size-4" />
            ) : opts.icon === "github" ? (
              <GitBranch aria-hidden="true" className="size-4" />
            ) : (
              <Briefcase aria-hidden="true" className="size-4" />
            )}
          </span>
          <input
            id={opts.id}
            name={opts.field}
            type="text"
            inputMode="url"
            spellCheck={false}
            autoComplete="url"
            maxLength={500}
            value={opts.value}
            aria-invalid={Boolean(opts.error)}
            aria-describedby={opts.error ? `${opts.id}-error` : undefined}
            onChange={(e) =>
              onChange((prev) => ({ ...prev, [opts.field]: e.target.value }))
            }
            onBlur={() => handlePrimaryBlur(opts.field)}
            placeholder={opts.placeholder}
            className={`${inputClass} pl-10 ${
              opts.error ? "border-rose-400 focus-visible:border-rose-500" : ""
            }`}
          />
        </div>
        {opts.error ? (
          <p
            id={`${opts.id}-error`}
            role="alert"
            className="mt-1.5 text-xs font-medium text-rose-700 dark:text-rose-300"
          >
            {opts.error}
          </p>
        ) : null}
      </div>
    );
  };

  const newNormalizedPreview = normalizeImportedUrl(newUrl);

  return (
    <section
      aria-labelledby="section-links-heading"
      className="rounded-2xl border border-border/80 bg-surface p-5 shadow-2xs sm:p-6 dark:border-white/[0.08]"
    >
      <ProfileSectionHeader
        headingId="section-links-heading"
        title="Links & Profiles"
        count={countPrimaryAndSocialLinks(draft)}
        action={
          !addingLink ? (
            <button
              type="button"
              disabled={draft.social_links.length >= 12}
              onClick={() => {
                onAddingLinkChange(true);
                requestAnimationFrame(() => platformSelectRef.current?.focus());
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-ink shadow-2xs transition hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-45"
            >
              <Plus aria-hidden="true" className="size-3.5" />
              <span>Add Link</span>
            </button>
          ) : undefined
        }
      />

      <div className="max-w-3xl space-y-4">
        {renderPrimaryRow({
          id: "profile-portfolio-url",
          label: "Portfolio Website",
          field: "portfolio_url",
          value: draft.portfolio_url,
          placeholder: "https://portfolio.example.com…",
          error: portfolioError,
          icon: "globe",
          withQrHelp: true,
        })}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {renderPrimaryRow({
            id: "profile-github-url",
            label: "GitHub",
            field: "github_url",
            value: draft.github_url,
            placeholder: "https://github.com/username…",
            error: githubError,
            icon: "github",
          })}
          {renderPrimaryRow({
            id: "profile-linkedin-url",
            label: "LinkedIn",
            field: "linkedin_url",
            value: draft.linkedin_url,
            placeholder: "https://linkedin.com/in/username…",
            error: linkedinError,
            icon: "linkedin",
          })}
        </div>
      </div>

      {addingLink ? (
        <div className="mt-5 rounded-xl border border-accent/30 bg-canvas/70 p-4 dark:border-emerald-400/30 dark:bg-white/[0.03]">
          <p className="mb-3 text-xs font-semibold text-ink">Add another link</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[180px_1fr]">
            <div>
              <label
                htmlFor="new-link-platform"
                className="mb-1 block text-xs font-medium text-ink-muted"
              >
                Platform
              </label>
              <select
                ref={platformSelectRef}
                id="new-link-platform"
                value={selectedPlatform}
                onChange={(e) => setSelectedPlatform(e.target.value)}
                className={`${inputClass} dark:[color-scheme:dark]`}
              >
                {PLATFORM_PRESETS.map((preset) => (
                  <option key={preset} value={preset}>
                    {preset}
                  </option>
                ))}
              </select>
            </div>

            {selectedPlatform === "Other" ? (
              <div>
                <label
                  htmlFor="new-link-custom-label"
                  className="mb-1 block text-xs font-medium text-ink-muted"
                >
                  Custom Label
                </label>
                <input
                  id="new-link-custom-label"
                  type="text"
                  maxLength={60}
                  value={customLabel}
                  onChange={(e) => setCustomLabel(e.target.value)}
                  placeholder="Substack, Codeforces, ResearchGate…"
                  className={inputClass}
                />
              </div>
            ) : (
              <div>
                <label
                  htmlFor="new-link-url"
                  className="mb-1 block text-xs font-medium text-ink-muted"
                >
                  URL
                </label>
                <input
                  ref={newUrlInputRef}
                  id="new-link-url"
                  type="text"
                  inputMode="url"
                  spellCheck={false}
                  maxLength={500}
                  value={newUrl}
                  aria-invalid={Boolean(newUrlError)}
                  aria-describedby={newUrlError ? "new-link-url-error" : undefined}
                  onChange={(e) => {
                    setNewUrl(e.target.value);
                    if (newUrlError) setNewUrlError(null);
                  }}
                  placeholder="https://…"
                  className={`${inputClass} ${
                    newUrlError ? "border-rose-400 focus-visible:border-rose-500" : ""
                  }`}
                />
              </div>
            )}
          </div>

          {selectedPlatform === "Other" ? (
            <div className="mt-3">
              <label
                htmlFor="new-link-url-custom"
                className="mb-1 block text-xs font-medium text-ink-muted"
              >
                URL
              </label>
              <input
                ref={newUrlInputRef}
                id="new-link-url-custom"
                type="text"
                inputMode="url"
                spellCheck={false}
                maxLength={500}
                value={newUrl}
                aria-invalid={Boolean(newUrlError)}
                aria-describedby={newUrlError ? "new-link-url-error" : undefined}
                onChange={(e) => {
                  setNewUrl(e.target.value);
                  if (newUrlError) setNewUrlError(null);
                }}
                placeholder="https://…"
                className={`${inputClass} ${
                  newUrlError ? "border-rose-400 focus-visible:border-rose-500" : ""
                }`}
              />
            </div>
          ) : null}

          {newNormalizedPreview && !newUrlError ? (
            <p className="mt-2 text-xs text-ink-muted">
              Destination preview:{" "}
              <span className="font-medium text-ink">{newNormalizedPreview}</span>
            </p>
          ) : null}
          {newUrlError ? (
            <p
              id="new-link-url-error"
              role="alert"
              className="mt-2 text-xs font-medium text-rose-700 dark:text-rose-300"
            >
              {newUrlError}
            </p>
          ) : null}

          <div className="mt-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                onAddingLinkChange(false);
                setNewUrl("");
                setCustomLabel("");
                setNewUrlError(null);
              }}
              className="inline-flex h-9 items-center rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-ink-muted hover:text-ink"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleAddLink}
              className="inline-flex h-9 items-center rounded-lg bg-primary px-3.5 text-xs font-semibold text-primary-ink hover:bg-primary-hover"
            >
              Save Link
            </button>
          </div>
        </div>
      ) : null}

      <div className="mt-5 max-w-3xl border-t border-border/80 pt-4 dark:border-white/[0.08]">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-xs font-semibold tracking-wider text-ink-muted uppercase">
            Additional Links ({draft.social_links.length} / 12)
          </h3>
        </div>

        {draft.social_links.length === 0 ? (
          <p className="text-xs text-ink-muted">
            No extra links added yet. Use Add Link above for X, LeetCode, Kaggle, or Google Scholar.
          </p>
        ) : (
          <div className="space-y-2.5">
            {draft.social_links.map((link, idx) => {
              const linkError = socialLinkErrors[link.id] ?? null;
              const safeHref = safeResumeUrl(normalizeImportedUrl(link.url));
              return (
                <div
                  key={link.id}
                  className="rounded-xl border border-border/80 bg-surface p-3 dark:border-white/[0.08] dark:bg-white/[0.02]"
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <div className="flex items-center gap-2 sm:w-40">
                      <PlatformIcon label={link.label} />
                      <input
                        type="text"
                        aria-label={`Link label ${idx + 1}`}
                        maxLength={60}
                        value={link.label}
                        onChange={(e) =>
                          onChange((prev) => ({
                            ...prev,
                            social_links: prev.social_links.map((entry, i) =>
                              i === idx ? { ...entry, label: e.target.value } : entry
                            ),
                          }))
                        }
                        placeholder="Platform label…"
                        className="h-10 w-full min-w-0 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-ink focus-visible:border-accent focus-visible:outline-none dark:border-white/[0.1] dark:bg-[#0B0B0F]"
                      />
                    </div>

                    <input
                      type="text"
                      inputMode="url"
                      spellCheck={false}
                      aria-label={`Link URL ${idx + 1}`}
                      maxLength={500}
                      value={link.url}
                      aria-invalid={Boolean(linkError)}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          social_links: prev.social_links.map((entry, i) =>
                            i === idx ? { ...entry, url: e.target.value } : entry
                          ),
                        }))
                      }
                      onBlur={() => {
                        const normalized = normalizeUrlInput(link.url);
                        if (normalized !== link.url) {
                          onChange((prev) => ({
                            ...prev,
                            social_links: prev.social_links.map((entry, i) =>
                              i === idx ? { ...entry, url: normalized } : entry
                            ),
                          }));
                        }
                      }}
                      placeholder="https://…"
                      className="h-10 min-w-0 flex-1 rounded-lg border border-border bg-surface px-2.5 text-xs text-ink focus-visible:border-accent focus-visible:outline-none dark:border-white/[0.1] dark:bg-[#0B0B0F]"
                    />

                    <div className="flex shrink-0 items-center justify-end gap-1">
                      {safeHref ? (
                        <a
                          href={safeHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open ${link.label || "link"} in new tab`}
                          className="inline-flex size-10 items-center justify-center rounded-lg border border-border bg-surface text-ink-muted transition hover:text-accent dark:border-white/[0.1]"
                        >
                          <ExternalLink aria-hidden="true" className="size-3.5" />
                        </a>
                      ) : null}
                      <button
                        type="button"
                        aria-label={`Remove ${link.label || "social link"}`}
                        onClick={() =>
                          onChange((prev) => ({
                            ...prev,
                            social_links: prev.social_links.filter((_, i) => i !== idx),
                          }))
                        }
                        className="inline-flex size-10 items-center justify-center rounded-lg border border-border bg-surface text-ink-muted transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 dark:border-white/[0.1] dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
                      >
                        <Trash2 aria-hidden="true" className="size-3.5" />
                      </button>
                    </div>
                  </div>
                  {linkError ? (
                    <p role="alert" className="mt-1.5 text-xs font-medium text-rose-700 dark:text-rose-300">
                      {linkError}
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {isDirty ? (
        <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5 border-t border-border/80 pt-4 dark:border-white/[0.08]">
          <button
            type="button"
            disabled={isSaving}
            onClick={onReset}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 text-xs font-semibold text-ink-muted transition hover:text-ink dark:border-white/[0.1]"
          >
            <RotateCcw aria-hidden="true" className="size-3.5" />
            <span>Revert</span>
          </button>
          <button
            type="button"
            disabled={isSaving || hasAnyLinkErrors}
            onClick={onSaveNow}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-ink transition hover:bg-primary-hover disabled:opacity-55"
          >
            <Save aria-hidden="true" className="size-3.5" />
            <span>{isSaving ? "Saving…" : "Save Links"}</span>
          </button>
        </div>
      ) : null}
    </section>
  );
}
