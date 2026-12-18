import type { ResumeTemplateId } from "@/types/resume";

export interface ResumeTemplateSpec {
  id: ResumeTemplateId;
  name: string;
  format: "A4";
  columns: number;
  description: string;
  implemented: boolean;
}

export const DEFAULT_RESUME_TEMPLATE_ID: ResumeTemplateId = "portfolio-v1";

export const TEMPLATE_REGISTRY = [
  { id: "portfolio-v1", name: "Portfolio Two-Column A4", columns: 2, description: "Editorial two-column layout with scannable sections and an optional portfolio QR code." },
  { id: "classic-ats", name: "Classic ATS", columns: 1, description: "Single column with standard headings and a predictable reading order." },
  { id: "modern-professional", name: "Modern Professional", columns: 1, description: "An accented header and roomy work history for an established career." },
  { id: "minimal", name: "Minimal", columns: 1, description: "Unadorned typography and extra whitespace give your work room to speak." },
  { id: "executive", name: "Executive", columns: 1, description: "A centered serif header and prominent accomplishments for leadership roles." },
  { id: "technical", name: "Technical", columns: 1, description: "A skills-first layout with clear headings for projects and engineering work." },
  { id: "student", name: "Student and Fresher", columns: 1, description: "Education and projects lead, with room for coursework, volunteering, and early experience." },
  { id: "creative", name: "Creative Professional", columns: 2, description: "An expressive title and two-column section layout for portfolio-focused work." },
].map((template) => ({ ...template, format: "A4", implemented: true })) as readonly ResumeTemplateSpec[];
