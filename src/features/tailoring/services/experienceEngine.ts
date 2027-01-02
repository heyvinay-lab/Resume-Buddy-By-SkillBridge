import type {
  CareerEvidence,
  ExperienceCalculationReport,
} from "@/features/tailoring/schemas";

const MONTHS_BY_NAME: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

interface DateBound {
  monthIndex: number | null;
  approximate: boolean;
  isFuture: boolean;
}

function parseDateBound(
  raw: string | null | undefined,
  isCurrent: boolean,
  isEnd: boolean,
  nowDate: Date
): DateBound {
  const nowYM = nowDate.getFullYear() * 12 + nowDate.getMonth();
  if (isEnd && isCurrent) {
    return { monthIndex: nowYM, approximate: false, isFuture: false };
  }
  const clean = (raw ?? "").trim();
  if (!clean) {
    if (isEnd && isCurrent) {
      return { monthIndex: nowYM, approximate: false, isFuture: false };
    }
    return { monthIndex: null, approximate: true, isFuture: false };
  }

  if (/^(?:present|current|ongoing|till\s*date|now|today)$/i.test(clean)) {
    return { monthIndex: nowYM, approximate: false, isFuture: false };
  }

  // Month Name + Year (e.g. "May 2025", "Sept 2024")
  const named = clean.match(/\b([a-zA-Z]+)\s*,?\s*((?:19|20)\d{2})\b/);
  if (named) {
    const monthNum = MONTHS_BY_NAME[named[1].toLowerCase()];
    const year = Number.parseInt(named[2], 10);
    if (monthNum !== undefined) {
      const ym = year * 12 + monthNum;
      return {
        monthIndex: Math.min(ym, nowYM),
        approximate: false,
        isFuture: ym > nowYM,
      };
    }
  }

  // YYYY-MM or MM/YYYY
  const iso = clean.match(/\b((?:19|20)\d{2})[-/](\d{1,2})\b/);
  if (iso) {
    const year = Number.parseInt(iso[1], 10);
    const month = Math.max(0, Math.min(11, Number.parseInt(iso[2], 10) - 1));
    const ym = year * 12 + month;
    return {
      monthIndex: Math.min(ym, nowYM),
      approximate: false,
      isFuture: ym > nowYM,
    };
  }

  const slash = clean.match(/\b(\d{1,2})[-/]((?:19|20)\d{2})\b/);
  if (slash) {
    const month = Math.max(0, Math.min(11, Number.parseInt(slash[1], 10) - 1));
    const year = Number.parseInt(slash[2], 10);
    const ym = year * 12 + month;
    return {
      monthIndex: Math.min(ym, nowYM),
      approximate: false,
      isFuture: ym > nowYM,
    };
  }

  // Year-only fallback (e.g. "2024") -> mark approximate cleanly
  const yearOnly = clean.match(/\b((?:19|20)\d{2})\b/);
  if (yearOnly) {
    const year = Number.parseInt(yearOnly[1], 10);
    const month = isEnd ? 11 : 0;
    const ym = year * 12 + month;
    return {
      monthIndex: Math.min(ym, nowYM),
      approximate: true,
      isFuture: year > nowDate.getFullYear(),
    };
  }

  return { monthIndex: null, approximate: true, isFuture: false };
}

function mergeDateIntervals(
  intervals: Array<[number, number]>
): { totalMonths: number; mergedCount: number } {
  if (intervals.length === 0) return { totalMonths: 0, mergedCount: 0 };
  const sorted = [...intervals].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const merged: Array<[number, number]> = [[sorted[0][0], sorted[0][1]]];

  for (let i = 1; i < sorted.length; i += 1) {
    const [start, end] = sorted[i];
    const last = merged[merged.length - 1];
    if (start <= last[1] + 1) {
      last[1] = Math.max(last[1], end);
    } else {
      merged.push([start, end]);
    }
  }

  const totalMonths = merged.reduce(
    (sum, [start, end]) => sum + Math.max(1, end - start + 1),
    0
  );
  return { totalMonths, mergedCount: merged.length };
}

type RoleBucket =
  | "professional"
  | "internship"
  | "freelance"
  | "volunteer"
  | "academic_project"
  | "education"
  | "other";

