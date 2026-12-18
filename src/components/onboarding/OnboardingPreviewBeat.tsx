"use client";

import { useCallback, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Eye,
  FileText,
  Globe,
  Loader2,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  UserCheck,
  UserRound,
} from "lucide-react";
import {
  CAREER_SECTION_MAP,
  type EditableCareerEntry,
} from "@/components/onboarding/onboarding-types";
import { FitStatusBadge } from "@/components/templates/FitStatusBadge";
import { TEMPLATE_REGISTRY } from "@/components/templates/registry";
import {
  ResumeRenderer,
  type OverflowReport,
} from "@/components/templates/ResumeRenderer";
import { EDITORIAL_TRANSITION, SNAPPY_SPRING } from "@/lib/motion";
import type {
  LanguageEntry,
  MasterBankItemType,
  ResumeTemplateId,
  TailoredResumeContent,
} from "@/types/resume";

type DrawerKey = "basics" | "summary" | "work" | "credentials" | "languages" | null;
type MobileTab = "customize" | "preview";

interface OnboardingPreviewBeatProps {
  baseTemplateId: ResumeTemplateId;
  onSelectTemplate: (id: ResumeTemplateId) => void;
  autofilledFromAccount: boolean;
  fullName: string;
  onFullNameChange: (v: string) => void;
  email: string;
  onEmailChange: (v: string) => void;
  phone: string;
  onPhoneChange: (v: string) => void;
  location: string;
  onLocationChange: (v: string) => void;
  githubUrl: string;
  onGithubUrlChange: (v: string) => void;
  linkedinUrl: string;
  onLinkedinUrlChange: (v: string) => void;
  portfolioUrl: string;
  onPortfolioUrlChange: (v: string) => void;
  summary: string;
  onSummaryChange: (v: string) => void;
  entries: EditableCareerEntry[];
  onAddEntry: (type: MasterBankItemType) => void;
  onUpdateEntry: (localId: string, patch: Partial<EditableCareerEntry>) => void;
  onRemoveEntry: (localId: string) => void;
  languages: LanguageEntry[];
  onLanguagesChange: (langs: LanguageEntry[]) => void;
  livePreviewContent: TailoredResumeContent;
  submitting: boolean;
  onBack: () => void;
  onSubmit: (e: FormEvent) => void;
}

const inputFieldClass =
  "w-full rounded-xl border border-border bg-canvas/55 px-3 py-2 text-base text-ink placeholder:text-ink-muted/60 transition focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/20 sm:text-sm dark:border-white/10 dark:bg-[#0B0B0F] dark:focus:border-emerald-400 dark:focus:bg-[#0B0B0F]";

