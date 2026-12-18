import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PortfolioV1Template } from "@/components/templates/PortfolioV1Template";
import {
  DEFAULT_RESUME_TEMPLATE_ID,
  TEMPLATE_REGISTRY,
} from "@/components/templates/registry";
import type { TailoredResumeContent } from "@/types/resume";

describe("Portfolio Two-Column A4 default & layout polish", () => {
  it("sets portfolio-v1 (Portfolio Two-Column A4) as default and first in TEMPLATE_REGISTRY", () => {
    expect(DEFAULT_RESUME_TEMPLATE_ID).toBe("portfolio-v1");
    expect(TEMPLATE_REGISTRY[0]?.id).toBe("portfolio-v1");
    expect(TEMPLATE_REGISTRY[0]?.columns).toBe(2);
  });

  it("renders PortfolioV1Template with divider, structured education/cert dates, QR code, and non-truncated links", () => {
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
      createElement(PortfolioV1Template, {
        content: sample,
        spacingMode: "auto",
        interactiveLinks: true,
      })
    );

    expect(html).toContain('data-template="portfolio-v1"');
    expect(html).toContain("Portfolio QR");
    expect(html).toContain("border-l border-slate-200/90");
    expect(html).toContain("2025 – Present");
    expect(html).toContain("8.5/10");
    expect(html).toContain("2024");
    expect(html).toContain("English");
    expect(html).not.toContain("border-dotted");
    expect(html).not.toContain('class="truncate"');
  });
});
