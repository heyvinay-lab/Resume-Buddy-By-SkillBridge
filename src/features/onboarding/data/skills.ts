/**
 * Zero-network local skills taxonomy with deterministic canonical normalization.
 * Keeps distinct languages & tools strictly separate (Java != JavaScript,
 * C != C++ != C#, SQL != PostgreSQL) and classifies methodologies accurately
 * (never placing Agile/Scrum/Kanban/TDD under Programming Languages).
 */

import { findRoleByTitle } from "./careerRoles";
import type { CareerStageId } from "./careerStages";

export type SkillCategoryId =
  | "programming_languages"
  | "frameworks_libraries"
  | "databases"
  | "cloud_devops"
  | "tools"
  | "methodologies"
  | "core_concepts"
  | "business_product"
  | "domain_soft"
  | "other";

export const SKILL_CATEGORY_LABELS: Record<SkillCategoryId, string> = {
  programming_languages: "Programming Languages",
  frameworks_libraries: "Frameworks & Libraries",
  databases: "Databases",
  cloud_devops: "Cloud & Platforms",
  tools: "Tools",
  methodologies: "Methodologies",
  core_concepts: "Core Concepts",
  business_product: "Business & Product",
  domain_soft: "Business & Product",
  other: "Other",
};

export const SKILL_CATEGORY_OPTIONS: ReadonlyArray<{
  id: SkillCategoryId;
  label: string;
}> = [
  { id: "programming_languages", label: "Programming Languages" },
  { id: "frameworks_libraries", label: "Frameworks & Libraries" },
  { id: "databases", label: "Databases" },
  { id: "cloud_devops", label: "Cloud & Platforms" },
  { id: "tools", label: "Tools" },
  { id: "methodologies", label: "Methodologies" },
  { id: "core_concepts", label: "Core Concepts" },
  { id: "business_product", label: "Business & Product" },
  { id: "other", label: "Other" },
];

export interface SkillDictionaryEntry {
  canonical: string;
  category: SkillCategoryId;
  aliases: string[];
}

