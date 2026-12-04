import type { MasterBankItem, TailoredResumeContent } from "@/types/resume";

const exampleItem = (id: string, item_type: MasterBankItem["item_type"], title: string, subtitle: string, fields: Partial<MasterBankItem>): MasterBankItem => ({
  id, item_type, title, subtitle, user_id: "sample", location: null, start_date: null, end_date: null,
  is_current: false, bullets: [], tags: [], metadata: {}, sort_order: 0,
  created_at: "2025-01-01", updated_at: "2025-01-01", ...fields,
});

export const SAMPLE_PORTFOLIO_RESUME: TailoredResumeContent = {
  contact: {
    full_name: "Alex Morgan", location: "Chicago, IL", email: "alex@example.com", phone: null,
    portfolio_url: null, linkedin_url: null, github_url: null,
  },
  qr_target_url: null,
  summary: "Product designer focused on making complex workflows easier to understand. I work across research, interaction design, and design systems.",
  experience: [
    exampleItem("sample-experience", "experience", "Product Designer", "Harbor Studio", {
      start_date: "2022", is_current: true,
      bullets: [
        "Led discovery and design for a self-service onboarding flow, from customer interviews to tested prototypes.",
        "Built a reusable component library and partnered with engineers to document accessibility patterns.",
      ],
    }),
    exampleItem("sample-associate", "experience", "Associate Designer", "Northwind Labs", {
      start_date: "2020", end_date: "2022",
      bullets: ["Designed responsive dashboards and tested navigation with customer support teams."],
    }),
  ],
  projects: [exampleItem("sample-project", "project", "Community Resource Finder", "Volunteer design project", {
    bullets: ["Designed a mobile directory to help residents locate public services by neighborhood."],
  })],
  education: [exampleItem("sample-education", "education", "BA, Communication Design", "Lakeside College", { end_date: "2020" })],
  skills: [exampleItem("sample-skills", "skill", "Product design", "", {
    tags: ["User research", "Prototyping", "Design systems", "Accessibility", "Figma"],
  })],
  certifications: [],
  achievements: [],
  languages: [],
};
