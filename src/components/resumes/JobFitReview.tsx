import type { JobFit } from "@/lib/ai/job-fit";

const groups = [
  ["strong", "Strong matches", "text-emerald-700 dark:text-emerald-300"],
  ["transferable", "Transferable experience", "text-sky-700 dark:text-sky-300"],
  ["unproven", "Not shown in this resume", "text-amber-800 dark:text-amber-300"],
] as const;

export function JobFitReview({ fit }: { fit: JobFit }) {
  if (fit.score === null) {
    return (
      <p role="status" className="rounded-2xl border border-border bg-canvas/60 px-4 py-3 text-sm text-ink-muted dark:border-white/[0.08] dark:bg-[#0B0B0F]/60">
        No verifiable requirements found. Include the role’s responsibilities and qualifications in the job description.
      </p>
    );
  }

  return (
    <section
      aria-label="Job fit review"
      className="grid min-w-0 gap-5 rounded-2xl border border-border bg-canvas/45 p-4 text-sm leading-6 [overflow-wrap:anywhere] dark:border-white/[0.08] dark:bg-[#0B0B0F]/55 sm:p-5"
    >
      <div className="rounded-2xl border border-border bg-surface p-4 dark:border-white/[0.08] dark:bg-[#14141B]">
        <h3 className="font-display text-lg font-bold text-ink" role="status">
          <span className="mr-2 text-3xl tabular-nums text-emerald-700 dark:text-emerald-300">
            {fit.score}%
          </span>
          <span>Estimated requirement coverage</span>
        </h3>
        <p className="mt-2 text-xs leading-relaxed text-ink-muted">
          AI reviewed {fit.checks.length} criteria against visible content in the selected source. Missing evidence may simply mean you left something out. External learning links are optional study suggestions and are never treated as resume evidence.
        </p>
        {fit.omitted > 0 ? (
          <p className="mt-1.5 text-xs font-medium text-ink-muted">
            {fit.omitted} duplicate or unverifiable results excluded.
          </p>
        ) : null}
        <details className="mt-2.5 text-xs text-ink-muted">
          <summary className="cursor-pointer font-semibold text-ink hover:text-emerald-700 dark:hover:text-emerald-300">
            How this score works
          </summary>
          <p className="mt-1.5 leading-relaxed">
            Up to 16 criteria. Required criteria count twice as much as preferred ones. Strong matches earn full credit, transferable experience earns half and missing evidence earns zero. This measures visible requirement coverage only — it is separate from ATS parsing compatibility and is not a hiring probability.
          </p>
        </details>
      </div>

      {groups.map(([key, label, color]) => {
        const rows = fit.checks.filter((c) => c.match === key);
        if (!rows.length) return null;
        return (
          <div key={key} className="space-y-2">
            <h4 className={`text-sm font-bold ${color}`}>
              {label} ({rows.length})
            </h4>
            <ul className="divide-y divide-border rounded-2xl border border-border bg-surface px-4 dark:divide-white/[0.08] dark:border-white/[0.08] dark:bg-[#14141B]">
              {rows.map((c) => (
                <li key={c.requirement} className="grid gap-2 py-4">
                  <p className="font-semibold text-ink">
                    <span className="mr-2 rounded-md bg-canvas px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-muted ring-1 ring-border dark:bg-[#0B0B0F] dark:ring-white/10">
                      {c.priority}
                    </span>
                    {c.requirement}
                  </p>
                  {c.proof ? (
                    <blockquote className="border-l-2 border-[#34D399] pl-3 text-xs text-ink-muted">
                      <span className="font-semibold text-ink">
                        {c.proof.section === "project" ? "Project · " : ""}
                        {c.proof.title}
                      </span>
                      {c.proof.text !== c.proof.title ? (
                        <p className="mt-0.5">“{c.proof.text}”</p>
                      ) : null}
                    </blockquote>
                  ) : null}
                  <p className="text-xs leading-relaxed text-ink-muted">{c.reason}</p>
                  <p className="text-xs leading-relaxed text-ink">
                    <strong>{key === "strong" ? "Highlight" : "Next step"} — </strong>
                    {c.action}
                  </p>
                  {c.topic ? (
                    <div className="flex flex-wrap gap-x-4 gap-y-2 pt-1 text-xs font-medium">
                      {c.course && c.course.url.startsWith("https://") ? (
                        <a
                          href={c.course.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-9 items-center text-emerald-700 underline underline-offset-2 hover:text-emerald-800 dark:text-emerald-300 dark:hover:text-emerald-200"
                        >
                          {c.course.label} (docs) ↗
                          <span className="sr-only"> (opens in a new tab)</span>
                        </a>
                      ) : null}
                      <a
                        href={`https://www.youtube.com/results?search_query=${encodeURIComponent(`${c.topic} full course lecture`)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-9 items-center text-emerald-700 underline underline-offset-2 hover:text-emerald-800 dark:text-emerald-300 dark:hover:text-emerald-200"
                      >
                        Search {c.topic} lectures on YouTube ↗
                        <span className="sr-only"> (external search, opens in a new tab)</span>
                      </a>
                      {!c.course ? (
                        <a
                          href={`https://www.google.com/search?q=${encodeURIComponent(`${c.topic} tutorial study notes`)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-9 items-center text-emerald-700 underline underline-offset-2 hover:text-emerald-800 dark:text-emerald-300 dark:hover:text-emerald-200"
                        >
                          Search {c.topic} study notes ↗
                          <span className="sr-only"> (external search, opens in a new tab)</span>
                        </a>
                      ) : null}
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
