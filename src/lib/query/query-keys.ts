export const queryKeys = {
  profile: (uid: string) => ["user", uid, "profile"] as const,
  careerProfile: (uid: string) => ["user", uid, "career-profile"] as const,
  resumes: (uid: string) => ["user", uid, "resumes"] as const,
  resumesFull: (uid: string) => ["user", uid, "resumes", "full"] as const,
  resume: (uid: string, resumeId: string) =>
    ["user", uid, "resume", resumeId] as const,
  publishedLinks: (uid: string, resumeId?: string) =>
    resumeId
      ? (["user", uid, "published-links", resumeId] as const)
      : (["user", uid, "published-links"] as const),
  settings: (uid: string) => ["user", uid, "settings"] as const,
  onboarding: (uid: string) => ["user", uid, "onboarding"] as const,
  templates: (templateVersion: string) => ["templates", templateVersion] as const,
};
