import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CareerProfileHeader } from "@/components/profile/CareerProfileHeader";
import {
  getSectionIndicator,
  ProfileSectionNav,
} from "@/components/profile/ProfileSectionNav";
import { ProfileSectionPagination } from "@/components/profile/ProfileSectionPagination";
import { RepeatableEntriesSection } from "@/components/profile/sections/RepeatableEntriesSection";
import {
  countPrimaryAndSocialLinks,
  countTechnicalSkills,
  formatEntryDateRange,
  getAdjacentProfileSections,
  isDraftEqual,
  normalizeSkillName,
  normalizeUrlInput,
  PROFILE_SECTIONS,
  profileToDraft,
  resolveProfileSection,
  sanitizeEntryBullets,
  validateDateRange,
  validateEmailField,
  validateProfileDraft,
  validateUrlField,
} from "@/components/profile/profile-sections";
import { PersonalInfoSection } from "@/components/profile/sections/PersonalInfoSection";
import { SummarySection } from "@/components/profile/sections/SummarySection";
import type { MasterBankItem, Profile } from "@/types/resume";

function makeProfile(overrides: Partial<Profile> = {}): Profile {
  const now = "2026-12-19T00:00:00.000Z";
  return {
    id: "user-1",
    email: "alex@example.test",
    full_name: "Alex Morgan",
    phone: "+1 202-555-0142",
    location: "Chicago, IL",
    linkedin_url: "https://linkedin.com/in/alexmorgan",
    github_url: "https://github.com/alexmorgan",
    portfolio_url: "https://alexmorgan.dev",
    social_links: [
      {
        id: "11111111-1111-4111-8111-111111111111",
        label: "LeetCode",
        url: "https://leetcode.com/u/alexmorgan",
      },
    ],
    summary: "Product-minded software engineer building accessible web tools.",
    languages: [{ name: "English", proficiency: "Native" }],
    is_guest: false,
    created_at: now,
    updated_at: now,
    ...overrides,
  };
}

function makeItem(overrides: Partial<MasterBankItem> = {}): MasterBankItem {
  const now = "2026-12-19T00:00:00.000Z";
  return {
    id: "22222222-2222-4222-8222-222222222222",
    user_id: "user-1",
    item_type: "experience",
    title: "Software Developer Intern",
    subtitle: "Example Company",
    location: "Remote",
    start_date: "May 2026",
    end_date: "July 2026",
    is_current: false,
    bullets: ["Implemented structured export checks."],
    tags: ["TypeScript", "Next.js"],
    metadata: {},
    sort_order: 0,
    created_at: now,
    updated_at: now,
    ...overrides,
  };
}

