"use client";

import { ArrowDown, ArrowUp, Copy, GripVertical, Plus, Trash2 } from "lucide-react";
import { useRef } from "react";
import {
  DEFAULT_RESUME_LAYOUT, ENTRY_SECTIONS, newResumeEntry, resumeSectionIds, resumeSectionName, type EntrySection,
} from "@/lib/resume/document";
import type { MasterBankItem, ResumeLayout, ResumeTemplateId, TailoredResumeContact, TailoredResumeContent } from "@/types/resume";

export const inputClass = "w-full min-h-10 rounded-xl border border-border bg-canvas/55 px-3 py-2 text-sm text-ink placeholder:text-ink-muted/60 transition focus:border-accent/60 focus:bg-surface focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F] dark:focus:border-emerald-400 dark:focus:bg-[#14141B] dark:[color-scheme:dark]";
export const smallButton = "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border border-border bg-surface px-2.5 text-xs font-semibold text-ink transition hover:border-accent/35 hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/10 dark:hover:border-emerald-400/45 dark:hover:bg-white/[0.04]";

export function TextField({ label, value, max, onChange, multiline = false, type = "text" }: {
  label: string; value: string | null; max: number; onChange: (value: string) => void; multiline?: boolean; type?: string;
}) {
  return <label className="grid min-w-0 gap-1.5 text-sm font-medium">
    <span>{label}</span>
    {multiline
      ? <textarea rows={4} className={inputClass} maxLength={max} value={value ?? ""} onChange={(event) => onChange(event.target.value)} />
      : <input type={type} className={inputClass} maxLength={max} value={value ?? ""} onChange={(event) => onChange(event.target.value)} />}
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
  return <>
    <div className="grid gap-3 sm:grid-cols-2">
      <TextField label="Title" value={item.title} max={240} onChange={(title) => onChange({ title })} />
      <TextField label="Organization or subtitle" value={item.subtitle} max={240} onChange={(subtitle) => onChange({ subtitle })} />
      <TextField label="Start date" value={item.start_date} max={60} onChange={(start_date) => onChange({ start_date })} />
      <TextField label="End date" value={item.end_date} max={60} onChange={(end_date) => onChange({ end_date })} />
      <TextField label="Location" value={item.location} max={160} onChange={(location) => onChange({ location })} />
      <TextField label="Link" value={item.metadata.live_url ?? null} max={500} onChange={(live_url) => onChange({ metadata: { ...item.metadata, live_url } })} />
    </div>
    <label className="flex min-h-8 items-center gap-2 text-sm"><input type="checkbox" checked={item.is_current} onChange={(event) => onChange({ is_current: event.target.checked })} />Current</label>
    <TextField label="Details (one bullet per line)" max={16019} value={item.bullets.join("\n")} multiline onChange={(value) => onChange({ bullets: value.split("\n") })} />
    <label className="flex min-h-8 items-center gap-2 text-sm"><input type="checkbox" checked={item.metadata.visible !== false}
      onChange={(event) => onChange({ metadata: { ...item.metadata, visible: event.target.checked } })} />Show this entry on the resume</label>
  </>;
}

const contactFields: Array<{ key: Exclude<keyof TailoredResumeContact, "social_links">; name: string; max: number; type?: string }> = [
  { key: "full_name", name: "Full name", max: 160 },
  { key: "email", name: "Email", max: 200, type: "email" },
  { key: "phone", name: "Phone", max: 50, type: "tel" },
  { key: "location", name: "Location", max: 160 },
  { key: "portfolio_url", name: "Portfolio URL", max: 500 },
  { key: "linkedin_url", name: "LinkedIn URL", max: 500 },
  { key: "github_url", name: "GitHub URL", max: 500 },
];