export const SKILL_DICTIONARY: readonly SkillDictionaryEntry[] = [
  // Programming Languages
  { canonical: "JavaScript", category: "programming_languages", aliases: ["js", "ecmascript", "es6"] },
  { canonical: "TypeScript", category: "programming_languages", aliases: ["ts"] },
  { canonical: "Python", category: "programming_languages", aliases: ["py", "python3"] },
  { canonical: "Java", category: "programming_languages", aliases: ["core java", "java se"] },
  { canonical: "C", category: "programming_languages", aliases: ["c language", "ansi c"] },
  { canonical: "C++", category: "programming_languages", aliases: ["cpp", "c plus plus"] },
  { canonical: "C#", category: "programming_languages", aliases: ["csharp", "c sharp"] },
  { canonical: "Kotlin", category: "programming_languages", aliases: ["kt"] },
  { canonical: "Go", category: "programming_languages", aliases: ["golang"] },
  { canonical: "Rust", category: "programming_languages", aliases: [] },
  { canonical: "SQL", category: "programming_languages", aliases: ["structured query language"] },
  { canonical: "HTML", category: "programming_languages", aliases: ["html5"] },
  { canonical: "CSS", category: "programming_languages", aliases: ["css3"] },

  // Frameworks & Libraries
  { canonical: "React.js", category: "frameworks_libraries", aliases: ["react", "reactjs"] },
  { canonical: "Next.js", category: "frameworks_libraries", aliases: ["nextjs", "next js"] },
  { canonical: "Node.js", category: "frameworks_libraries", aliases: ["nodejs", "node js"] },
  { canonical: "Express.js", category: "frameworks_libraries", aliases: ["express", "expressjs"] },
  { canonical: "Tailwind CSS", category: "frameworks_libraries", aliases: ["tailwind", "tailwindcss"] },
  { canonical: "React Native", category: "frameworks_libraries", aliases: ["rn"] },
  { canonical: "Jetpack Compose", category: "frameworks_libraries", aliases: ["compose"] },
  { canonical: "FastAPI", category: "frameworks_libraries", aliases: ["fast api"] },
  { canonical: "Django", category: "frameworks_libraries", aliases: [] },
  { canonical: "Spring Boot", category: "frameworks_libraries", aliases: ["springboot"] },
  { canonical: "NumPy", category: "frameworks_libraries", aliases: ["numpy"] },
  { canonical: "Pandas", category: "frameworks_libraries", aliases: ["pandas"] },
  { canonical: "Scikit-learn", category: "frameworks_libraries", aliases: ["sklearn", "scikit learn"] },
  { canonical: "PyTorch", category: "frameworks_libraries", aliases: ["torch"] },

  // Databases
  { canonical: "PostgreSQL", category: "databases", aliases: ["postgres", "postgresql", "psql"] },
  { canonical: "MySQL", category: "databases", aliases: ["my sql"] },
  { canonical: "MongoDB", category: "databases", aliases: ["mongo"] },
  { canonical: "SQLite", category: "databases", aliases: [] },
  { canonical: "Redis", category: "databases", aliases: [] },

  // Cloud & Platforms
  { canonical: "Firebase", category: "cloud_devops", aliases: ["firestore", "firebase auth"] },
  { canonical: "Supabase", category: "cloud_devops", aliases: [] },
  { canonical: "AWS", category: "cloud_devops", aliases: ["amazon web services"] },
  { canonical: "Azure", category: "cloud_devops", aliases: ["microsoft azure"] },
  { canonical: "Vercel", category: "cloud_devops", aliases: [] },
  { canonical: "Kubernetes", category: "cloud_devops", aliases: ["k8s"] },
  { canonical: "Linux", category: "cloud_devops", aliases: ["ubuntu"] },
  { canonical: "GitHub Actions", category: "cloud_devops", aliases: ["ci/cd", "cicd"] },

  // Tools
  { canonical: "Git", category: "tools", aliases: [] },
  { canonical: "GitHub", category: "tools", aliases: [] },
  { canonical: "Docker", category: "tools", aliases: [] },
  { canonical: "Figma", category: "tools", aliases: [] },
  { canonical: "VS Code", category: "tools", aliases: ["vscode", "visual studio code"] },
  { canonical: "Android Studio", category: "tools", aliases: [] },
  { canonical: "Excel", category: "tools", aliases: ["microsoft excel", "ms excel", "spreadsheets"] },
  { canonical: "Power BI", category: "tools", aliases: ["powerbi"] },
  { canonical: "Google Analytics", category: "tools", aliases: ["ga4"] },
  { canonical: "LaTeX", category: "tools", aliases: [] },

  // Methodologies
  { canonical: "Agile Methodologies", category: "methodologies", aliases: ["agile methodology"] },
  { canonical: "Agile", category: "methodologies", aliases: [] },
  { canonical: "Scrum", category: "methodologies", aliases: [] },
  { canonical: "Kanban", category: "methodologies", aliases: [] },
  { canonical: "Test-Driven Development", category: "methodologies", aliases: ["tdd"] },

  // Core Concepts
  { canonical: "Data Structures", category: "core_concepts", aliases: ["dsa", "data structures & algorithms", "algorithms"] },
  { canonical: "Object-Oriented Programming", category: "core_concepts", aliases: ["oop", "oops", "object oriented programming"] },
  { canonical: "Database Management Systems", category: "core_concepts", aliases: ["dbms", "database management"] },
  { canonical: "Operating Systems", category: "core_concepts", aliases: ["os"] },
  { canonical: "Computer Networks", category: "core_concepts", aliases: ["networking"] },
  { canonical: "REST APIs", category: "core_concepts", aliases: ["rest", "restful api", "rest api"] },
  { canonical: "Accessibility", category: "core_concepts", aliases: ["a11y", "wcag"] },
  { canonical: "Statistics", category: "core_concepts", aliases: [] },

  // Business & Product
  { canonical: "Product Management", category: "business_product", aliases: ["pm"] },
  { canonical: "Product Research", category: "business_product", aliases: [] },
  { canonical: "Project Management", category: "business_product", aliases: [] },
  { canonical: "Business Analysis", category: "business_product", aliases: [] },
  { canonical: "Product Discovery", category: "business_product", aliases: [] },
  { canonical: "Stakeholder Management", category: "business_product", aliases: [] },
  { canonical: "Process Mapping", category: "business_product", aliases: [] },
  { canonical: "User Research", category: "business_product", aliases: ["ux research"] },
  { canonical: "Wireframing", category: "business_product", aliases: [] },
  { canonical: "Prototyping", category: "business_product", aliases: [] },
  { canonical: "Design Systems", category: "business_product", aliases: [] },
  { canonical: "Communication", category: "business_product", aliases: ["written communication"] },
  { canonical: "Team Collaboration", category: "business_product", aliases: ["teamwork"] },
  { canonical: "Technical Writing", category: "business_product", aliases: ["documentation"] },
  { canonical: "Presentation", category: "business_product", aliases: ["public speaking"] },
  { canonical: "Content Writing", category: "business_product", aliases: ["copywriting"] },
  { canonical: "SEO", category: "business_product", aliases: ["search engine optimization"] },
  { canonical: "Data Visualization", category: "business_product", aliases: ["data viz"] },
  { canonical: "Data Analysis", category: "business_product", aliases: [] },
  { canonical: "Literature Review", category: "business_product", aliases: [] },
  { canonical: "Social Media", category: "business_product", aliases: [] },
];

