"use client";

import { useState } from "react";
import { analyzeResume } from "@/lib/resume/analysis";
import type { TailoredResume } from "@/types/resume";
import { inputClass } from "./ResumeFields";

export function AtsScorePanel({ resume }: { resume: TailoredResume }) {
  const [job, setJob] = useState(resume.job_description ?? "");
  const analysis = analyzeResume(resume.tailored_content, resume.template_id, job);
  const previous = resume.analysis_source ? analyzeResume(resume.analysis_source, resume.template_id, job) : null;
  const labels = { keywords: "Keyword coverage", relevance: "Job requirement relevance", completeness: "Section completeness", format: "Formatting", readability: "Readability" };

  return <div className="space-y-4">
    <div>
      <h2 className="font-display text-xl font-bold">{analysis.hasJob ? "Estimated job match" : "Resume quality"}</h2>
      <p className="mt-1 text-sm leading-6 text-ink-muted">This estimate checks the visible resume. Employers use different applicant tracking systems.</p>
    </div>
    <label className="grid gap-1 text-sm font-medium">Job description (optional)
      <textarea className={inputClass} rows={4} value={job} maxLength={20000} onChange={(event) => setJob(event.target.value)} />
    </label>
    <div className="flex flex-wrap items-baseline gap-3 rounded-2xl border border-accent/20 bg-accent-soft/50 p-4">
      <span className="font-display text-3xl font-bold text-accent tabular-nums dark:text-emerald-300">{analysis.score}/100</span>
      {previous && <span className="text-sm text-ink-muted">Original: {previous.score}/100</span>}
    </div>
    <dl className="divide-y divide-border rounded-2xl border border-border bg-canvas/45 px-3.5 text-sm">
      {(Object.keys(labels) as Array<keyof typeof labels>).filter((key) => analysis.hasJob || (key !== "keywords" && key !== "relevance")).map((key) =>
        <div key={key} className="flex justify-between gap-2 py-2.5"><dt>{labels[key]}</dt><dd className="shrink-0 tabular-nums">{analysis.dimensions[key]} / {analysis.weights[key]}</dd></div>)}
    </dl>
    {analysis.hasJob && <div className="space-y-2 text-sm leading-6">
      <p><strong>Requirements with visible evidence</strong> {analysis.relevant} of {analysis.requirements}</p>
      <p><strong>Matched terms</strong> {analysis.matched.join(", ") || "None found"}</p>
      <p><strong>Missing terms</strong> {analysis.missing.join(", ") || "None found"}</p>
    </div>}
    {analysis.suggestions.length > 0 && <div>
      <h3 className="font-semibold">What you can improve</h3>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6 text-ink-muted">{analysis.suggestions.map((item) => <li key={item}>{item}</li>)}</ul>
    </div>}
  </div>;
}
