import type {
  FollowUpQuestion,
  JobAnalysis,
  RequirementEvidenceMatch,
} from "@/features/tailoring/schemas";

const PRIORITY_WEIGHT: Record<RequirementEvidenceMatch["category"], number> = {
  experience: 100,
  domain: 96,
  certification: 92,
  responsibility: 82,
  technical_skill: 74,
  language: 68,
  availability: 55,
  equipment: 50,
  education: 45,
  work_authorization: 40,
  location: 35,
  soft_skill: 30,
  other: 20,
};

/**
 * Generates up to 5 conditional, high-impact follow-up questions separating:
 *   1. Employer ambiguity (contradictory job description requirements), and
 *   2. Candidate uncertainty (unverified, partial, or transferable requirements).
 * Never pressures the candidate, implies answers, or invents metrics.
 */
export function generateFollowUpQuestions(params: {
  jobAnalysis: JobAnalysis;
  matches: RequirementEvidenceMatch[];
  maxQuestions?: number;
}): FollowUpQuestion[] {
  const { jobAnalysis, matches, maxQuestions = 5 } = params;
  const unresolved = matches.filter(
    (m) =>
      m.status === "UNVERIFIED" ||
      (m.status === "PARTIAL_MATCH" && m.priority === "mandatory") ||
      (m.status === "TRANSFERABLE" && m.priority === "mandatory")
  );

  const questions: FollowUpQuestion[] = [];
  const seenTopic = new Set<string>();
  const seenPrompt = new Set<string>();

  const pushUnique = (q: FollowUpQuestion) => {
    if (questions.length >= maxQuestions) return;
    const key = q.prompt.toLowerCase().replace(/\s+/g, " ").trim();
    if (seenPrompt.has(key)) return;
    seenPrompt.add(key);
    questions.push(q);
  };

  // 1. Employer ambiguity FIRST — ask the user to confirm contradictory JD rules
  // rather than asking for undocumented experience that may not even be required.
  const uniqueContradictions = Array.from(
    new Set(jobAnalysis.contradictions.map((c) => c.trim()).filter(Boolean))
  );
  if (uniqueContradictions.length > 0) {
    const primary = uniqueContradictions[0];
    const isExperienceConflict =
      /\b(?:freshers?|years?|experience|entry[-\s]?level|senior)\b/i.test(primary);
    const shortDetail = primary.length > 155 ? `${primary.slice(0, 152)}...` : primary;
    pushUnique({
      id: "q-jd-contradiction-0",
      requirementId: "jd-contradiction-0",
      priorityScore: 120,
      prompt: isExperienceConflict
        ? "The job description lists conflicting experience requirements. Which rule applies?"
        : "The job description contains conflicting requirements. Which rule applies?",
      hint: `Employer ambiguity: ${shortDetail} Confirm with the employer or skip if unsure.`,
      inputType: "single_select",
      options: isExperienceConflict
        ? [
            "Entry-level / fresher rule applies",
            "Higher minimum years applies",
            "Need to confirm with employer",
          ]
        : [
            "First stated requirement applies",
            "Stricter requirement applies",
            "Need to confirm with employer",
          ],
      allowSkip: true,
      allowNotApplicable: false,
    });
  }

  // Prioritize mandatory first, then UNVERIFIED > PARTIAL_MATCH > TRANSFERABLE, then category weight
  const statusWeight = (status: RequirementEvidenceMatch["status"]) =>
    status === "UNVERIFIED" ? 3 : status === "PARTIAL_MATCH" ? 2 : status === "TRANSFERABLE" ? 1 : 0;

  const ranked = [...unresolved].sort((a, b) => {
    const aMandatory = a.priority === "mandatory" ? 1 : 0;
    const bMandatory = b.priority === "mandatory" ? 1 : 0;
    if (aMandatory !== bMandatory) return bMandatory - aMandatory;
    const catDiff = (PRIORITY_WEIGHT[b.category] ?? 0) - (PRIORITY_WEIGHT[a.category] ?? 0);
    if (catDiff !== 0) return catDiff;
    return statusWeight(b.status) - statusWeight(a.status);
  });

  const askedSkillLabels = new Set<string>();

  for (const match of ranked) {
    if (questions.length >= maxQuestions) break;
    const reqLower = match.requirement.toLowerCase();
    const shortReq =
      match.requirement.length > 90 ? `${match.requirement.slice(0, 87)}...` : match.requirement;

    // Handle Voice BPO / Inbound Calls cleanly with Section 15 exact conditional pattern
    if (
      /\b(?:inbound\s+calls?|voice\s+bpo|inbound\s+voice|voice\s+process)\b/i.test(
        reqLower
      ) &&
      !seenTopic.has("inbound-voice")
    ) {
      seenTopic.add("inbound-voice");
      pushUnique({
        id: `q-inbound-voice-${match.requirementId}`,
        requirementId: match.requirementId,
        priorityScore: 100,
        prompt: "Have you handled inbound calls from US customers or worked in a voice support role?",
        hint: "Answer only if you hold genuine undocumented voice support experience.",
        inputType: "yes_no",
        allowSkip: true,
        allowNotApplicable: true,
        targetSectionHint: "experience",
        followUpsWhenYes: [
          {
            id: "duration",
            prompt: "For how long (e.g. 18 months or Jun 2023 – Dec 2024)?",
            inputType: "date_range",
            fieldKey: "duration",
          },
          {
            id: "organization",
            prompt: "Which organization or client did you support?",
            inputType: "short_text",
            fieldKey: "organization",
          },
          {
            id: "responsibilities",
            prompt: "What were your main call handling & record-update responsibilities?",
            inputType: "short_text",
            fieldKey: "responsibilities",
          },
          {
            id: "metrics",
            prompt: "Did you work with documented customer satisfaction (CSAT) or call-quality targets? (Share verified results only, if any)",
            inputType: "short_text",
            fieldKey: "metrics",
          },
        ],
      });
      continue;
    }

    // Transferable adjacent match: clarify directly without claiming target skill
    if (
      match.status === "TRANSFERABLE" &&
      match.priority === "mandatory" &&
      !seenTopic.has(`transfer-${match.requirementId}`)
    ) {
      seenTopic.add(`transfer-${match.requirementId}`);
      askedSkillLabels.add(reqLower);
      const bridgeHint = match.transferableBridge
        ? `${match.transferableBridge.slice(0, 150)} `
        : "";
      pushUnique({
        id: `q-transfer-${match.requirementId}`,
        requirementId: match.requirementId,
        priorityScore: (PRIORITY_WEIGHT[match.category] ?? 50) + 5,
        prompt: `Do you have direct evidence of "${shortReq}" (beyond your adjacent experience)?`,
        hint: `${bridgeHint}Skip if you only have the adjacent skill.`,
        inputType: "yes_no",
        allowSkip: true,
        allowNotApplicable: true,
        targetSectionHint:
          match.category === "experience" || match.category === "domain"
            ? "experience"
            : "skills",
        followUpsWhenYes: [
          {
            id: "organization",
            prompt: "Where did you use it (project, role, or employer)?",
            inputType: "short_text",
            fieldKey: "organization",
          },
          {
            id: "duration",
            prompt: "Dates or approximate duration (if applicable):",
            inputType: "date_range",
            fieldKey: "duration",
          },
        ],
      });
      continue;
    }

    if (
      (match.category === "experience" || match.category === "domain") &&
      !/\bno\s+(?:freshers|career\s+gaps)\b/i.test(reqLower) &&
      !seenTopic.has(`exp-${match.requirementId}`)
    ) {
      seenTopic.add(`exp-${match.requirementId}`);
      const isPartial = match.status === "PARTIAL_MATCH";
      pushUnique({
        id: `q-${match.requirementId}`,
        requirementId: match.requirementId,
        priorityScore: PRIORITY_WEIGHT[match.category] + (match.priority === "mandatory" ? 10 : 0),
        prompt: isPartial
          ? `Can you confirm dates or additional experience for: "${shortReq}"?`
          : `Do you have undocumented experience matching: "${shortReq}"?`,
        hint: "Skip if not applicable — your resume will stay truthful.",
        inputType: "yes_no",
        allowSkip: true,
        allowNotApplicable: true,
        targetSectionHint: "experience",
        followUpsWhenYes: [
          {
            id: "duration",
            prompt: "What were the start and end dates?",
            inputType: "date_range",
            fieldKey: "duration",
          },
          {
            id: "organization",
            prompt: "At which employer or client?",
            inputType: "short_text",
            fieldKey: "organization",
          },
          {
            id: "responsibilities",
            prompt: "Briefly describe what you actually handled.",
            inputType: "short_text",
            fieldKey: "responsibilities",
          },
        ],
      });
      continue;
    }

    if (match.category === "certification" && !seenTopic.has(`cert-${match.requirementId}`)) {
      seenTopic.add(`cert-${match.requirementId}`);
      pushUnique({
        id: `q-${match.requirementId}`,
        requirementId: match.requirementId,
        priorityScore: PRIORITY_WEIGHT.certification,
        prompt: `Do you hold an active certification or license for: "${shortReq}"?`,
        inputType: "yes_no",
        allowSkip: true,
        allowNotApplicable: true,
        targetSectionHint: "certification",
        followUpsWhenYes: [
          {
            id: "organization",
            prompt: "Issuing organization and credential title:",
            inputType: "short_text",
            fieldKey: "organization",
          },
          {
            id: "duration",
            prompt: "Completion year / validity period:",
            inputType: "short_text",
            fieldKey: "duration",
          },
        ],
      });
      continue;
    }

    if (
      match.category === "responsibility" &&
      match.priority === "mandatory" &&
      !seenTopic.has(`resp-${match.requirementId}`)
    ) {
      seenTopic.add(`resp-${match.requirementId}`);
      pushUnique({
        id: `q-resp-${match.requirementId}`,
        requirementId: match.requirementId,
        priorityScore: PRIORITY_WEIGHT.responsibility,
        prompt: `Have you previously handled this responsibility: "${shortReq}"?`,
        hint: "Confirm only work you actually performed, or skip.",
        inputType: "yes_no",
        allowSkip: true,
        allowNotApplicable: true,
        targetSectionHint: "experience",
        followUpsWhenYes: [
          {
            id: "organization",
            prompt: "Which role, client, or project involved this?",
            inputType: "short_text",
            fieldKey: "organization",
          },
          {
            id: "responsibilities",
            prompt: "Briefly describe what you handled:",
            inputType: "short_text",
            fieldKey: "responsibilities",
          },
        ],
      });
      continue;
    }

    if (
      match.category === "technical_skill" &&
      !seenTopic.has("missing-tech") &&
      jobAnalysis.mandatorySkills.length > 0
    ) {
      const remainingSkills = jobAnalysis.mandatorySkills
        .filter((s) => !askedSkillLabels.has(s.toLowerCase()))
        .filter((s) => {
          const hit = matches.find((m) => m.requirement.toLowerCase() === s.toLowerCase());
          return !hit || hit.status !== "DIRECT_MATCH";
        })
        .slice(0, 6);
      if (remainingSkills.length > 0) {
        seenTopic.add("missing-tech");
        pushUnique({
          id: `q-skills-${match.requirementId}`,
          requirementId: match.requirementId,
          priorityScore: PRIORITY_WEIGHT.technical_skill,
          prompt: `Which of these job-mentioned tools have you actually used, if any (unlisted on resume)?`,
          inputType: "multi_select",
          options: remainingSkills,
          allowSkip: true,
          allowNotApplicable: true,
          targetSectionHint: "skills",
        });
        continue;
      }
    }

    if (match.category === "availability" && !seenTopic.has("availability")) {
      seenTopic.add("availability");
      pushUnique({
        id: `q-availability-${match.requirementId}`,
        requirementId: match.requirementId,
        priorityScore: PRIORITY_WEIGHT.availability,
        prompt: `Can you meet the schedule requirement: "${shortReq}"?`,
        hint: "Never assumed automatically on your resume.",
        inputType: "yes_no",
        allowSkip: true,
        allowNotApplicable: true,
      });
      continue;
    }

    if (match.category === "equipment" && !seenTopic.has("equipment")) {
      seenTopic.add("equipment");
      pushUnique({
        id: `q-equipment-${match.requirementId}`,
        requirementId: match.requirementId,
        priorityScore: PRIORITY_WEIGHT.equipment,
        prompt: `Can you confirm workspace readiness for "${shortReq}"?`,
        hint: "Never assumed automatically on your resume.",
        inputType: "yes_no",
        allowSkip: true,
        allowNotApplicable: true,
        targetSectionHint: "equipment",
      });
      continue;
    }

    if (match.category === "language" && !seenTopic.has("language")) {
      seenTopic.add("language");
      pushUnique({
        id: `q-language-${match.requirementId}`,
        requirementId: match.requirementId,
        priorityScore: PRIORITY_WEIGHT.language,
        prompt: `Confirm spoken language proficiency for "${shortReq}"?`,
        inputType: "single_select",
        options: [
          "Fluent spoken & written",
          "Conversational / working proficiency",
          "Limited / prefer non-voice roles",
        ],
        allowSkip: true,
        allowNotApplicable: true,
        targetSectionHint: "languages",
      });
      continue;
    }
  }

  return questions.slice(0, maxQuestions);
}