function classifyEntryBucket(evidence: CareerEvidence): RoleBucket {
  if (evidence.sourceSection === "projects") return "academic_project";
  if (evidence.sourceSection === "education") return "education";
  if (evidence.sourceSection === "volunteer") return "volunteer";
  if (evidence.sourceSection !== "experience") return "other";

  const titleMeta = `${evidence.title} ${evidence.subtitle ?? ""}`.toLowerCase();
  if (/\b(?:intern|internship|trainee|apprentice|co-?op)\b/.test(titleMeta)) {
    return "internship";
  }
  if (/\b(?:freelance|freelancer|self[- ]employed|independent\s+consultant|contractor)\b/.test(titleMeta)) {
    return "freelance";
  }
  return "professional";
}

function matchesTargetDomain(
  evidence: CareerEvidence,
  targetDomain: string
): boolean {
  const text = `${evidence.title} ${evidence.subtitle ?? ""} ${evidence.statement} ${evidence.technologies.join(" ")}`.toLowerCase();
  const domainLower = targetDomain.toLowerCase();

  if (domainLower.includes("voice") || domainLower.includes("bpo") || domainLower.includes("customer support")) {
    return /\b(?:bpo|inbound\s+call|outbound\s+call|voice\s+process|call\s+center|customer\s+service|customer\s+support\s+executive|telecaller|csat)\b/.test(
      text
    );
  }
  if (domainLower.includes("healthcare") || domainLower.includes("nursing")) {
    return /\b(?:nurse|nursing|hospital|patient\s+care|clinical|icu)\b/.test(text);
  }
  if (domainLower.includes("accounting") || domainLower.includes("finance")) {
    return /\b(?:accountant|audit|tax|ifrs|gaap|chartered|finance)\b/.test(text);
  }
  if (/\b(?:logistics|supply chain|freight)\b/.test(domainLower)) {
    return /\b(?:logistics|supply chain|freight|dispatcher|carrier dispatch|load boards?|tms)\b/.test(text);
  }
  if (/\b(?:ai|machine learning)\b/.test(domainLower)) {
    return /\b(?:ai|ml|machine\s+learning|llm|pytorch|tensorflow|nlp|data\s+science)\b/.test(
      text
    );
  }
  if (domainLower.includes("product management")) {
    return /\b(?:product\s+manager|product\s+management|roadmap|prd|pm)\b/.test(text);
  }
  if (domainLower.includes("software")) {
    return /\b(?:software|developer|engineer|backend|frontend|full[- ]?stack|java|spring|react|next\.js|typescript|python|api)\b/.test(
      text
    );
  }
  return false;
}

export function detectCandidatePrimaryDomain(
  evidenceList: CareerEvidence[],
  summary: string
): string {
  const corpus = `${summary}\n${evidenceList
    .map((e) => `${e.title} ${e.subtitle ?? ""} ${e.technologies.join(" ")}`)
    .join("\n")}`.toLowerCase();

  if (/\b(?:pytorch|tensorflow|machine\s+learning|ai\/ml|llm|deep\s+learning|transformers|ml)\b/.test(corpus)) {
    return "AI / Machine Learning & Software Engineering";
  }
  if (/\b(?:bpo|inbound\s+voice|call\s+center|customer\s+support\s+executive|csat)\b/.test(corpus)) {
    return "Customer Support / Voice BPO";
  }
  if (/\b(?:product\s+manager|product\s+management|roadmap|prd)\b/.test(corpus)) {
    return "Product Management";
  }
  if (/\b(?:java|spring|react|next\.js|typescript|full[- ]?stack|backend|frontend|software\s+developer|software\s+engineer|kotlin|android)\b/.test(corpus)) {
    return "Software Engineering";
  }
  return "General / Unspecified";
}

/**
 * Deterministically computes elapsed non-overlapping experience months across
 * career buckets without double-counting overlapping internships/roles, never
 * counting academic projects as employment, and never inferring career gaps
 * from missing dates.
 */
