"use client";

import { ChevronDown, ChevronUp, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import {
  searchDegrees,
  searchInstitutions,
} from "@/features/onboarding/data/institutions";
import {
  createDraftUuid,
  type DraftEducationItem,
  type GradingScale,
} from "@/features/onboarding/schemas/onboardingSchema";
import { formatEducationScore } from "@/features/onboarding/services/onboardingMapper";
import { validateEducationEntry } from "@/features/onboarding/services/onboardingValidation";

interface EducationSectionProps {
  education: DraftEducationItem[];
  onUpsert: (item: DraftEducationItem) => void;
  onRemove: (id: string) => void;
}

const INPUT_CLASS =
  "min-h-[46px] sm:min-h-[48px] w-full rounded-[12px] border border-border bg-canvas px-3.5 py-2.5 text-base sm:text-[15px] text-ink placeholder:text-ink-muted/65 transition focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 dark:border-white/[0.12] dark:bg-[#0B0B0F]";

function newEmptyEducation(): DraftEducationItem {
  return {
    id: createDraftUuid(),
    degree: "",
    institution: "",
    location: "",
    startYear: "",
    endYear: "",
    isCurrent: true,
    gradeScale: "cgpa_10",
    gradeValue: "",
    coursework: "",
  };
}

export function EducationSection({
  education,
  onUpsert,
  onRemove,
}: EducationSectionProps) {
  const [expandedId, setExpandedId] = useState<string | null>(() =>
    education.length === 1 && !education[0].degree.trim() ? education[0].id : null
  );
  const [focusedDegreeId, setFocusedDegreeId] = useState<string | null>(null);
  const [focusedInstId, setFocusedInstId] = useState<string | null>(null);

  const handleAdd = () => {
    const entry = newEmptyEducation();
    onUpsert(entry);
    setExpandedId(entry.id);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-ink-muted">
          Add degrees, diplomas, or school credentials.
        </p>
        <button
          type="button"
          onClick={handleAdd}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-semibold text-primary-ink shadow-2xs transition hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
        >
          <Plus aria-hidden="true" className="h-4 w-4" />
          <span>Add education</span>
        </button>
      </div>

      {education.length === 0 ? (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-dashed border-border bg-canvas/60 px-4 py-4 dark:border-white/[0.12] dark:bg-[#0B0B0F]">
          <p className="text-xs text-ink-muted">No education added yet.</p>
          <button
            type="button"
            onClick={handleAdd}
            className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-ink hover:border-accent/45 dark:border-white/10 dark:bg-elevated"
          >
            <Plus aria-hidden="true" className="h-3.5 w-3.5 text-accent dark:text-emerald-300" />
            <span>Add first entry</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {education.map((entry, idx) => {
            const validation = validateEducationEntry(entry);
            const isExpanded =
              expandedId === entry.id ||
              (!validation.isValid) ||
              (!entry.degree.trim() && !entry.institution.trim());
            const degreeSuggestions =
              focusedDegreeId === entry.id ? searchDegrees(entry.degree, 5) : [];
            const instSuggestions =
              focusedInstId === entry.id ? searchInstitutions(entry.institution, 5) : [];

            const formattedGrade = formatEducationScore(entry.gradeScale, entry.gradeValue);
            const summaryYear = entry.endYear.trim() || entry.startYear.trim();

            return (
              <div
                key={entry.id}
                className="rounded-2xl border border-border bg-canvas/65 p-3.5 sm:p-4 dark:border-white/[0.1] dark:bg-[#0B0B0F]"
              >
                {/* Compact Editable Entry Summary Row */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">
                      {entry.degree.trim() || `Education #${idx + 1}`}
                    </p>
                    <p className="truncate text-xs text-ink-muted">
                      {[entry.institution.trim(), summaryYear, formattedGrade]
                        .filter(Boolean)
                        .join(" · ") || "Incomplete entry"}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : entry.id)}
                      className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-border bg-surface px-2.5 text-xs font-semibold text-ink transition hover:border-accent/45 dark:border-white/10 dark:bg-elevated"
                    >
                      <span>{isExpanded ? "Done" : "Edit"}</span>
                      {isExpanded ? (
                        <ChevronUp aria-hidden="true" className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown aria-hidden="true" className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove education entry ${idx + 1}`}
                      onClick={() => onRemove(entry.id)}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface text-ink-muted transition hover:border-red-300 hover:text-red-700 dark:border-white/10 dark:bg-elevated dark:hover:text-red-300"
                    >
                      <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {isExpanded ? (
                  <div className="mt-3.5 grid gap-3 border-t border-border/70 pt-3.5 sm:grid-cols-2 dark:border-white/[0.08]">
                    <div className="space-y-1.5 sm:col-span-2">
                      <label
                        htmlFor={`edu-degree-${entry.id}`}
                        className="block text-xs font-semibold text-ink"
                      >
                        Qualification / Degree
                      </label>
                      <input
                        id={`edu-degree-${entry.id}`}
                        type="text"
                        placeholder="e.g., B.Tech in Computer Science or Class XII"
                        value={entry.degree}
                        onFocus={() => setFocusedDegreeId(entry.id)}
                        onBlur={() => setTimeout(() => setFocusedDegreeId(null), 150)}
                        onChange={(e) => onUpsert({ ...entry, degree: e.target.value })}
                        className={INPUT_CLASS}
                      />
                      {validation.errors.degree ? (
                        <p className="text-xs text-red-600 dark:text-red-400">
                          {validation.errors.degree}
                        </p>
                      ) : null}
                      {degreeSuggestions.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {degreeSuggestions.map((deg) => (
                            <button
                              key={deg}
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => onUpsert({ ...entry, degree: deg })}
                              className="inline-flex min-h-8 items-center rounded-full border border-border bg-surface px-2.5 py-1 text-[11px] font-medium text-ink hover:border-accent/45 dark:border-white/10 dark:bg-elevated"
                            >
                              {deg}
                            </button>
                          ))}
                        </div>
                      ) : null}
                    </div>

                    <div className="space-y-1.5 sm:col-span-2">
                      <label
                        htmlFor={`edu-inst-${entry.id}`}
                        className="block text-xs font-semibold text-ink"
                      >
                        Institution / Board
                      </label>
                      <input
                        id={`edu-inst-${entry.id}`}
                        type="text"
                        placeholder="e.g., Budge Budge Institute of Technology (MAKAUT)"
                        value={entry.institution}
                        onFocus={() => setFocusedInstId(entry.id)}
                        onBlur={() => setTimeout(() => setFocusedInstId(null), 150)}
                        onChange={(e) => onUpsert({ ...entry, institution: e.target.value })}
                        className={INPUT_CLASS}
                      />
                      {instSuggestions.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {instSuggestions.map((inst) => (
                            <button
                              key={inst.name}
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() =>
                                onUpsert({
                                  ...entry,
                                  institution: inst.name,
                                  location: entry.location || inst.location || "",
                                })
                              }
                              className="inline-flex min-h-8 items-center rounded-full border border-border bg-surface px-2.5 py-1 text-[11px] font-medium text-ink hover:border-accent/45 dark:border-white/10 dark:bg-elevated"
                            >
                              {inst.shortName ?? inst.name}
                            </button>
                          ))}
                        </div>
                      ) : null}
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor={`edu-start-${entry.id}`}
                        className="block text-xs font-semibold text-ink"
                      >
                        Start year <span className="font-normal text-ink-muted">(YYYY)</span>
                      </label>
                      <input
                        id={`edu-start-${entry.id}`}
                        type="text"
                        inputMode="numeric"
                        placeholder="e.g., 2023"
                        value={entry.startYear}
                        onChange={(e) => onUpsert({ ...entry, startYear: e.target.value })}
                        className={INPUT_CLASS}
                      />
                      {validation.errors.startYear ? (
                        <p className="text-xs text-red-600 dark:text-red-400">
                          {validation.errors.startYear}
                        </p>
                      ) : null}
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor={`edu-end-${entry.id}`}
                        className="block text-xs font-semibold text-ink"
                      >
                        {entry.isCurrent ? "Expected graduation year" : "Graduation year"}
                      </label>
                      <input
                        id={`edu-end-${entry.id}`}
                        type="text"
                        inputMode="numeric"
                        placeholder={entry.isCurrent ? "e.g., 2027" : "e.g., 2025"}
                        value={entry.endYear}
                        onChange={(e) => onUpsert({ ...entry, endYear: e.target.value })}
                        className={INPUT_CLASS}
                      />
                      {validation.errors.endYear ? (
                        <p className="text-xs text-red-600 dark:text-red-400">
                          {validation.errors.endYear}
                        </p>
                      ) : null}
                    </div>

                    <div className="sm:col-span-2">
                      <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-xs font-medium text-ink">
                        <input
                          type="checkbox"
                          checked={entry.isCurrent}
                          onChange={(e) => onUpsert({ ...entry, isCurrent: e.target.checked })}
                          className="h-4 w-4 rounded border-border text-accent focus:ring-accent"
                        />
                        <span>Currently studying here</span>
                      </label>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor={`edu-scale-${entry.id}`}
                        className="block text-xs font-semibold text-ink"
                      >
                        Grading scale
                      </label>
                      <select
                        id={`edu-scale-${entry.id}`}
                        value={entry.gradeScale}
                        onChange={(e) =>
                          onUpsert({ ...entry, gradeScale: e.target.value as GradingScale })
                        }
                        className={INPUT_CLASS}
                      >
                        <option value="cgpa_10">10-point CGPA</option>
                        <option value="gpa_4">4-point GPA</option>
                        <option value="percentage">Percentage (%)</option>
                        <option value="grade">Letter / Custom Grade</option>
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor={`edu-score-${entry.id}`}
                        className="block text-xs font-semibold text-ink"
                      >
                        Grade / score <span className="font-normal text-ink-muted">(optional)</span>
                      </label>
                      <input
                        id={`edu-score-${entry.id}`}
                        type="text"
                        placeholder={
                          entry.gradeScale === "cgpa_10"
                            ? "e.g., 8.45"
                            : entry.gradeScale === "gpa_4"
                              ? "e.g., 3.85"
                              : entry.gradeScale === "percentage"
                                ? "e.g., 86.5"
                                : "e.g., First Class"
                        }
                        value={entry.gradeValue}
                        onChange={(e) => onUpsert({ ...entry, gradeValue: e.target.value })}
                        className={INPUT_CLASS}
                      />
                      {validation.errors.gradeValue ? (
                        <p className="text-xs text-red-600 dark:text-red-400">
                          {validation.errors.gradeValue}
                        </p>
                      ) : null}
                    </div>

                    <div className="space-y-1.5 sm:col-span-2">
                      <label
                        htmlFor={`edu-coursework-${entry.id}`}
                        className="block text-xs font-semibold text-ink"
                      >
                        Relevant coursework <span className="font-normal text-ink-muted">(optional)</span>
                      </label>
                      <input
                        id={`edu-coursework-${entry.id}`}
                        type="text"
                        placeholder="e.g., Data Structures, Database Management Systems"
                        value={entry.coursework}
                        onChange={(e) => onUpsert({ ...entry, coursework: e.target.value })}
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
