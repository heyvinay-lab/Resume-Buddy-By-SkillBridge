import { SITE_DESCRIPTION, SITE_URL } from "@/lib/config/site";
import { RESUME_GUIDES } from "@/lib/content/guides";

export function GET(): Response {
  const origin = SITE_URL.origin;
  const lines = [
    "# Resume Buddy by SkillBridge",
    "",
    `> ${SITE_DESCRIPTION}`,
    "",
    "Resume Buddy is a career-profile and document workspace under SkillBridge.",
    "Members keep a permanent 12-section Career Profile, create independent role-specific drafts,",
    "review AI suggestions side by side against original evidence, export selectable-text A4/Letter PDFs and Word (.docx),",
    "and publish private revocable share links (defaulting to noindex).",
    "",
    "## Public Documentation & Product Pages",
    `- Home: ${origin}/`,
    `- How Resume Buddy Works: ${origin}/how-it-works`,
    `- Templates & Live A4 Preview: ${origin}/preview`,
    `- Worked Synthetic Resume Examples: ${origin}/resume-examples`,
    `- Resume Writing & ATS Guides: ${origin}/guides`,
    `- About Resume Buddy & SkillBridge: ${origin}/about`,
    `- Help Center: ${origin}/help`,
    `- Privacy Policy: ${origin}/privacy`,
    `- Terms of Service: ${origin}/terms`,
    `- Contact: ${origin}/contact`,
    "",
    "## Guides",
    ...RESUME_GUIDES.map((g) => `- ${g.title}: ${origin}/guides/${g.slug}`),
    "",
  ];

  return new Response(lines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