const EXACT_LOOKUP = new Map<string, SkillDictionaryEntry>();
for (const entry of SKILL_DICTIONARY) {
  EXACT_LOOKUP.set(entry.canonical.toLowerCase(), entry);
  for (const alias of entry.aliases) {
    EXACT_LOOKUP.set(alias.toLowerCase(), entry);
  }
}

export function normalizeSkillCanonical(raw: string): {
  canonical: string;
  category: SkillCategoryId;
  isAliasMatched: boolean;
} {
  const cleaned = raw.trim().replace(/\s+/g, " ");
  if (!cleaned) {
    return { canonical: "", category: "other", isAliasMatched: false };
  }

  const matched = EXACT_LOOKUP.get(cleaned.toLowerCase());
  if (matched) {
    return {
      canonical: matched.canonical,
      category: matched.category,
      isAliasMatched: true,
    };
  }

  return {
    canonical: cleaned,
    category: "other",
    isAliasMatched: false,
  };
}

/**
 * Reconciles imported/stored skill category labels cleanly:
 * - Known dictionary skills ALWAYS reject obvious misclassifications
 *   (e.g., Agile Methodologies placed under Programming Languages).
 * - Unknown custom skills default to "other" unless given a valid non-conflicting category.
 */
export function reconcileImportedSkillCategory(
  rawSkillName: string,
  importedGroupLabel?: string | null
): {
  canonical: string;
  category: SkillCategoryId;
  customCategoryLabel?: string;
} {
  const norm = normalizeSkillCanonical(rawSkillName);
  const label = importedGroupLabel?.trim();
  if (!norm.canonical) {
    return { canonical: "", category: "other" };
  }

  if (norm.isAliasMatched) {
    return {
      canonical: norm.canonical,
      category: norm.category,
    };
  }

  if (label && !/programming\s*languages/i.test(label)) {
    return {
      canonical: norm.canonical,
      category: "other",
      customCategoryLabel: label,
    };
  }

  return {
    canonical: norm.canonical,
    category: "other",
  };
}

