import type { ResumeTemplateId } from "@/types/resume";

export interface ResumeTemplateSpec {
  id: ResumeTemplateId;
  name: string;
  format: "A4";
  columns: number;
  description: string;
  implemented: boolean;
}

export const TEMPLATE_REGISTRY: readonly ResumeTemplateSpec[] = [
  {
    id: "portfolio-v1",
    name: "Portfolio Two-Column A4",
    format: "A4",
    columns: 2,
    description:
      "Two-column (63% / 37%) A4 layout adapted from portfolio.heyvinay.in/resume with QR header, purple accents, and crisp @media print isolation.",
    implemented: true,
  },
  {
    id: "classic-ats",
    name: "Classic Single-Column ATS",
    format: "A4",
    columns: 1,
    description:
      "Linear single-column A4 layout tuned for legacy ATS parsers with clean typographic hierarchy.",
    implemented: true,
  },
];
