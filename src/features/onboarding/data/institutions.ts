/**
 * Local autocomplete suggestions for common degrees and educational institutions.
 * Fully editable: users can enter any institution or degree not present here.
 */

export interface InstitutionSuggestion {
  name: string;
  shortName?: string;
  type: "university" | "college" | "school" | "board";
  location?: string;
}

export const COMMON_DEGREE_PROGRAMS: readonly string[] = [
  "Bachelor of Technology (B.Tech) — Computer Science & Engineering",
  "Bachelor of Technology (B.Tech) — Information Technology",
  "Bachelor of Technology (B.Tech) — Electronics & Communication",
  "Bachelor of Engineering (B.E.) — Computer Science",
  "Bachelor of Computer Applications (BCA)",
  "Master of Computer Applications (MCA)",
  "Bachelor of Science (B.Sc) — Computer Science",
  "Bachelor of Science (B.S.) — Computer Science",
  "Bachelor of Science (B.Sc) — Data Science",
  "Master of Technology (M.Tech)",
  "Master of Business Administration (MBA)",
  "Bachelor of Business Administration (BBA)",
  "Bachelor of Commerce (B.Com)",
  "Bachelor of Arts (B.A.)",
  "Diploma in Engineering",
  "Class XII (Senior Secondary)",
  "Class X (Secondary)",
  "High School Diploma",
];

export const COMMON_INSTITUTIONS: readonly InstitutionSuggestion[] = [
  { name: "Indian Institute of Technology (IIT) Delhi", shortName: "IIT Delhi", type: "university", location: "New Delhi" },
  { name: "Indian Institute of Technology (IIT) Bombay", shortName: "IIT Bombay", type: "university", location: "Mumbai" },
  { name: "Indian Institute of Technology (IIT) Madras", shortName: "IIT Madras", type: "university", location: "Chennai" },
  { name: "Indian Institute of Technology (IIT) Kharagpur", shortName: "IIT Kharagpur", type: "university", location: "Kharagpur" },
  { name: "National Institute of Technology (NIT) Trichy", shortName: "NIT Trichy", type: "university", location: "Tiruchirappalli" },
  { name: "Maulana Abul Kalam Azad University of Technology (MAKAUT)", shortName: "MAKAUT", type: "university", location: "West Bengal" },
  { name: "Budge Budge Institute of Technology (BBIT)", shortName: "BBIT", type: "college", location: "Kolkata, India" },
  { name: "Jadavpur University", shortName: "JU", type: "university", location: "Kolkata, India" },
  { name: "University of Delhi", shortName: "DU", type: "university", location: "New Delhi" },
  { name: "University of Mumbai", shortName: "MU", type: "university", location: "Mumbai" },
  { name: "Anna University", shortName: "Anna Univ", type: "university", location: "Chennai" },
  { name: "Vellore Institute of Technology (VIT)", shortName: "VIT", type: "university", location: "Vellore" },
  { name: "SRM Institute of Science and Technology", shortName: "SRM", type: "university", location: "Chennai" },
  { name: "Birla Institute of Technology and Science (BITS) Pilani", shortName: "BITS Pilani", type: "university", location: "Pilani" },
  { name: "Central Board of Secondary Education (CBSE)", shortName: "CBSE", type: "board" },
  { name: "Council for the Indian School Certificate Examinations (CISCE / ISC)", shortName: "ISC / ICSE", type: "board" },
  { name: "University of California, Berkeley", shortName: "UC Berkeley", type: "university", location: "Berkeley, CA" },
  { name: "University of Illinois Chicago", shortName: "UIC", type: "university", location: "Chicago, IL" },
];

export function searchDegrees(query: string, limit = 6): string[] {
  const q = query.trim().toLowerCase();
  if (!q) return COMMON_DEGREE_PROGRAMS.slice(0, limit);
  return COMMON_DEGREE_PROGRAMS.filter((item) => item.toLowerCase().includes(q)).slice(0, limit);
}

export function searchInstitutions(query: string, limit = 6): InstitutionSuggestion[] {
  const q = query.trim().toLowerCase();
  if (!q) return COMMON_INSTITUTIONS.slice(0, limit);
  return COMMON_INSTITUTIONS.filter(
    (inst) =>
      inst.name.toLowerCase().includes(q) ||
      (inst.shortName && inst.shortName.toLowerCase().includes(q)) ||
      (inst.location && inst.location.toLowerCase().includes(q))
  ).slice(0, limit);
}