export function ResumeFields({ content, template, userId, onChange }: {
  content: TailoredResumeContent; template: ResumeTemplateId; userId: string; onChange: (next: TailoredResumeContent) => void;
}) {
  const initialLayout = content.layout ?? DEFAULT_RESUME_LAYOUT;
  const sectionOrder = resumeSectionIds(content, template);
  const dragged = useRef<string | null>(null);
  const updateLayout = (patch: Partial<ResumeLayout>) => onChange({ ...content, layout: { ...initialLayout, ...patch } });
  const social = content.contact.social_links ?? [];
  const custom = content.custom_sections ?? [];

  return <div className="space-y-2">
    <details open className="rounded-2xl border border-border bg-surface">
      <summary className="cursor-pointer rounded-2xl px-4 py-3 font-display text-sm font-bold">Personal information</summary>
      <div className="grid gap-3 px-4 pb-4 sm:grid-cols-2">
        {contactFields.map(({ key, name, max, type }) => <TextField key={key} label={name} type={type}
          value={content.contact[key]} max={max} onChange={(value) => onChange({ ...content, contact: { ...content.contact, [key]: value } })} />)}
      </div>
      <div className="grid gap-3 px-4 pb-4">
        {social.map((link, index) => {
          const update = (patch: Partial<typeof link>) => onChange({ ...content, contact: { ...content.contact,
            social_links: social.map((item) => item.id === link.id ? { ...item, ...patch } : item) } });
          return <div key={link.id} className="grid gap-2 border-t border-border pt-3">
            <TextField label={`Link ${index + 1} label`} value={link.label} max={60} onChange={(label) => update({ label })} />
            <TextField label={`Link ${index + 1} URL`} value={link.url} max={500} onChange={(url) => update({ url })} />
            <button className={`${smallButton} justify-self-start`} aria-label={`Remove link ${index + 1}`} type="button"
              onClick={() => onChange({ ...content, contact: { ...content.contact, social_links: social.filter((item) => item.id !== link.id) } })}>Remove link</button>
          </div>;
        })}
        <button className={`${smallButton} justify-self-start`} type="button" disabled={social.length >= 12} onClick={() => onChange({
          ...content, contact: { ...content.contact, social_links: [...social, { id: crypto.randomUUID(), label: "", url: "" }] },
        })}><Plus className="size-4" />Add social link</button>
      </div>
    </details>

    {sectionOrder.map((id, index) => {
      const name = resumeSectionName(content, id);
      const hidden = initialLayout.hidden_sections.includes(id);
      const customSection = custom.find((section) => section.id === id);
      const sectionKey = Object.hasOwn(ENTRY_SECTIONS, id) ? id as EntrySection : null;
      const items = sectionKey ? content[sectionKey] ?? [] : [];
      const updateItems = (next: MasterBankItem[]) => sectionKey && onChange({ ...content, [sectionKey]: next.map((item, sort_order) => ({ ...item, sort_order })) });

      return <details key={id} className="rounded-2xl border border-border bg-surface" onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          if (dragged.current) updateLayout({ section_order: move(sectionOrder, sectionOrder.indexOf(dragged.current), index) });
          dragged.current = null;
        }}>
        <summary className="flex cursor-pointer list-none items-center gap-2 rounded-2xl px-4 py-3 font-display text-sm font-bold [&::-webkit-details-marker]:hidden">
          <span draggable onDragStart={(event) => {
            dragged.current = id;
            event.dataTransfer.effectAllowed = "move";
            event.dataTransfer.setData("text/plain", id);
          }} onDragEnd={() => { dragged.current = null; }} className="cursor-grab text-ink-muted" title="Drag to move this section"><GripVertical aria-hidden="true" className="size-4" /></span>
          {name}{hidden && <span className="text-xs font-medium text-ink-muted">(hidden)</span>}
          <span className="ml-auto text-sm text-ink-muted" aria-hidden="true">▾</span>
        </summary>
        <div className="grid gap-3 px-4 pb-4">
          <div className="flex flex-wrap items-center gap-1.5">
            <OrderButtons label={name} index={index} count={sectionOrder.length} onMove={(to) => updateLayout({ section_order: move(sectionOrder, index, to) })} />
            <label className="ml-1 flex min-h-10 items-center gap-2 text-sm">
              <input type="checkbox" checked={!hidden} onChange={() => updateLayout({
                hidden_sections: hidden ? initialLayout.hidden_sections.filter((item) => item !== id) : [...initialLayout.hidden_sections, id],
              })} />Show section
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
                  <button type="button" className={smallButton} disabled={languages.length >= 12} onClick={() => onChange({ ...content, languages: [...languages, { ...language, id: crypto.randomUUID() }] })}><Copy className="size-4" />Duplicate</button>
                  <button type="button" className={smallButton} onClick={() => onChange({ ...content, languages: languages.filter((_, slot) => itemIndex !== slot) })}><Trash2 className="size-4" />Remove</button>
                </div>
              </div>;
            })}
            <button type="button" className={smallButton} disabled={content.languages.length >= 12}
              onClick={() => onChange({ ...content, languages: [...content.languages, { id: crypto.randomUUID(), name: "", proficiency: "" }] })}><Plus className="size-4" />Add language</button>
          </>}
          {sectionKey && <>
            {items.map((item, itemIndex) => {
              const title = item.title || `Entry ${itemIndex + 1}`;
              return <details key={item.id} open className="rounded-lg border border-border">
                <summary className="cursor-pointer px-3 py-2 text-sm font-medium">{title}</summary>
                <div className="grid gap-3 p-3 pt-1">
                  <EntryFields item={item} skill={sectionKey === "skills"} onChange={(patch) => updateItems(items.map((entry) => entry.id === item.id ? { ...entry, ...patch } : entry))} />
                  <div className="flex flex-wrap gap-1.5">
                    <OrderButtons label={title} index={itemIndex} count={items.length} onMove={(to) => updateItems(move(items, itemIndex, to))} />
                    <button type="button" className={smallButton} disabled={items.length >= 100} onClick={() => updateItems([
                      ...items.slice(0, itemIndex + 1), { ...item, id: crypto.randomUUID() }, ...items.slice(itemIndex + 1),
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
                  <button type="button" className={smallButton} disabled={entries.length >= 20} onClick={() => save([...entries, { ...entry, id: crypto.randomUUID() }])}>Duplicate</button>
                  <button type="button" className={smallButton} onClick={() => save(entries.filter((item) => item.id !== entry.id))}>Remove</button>
                </div>
              </div>;
            })}
            <button type="button" className={smallButton} disabled={customSection.entries.length >= 20} onClick={() => onChange({
              ...content, custom_sections: custom.map((section) => section.id === id ? {
                ...section, entries: [...section.entries, { id: crypto.randomUUID(), title: "", description: "" }],
              } : section),
            })}>Add custom entry</button>
            <button type="button" className={smallButton} onClick={() => onChange({ ...content, custom_sections: custom.filter((section) => section.id !== id) })}>Remove section</button>
          </>}
        </div>
      </details>;
    })}
    <button type="button" className={smallButton} disabled={custom.length >= 12} onClick={() => onChange({
      ...content, custom_sections: [...custom, { id: crypto.randomUUID(), title: "Custom section", entries: [] }],
    })}><Plus className="size-4" />Add custom section</button>
  </div>;
}
