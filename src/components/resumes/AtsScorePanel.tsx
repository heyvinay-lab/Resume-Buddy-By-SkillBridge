"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Check, Loader2, TrendingUp } from "lucide-react";
import { AnimatedNumber } from "@/components/ui/MotionPrimitives";
import { useToast } from "@/components/ui/ToastProvider";
import { EDITORIAL_TRANSITION } from "@/lib/motion";
import type { MissingSkillItem, TailoredResume } from "@/types/resume";

interface AtsScorePanelProps {
  resume: TailoredResume;
  onAddSkillsToResume: (skillsToAdd: string[]) => Promise<void>;
}

export function AtsScorePanel({
  resume,
  onAddSkillsToResume,
}: AtsScorePanelProps) {
  const { showToast } = useToast();
  const [checkedSkills, setCheckedSkills] = useState<string[]>([]);
  const [applying, setApplying] = useState(false);

  const before = resume.ats_score_before ?? 0;
  const after = resume.ats_score_after ?? before;
  const delta = Math.max(0, after - before);

  const toggleSkill = (skill: string) => {
    setCheckedSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]
    );
  };

  const handleApplyVerified = async () => {
    if (checkedSkills.length === 0) return;
    setApplying(true);
    try {
      await onAddSkillsToResume(checkedSkills);
      showToast({
        type: "success",
        message: `Added ${checkedSkills.length} verified skill(s) to this tailored resume.`,
      });
      setCheckedSkills([]);
    } catch {
      // Handled by toast
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Before vs After Score Card */}
      <div className="rounded-xl border border-border bg-canvas p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-accent" />
            <h3 className="font-display text-sm font-bold text-ink">
              ATS Keyword Alignment
            </h3>
          </div>
          {delta > 0 ? (
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-emerald-800">
              +<AnimatedNumber value={delta} suffix="% boost" />
            </span>
          ) : null}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-lg border border-border bg-surface p-3">
            <p className="text-xs font-medium text-ink-muted">
              Before
            </p>
            <p className="mt-0.5 font-display text-2xl font-bold tabular-nums text-ink-muted">
              <AnimatedNumber value={before} suffix="%" />
            </p>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-stone-200">
              <motion.div
                className="h-full rounded-full bg-stone-400"
                initial={{ width: 0 }}
                animate={{
                  width: `${Math.min(100, Math.max(0, before))}%`,
                }}
                transition={EDITORIAL_TRANSITION}
              />
            </div>
          </div>

          <div className="rounded-lg border border-accent/30 bg-surface p-3">
            <p className="text-xs font-semibold text-accent">
              After Tailoring
            </p>
            <p className="mt-0.5 font-display text-2xl font-bold tabular-nums text-ink">
              <AnimatedNumber from={before} value={after} suffix="%" />
            </p>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-accent-soft">
              <motion.div
                className="h-full rounded-full bg-accent"
                initial={{ width: 0 }}
                animate={{
                  width: `${Math.min(100, Math.max(0, after))}%`,
                }}
                transition={EDITORIAL_TRANSITION}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Missing Skills Checklist */}
      <div className="space-y-3">
        <div>
          <h3 className="font-display text-sm font-bold text-ink">
            Missing Skills Gap Check
          </h3>
          <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">
            These JD skills were not found on your Profile and were never
            auto-added. Check any you genuinely know to include in this resume
            (your Profile stays untouched):
          </p>
        </div>

        {resume.missing_skills.length === 0 ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-900">
            Strong coverage — no major missing JD skills flagged.
          </div>
        ) : (
          <div className="space-y-2">
            {resume.missing_skills.map((item: MissingSkillItem) => {
              const selected = checkedSkills.includes(item.skill);
              return (
                <label
                  key={item.skill}
                  className={
                    selected
                      ? "flex cursor-pointer items-start gap-2.5 rounded-xl border border-accent/50 bg-accent-soft/40 p-3"
                      : "flex cursor-pointer items-start gap-2.5 rounded-xl border border-border bg-surface p-3 hover:border-stone-300"
                  }
                >
                  <input
                    type="checkbox"
                    checked={selected}
                    onChange={() => toggleSkill(item.skill)}
                    className="mt-0.5 h-4 w-4 accent-accent"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-ink">
                        {item.skill}
                      </span>
                      <span
                        className={
                          item.importance === "required"
                            ? "rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold capitalize text-amber-800"
                            : "rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-medium capitalize text-ink-muted"
                        }
                      >
                        {item.importance}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-ink-muted">
                      {item.context}
                    </p>
                  </div>
                </label>
              );
            })}
          </div>
        )}

        {checkedSkills.length > 0 ? (
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              disabled={applying}
              onClick={handleApplyVerified}
              className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-3.5 py-2 text-xs font-semibold text-white hover:bg-purple-700 disabled:opacity-50"
            >
              {applying ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Check className="h-3.5 w-3.5" />
              )}
              Add to This Resume ({checkedSkills.length})
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
