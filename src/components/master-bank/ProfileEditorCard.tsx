"use client";

import { useState, type FormEvent } from "react";
import { ChevronDown, ChevronUp, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { useToast } from "@/components/ui/ToastProvider";
import { updateProfile } from "@/lib/api/client";
import { safeRandomUuid } from "@/lib/uuid";
import type { LanguageEntry, Profile, SocialLinkEntry } from "@/types/resume";

interface ProfileEditorCardProps {
  profile: Profile;
  onProfileUpdated: (next: Profile) => void;
}

export function ProfileEditorCard({
  profile,
  onProfileUpdated,
}: ProfileEditorCardProps) {
  const { showToast } = useToast();
  const [expanded, setExpanded] = useState(true);
  const [saving, setSaving] = useState(false);

  const [fullName, setFullName] = useState(profile.full_name ?? "");
  const [email, setEmail] = useState(profile.email ?? "");
  const [phone, setPhone] = useState(profile.phone ?? "");
  const [location, setLocation] = useState(profile.location ?? "");
  const [linkedinUrl, setLinkedinUrl] = useState(profile.linkedin_url ?? "");
  const [githubUrl, setGithubUrl] = useState(profile.github_url ?? "");
  const [portfolioUrl, setPortfolioUrl] = useState(profile.portfolio_url ?? "");
  const [socialLinks, setSocialLinks] = useState<SocialLinkEntry[]>(
    profile.social_links ?? []
  );
  const [summary, setSummary] = useState(profile.summary ?? "");
  const [languages, setLanguages] = useState<LanguageEntry[]>(
    profile.languages ?? []
  );

  const addSocialLink = () => {
    setSocialLinks((prev) => [
      ...prev,
      { id: safeRandomUuid(), label: "", url: "" },
    ]);
  };

  const updateSocialLink = (
    idx: number,
    patch: Partial<SocialLinkEntry>
  ) => {
    setSocialLinks((prev) =>
      prev.map((entry, i) => (i === idx ? { ...entry, ...patch } : entry))
    );
  };

  const removeSocialLink = (idx: number) => {
    setSocialLinks((prev) => prev.filter((_, i) => i !== idx));
  };

  const addLanguage = () => {
    setLanguages((prev) => [...prev, { name: "", proficiency: "Professional" }]);
  };

  const updateLanguage = (
    idx: number,
    field: keyof LanguageEntry,
    value: string
  ) => {
    setLanguages((prev) =>
      prev.map((entry, i) => (i === idx ? { ...entry, [field]: value } : entry))
    );
  };

  const removeLanguage = (idx: number) => {
    setLanguages((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const cleanedLanguages = languages
        .map((l) => ({
          name: l.name.trim(),
          proficiency: l.proficiency.trim() || "Fluent",
        }))
        .filter((l) => l.name.length > 0);

      const cleanedSocialLinks = socialLinks
        .map((link) => ({
          id: link.id || safeRandomUuid(),
          label: link.label.trim(),
          url: link.url.trim(),
        }))
        .filter((link) => link.url.length > 0)
        .slice(0, 12);

      const res = await updateProfile(
        {
          full_name: fullName.trim(),
          email: email.trim() || null,
          phone: phone.trim() || null,
          location: location.trim() || null,
          linkedin_url: linkedinUrl.trim() || null,
          github_url: githubUrl.trim() || null,
          portfolio_url: portfolioUrl.trim() || null,
          social_links: cleanedSocialLinks,
          summary: summary.trim() || null,
          languages: cleanedLanguages,
        },
        (msg) => showToast({ type: "error", message: msg })
      );

      onProfileUpdated(res.profile);
      showToast({ type: "success", message: "Profile details saved." });
    } catch {
      // Handled by toast
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-2xl border border-border bg-surface shadow-2xs">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full items-center justify-between px-5 py-4 text-left"
      >
        <div>
          <p className="text-xs font-semibold text-accent dark:text-emerald-300">
            Resume Header & Summary
          </p>
          <h2 className="font-display text-lg font-bold text-ink">
            Profile, Links & Languages
          </h2>
        </div>
        {expanded ? (
          <ChevronUp className="h-4 w-4 text-ink-muted" />
        ) : (
          <ChevronDown className="h-4 w-4 text-ink-muted" />
        )}
      </button>

      {expanded ? (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 border-t border-border p-5"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-muted">
                Full Name
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Alex Example"
                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-muted">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-muted">
                Phone
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 202-555-0142"
                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-muted">
                Location
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Chicago, IL"
                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-muted">
                Portfolio URL (also powers QR code)
              </label>
              <input
                type="url"
                value={portfolioUrl}
                onChange={(e) => setPortfolioUrl(e.target.value)}
                placeholder="https://portfolio.example.test/"
                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-muted">
                GitHub URL
              </label>
              <input
                type="url"
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                placeholder="https://github.com/example-developer"
                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-muted">
                LinkedIn URL
              </label>
              <input
                type="url"
                value={linkedinUrl}
                onChange={(e) => setLinkedinUrl(e.target.value)}
                placeholder="https://linkedin.com/in/..."
                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F]"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-ink-muted">
                Social Links (X, Behance, Kaggle, Scholar, etc.)
              </span>
              <button
                type="button"
                disabled={socialLinks.length >= 12}
                onClick={addSocialLink}
                className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs font-semibold text-ink hover:border-accent hover:text-accent disabled:opacity-45 dark:border-white/10 dark:bg-elevated dark:hover:border-emerald-400/50 dark:hover:text-emerald-300"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Social Link
              </button>
            </div>

            {socialLinks.length === 0 ? (
              <p className="text-xs text-ink-muted">
                Add extra links here to include them automatically when creating resumes from your profile.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {socialLinks.map((link, idx) => (
                  <div
                    key={link.id}
                    className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-canvas p-2 dark:border-white/10"
                  >
                    <input
                      type="text"
                      maxLength={60}
                      value={link.label}
                      onChange={(e) =>
                        updateSocialLink(idx, { label: e.target.value })
                      }
                      placeholder="Label (e.g., Scholar)"
                      className="w-28 min-w-0 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink focus:border-accent focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F]"
                    />
                    <input
                      type="url"
                      maxLength={500}
                      value={link.url}
                      onChange={(e) =>
                        updateSocialLink(idx, { url: e.target.value })
                      }
                      placeholder="https://... or mailto:..."
                      className="min-w-0 flex-1 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink focus:border-accent focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F]"
                    />
                    <button
                      type="button"
                      onClick={() => removeSocialLink(idx)}
                      aria-label="Remove social link"
                      className="rounded-lg p-1.5 text-ink-muted hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-ink-muted">
              Base Professional Summary
            </label>
            <textarea
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Write your core career summary. AI tailoring will adapt it per Job Description."
              className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm leading-relaxed text-ink focus:border-accent focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F]"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-ink-muted">
                Languages
              </span>
              <button
                type="button"
                onClick={addLanguage}
                className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs font-semibold text-ink hover:border-accent hover:text-accent dark:border-white/10 dark:bg-elevated dark:hover:border-emerald-400/50 dark:hover:text-emerald-300"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Language
              </button>
            </div>

            {languages.length === 0 ? (
              <p className="text-xs text-ink-muted">
                No languages added yet (e.g., Hindi — Native/Fluent, English — Professional).
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {languages.map((lang, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-2 rounded-xl border border-border bg-canvas p-2"
                  >
                    <input
                      type="text"
                      value={lang.name}
                      onChange={(e) => updateLanguage(idx, "name", e.target.value)}
                      placeholder="Language"
                      className="min-w-0 flex-1 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink focus:border-accent focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F]"
                    />
                    <input
                      type="text"
                      value={lang.proficiency}
                      onChange={(e) =>
                        updateLanguage(idx, "proficiency", e.target.value)
                      }
                      placeholder="Proficiency"
                      className="min-w-0 flex-1 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink focus:border-accent focus:outline-none dark:border-white/10 dark:bg-[#0B0B0F]"
                    />
                    <button
                      type="button"
                      onClick={() => removeLanguage(idx)}
                      aria-label="Remove language"
                      className="rounded-lg p-1.5 text-ink-muted hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-ink px-4 py-2 text-xs font-semibold text-canvas transition hover:opacity-90 disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              Save Profile
            </button>
          </div>
        </form>
      ) : null}
    </section>
  );
}