export function calculateExperienceMetrics(
  evidenceList: CareerEvidence[],
  options?: {
    targetDomain?: string;
    summary?: string;
    now?: Date;
  }
): ExperienceCalculationReport {
  const now = options?.now ?? new Date();
  const targetDomain = options?.targetDomain ?? "";

  const allWorkIntervals: Array<[number, number]> = [];
  const professionalIntervals: Array<[number, number]> = [];
  const internshipIntervals: Array<[number, number]> = [];
  const freelanceIntervals: Array<[number, number]> = [];
  const volunteerIntervals: Array<[number, number]> = [];
  const domainIntervals: Array<[number, number]> = [];
  const relevantProfessionalIntervals: Array<[number, number]> = [];

  let academicProjectCount = 0;
  let hasIncompleteDates = false;
  const uncertainReasons: string[] = [];
  let isCurrentlyStudent = /\b(?:student|undergraduate|graduating|b\.?tech|b\.?sc|mca|class xii)\b/i.test(
    options?.summary ?? ""
  );

  for (const ev of evidenceList) {
    const bucket = classifyEntryBucket(ev);
    if (bucket === "academic_project") {
      academicProjectCount += 1;
      continue;
    }

    if (bucket === "education") {
      const eduStart = parseDateBound(ev.startDate, false, false, now);
      const eduEnd = parseDateBound(ev.endDate, Boolean(ev.isCurrent), true, now);
      if (ev.isCurrent || eduEnd.isFuture || (ev.endDate && /202[6-9]|203\d/.test(ev.endDate))) {
        isCurrentlyStudent = true;
      }
      void eduStart;
      continue;
    }

    if (bucket !== "professional" && bucket !== "internship" && bucket !== "freelance" && bucket !== "volunteer") {
      continue;
    }

    const start = parseDateBound(ev.startDate, false, false, now);
    const end = parseDateBound(ev.endDate, Boolean(ev.isCurrent), true, now);

    if (start.isFuture) {
      hasIncompleteDates = true;
      uncertainReasons.push(
        `Entry "${ev.title || "Untitled"}" has a future start date (${ev.startDate ?? "upcoming"}) and is excluded from completed experience.`
      );
      continue;
    }

    if (start.monthIndex === null || end.monthIndex === null) {
      hasIncompleteDates = true;
      uncertainReasons.push(
        `Entry "${ev.title || "Untitled"}" is missing complete start/end dates; duration cannot be verified deterministically without inferring gaps.`
      );
      continue;
    }

    if (!ev.isCurrent && start.monthIndex > end.monthIndex) {
      hasIncompleteDates = true;
      uncertainReasons.push(
        `Entry "${ev.title || "Untitled"}" has an inverted date range (${ev.startDate ?? "?"} - ${ev.endDate ?? "?"}) and was not counted.`
      );
      continue;
    }

    if (start.approximate || end.approximate) {
      hasIncompleteDates = true;
      uncertainReasons.push(
        `Entry "${ev.title || "Untitled"}" uses year-only or approximate dates; duration is reported conservatively.`
      );
    }

    const lo = start.monthIndex;
    const hi = end.monthIndex;
    const interval: [number, number] = [lo, hi];

    allWorkIntervals.push(interval);
    if (bucket === "professional") {
      professionalIntervals.push(interval);
    } else if (bucket === "internship") {
      internshipIntervals.push(interval);
    } else if (bucket === "freelance") {
      freelanceIntervals.push(interval);
    } else if (bucket === "volunteer") {
      volunteerIntervals.push(interval);
    }

    if (targetDomain && matchesTargetDomain(ev, targetDomain)) {
      domainIntervals.push(interval);
      if (bucket === "professional") {
        relevantProfessionalIntervals.push(interval);
      }
    }
  }

  const totalAll = mergeDateIntervals(allWorkIntervals);
  const totalProf = mergeDateIntervals(professionalIntervals);
  const relProf = mergeDateIntervals(relevantProfessionalIntervals);
  const dom = mergeDateIntervals(domainIntervals);
  const intern = mergeDateIntervals(internshipIntervals);
  const freelance = mergeDateIntervals(freelanceIntervals);
  const vol = mergeDateIntervals(volunteerIntervals);

  const isStudentOrFresherLikely =
    isCurrentlyStudent && totalProf.totalMonths < 12;

  return {
    totalElapsedMonths: totalAll.totalMonths,
    totalProfessionalMonths: totalProf.totalMonths,
    relevantProfessionalMonths: relProf.totalMonths,
    domainSpecificMonths: dom.totalMonths,
    internshipMonths: intern.totalMonths,
    freelanceMonths: freelance.totalMonths,
    volunteerMonths: vol.totalMonths,
    academicProjectCount,
    isStudentOrFresherLikely,
    hasIncompleteDates,
    uncertainReasons: [...new Set(uncertainReasons)],
    intervalCountMerged: totalAll.mergedCount,
    detectedCandidateDomain: detectCandidatePrimaryDomain(
      evidenceList,
      options?.summary ?? ""
    ),
  };
}