export function searchSkills(
  query: string,
  existingNames: readonly string[] = [],
  limit = 10
): SkillDictionaryEntry[] {
  const existingCanonical = new Set(
    existingNames.map((name) => normalizeSkillCanonical(name).canonical.toLowerCase())
  );
  const q = query.trim().toLowerCase();

  const matches = SKILL_DICTIONARY.filter((entry) => {
    if (existingCanonical.has(entry.canonical.toLowerCase())) return false;
    if (!q) return true;
    if (entry.canonical.toLowerCase().includes(q)) return true;
    return entry.aliases.some((alias) => alias.toLowerCase().includes(q));
  });

  matches.sort((a, b) => {
    const al = a.canonical.toLowerCase();
    const bl = b.canonical.toLowerCase();
    const aPrefix = q && (al.startsWith(q) || a.aliases.some((x) => x.toLowerCase() === q)) ? 1 : 0;
    const bPrefix = q && (bl.startsWith(q) || b.aliases.some((x) => x.toLowerCase() === q)) ? 1 : 0;
    if (aPrefix !== bPrefix) return bPrefix - aPrefix;
    return a.canonical.localeCompare(b.canonical);
  });

  return matches.slice(0, limit);
}

const STAGE_DEFAULT_SKILLS: Record<CareerStageId, string[]> = {
  school_student: ["Python", "HTML", "CSS", "Communication", "Presentation", "Excel"],
  college_student: ["Python", "JavaScript", "Git", "SQL", "Communication", "Team Collaboration"],
  recent_graduate: ["JavaScript", "TypeScript", "SQL", "Git", "REST APIs", "Communication"],
  working_professional: ["TypeScript", "React.js", "PostgreSQL", "Docker", "Git", "Agile Methodologies"],
  freelancer: ["TypeScript", "React.js", "Next.js", "Figma", "REST APIs", "Communication"],
  career_switcher: ["SQL", "Excel", "Communication", "Python", "Data Analysis", "Technical Writing"],
};

export function getSuggestedSkills(params: {
  role?: string | null;
  stage?: CareerStageId | null;
  existing?: readonly string[];
  limit?: number;
}): SkillDictionaryEntry[] {
  const { role, stage, existing = [], limit = 8 } = params;
  const existingSet = new Set(
    existing.map((name) => normalizeSkillCanonical(name).canonical.toLowerCase())
  );

  const candidateNames: string[] = [];
  const roleMatch = role ? findRoleByTitle(role) : null;
  if (roleMatch) {
    candidateNames.push(...roleMatch.recommendedSkills);
  }
  if (stage && STAGE_DEFAULT_SKILLS[stage]) {
    candidateNames.push(...STAGE_DEFAULT_SKILLS[stage]);
  }
  candidateNames.push("Git", "SQL", "Python", "JavaScript", "Communication");

  const results: SkillDictionaryEntry[] = [];
  const seen = new Set<string>();

  for (const rawName of candidateNames) {
    const { canonical, category } = normalizeSkillCanonical(rawName);
    const key = canonical.toLowerCase();
    if (!key || existingSet.has(key) || seen.has(key)) continue;
    seen.add(key);
    const dictEntry = SKILL_DICTIONARY.find((d) => d.canonical.toLowerCase() === key);
    results.push(
      dictEntry ?? {
        canonical,
        category,
        aliases: [],
      }
    );
    if (results.length >= limit) break;
  }

  return results;
}

export function dedupeAndGroupSkills(
  items: ReadonlyArray<{ name: string; category?: SkillCategoryId; customCategoryLabel?: string }>
): Record<string, string[]> {
  const grouped: Record<string, string[]> = {};
  const globalSeen = new Set<string>();

  for (const item of items) {
    const normalized = normalizeSkillCanonical(item.name);
    if (!normalized.canonical) continue;
    const dedupeKey = normalized.canonical.toLowerCase();
    if (globalSeen.has(dedupeKey)) continue;
    globalSeen.add(dedupeKey);

    const groupLabel =
      item.customCategoryLabel?.trim() ||
      SKILL_CATEGORY_LABELS[item.category ?? normalized.category] ||
      "Other";

    if (!grouped[groupLabel]) {
      grouped[groupLabel] = [];
    }
    grouped[groupLabel].push(normalized.canonical);
  }

  return grouped;
}
