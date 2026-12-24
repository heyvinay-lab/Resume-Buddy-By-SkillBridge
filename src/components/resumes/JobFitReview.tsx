import type { JobFit } from "@/lib/ai/job-fit";

const groups = [
  ["strong", "Strong matches", "text-emerald-700 dark:text-emerald-300"],
  ["transferable", "Transferable experience", "text-accent dark:text-purple-300"],
  ["unproven", "Not shown in this resume", "text-amber-800 dark:text-amber-300"],
] as const;

export function JobFitReview({ fit }: { fit: JobFit }) {
  if (fit.score === null) return <p role="status">No verifiable requirements found. Include the role’s responsibilities and qualifications in the job description.</p>;
  return <section aria-label="Job fit review" className="grid min-w-0 gap-5 text-sm leading-6 [overflow-wrap:anywhere]">
    <div className="rounded-2xl bg-canvas p-4">
      <h2 className="font-display text-lg font-bold" role="status">
        <span className="mr-2 text-3xl text-accent dark:text-purple-300">{fit.score}%</span> Estimated requirement coverage
      </h2>
      <p className="mt-2">AI reviewed {fit.checks.length} criteria. Check its interpretation before tailoring. Missing evidence may simply mean you left something out.</p>
      {fit.omitted > 0 && <p>{fit.omitted} duplicate or unverifiable results excluded.</p>}
      <details className="mt-2 text-ink-muted">
        <summary className="cursor-pointer font-semibold">How this score works</summary>
        Up to 16 criteria. Required criteria count twice as much as preferred ones. Strong matches earn full credit, transferable experience earns half and missing evidence earns zero. This measures resume coverage, not hiring probability or ATS performance.
      </details>
    </div>
    {groups.map(([key,label,color]) => {
      const rows = fit.checks.filter(c => c.match === key);
      return rows.length ? <div key={key}>
        <h3 className={`text-base font-bold ${color}`}>{label} ({rows.length})</h3>
        <ul className="divide-y divide-border">{rows.map(c => <li key={c.requirement} className="grid gap-2 py-4">
          <p className="font-semibold"><span className="mr-2 text-xs uppercase tracking-wide text-ink-muted">{c.priority}</span>{c.requirement}</p>
          {c.proof && <blockquote className="border-l-2 border-accent pl-3 text-ink-muted">
            <span className="font-semibold">{c.proof.section === "project" ? "Project · " : ""}{c.proof.title}</span>
            {c.proof.text !== c.proof.title && <p>“{c.proof.text}”</p>}
          </blockquote>}
          <p>{c.reason}</p>
          <p><strong>{key === "strong" ? "Highlight" : "Next step"} — </strong>{c.action}</p>
          {c.topic && <div className="flex flex-wrap gap-x-4 gap-y-1 text-accent underline dark:text-purple-300">
            {c.course && <a href={c.course.url} target="_blank" rel="noopener noreferrer">{c.course.label} ↗</a>}
            <a href={`https://www.youtube.com/results?search_query=${encodeURIComponent(c.topic + " full course lecture")}`} target="_blank" rel="noopener noreferrer">Search {c.topic} lectures ↗</a>
            {!c.course && <a href={`https://www.google.com/search?q=${encodeURIComponent(c.topic + " tutorial study notes")}`} target="_blank" rel="noopener noreferrer">Search study notes ↗</a>}
          </div>}
        </li>)}</ul>
      </div> : null;
    })}
  </section>;
}
