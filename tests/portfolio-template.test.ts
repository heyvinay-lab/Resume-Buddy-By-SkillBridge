import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PortfolioClassicTemplate } from "@/components/templates/PortfolioClassicTemplate";
import {
  DEFAULT_RESUME_TEMPLATE_ID,
  TEMPLATE_REGISTRY,
  resolveActiveTemplateId,
} from "@/components/templates/registry";
import { LEGACY_TEMPLATE_REGISTRY } from "@/components/templates/legacy/legacy-registry";
import { ACTIVE_TEMPLATE_IDS, DEFAULT_TEMPLATE_ID } from "@/types/resume";
import type { TailoredResumeContent } from "@/types/resume";

describe("Portfolio Classic A4 canonical template & legacy mapping", () => {
  it("sets classic (Portfolio Classic A4) as the sole active default template while preserving legacy snapshot", () => {
    expect(DEFAULT_TEMPLATE_ID).toBe("classic");
    expect(ACTIVE_TEMPLATE_IDS).toEqual(["classic"]);
    expect(DEFAULT_RESUME_TEMPLATE_ID).toBe("classic");
    expect(TEMPLATE_REGISTRY).toHaveLength(1);
    expect(TEMPLATE_REGISTRY[0]?.id).toBe("classic");
    expect(TEMPLATE_REGISTRY[0]?.columns).toBe(2);
    expect(resolveActiveTemplateId("portfolio-v1")).toBe("classic");
    expect(resolveActiveTemplateId("classic-ats")).toBe("classic");
    expect(resolveActiveTemplateId("technical")).toBe("classic");
    expect(LEGACY_TEMPLATE_REGISTRY).toHaveLength(8);
  });

  it("renders PortfolioClassicTemplate faithfully to Portfolio System source with dynamic sections, QR code, and dotted links", () => {
    const sample: TailoredResumeContent = {
      contact: {
        full_name: "Vinay Kumar",
        email: "vinay@example.com",
        phone: "+91 9876543210",
        location: "Kolkata, India",
        portfolio_url: "https://portfolio.example.dev/very-long-portfolio-slug",
        github_url: "https://github.com/example-user",
        linkedin_url: "https://linkedin.com/in/example-user",
      },
      qr_target_url: "https://portfolio.example.dev/very-long-portfolio-slug",
      summary: "Focused software engineer building responsive web and mobile products.",
      experience: [
        {
          id: "exp-1",
          user_id: "u1",
          item_type: "experience",
          title: "Software Engineer",
          subtitle: "SkillBridge",
          location: "Remote",
          start_date: "2024",
          end_date: null,
          is_current: true,
          bullets: ["Shipped accessible A4 resume layouts."],
          tags: [],
          metadata: {},
          sort_order: 0,
          created_at: "2026-01-01",
          updated_at: "2026-01-01",
        },
      ],
      projects: [
        {
          id: "proj-1",
          user_id: "u1",
          item_type: "project",
          title: "SwipePix",
          subtitle: "Android Media App",
          location: null,
          start_date: "2025",
          end_date: null,
          is_current: true,
          bullets: ["Engineered offline-first photo triage workflows."],
          tags: ["Kotlin", "Jetpack Compose"],
          metadata: { live_url: "https://example.dev/swipepix" },
          sort_order: 0,
          created_at: "2026-01-01",
          updated_at: "2026-01-01",
        },
      ],
      education: [
        {
          id: "edu-1",
          user_id: "u1",
          item_type: "education",
          title: "B.Tech in Computer Science",
          subtitle: "BBIT",
          location: null,
          start_date: "2023",
          end_date: "2027",
          is_current: false,
          bullets: [],
          tags: [],
          metadata: { gpa_or_score: "8.5/10", year_label: "2027" },
          sort_order: 0,
          created_at: "2026-01-01",
          updated_at: "2026-01-01",
        },
      ],
      skills: [
        {
          id: "sk-1",
          user_id: "u1",
          item_type: "skill",
          title: "Languages",
          subtitle: "",
          location: null,
          start_date: null,
          end_date: null,
          is_current: false,
          bullets: [],
          tags: ["TypeScript", "Kotlin"],
          metadata: {},
          sort_order: 0,
          created_at: "2026-01-01",
          updated_at: "2026-01-01",
        },
      ],
      certifications: [
        {
          id: "cert-1",
          user_id: "u1",
          item_type: "certification",
          title: "Kushal Yuva Program",
          subtitle: "BSDM",
          location: null,
          start_date: null,
          end_date: "2024",
          is_current: false,
          bullets: ["BS-CIT: 82.11%"],
          tags: [],
          metadata: {},
          sort_order: 0,
          created_at: "2026-01-01",
          updated_at: "2026-01-01",
        },
      ],
      achievements: [],
      languages: [{ name: "English", proficiency: "Fluent" }],
    };

    const html = renderToStaticMarkup(
      createElement(PortfolioClassicTemplate, {
        content: sample,
        spacingMode: "auto",
        interactiveLinks: true,
      })
    );

    expect(html).toContain('data-template="classic"');
    expect(html).toContain("Portfolio QR");
    expect(html).toContain("grid-cols-[minmax(0,63fr)_minmax(0,37fr)]");
    expect(html).toContain("border-b-2 border-slate-800");
    expect(html).toContain("border-dotted");
    expect(html).toContain("2025 – Present");
    expect(html).toContain("8.5/10");
    expect(html).toContain("2024");
    expect(html).toContain("English");
    expect(html).not.toContain('class="truncate"');
  });

  it("supports all dynamic sections, optional omission, reordering, and visibility toggles cleanly", () => {
    const dynamicDoc: TailoredResumeContent = {
      contact: {
        full_name: "Priya Longname-With-Multiple-Hyphens",
        email: "priya@example.org",
        phone: null,
        location: null,
        linkedin_url: "https://linkedin.com/in/priya",
        github_url: null,
        portfolio_url: null,
      },
      qr_target_url: null,
      summary: "Principal engineer specializing in distributed reliability.",
      experience: [
        {
          id: "exp-visible",
          user_id: "u1",
          item_type: "experience",
          title: "Principal Engineer",
          subtitle: "CloudScale",
          location: "Bengaluru",
          start_date: "2022",
          end_date: null,
          is_current: true,
          bullets: ["Architected multi-region failover across 12 clusters."],
          tags: [],
          metadata: {},
          sort_order: 0,
          created_at: "2026-01-01",
          updated_at: "2026-01-01",
        },
      ],
      projects: [],
      education: [],
      skills: [],
      certifications: [],
      achievements: [],
      languages: [],
      volunteer: [
        {
          id: "vol-1",
          user_id: "u1",
          item_type: "volunteer",
          title: "Mentor",
          subtitle: "Open Source India",
          location: null,
          start_date: "2021",
          end_date: "2024",
          is_current: false,
          bullets: ["Mentored 15 first-time contributors."],
          tags: [],
          metadata: {},
          sort_order: 0,
          created_at: "2026-01-01",
          updated_at: "2026-01-01",
        },
      ],
      publications: [
        {
          id: "pub-1",
          user_id: "u1",
          item_type: "publication",
          title: "Deterministic Queue Scheduling",
          subtitle: "Systems Conf",
          location: null,
          start_date: "2023",
          end_date: null,
          is_current: false,
          bullets: ["Published tail-latency findings under p99 load."],
          tags: [],
          metadata: { live_url: "https://example.org/paper" },
          sort_order: 0,
          created_at: "2026-01-01",
          updated_at: "2026-01-01",
        },
      ],
      custom_sections: [
        {
          id: "talks",
          title: "Selected Talks",
          entries: [
            {
              id: "talk-1",
              title: "Scaling Zero-Downtime Migrations",
              description: "Keynote walkthrough of schema compatibility.",
            },
          ],
        },
      ],
      layout: {
        section_order: ["talks", "volunteer", "publications", "experience"],
        hidden_sections: ["publications"],
        font: "default",
        font_size: 10,
        accent_color: "#7f13ec",
        margin_mm: 14,
        section_gap: 14,
        paper_size: "a4",
      },
    };

    const html = renderToStaticMarkup(
      createElement(PortfolioClassicTemplate, {
        content: dynamicDoc,
        spacingMode: "auto",
        interactiveLinks: true,
      })
    );

    expect(html).toContain("Selected Talks");
    expect(html).toContain("Volunteer Experience");
    expect(html).toContain("Professional Experience");
    expect(html).toContain("linkedin.com/in/priya");
    expect(html).not.toContain("Deterministic Queue Scheduling");
    expect(html).not.toContain("Education");
    expect(html).not.toContain("Technical Skills");
    expect(html).toContain("Portfolio QR");
    expect(html.indexOf("Selected Talks")).toBeLessThan(
      html.indexOf("Volunteer Experience")
    );
    expect(html.indexOf("Volunteer Experience")).toBeLessThan(
      html.indexOf("Professional Experience")
    );

    const noUrlHtml = renderToStaticMarkup(
      createElement(PortfolioClassicTemplate, {
        content: {
          ...dynamicDoc,
          contact: { ...dynamicDoc.contact, linkedin_url: null },
        },
        spacingMode: "auto",
        interactiveLinks: false,
      })
    );
    expect(noUrlHtml).not.toContain("Portfolio QR");
    expect(noUrlHtml).not.toContain(">Links<");
    expect(html).not.toContain("<header");
  });
});