export function OnboardingPreviewBeat(props: OnboardingPreviewBeatProps) {
  const {
    baseTemplateId,
    onSelectTemplate,
    autofilledFromAccount,
    fullName,
    onFullNameChange,
    email,
    onEmailChange,
    phone,
    onPhoneChange,
    location,
    onLocationChange,
    githubUrl,
    onGithubUrlChange,
    linkedinUrl,
    onLinkedinUrlChange,
    portfolioUrl,
    onPortfolioUrlChange,
    summary,
    onSummaryChange,
    entries,
    onAddEntry,
    onUpdateEntry,
    onRemoveEntry,
    languages,
    onLanguagesChange,
    livePreviewContent,
    submitting,
    onBack,
    onSubmit,
  } = props;

  const [mobileTab, setMobileTab] = useState<MobileTab>("preview");
  const [openDrawer, setOpenDrawer] = useState<DrawerKey>(null);
  const [overflow, setOverflow] = useState<OverflowReport | null>(null);
  const [optimizing, setOptimizing] = useState(false);

  const handleOverflow = useCallback((report: OverflowReport) => {
    setOverflow(report);
  }, []);

  const handleOptimizing = useCallback((busy: boolean) => {
    setOptimizing(busy);
  }, []);

  const toggleDrawer = (key: Exclude<DrawerKey, null>) => {
    setOpenDrawer((prev) => (prev === key ? null : key));
  };

  const workEntries = entries.filter(
    (e) =>
      e.item_type === "experience" ||
      e.item_type === "project" ||
      e.item_type === "volunteer"
  );
  const credentialEntries = entries.filter(
    (e) =>
      e.item_type === "education" ||
      e.item_type === "skill" ||
      e.item_type === "certification" ||
      e.item_type === "achievement" ||
      e.item_type === "publication"
  );

  const countByType = (type: MasterBankItemType) =>
    entries.filter((e) => e.item_type === type && e.title.trim().length > 0).length;

  const activeTemplateSpec = TEMPLATE_REGISTRY.find(
    (tpl) => tpl.id === baseTemplateId
  );

  const renderEntryCard = (entry: EditableCareerEntry) => {
    const config = CAREER_SECTION_MAP[entry.item_type];
    return (
      <div
        key={entry.localId}
        className="space-y-2.5 rounded-xl border border-border/80 bg-canvas/55 p-3 dark:border-white/[0.08] dark:bg-[#0B0B0F]"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent dark:bg-emerald-500/20 dark:text-emerald-200">
            {config.heading}
          </span>
          <button
            type="button"
            onClick={() => onRemoveEntry(entry.localId)}
            aria-label={`Remove ${entry.title || config.heading}`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-500/15 dark:hover:text-red-300"
          >
            <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className={config.subtitleLabel ? "" : "sm:col-span-2"}>
            <label className="mb-1 block text-[11px] font-medium text-ink-muted">
              {config.titleLabel}
            </label>
            <input
              type="text"
              value={entry.title}
              onChange={(e) => onUpdateEntry(entry.localId, { title: e.target.value })}
              placeholder={config.titlePlaceholder}
              className={inputFieldClass}
            />
          </div>

          {config.subtitleLabel ? (
            <div>
              <label className="mb-1 block text-[11px] font-medium text-ink-muted">
                {config.subtitleLabel}
              </label>
              <input
                type="text"
                value={entry.subtitle}
                onChange={(e) =>
                  onUpdateEntry(entry.localId, { subtitle: e.target.value })
                }
                placeholder={config.subtitlePlaceholder}
                className={inputFieldClass}
              />
            </div>
          ) : null}

          {config.showDates ? (
            <>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-ink-muted">
                  Start date
                </label>
                <input
                  type="text"
                  value={entry.start_date}
                  onChange={(e) =>
                    onUpdateEntry(entry.localId, { start_date: e.target.value })
                  }
                  placeholder="e.g., 2024"
                  className={inputFieldClass}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-ink-muted">
                  End date
                </label>
                <input
                  type="text"
                  disabled={entry.is_current}
                  value={entry.is_current ? "Present" : entry.end_date}
                  onChange={(e) =>
                    onUpdateEntry(entry.localId, { end_date: e.target.value })
                  }
                  placeholder="Present or 2026"
                  className={inputFieldClass}
                />
              </div>
            </>
          ) : null}
        </div>

        {config.showTags ? (
          <div>
            <label className="mb-1 block text-[11px] font-medium text-ink-muted">
              Skills / tags (comma separated)
            </label>
            <input
              type="text"
              value={entry.tagsText}
              onChange={(e) =>
                onUpdateEntry(entry.localId, { tagsText: e.target.value })
              }
              placeholder="React, TypeScript, SQL"
              className={inputFieldClass}
            />
          </div>
        ) : null}

        {config.showBullets ? (
          <div>
            <label className="mb-1 block text-[11px] font-medium text-ink-muted">
              Highlights (one per line)
            </label>
            <textarea
              rows={2}
              value={entry.bulletsText}
              onChange={(e) =>
                onUpdateEntry(entry.localId, { bulletsText: e.target.value })
              }
              placeholder="Key accomplishment or impact..."
              className={inputFieldClass}
            />
          </div>
        ) : null}
      </div>
    );
  };

  return (
    <motion.form
      key="onboarding-beat-3"
      onSubmit={onSubmit}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={EDITORIAL_TRANSITION}
      className="mx-auto max-w-7xl space-y-5 pb-32 sm:pb-24"
    >
      {/* Mobile Sticky Segmented Switcher (< 768px) */}
      <div className="sticky top-14 z-20 -mx-4 border-b border-border/70 bg-canvas/90 px-4 py-2.5 backdrop-blur-md md:hidden dark:border-white/[0.08]">
        <div
          role="tablist"
          aria-label="Onboarding preview mode"
          className="relative grid grid-cols-2 rounded-xl border border-border bg-surface p-1 shadow-2xs dark:border-white/[0.08]"
        >
          {(
            [
              ["customize", "Customize", Pencil],
              ["preview", "Live A4 Preview", Eye],
            ] as const
          ).map(([tabKey, label, Icon]) => {
            const active = mobileTab === tabKey;
            return (
              <button
                key={tabKey}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMobileTab(tabKey)}
                className={`relative isolate flex min-h-10 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  active ? "text-accent dark:text-emerald-200" : "text-ink-muted"
                }`}
              >
                {active ? (
                  <motion.span
                    layoutId="onboarding-beat3-mobile-tab"
                    transition={SNAPPY_SPRING}
                    className="absolute inset-0 -z-10 rounded-lg bg-accent-soft ring-1 ring-accent/25 dark:bg-emerald-500/20 dark:ring-emerald-400/30"
                  />
                ) : null}
                <Icon aria-hidden="true" className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Responsive Split Grid: Desktop 48% left / 52% sticky right */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,48fr)_minmax(0,52fr)] lg:gap-7">
        {/* LEFT PANE: Template Picker & Compact Snapshot / Inline Edit Drawers */}
        <div
          className={`${
            mobileTab === "customize" ? "block" : "hidden"
          } min-w-0 space-y-5 md:block`}
        >
          {/* Visual 8-Template Picker */}
          <section
            aria-labelledby="onboarding-template-heading"
            className="space-y-3 rounded-3xl border border-border bg-surface p-4 shadow-2xs sm:p-5 dark:border-white/[0.08]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h1
                  id="onboarding-template-heading"
                  className="font-display text-lg font-bold text-ink sm:text-xl"
                >
                  Choose your look
                </h1>
                <p className="text-xs text-ink-muted">
                  Tap any template to transform your live A4 resume immediately.
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-semibold text-accent dark:bg-emerald-500/20 dark:text-emerald-200">
                <Sparkles aria-hidden="true" className="h-3 w-3" />
                8 A4 Layouts
              </span>
            </div>

            {/* Mobile/Tablet: horizontal snap carousel | Desktop: 2-col visual grid */}
            <div
              role="radiogroup"
              aria-label="Choose a resume template"
              className="-mx-1 flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-1 pb-2 lg:mx-0 lg:grid lg:grid-cols-2 lg:overflow-visible lg:px-0 lg:pb-0"
            >
              {TEMPLATE_REGISTRY.map((tpl) => {
                const selected = baseTemplateId === tpl.id;
                const isTwoCol = tpl.columns === 2;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => onSelectTemplate(tpl.id)}
                    className={`group relative flex w-[166px] shrink-0 snap-start flex-col items-start rounded-2xl border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 lg:w-full ${
                      selected
                        ? "border-accent bg-accent-soft/35 dark:border-emerald-400 dark:bg-emerald-500/15"
                        : "border-border bg-canvas/65 hover:border-accent/40 hover:bg-surface dark:border-white/[0.08] dark:bg-[#0B0B0F]"
                    }`}
                  >
                    {selected ? (
                      <motion.span
                        layoutId="onboarding-template-active-ring"
                        transition={SNAPPY_SPRING}
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 rounded-2xl ring-2 ring-accent dark:ring-emerald-400"
                      />
                    ) : null}

                    {/* Miniature schematic paper silhouette */}
                    <div className="mb-2.5 flex w-full items-center justify-between gap-2">
                      <div className="w-12 rounded-md border border-slate-200 bg-white p-1.5 shadow-2xs">
                        <div className="mb-1 h-1 w-7 rounded-full bg-slate-800" />
                        {isTwoCol ? (
                          <div className="grid grid-cols-[1.35fr_0.9fr] gap-1">
                            <div className="space-y-0.5">
                              <div className="h-0.5 w-full rounded bg-emerald-500/75" />
                              <div className="h-0.5 w-4/5 rounded bg-slate-300" />
                              <div className="h-0.5 w-full rounded bg-slate-300" />
                            </div>
                            <div className="space-y-0.5">
                              <div className="h-1.5 w-full rounded-xs bg-emerald-100" />
                              <div className="h-0.5 w-4/5 rounded bg-slate-200" />
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-0.5">
                            <div className="h-0.5 w-5 rounded bg-emerald-500/75" />
                            <div className="h-0.5 w-full rounded bg-slate-300" />
                            <div className="h-0.5 w-5/6 rounded bg-slate-300" />
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <span className="rounded-full border border-border bg-surface px-1.5 py-0.5 text-[10px] font-semibold text-ink-muted dark:border-white/10">
                          {tpl.columns}-Col
                        </span>
                        {selected ? (
                          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-ink">
                            <Check aria-hidden="true" className="h-3 w-3" />
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <p className="font-display text-xs font-bold text-ink">
                      {tpl.name}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-ink-muted">
                      {tpl.description}
                    </p>
                  </button>
                );
              })}
            </div>

            <p className="flex items-center gap-1.5 text-[11px] font-medium text-ink-muted">
              <Check aria-hidden="true" className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              Auto-Fit A4 enabled • Switch templates or customize sections anytime.
            </p>
          </section>

          {/* Compact Profile Snapshot Card + Collapsible Quick-Edit Drawers */}
          <section
            aria-label="Profile snapshot and quick edits"
            className="space-y-3 rounded-3xl border border-border bg-surface p-4 shadow-2xs sm:p-5 dark:border-white/[0.08]"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-base font-bold text-ink">
                    Profile Snapshot
                  </h2>
                  {autofilledFromAccount ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-200">
                      <UserCheck aria-hidden="true" className="h-3 w-3" />
                      Synced with account
                    </span>
                  ) : null}
                </div>
                <p className="truncate text-xs text-ink-muted">
                  {[fullName.trim() || "Name required", email.trim(), location.trim()]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
            </div>

            {/* Section count pills */}
            <div className="flex flex-wrap gap-1.5">
              {[
                ["Experience", countByType("experience")],
                ["Projects", countByType("project")],
                ["Education", countByType("education")],
                ["Skills", countByType("skill")],
                ["Certs", countByType("certification")],
                ["Awards", countByType("achievement")],
                ["Volunteer", countByType("volunteer")],
                ["Publications", countByType("publication")],
              ]
                .filter(([, count]) => Number(count) > 0)
                .map(([label, count]) => (
                  <span
                    key={String(label)}
                    className="rounded-full border border-border bg-canvas px-2.5 py-0.5 text-[11px] font-semibold text-ink dark:border-white/10"
                  >
                    {count} {label}
                  </span>
                ))}
            </div>

            {/* Smooth Collapsible Inline Edit Drawers */}
            <div className="divide-y divide-border/80 overflow-hidden rounded-2xl border border-border/80 dark:divide-white/[0.08] dark:border-white/[0.08]">
              {/* Drawer 1: Basics & Links */}
              <div>
                <button
                  type="button"
                  onClick={() => toggleDrawer("basics")}
                  aria-expanded={openDrawer === "basics"}
                  className="flex min-h-11 w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs font-semibold text-ink hover:bg-canvas/60"
                >
                  <span className="flex items-center gap-2">
                    <UserRound aria-hidden="true" className="h-3.5 w-3.5 text-accent dark:text-emerald-300" />
                    Edit Name, Contact &amp; Links
                  </span>
                  <ChevronDown
                    aria-hidden="true"
                    className={`h-4 w-4 text-ink-muted transition-transform ${
                      openDrawer === "basics" ? "rotate-180" : ""
                    }`}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {openDrawer === "basics" ? (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={EDITORIAL_TRANSITION}
                      className="overflow-hidden border-t border-border/70 dark:border-white/[0.08]"
                    >
                      <div className="grid grid-cols-1 gap-3 p-3.5 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-ink-muted">
                            Full Name *
                          </label>
                          <input
                            type="text"
                            required
                            value={fullName}
                            onChange={(e) => onFullNameChange(e.target.value)}
                            className={inputFieldClass}
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-ink-muted">
                            Email
                          </label>
                          <input
                            type="email"
                            value={email}
                            onChange={(e) => onEmailChange(e.target.value)}
                            className={inputFieldClass}
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-ink-muted">
                            Phone
                          </label>
                          <input
                            type="tel"
                            value={phone}
                            onChange={(e) => onPhoneChange(e.target.value)}
                            placeholder="+1 555-0100"
                            className={inputFieldClass}
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-ink-muted">
                            Location
                          </label>
                          <input
                            type="text"
                            value={location}
                            onChange={(e) => onLocationChange(e.target.value)}
                            placeholder="City, Country"
                            className={inputFieldClass}
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-ink-muted">
                            GitHub URL
                          </label>
                          <input
                            type="url"
                            value={githubUrl}
                            onChange={(e) => onGithubUrlChange(e.target.value)}
                            placeholder="https://github.com/..."
                            className={inputFieldClass}
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-ink-muted">
                            LinkedIn URL
                          </label>
                          <input
                            type="url"
                            value={linkedinUrl}
                            onChange={(e) => onLinkedinUrlChange(e.target.value)}
                            placeholder="https://linkedin.com/in/..."
                            className={inputFieldClass}
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="mb-1 block text-[11px] font-medium text-ink-muted">
                            Portfolio URL (generates QR code in Portfolio template)
                          </label>
                          <input
                            type="url"
                            value={portfolioUrl}
                            onChange={(e) => onPortfolioUrlChange(e.target.value)}
                            placeholder="https://..."
                            className={inputFieldClass}
                          />
                        </div>
                      </div>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>

              {/* Drawer 2: Professional Summary */}
              <div>
                <button
                  type="button"
                  onClick={() => toggleDrawer("summary")}
                  aria-expanded={openDrawer === "summary"}
                  className="flex min-h-11 w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs font-semibold text-ink hover:bg-canvas/60"
                >
                  <span className="flex items-center gap-2">
                    <FileText aria-hidden="true" className="h-3.5 w-3.5 text-accent dark:text-emerald-300" />
                    Edit Professional Summary
                  </span>
                  <ChevronDown
                    aria-hidden="true"
                    className={`h-4 w-4 text-ink-muted transition-transform ${
                      openDrawer === "summary" ? "rotate-180" : ""
                    }`}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {openDrawer === "summary" ? (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={EDITORIAL_TRANSITION}
                      className="overflow-hidden border-t border-border/70 p-3.5 dark:border-white/[0.08]"
                    >
                      <textarea
                        rows={4}
                        value={summary}
                        onChange={(e) => onSummaryChange(e.target.value)}
                        placeholder="Summarize your core strengths, domain focus, and target impact..."
                        className={inputFieldClass}
                      />
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>

              {/* Drawer 3: Work, Projects & Volunteer */}
              <div>
                <button
                  type="button"
                  onClick={() => toggleDrawer("work")}
                  aria-expanded={openDrawer === "work"}
                  className="flex min-h-11 w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs font-semibold text-ink hover:bg-canvas/60"
                >
                  <span className="flex items-center gap-2">
                    <Pencil aria-hidden="true" className="h-3.5 w-3.5 text-accent dark:text-emerald-300" />
                    Work Experience &amp; Projects ({workEntries.length})
                  </span>
                  <ChevronDown
                    aria-hidden="true"
                    className={`h-4 w-4 text-ink-muted transition-transform ${
                      openDrawer === "work" ? "rotate-180" : ""
                    }`}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {openDrawer === "work" ? (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={EDITORIAL_TRANSITION}
                      className="space-y-3 overflow-hidden border-t border-border/70 p-3.5 dark:border-white/[0.08]"
                    >
                      {workEntries.map(renderEntryCard)}
                      <div className="flex flex-wrap gap-2">
                        {(["experience", "project", "volunteer"] as const).map((kind) => (
                          <button
                            key={kind}
                            type="button"
                            onClick={() => onAddEntry(kind)}
                            className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-dashed border-accent/40 bg-accent-soft/45 px-3 text-xs font-semibold text-accent hover:bg-accent-soft dark:border-emerald-400/35 dark:bg-emerald-500/15 dark:text-emerald-200"
                          >
                            <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                            <span>{CAREER_SECTION_MAP[kind].addLabel}</span>
                          </button>
                        ))}
                      </div>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>

              {/* Drawer 4: Education, Skills & Credentials */}
              <div>
                <button
                  type="button"
                  onClick={() => toggleDrawer("credentials")}
                  aria-expanded={openDrawer === "credentials"}
                  className="flex min-h-11 w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs font-semibold text-ink hover:bg-canvas/60"
                >
                  <span className="flex items-center gap-2">
                    <Sparkles aria-hidden="true" className="h-3.5 w-3.5 text-accent dark:text-emerald-300" />
                    Education, Skills &amp; Credentials ({credentialEntries.length})
                  </span>
                  <ChevronDown
                    aria-hidden="true"
                    className={`h-4 w-4 text-ink-muted transition-transform ${
                      openDrawer === "credentials" ? "rotate-180" : ""
                    }`}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {openDrawer === "credentials" ? (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={EDITORIAL_TRANSITION}
                      className="space-y-3 overflow-hidden border-t border-border/70 p-3.5 dark:border-white/[0.08]"
                    >
                      {credentialEntries.map(renderEntryCard)}
                      <div className="flex flex-wrap gap-2">
                        {(
                          [
                            "education",
                            "skill",
                            "certification",
                            "achievement",
                            "publication",
                          ] as const
                        ).map((kind) => (
                          <button
                            key={kind}
                            type="button"
                            onClick={() => onAddEntry(kind)}
                            className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-dashed border-accent/40 bg-accent-soft/45 px-3 text-xs font-semibold text-accent hover:bg-accent-soft dark:border-emerald-400/35 dark:bg-emerald-500/15 dark:text-emerald-200"
                          >
                            <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                            <span>{CAREER_SECTION_MAP[kind].addLabel}</span>
                          </button>
                        ))}
                      </div>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>

              {/* Drawer 5: Languages */}
              <div>
                <button
                  type="button"
                  onClick={() => toggleDrawer("languages")}
                  aria-expanded={openDrawer === "languages"}
                  className="flex min-h-11 w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs font-semibold text-ink hover:bg-canvas/60"
                >
                  <span className="flex items-center gap-2">
                    <Globe aria-hidden="true" className="h-3.5 w-3.5 text-accent dark:text-emerald-300" />
                    Languages ({languages.filter((l) => l.name.trim()).length})
                  </span>
                  <ChevronDown
                    aria-hidden="true"
                    className={`h-4 w-4 text-ink-muted transition-transform ${
                      openDrawer === "languages" ? "rotate-180" : ""
                    }`}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {openDrawer === "languages" ? (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={EDITORIAL_TRANSITION}
                      className="space-y-2.5 overflow-hidden border-t border-border/70 p-3.5 dark:border-white/[0.08]"
                    >
                      {languages.map((lang, idx) => (
                        <div key={idx} className="grid grid-cols-[1fr_1fr_auto] gap-2">
                          <input
                            type="text"
                            placeholder="Language"
                            value={lang.name}
                            onChange={(e) => {
                              const next = [...languages];
                              next[idx] = { ...lang, name: e.target.value };
                              onLanguagesChange(next);
                            }}
                            className={inputFieldClass}
                          />
                          <input
                            type="text"
                            placeholder="Proficiency"
                            value={lang.proficiency}
                            onChange={(e) => {
                              const next = [...languages];
                              next[idx] = { ...lang, proficiency: e.target.value };
                              onLanguagesChange(next);
                            }}
                            className={inputFieldClass}
                          />
                          <button
                            type="button"
                            aria-label={`Remove ${lang.name || "language"}`}
                            onClick={() =>
                              onLanguagesChange(languages.filter((_, i) => i !== idx))
                            }
                            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border text-ink-muted hover:text-red-700 dark:border-white/10"
                          >
                            <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() =>
                          onLanguagesChange([
                            ...languages,
                            { name: "", proficiency: "Professional" },
                          ])
                        }
                        className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-dashed border-accent/40 bg-accent-soft/45 px-3 text-xs font-semibold text-accent hover:bg-accent-soft dark:border-emerald-400/35 dark:bg-emerald-500/15 dark:text-emerald-200"
                      >
                        <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                        <span>Add Language</span>
                      </button>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>
            </div>
          </section>
        </div>

        {/* RIGHT PANE: Sticky Crisp White A4 Paper Stage */}
        <aside
          aria-label="Live A4 resume preview"
          className={`${
            mobileTab === "preview" ? "block" : "hidden"
          } min-w-0 md:block lg:sticky lg:top-20`}
        >
          <div className="studio-desk-bg space-y-3 rounded-3xl border border-border p-3 shadow-sm sm:p-5 dark:border-white/[0.08]">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-ink">
                  {activeTemplateSpec?.name ?? "Base Resume"}
                </p>
                <p className="text-xs text-ink-muted">
                  Live Auto-Fit A4 Sheet
                </p>
              </div>
              <FitStatusBadge metrics={overflow?.metrics} optimizing={optimizing} />
            </div>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={baseTemplateId}
                initial={{ opacity: 0.85, scale: 0.992 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0.85 }}
                transition={{ duration: 0.18 }}
              >
                <ResumeRenderer
                  templateId={baseTemplateId}
                  spacingMode="auto"
                  content={livePreviewContent}
                  interactiveLinks={false}
                  onOverflowChange={handleOverflow}
                  onOptimizingChange={handleOptimizing}
                />
              </motion.div>
            </AnimatePresence>
          </div>
        </aside>
      </div>

      {/* Sticky Safe-Area Bottom Action Bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border/90 bg-surface/92 backdrop-blur-md dark:border-white/[0.08] dark:bg-[#14141B]/92">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:pt-3">
          <button
            type="button"
            onClick={onBack}
            disabled={submitting}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-border bg-surface px-4 text-xs font-semibold text-ink transition hover:border-accent/40 hover:text-accent disabled:opacity-50 dark:border-white/10 dark:bg-elevated dark:hover:text-emerald-300"
          >
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            <span>Back</span>
          </button>

          <motion.button
            type="submit"
            disabled={submitting}
            whileHover={submitting ? undefined : { y: -1 }}
            whileTap={submitting ? undefined : { scale: 0.99 }}
            transition={SNAPPY_SPRING}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-ink shadow-sm shadow-primary/25 transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-55 sm:flex-none"
          >
            {submitting ? (
              <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
            ) : null}
            <span>
              {submitting
                ? "Launching Studio…"
                : "Save & Launch My Studio"}
            </span>
            {!submitting ? <ArrowRight aria-hidden="true" className="h-4 w-4" /> : null}
          </motion.button>
        </div>
      </div>
    </motion.form>
  );
}
