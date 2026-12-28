"use client";

import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  Code2,
  Copy,
  Eye,
  EyeOff,
  Globe,
  GripVertical,
  Link2,
  Mail,
  MapPin,
  Phone,
  Plus,
  Trash2,
  User,
  type LucideIcon,
} from "lucide-react";
import { useId, useRef, useState } from "react";
import {
  validateDateRange,
  validateEmailField,
  validatePhoneField,
  validateUrlField,
} from "@/components/profile/profile-sections";
import {
  DEFAULT_RESUME_LAYOUT, ENTRY_SECTIONS, newResumeEntry, resumeSectionIds, resumeSectionName, type EntrySection,
} from "@/lib/resume/document";
import { safeRandomUuid } from "@/lib/uuid";
import type { MasterBankItem, ResumeLayout, ResumeTemplateId, TailoredResumeContact, TailoredResumeContent } from "@/types/resume";

export const inputClass = "w-full min-h-11 sm:min-h-10 rounded-lg border border-border bg-canvas/55 px-3 py-2 text-base sm:text-sm text-ink placeholder:text-ink-muted/55 transition focus:border-emerald-500/60 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-white/[0.09] dark:bg-[#1E1E28] dark:focus:border-emerald-500/60 dark:focus:bg-[#232330] dark:focus:ring-emerald-500/20 dark:[color-scheme:dark]";
export const smallButton = "inline-flex min-h-11 sm:min-h-9 items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-3 sm:px-2.5 text-xs font-semibold text-ink transition hover:border-accent/35 hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/[0.09] dark:bg-[#1A1A23] dark:hover:border-emerald-400/45 dark:hover:bg-white/[0.05]";

export function TextField({
  label,
  value,
  max,
  onChange,
  multiline = false,
  type = "text",
  placeholder,
  icon: Icon,
  error,
}: {
  label: string;
  value: string | null;
  max: number;
  onChange: (value: string) => void;
  multiline?: boolean;
  type?: string;
  placeholder?: string;
  icon?: LucideIcon;
  error?: string | null;
}) {
  const errorId = useId();
  return <label className="grid min-w-0 gap-1.5">
    <span className="text-xs font-medium text-ink-muted">{label}</span>
    {multiline ? (
      <textarea
        rows={4}
        placeholder={placeholder}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        className={`${inputClass} ${error ? "border-rose-400 focus-visible:border-rose-500" : ""}`}
        maxLength={max}
        value={value ?? ""}
        onChange={(event) => onChange(event.target.value)}
      />
    ) : (
      <div className="relative flex items-center">
        {Icon ? (
          <Icon
            aria-hidden="true"
            className="pointer-events-none absolute left-3 h-3.5 w-3.5 shrink-0 text-ink-muted/75"
          />
        ) : null}
        <input
          type={type}
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          className={`${inputClass} ${Icon ? "pl-8" : ""} ${
            error ? "border-rose-400 focus-visible:border-rose-500" : ""
          }`}
          maxLength={max}
          value={value ?? ""}
          onChange={(event) => onChange(event.target.value)}
        />
      </div>
    )}
    {error ? (
      <span id={errorId} role="alert" className="text-[11px] font-medium text-rose-700 dark:text-rose-300">
        {error}
      </span>
    ) : null}
  </label>;
}