describe("Career Profile Redesign — Registry, Validation & Rendering", () => {
  it("exposes all 12 supported sections cleanly and safely resolves URL section queries", () => {
    expect(PROFILE_SECTIONS).toHaveLength(12);
    expect(resolveProfileSection(null)).toBe("personal");
    expect(resolveProfileSection("experience")).toBe("experience");
    expect(resolveProfileSection("#skills")).toBe("skill");
    expect(resolveProfileSection("projects")).toBe("project");
    expect(resolveProfileSection("javascript:alert(1)")).toBe("personal");
  });

  it("validates email, URLs (including bare domains & unsafe protocols), dates, and skills", () => {
    expect(validateEmailField("")).toBeNull();
    expect(validateEmailField("vinay@example.com")).toBeNull();
    expect(validateEmailField("not-an-email")).toBe("Enter a valid email address.");

    expect(validateUrlField("")).toBeNull();
    expect(validateUrlField("https://portfolio.example.test")).toBeNull();
    expect(validateUrlField("github.com/heyvinay-lab")).toBeNull();
    expect(normalizeUrlInput("github.com/heyvinay-lab")).toBe("https://github.com/heyvinay-lab");
    expect(validateUrlField("javascript:alert(1)")).toContain("valid website URL");
    expect(validateUrlField("data:text/html,<script>")).toContain("valid website URL");

    expect(validateDateRange("2023", "2027", false)).toBeNull();
    expect(validateDateRange("2026", "2024", false)).toBe(
      "End date cannot be earlier than start date."
    );
    expect(validateDateRange("2026", "2024", true)).toBeNull();
    expect(validateDateRange("May 2026", "Mar 2026", false)).toBe(
      "End date cannot be earlier than start date."
    );

    expect(normalizeSkillName("  Next.js   App   Router ")).toBe("Next.js App Router");

    const draftA = profileToDraft(makeProfile({ portfolio_url: "https://alexmorgan.dev" }));
    const draftB = profileToDraft(makeProfile({ portfolio_url: "https://alexmorgan.dev/" }));
    expect(isDraftEqual(draftA, draftB)).toBe(true);
  });

  it("detects duplicate links across primary and additional social links and computes accurate counts", () => {
    const profile = makeProfile({
      social_links: [
        {
          id: "11111111-1111-4111-8111-111111111111",
          label: "GitHub Duplicate",
          url: "https://github.com/alexmorgan",
        },
      ],
    });
    const draft = profileToDraft(profile);
    const validation = validateProfileDraft(draft);

    expect(validation.hasErrors).toBe(true);
    expect(validation.socialLinkErrors["11111111-1111-4111-8111-111111111111"]).toContain(
      "already exists"
    );
    expect(countPrimaryAndSocialLinks(draft)).toBe(4);

    const skillItems = [
      makeItem({ id: "s1", item_type: "skill", title: "Languages", tags: ["TS", "Python", "SQL"] }),
      makeItem({ id: "s2", item_type: "skill", title: "Tools", tags: ["Git", "Docker"] }),
    ];
    expect(countTechnicalSkills(skillItems)).toBe(5);
  });

  it("renders compact Career Profile header without breadcrumbs or permanent banner", () => {
    const html = renderToStaticMarkup(
      createElement(CareerProfileHeader, {
        saveStatus: "saved",
        saveError: null,
        hasValidationErrors: false,
        onSaveNow: () => {},
        onOpenImport: () => {},
        onQuickAddSection: () => {},
      })
    );

    expect(html).toContain("Career Profile");
    expect(html).toContain("Manage your details once. Reuse them across your resumes.");
    expect(html).toContain("How Career Profile works");
    expect(html).toContain("All changes saved");
    expect(html).toContain("Import Resume");
    expect(html).toContain("Add Entry");
    expect(html).not.toContain("My Resumes &gt;");
    expect(html).not.toContain("Permanent source of truth:");

    const errorHtml = renderToStaticMarkup(
      createElement(CareerProfileHeader, {
        saveStatus: "error",
        saveError: "Network timeout",
        hasValidationErrors: false,
        onSaveNow: () => {},
        onOpenImport: () => {},
        onQuickAddSection: () => {},
      })
    );
    expect(errorHtml).toContain("Couldn&#x27;t save — retry");
  });

  it("shows completion checkmarks only when criteria hold and displays warning indicators on errors", () => {
    const draft = profileToDraft(makeProfile());
    const items = [
      makeItem({ id: "e1", item_type: "education", title: "B.Tech CSE" }),
      makeItem({ id: "s1", item_type: "skill", title: "Languages", tags: ["TS", "Python"] }),
    ];
    const valid = validateProfileDraft(draft);

    expect(getSectionIndicator("personal", draft, items, valid)).toEqual({ kind: "check" });
    expect(getSectionIndicator("summary", draft, items, valid)).toEqual({ kind: "check" });
    expect(getSectionIndicator("education", draft, items, valid)).toEqual({
      kind: "count",
      count: 1,
    });
    expect(getSectionIndicator("skill", draft, items, valid)).toEqual({
      kind: "count",
      count: 2,
    });

    const emptyPersonal = { ...draft, full_name: "", summary: "" };
    expect(getSectionIndicator("personal", emptyPersonal, items, valid)).toEqual({ kind: "none" });
    expect(getSectionIndicator("summary", emptyPersonal, items, valid)).toEqual({ kind: "none" });

    const brokenEmailDraft = { ...draft, email: "bad-email" };
    const brokenValidation = validateProfileDraft(brokenEmailDraft);
    expect(getSectionIndicator("personal", brokenEmailDraft, items, brokenValidation)).toEqual({
      kind: "warning",
    });

    const navHtml = renderToStaticMarkup(
      createElement(ProfileSectionNav, {
        activeSection: "education",
        onSelectSection: () => {},
        draft,
        items,
        validation: valid,
      })
    );
    expect(navHtml).toContain("Personal");
    expect(navHtml).toContain("Career");
    expect(navHtml).toContain("Additional");
    expect(navHtml).toContain("Volunteering");
    expect(navHtml).toContain("Publications");
  });

  it("renders PersonalInfo and Summary sections with semantic inputs and no fake AI buttons", () => {
    const draft = profileToDraft(makeProfile());
    const personalHtml = renderToStaticMarkup(
      createElement(PersonalInfoSection, {
        draft,
        onChange: () => {},
        emailError: null,
        isDirty: false,
        isSaving: false,
        onSaveNow: () => {},
        onReset: () => {},
      })
    );
    expect(personalHtml).toContain('autoComplete="name"');
    expect(personalHtml).toContain('type="email"');
    expect(personalHtml).toContain('type="tel"');

    const summaryHtml = renderToStaticMarkup(
      createElement(SummarySection, {
        draft,
        onChange: () => {},
        summaryError: null,
        isDirty: false,
        isSaving: false,
        onSaveNow: () => {},
        onReset: () => {},
      })
    );
    expect(summaryHtml).toContain("Summarize your experience, strengths and career goals.");
    expect(summaryHtml).toContain("2,500 chars");
    expect(summaryHtml).not.toContain("Improve summary");
  });

  it("eliminates sidebar internal scrollbar, prevents empty education dividers, removes verified-grade claims, and derives Previous/Next pagination cleanly", () => {
    const draft = profileToDraft(makeProfile());
    const items = [
      makeItem({
        id: "edu-1",
        item_type: "education",
        title: "Bachelor of Technology — Computer Science and Engineering",
        subtitle: "Budge Budge Institute of Technology",
        location: "Kolkata",
        start_date: "2023",
        end_date: "2027",
        bullets: ["   ", "<p><br></p>", "&nbsp;"],
        tags: [],
        metadata: { gpa_or_score: "CGPA: 6.54/10" },
      }),
      makeItem({
        id: "edu-2",
        item_type: "education",
        title: "Class XII",
        subtitle: "R.P.S. College, Patna",
        location: null,
        start_date: null,
        end_date: "2023",
        bullets: [],
        tags: [],
        metadata: { gpa_or_score: "70.4%" },
      }),
    ];
    const valid = validateProfileDraft(draft);

    const navHtml = renderToStaticMarkup(
      createElement(ProfileSectionNav, {
        activeSection: "education",
        onSelectSection: () => {},
        draft,
        items,
        validation: valid,
      })
    );
    expect(navHtml).not.toContain("md:max-h-[calc(100vh-108px)]");
    expect(navHtml).not.toContain("md:overflow-y-auto");

    expect(sanitizeEntryBullets(["  ", "<p><br></p>", "&nbsp;", "Real bullet"])).toEqual([
      "Real bullet",
    ]);
    expect(formatEntryDateRange({ endDate: "2023" })).toBe("2023");
    expect(formatEntryDateRange({ startDate: "2023", endDate: "2027" })).toBe("2023 – 2027");
    expect(formatEntryDateRange({ startDate: "May 2026", isCurrent: true })).toBe(
      "May 2026 – Present"
    );

    const eduHtml = renderToStaticMarkup(
      createElement(RepeatableEntriesSection, {
        itemType: "education",
        items,
        pendingDraft: null,
        onPendingDraftChange: () => {},
        focusFormSignal: 0,
        onCreateEntry: async () => null,
        onUpdateEntry: async () => null,
        onDuplicateEntry: async () => null,
        onDeleteEntry: async () => false,
        onReorderEntries: async () => {},
      })
    );
    expect(eduHtml.toLowerCase()).not.toContain("verified grades");
    expect(eduHtml).not.toContain("Details (");
    expect(eduHtml).toContain("2023 · 70.4%");

    const emptyVolunteerHtml = renderToStaticMarkup(
      createElement(RepeatableEntriesSection, {
        itemType: "volunteer",
        items,
        pendingDraft: null,
        onPendingDraftChange: () => {},
        focusFormSignal: 0,
        onCreateEntry: async () => null,
        onUpdateEntry: async () => null,
        onDuplicateEntry: async () => null,
        onDeleteEntry: async () => false,
        onReorderEntries: async () => {},
      })
    );
    expect(emptyVolunteerHtml.match(/Add Volunteering/g)).toHaveLength(1);

    expect(getAdjacentProfileSections("personal").prev).toBeNull();
    expect(getAdjacentProfileSections("personal").next?.id).toBe("summary");
    expect(getAdjacentProfileSections("education").prev?.id).toBe("links");
    expect(getAdjacentProfileSections("education").next?.id).toBe("experience");
    expect(getAdjacentProfileSections("publication").next).toBeNull();

    const eduPaginationHtml = renderToStaticMarkup(
      createElement(ProfileSectionPagination, {
        activeSection: "education",
        onSelectSection: () => {},
      })
    );
    expect(eduPaginationHtml).toContain("Links &amp; Profiles");
    expect(eduPaginationHtml).toContain("Work Experience");
  });
});
