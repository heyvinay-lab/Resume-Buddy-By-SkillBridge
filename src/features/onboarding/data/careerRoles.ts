/**
 * Zero-network local dictionary of aspirational target roles and aliases.
 * Used strictly as guidance/summary focus — never fabricated as work experience.
 */

export interface RoleSuggestion {
  id: string;
  title: string;
  category: string;
  aliases: string[];
  recommendedSkills: string[];
}

export const CAREER_ROLES: readonly RoleSuggestion[] = [
  {
    id: "software-engineer-intern",
    title: "Software Engineer Intern",
    category: "Engineering",
    aliases: ["swe intern", "sde intern", "coding intern", "software intern"],
    recommendedSkills: ["JavaScript", "TypeScript", "Python", "Git", "SQL", "DSA"],
  },
  {
    id: "software-engineer",
    title: "Software Engineer",
    category: "Engineering",
    aliases: ["swe", "sde", "software developer", "programmer"],
    recommendedSkills: ["TypeScript", "Java", "Python", "SQL", "Git", "REST APIs"],
  },
  {
    id: "frontend-developer",
    title: "Frontend Developer",
    category: "Engineering",
    aliases: ["frontend engineer", "front-end", "react developer", "web developer", "ui developer"],
    recommendedSkills: ["HTML", "CSS", "JavaScript", "TypeScript", "React.js", "Next.js", "Tailwind CSS", "Git"],
  },
  {
    id: "backend-developer",
    title: "Backend Developer",
    category: "Engineering",
    aliases: ["backend engineer", "api developer", "server developer"],
    recommendedSkills: ["Node.js", "Python", "Java", "PostgreSQL", "REST APIs", "Git", "Docker"],
  },
  {
    id: "full-stack-developer",
    title: "Full-Stack Developer",
    category: "Engineering",
    aliases: ["fullstack", "mern", "next.js developer"],
    recommendedSkills: ["TypeScript", "React.js", "Next.js", "Node.js", "PostgreSQL", "Tailwind CSS", "Git"],
  },
  {
    id: "android-developer",
    title: "Android Developer",
    category: "Mobile",
    aliases: ["mobile developer", "kotlin developer", "app developer"],
    recommendedSkills: ["Kotlin", "Java", "Jetpack Compose", "Android Studio", "Git", "REST APIs"],
  },
  {
    id: "data-analyst",
    title: "Data Analyst",
    category: "Data",
    aliases: ["business data analyst", "analytics intern", "reporting analyst"],
    recommendedSkills: ["SQL", "Python", "Excel", "Data Visualization", "Statistics", "Power BI"],
  },
  {
    id: "ai-ml-intern",
    title: "AI / Machine Learning Intern",
    category: "Data & AI",
    aliases: ["ml intern", "machine learning", "ai engineer", "data science"],
    recommendedSkills: ["Python", "NumPy", "Pandas", "Scikit-learn", "PyTorch", "SQL", "Git"],
  },
  {
    id: "product-designer",
    title: "Product Designer (UI/UX)",
    category: "Design",
    aliases: ["ui ux designer", "ux designer", "ui designer", "design intern"],
    recommendedSkills: ["Figma", "Wireframing", "Prototyping", "User Research", "Design Systems", "Accessibility"],
  },
  {
    id: "product-management",
    title: "Associate Product Manager",
    category: "Product",
    aliases: ["apm", "product manager", "product intern", "product analyst"],
    recommendedSkills: ["Product Discovery", "User Research", "SQL", "Wireframing", "Agile Methodologies", "Communication"],
  },
  {
    id: "business-analyst",
    title: "Business Analyst",
    category: "Business",
    aliases: ["ba", "operations analyst", "strategy analyst"],
    recommendedSkills: ["Excel", "SQL", "Communication", "Presentation", "Process Mapping", "Stakeholder Management"],
  },
  {
    id: "marketing-intern",
    title: "Digital Marketing Intern",
    category: "Marketing",
    aliases: ["marketing", "content marketing", "growth intern", "social media"],
    recommendedSkills: ["Content Writing", "SEO", "Google Analytics", "Social Media", "Copywriting", "Excel"],
  },
  {
    id: "research-intern",
    title: "Research Intern",
    category: "Academic",
    aliases: ["academic intern", "lab assistant", "undergraduate researcher"],
    recommendedSkills: ["Technical Writing", "Literature Review", "Python", "LaTeX", "Data Analysis"],
  },
  {
    id: "graduate-trainee",
    title: "Graduate Engineer Trainee",
    category: "Campus Hiring",
    aliases: ["get", "fresher", "campus placement", "entry level engineer"],
    recommendedSkills: ["C++", "Java", "Python", "SQL", "OOP", "DBMS", "Communication"],
  },
];

export function searchCareerRoles(query: string, limit = 8): RoleSuggestion[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return CAREER_ROLES.slice(0, limit);

  const scored = CAREER_ROLES.map((role) => {
    const title = role.title.toLowerCase();
    const category = role.category.toLowerCase();
    const aliasMatch = role.aliases.some((alias) => alias.toLowerCase().includes(normalized));

    let score = 0;
    if (title === normalized) score = 100;
    else if (title.startsWith(normalized)) score = 80;
    else if (title.includes(normalized)) score = 60;
    else if (aliasMatch) score = 50;
    else if (category.includes(normalized)) score = 30;

    return { role, score };
  })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.role.title.localeCompare(b.role.title));

  return scored.slice(0, limit).map((entry) => entry.role);
}

export function findRoleByTitle(title: string): RoleSuggestion | null {
  const normalized = title.trim().toLowerCase();
  if (!normalized) return null;
  return (
    CAREER_ROLES.find(
      (role) =>
        role.title.toLowerCase() === normalized ||
        role.aliases.some((alias) => alias.toLowerCase() === normalized)
    ) ?? null
  );
}