function move<T>(items: T[], from: number, to: number): T[] {
  if (from < 0 || to < 0 || to >= items.length || from === to) return items;
  const next = [...items];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

function OrderButtons({ label, index, count, onMove }: {
  label: string; index: number; count: number; onMove: (index: number) => void;
}) {
  return <>
    <button aria-label={`Move ${label} up`} title="Move up" type="button" className={smallButton} disabled={index === 0} onClick={() => onMove(index - 1)}><ArrowUp className="size-4" /></button>
    <button aria-label={`Move ${label} down`} title="Move down" type="button" className={smallButton} disabled={index === count - 1} onClick={() => onMove(index + 1)}><ArrowDown className="size-4" /></button>
  </>;
}

function EntryFields({ item, onChange, skill }: { item: MasterBankItem; onChange: (patch: Partial<MasterBankItem>) => void; skill: boolean }) {
  if (skill) return <>
    <TextField label="Skill group" value={item.title} max={240} onChange={(title) => onChange({ title })} />
    <TextField label="Skills (one per line)" max={3239} value={item.tags.join("\n")} multiline onChange={(value) => onChange({ tags: value.split("\n") })} />
  </>;
  const dateError = validateDateRange(item.start_date ?? "", item.end_date ?? "", item.is_current);
  const linkError = validateUrlField(item.metadata.live_url ?? "");
  return <>
    <div className="grid gap-3 sm:grid-cols-2">
      <TextField label="Title" value={item.title} max={240} onChange={(title) => onChange({ title })} />
      <TextField label="Organization or subtitle" value={item.subtitle} max={240} onChange={(subtitle) => onChange({ subtitle })} />
      <TextField label="Start date" value={item.start_date} max={60} onChange={(start_date) => onChange({ start_date })} />
      <TextField label="End date" value={item.end_date} max={60} error={dateError} onChange={(end_date) => onChange({ end_date })} />
      <TextField label="Location" value={item.location} max={160} placeholder="Remote or City" onChange={(location) => onChange({ location })} />
      <TextField label="Link" value={item.metadata.live_url ?? null} max={500} placeholder="github.com/user/repo" icon={Link2} error={linkError} onChange={(live_url) => onChange({ metadata: { ...item.metadata, live_url } })} />
    </div>
    <label className="flex min-h-8 items-center gap-2 text-sm"><input type="checkbox" checked={item.is_current} onChange={(event) => onChange({ is_current: event.target.checked })} />Current</label>
    <TextField label="Details (one bullet per line)" max={16019} value={item.bullets.join("\n")} multiline onChange={(value) => onChange({ bullets: value.split("\n") })} />
    <label className="flex min-h-8 items-center gap-2 text-sm"><input type="checkbox" checked={item.metadata.visible !== false}
      onChange={(event) => onChange({ metadata: { ...item.metadata, visible: event.target.checked } })} />Show this entry on the resume</label>
  </>;
}

const contactFields: Array<{
  key: Exclude<keyof TailoredResumeContact, "social_links">;
  name: string;
  max: number;
  type?: string;
  placeholder: string;
  icon: LucideIcon;
}> = [
  { key: "full_name", name: "Full name", max: 160, placeholder: "Alex Rivera", icon: User },
  { key: "email", name: "Email", max: 200, type: "email", placeholder: "alex@example.com", icon: Mail },
  { key: "phone", name: "Phone", max: 50, type: "tel", placeholder: "+1 (555) 234-5678", icon: Phone },
  { key: "location", name: "Location", max: 160, placeholder: "City, Country", icon: MapPin },
  { key: "portfolio_url", name: "Portfolio URL", max: 500, placeholder: "portfolio.yourname.dev", icon: Globe },
  { key: "linkedin_url", name: "LinkedIn URL", max: 500, placeholder: "linkedin.com/in/yourname", icon: Link2 },
  { key: "github_url", name: "GitHub URL", max: 500, placeholder: "github.com/username", icon: Code2 },
];

const ENTRY_UNIT_LABELS: Record<EntrySection, [string, string]> = {
  experience: ["role", "roles"],
  projects: ["project", "projects"],
  education: ["entry", "entries"],
  skills: ["group", "groups"],
  certifications: ["cert", "certs"],
  achievements: ["item", "items"],
  volunteer: ["entry", "entries"],
  publications: ["entry", "entries"],
};

function formatCountLabel(count: number, singular: string, plural: string): string {
  if (count === 0) return "Empty";
  return `${count} ${count === 1 ? singular : plural}`;
}

export function ResumeFields({
  content,
  template,
  userId,
  onChange,
  onNotifyRemoved,
}: {
  content: TailoredResumeContent;
  template: ResumeTemplateId;
  userId: string;
  onChange: (next: TailoredResumeContent) => void;
  onNotifyRemoved?: (label: string, onRestore: () => void) => void;
}) {
  const initialLayout = content.layout ?? DEFAULT_RESUME_LAYOUT;
  const sectionOrder = resumeSectionIds(content, template);
  const dragged = useRef<string | null>(null);
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({});
  const updateLayout = (patch: Partial<ResumeLayout>) => onChange({ ...content, layout: { ...initialLayout, ...patch } });
  const social = content.contact.social_links ?? [];
  const custom = content.custom_sections ?? [];

  return <div className="space-y-2.5">
    <details open className="group rounded-2xl border border-border bg-surface dark:border-white/[0.08]">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-2xl px-4 py-3 font-display text-sm font-bold text-ink [&::-webkit-details-marker]:hidden">
        <span>Personal information</span>
        <ChevronDown
          aria-hidden="true"
          className="h-4 w-4 shrink-0 text-ink-muted transition-transform duration-150 group-open:rotate-180"
        />
      </summary>
      <div className="grid gap-3 px-4 pb-4 sm:grid-cols-2">
        {contactFields.filter(({ key }) => !key.endsWith("_url")).map(({ key, name, max, type, placeholder, icon }) => {
          const val = content.contact[key] ?? "";
          const fieldError =
            key === "email"
              ? validateEmailField(val)
              : key === "phone"
                ? validatePhoneField(val)
                : null;
          return (
            <TextField
              key={key}
              label={name}
              type={type}
              placeholder={placeholder}
              icon={icon}
              value={content.contact[key]}
              max={max}
              error={fieldError}
              onChange={(value) => onChange({ ...content, contact: { ...content.contact, [key]: value } })}
            />
          );
        })}
      </div>
      <details className="px-4 pb-4">
        <summary className="cursor-pointer py-2 text-sm font-semibold">Social links (optional)</summary>
        <div className="grid gap-3 pt-2">
        {contactFields.filter(({ key }) => key.endsWith("_url")).map(({ key, name, max, type, placeholder, icon }) => (
          <TextField
            key={key}
            label={name}
            type={type}
            placeholder={placeholder}
            icon={icon}
            value={content.contact[key]}
            max={max}
            error={validateUrlField(content.contact[key] ?? "")}
            onChange={(value) => onChange({ ...content, contact: { ...content.contact, [key]: value } })}
          />
        ))}
        {social.map((link, index) => {
          const update = (patch: Partial<typeof link>) => onChange({ ...content, contact: { ...content.contact,
            social_links: social.map((item) => item.id === link.id ? { ...item, ...patch } : item) } });
          return <div key={link.id} className="grid gap-2 border-t border-border pt-3 dark:border-white/[0.08]">
            <TextField label={`Link ${index + 1} label`} placeholder="e.g. Dribbble or Website" value={link.label} max={60} onChange={(label) => update({ label })} />
            <TextField label={`Link ${index + 1} URL`} placeholder="dribbble.com/yourname" icon={Link2} value={link.url} max={500} error={validateUrlField(link.url)} onChange={(url) => update({ url })} />
            <button className={`${smallButton} justify-self-start`} aria-label={`Remove link ${index + 1}`} type="button"
              onClick={() => onChange({ ...content, contact: { ...content.contact, social_links: social.filter((item) => item.id !== link.id) } })}>Remove link</button>
          </div>;
        })}
        <button className={`${smallButton} justify-self-start`} type="button" disabled={social.length >= 12} onClick={() => onChange({
          ...content, contact: { ...content.contact, social_links: [...social, { id: safeRandomUuid(), label: "", url: "" }] },
        })}><Plus className="size-4" />Add social link</button>
        </div>
      </details>
    </details>

    {sectionOrder.map((id, index) => {
      const name = resumeSectionName(content, id);
      const hidden = initialLayout.hidden_sections.includes(id);
      const customSection = custom.find((section) => section.id === id);
      const sectionKey = Object.hasOwn(ENTRY_SECTIONS, id) ? id as EntrySection : null;
      const items = sectionKey ? content[sectionKey] ?? [] : [];
      const updateItems = (next: MasterBankItem[]) => sectionKey && onChange({ ...content, [sectionKey]: next.map((item, sort_order) => ({ ...item, sort_order })) });
      const statusText = id === "summary"
        ? content.summary.trim() ? "Filled" : "Empty"
        : id === "languages"
          ? formatCountLabel(content.languages.length, "language", "languages")
          : sectionKey
            ? formatCountLabel(items.length, ENTRY_UNIT_LABELS[sectionKey][0], ENTRY_UNIT_LABELS[sectionKey][1])
            : customSection
              ? formatCountLabel(customSection.entries.length, "entry", "entries")
              : "";
      const toggleVisibility = () =>
        updateLayout({
          hidden_sections: hidden
            ? initialLayout.hidden_sections.filter((item) => item !== id)
            : [...initialLayout.hidden_sections, id],
        });

      const isOpen = Boolean(expandedSections[id]);
      const panelId = `rb-section-panel-${id}`;
      return <div key={id} className="rounded-2xl border border-border bg-surface dark:border-white/[0.08]" onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          if (dragged.current) updateLayout({ section_order: move(sectionOrder, sectionOrder.indexOf(dragged.current), index) });
          dragged.current = null;
        }}>
        <div className="flex items-center gap-1.5 rounded-2xl px-4 py-2.5">
          <span draggable onDragStart={(event) => {
            dragged.current = id;
            event.dataTransfer.effectAllowed = "move";
            event.dataTransfer.setData("text/plain", id);
          }} onDragEnd={() => { dragged.current = null; }} className="cursor-grab text-ink-muted" title="Drag to move this section"><GripVertical aria-hidden="true" className="size-4" /></span>
          <button
            type="button"
            aria-expanded={isOpen}
            aria-controls={panelId}
            onClick={() => setExpandedSections((prev) => ({ ...prev, [id]: !prev[id] }))}
            className="flex min-h-8 min-w-0 flex-1 items-center gap-2 rounded-md text-left font-display text-sm font-bold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
          >
            <span className={`min-w-0 truncate ${hidden ? "text-ink-muted line-through decoration-ink-muted/50" : ""}`}>{name}</span>
            {statusText ? (
              <span className="ml-auto shrink-0 text-[11px] font-medium text-ink-muted">
                {hidden ? `Hidden · ${statusText}` : statusText}
              </span>
            ) : null}
            <ChevronDown
              aria-hidden="true"
              className={`${statusText ? "" : "ml-auto"} h-4 w-4 shrink-0 text-ink-muted transition-transform duration-150 ${isOpen ? "rotate-180" : ""}`}
            />
          </button>
          <button
            type="button"
            onClick={toggleVisibility}
            aria-label={hidden ? `Show ${name} section` : `Hide ${name} section`}
            aria-pressed={!hidden}
            title={hidden ? "Show section on resume" : "Hide section from resume & PDF"}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-canvas hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 dark:hover:bg-white/[0.06]"
          >
            {hidden ? (
              <EyeOff aria-hidden="true" className="h-3.5 w-3.5" />
            ) : (
              <Eye aria-hidden="true" className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
        {isOpen ? <div id={panelId} className="grid gap-3 px-4 pb-4">
          <div className="flex flex-wrap items-center gap-1.5">
            <OrderButtons label={name} index={index} count={sectionOrder.length} onMove={(to) => updateLayout({ section_order: move(sectionOrder, index, to) })} />
            <label className="ml-1 flex min-h-9 cursor-pointer items-center gap-2 text-xs font-medium text-ink-muted">
              <input type="checkbox" checked={!hidden} onChange={toggleVisibility} />Show section
            </label>
          </div>
          {id === "summary" && <TextField label="Summary" value={content.summary} max={2500} multiline onChange={(summary) => onChange({ ...content, summary })} />}
          {id === "languages" && <>
            {content.languages.map((language, itemIndex) => {
              const languages = content.languages;
              const patch = (update: Partial<typeof language>) => onChange({
                ...content, languages: languages.map((entry, slot) => itemIndex === slot ? { ...entry, ...update } : entry),
              });
              return <div key={language.id ?? itemIndex} className="grid gap-2 border-t border-border pt-3">
                <TextField label="Language" value={language.name} max={80} onChange={(name) => patch({ name })} />
                <TextField label="Proficiency" value={language.proficiency} max={80} onChange={(proficiency) => patch({ proficiency })} />
                <div className="flex flex-wrap gap-1.5">
                  <OrderButtons label={language.name || "language"} index={itemIndex} count={languages.length}
                    onMove={(to) => onChange({ ...content, languages: move(languages, itemIndex, to) })} />
                  <button type="button" className={smallButton} disabled={languages.length >= 12} onClick={() => onChange({ ...content, languages: [...languages, { ...language, id: safeRandomUuid() }] })}><Copy className="size-4" />Duplicate</button>
                  <button type="button" className={smallButton} onClick={() => onChange({ ...content, languages: languages.filter((_, slot) => itemIndex !== slot) })}><Trash2 className="size-4" />Remove</button>
                </div>
              </div>;
            })}
            <button type="button" className={smallButton} disabled={content.languages.length >= 12}
              onClick={() => onChange({ ...content, languages: [...content.languages, { id: safeRandomUuid(), name: "", proficiency: "" }] })}><Plus className="size-4" />Add language</button>
          </>}
          {sectionKey && <>
            {items.map((item, itemIndex) => {
              const title = item.title || `Entry ${itemIndex + 1}`;
              return <details key={item.id} open className="group/item rounded-lg border border-border dark:border-white/[0.08]">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-sm font-medium [&::-webkit-details-marker]:hidden">
                  <span className="truncate">{title}</span>
                  <ChevronDown aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-ink-muted transition-transform duration-150 group-open/item:rotate-180" />
                </summary>
                <div className="grid gap-3 p-3 pt-1">
                  <EntryFields item={item} skill={sectionKey === "skills"} onChange={(patch) => updateItems(items.map((entry) => entry.id === item.id ? { ...entry, ...patch } : entry))} />
                  <div className="flex flex-wrap gap-1.5">
                    <OrderButtons label={title} index={itemIndex} count={items.length} onMove={(to) => updateItems(move(items, itemIndex, to))} />
                    <button type="button" className={smallButton} disabled={items.length >= 100} onClick={() => updateItems([
                      ...items.slice(0, itemIndex + 1), { ...item, id: safeRandomUuid() }, ...items.slice(itemIndex + 1),
                    ])}><Copy className="size-4" />Duplicate</button>
                    <button type="button" className={smallButton} onClick={() => updateItems(items.filter((entry) => entry.id !== item.id))}><Trash2 className="size-4" />Remove</button>
                  </div>
                </div>
              </details>;
            })}
            <button type="button" className={smallButton} disabled={items.length >= 100}
              onClick={() => updateItems([...items, newResumeEntry(userId, ENTRY_SECTIONS[sectionKey][1], "", items.length)])}><Plus className="size-4" />Add entry</button>
          </>}
          {customSection && <>
            <TextField label="Section title" value={customSection.title} max={100} onChange={(title) => onChange({
              ...content, custom_sections: custom.map((section) => section.id === id ? { ...section, title } : section),
            })} />
            {customSection.entries.map((entry, itemIndex) => {
              const entries = customSection.entries;
              const save = (replacement: typeof entries) => onChange({
                ...content, custom_sections: custom.map((section) => section.id === id ? { ...section, entries: replacement } : section),
              });
              const patch = (change: Partial<typeof entry>) => save(entries.map((item) => item.id === entry.id ? { ...item, ...change } : item));
              return <div key={entry.id} className="grid gap-3 border-t border-border pt-3">
                <TextField label="Entry title" value={entry.title} max={240} onChange={(title) => patch({ title })} />
                <TextField label="Description" value={entry.description} max={2500} multiline onChange={(description) => patch({ description })} />
                <div className="flex flex-wrap gap-1.5">
                  <OrderButtons label={entry.title || "entry"} index={itemIndex} count={entries.length} onMove={(to) => save(move(entries, itemIndex, to))} />
                  <button type="button" className={smallButton} disabled={entries.length >= 20} onClick={() => save([...entries, { ...entry, id: safeRandomUuid() }])}>Duplicate</button>
                  <button type="button" className={smallButton} onClick={() => save(entries.filter((item) => item.id !== entry.id))}>Remove</button>
                </div>
              </div>;
            })}
            <button type="button" className={smallButton} disabled={customSection.entries.length >= 20} onClick={() => onChange({
              ...content, custom_sections: custom.map((section) => section.id === id ? {
                ...section, entries: [...section.entries, { id: safeRandomUuid(), title: "", description: "" }],
              } : section),
            })}>Add custom entry</button>
            <button
              type="button"
              className={smallButton}
              onClick={() => {
                const sectionToRestore = customSection;
                const previousOrder = [...initialLayout.section_order];
                const nextCustom = custom.filter((section) => section.id !== id);
                onChange({ ...content, custom_sections: nextCustom });
                onNotifyRemoved?.(sectionToRestore.title.trim() || "Custom section", () => {
                  onChange({
                    ...content,
                    custom_sections: [...nextCustom, sectionToRestore],
                    layout: { ...initialLayout, section_order: previousOrder },
                  });
                });
              }}
            >
              Remove section
            </button>
          </>}
        </div> : null}
      </div>;
    })}
    <button type="button" className={smallButton} disabled={custom.length >= 12} onClick={() => onChange({
      ...content, custom_sections: [...custom, { id: safeRandomUuid(), title: "Custom section", entries: [] }],
    })}><Plus className="size-4" />Add custom section</button>
  </div>;
}
