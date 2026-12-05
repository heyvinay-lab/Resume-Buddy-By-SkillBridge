"use client";

import { ArrowLeft, ArrowRight, FilePlus, Loader2, Sparkles, Upload } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { actionClass, MarketingFooter, secondaryClass } from "@/components/home/MarketingChrome";
import { ContextualPageHeader } from "@/components/navigation/ContextualPageHeader";
import { MarketingHeader } from "@/components/navigation/MarketingHeader";
import { WorkspaceHeader } from "@/components/navigation/WorkspaceHeader";
import { MIN_PASTE_NON_WS_CHARS, ResumeSourceInput, countNonWhitespaceChars, type ResumeInputTab } from "@/components/resume/ResumeSourceInput";
import { TEMPLATE_REGISTRY } from "@/components/templates/registry";
import { ApiClientError, createResume, ingestResume } from "@/lib/api/client";
import type { ParsedResumeDraft } from "@/lib/ai/schemas";
import { buildSignInHref } from "@/lib/auth/return-path";
import type { ResumeTemplateId } from "@/types/resume";

const OPTIONS = {
  blank: { title: "Start from scratch", icon: FilePlus, description: "Open a blank resume and write it section by section." },
  import: { title: "Import an existing resume", icon: Upload, description: "Add a PDF, Word document, or pasted resume text." },
  tailor: { title: "Tailor for a specific job", icon: Sparkles, description: "Use your resume or career profile to respond to a job description." },
} as const;

export function StartWorkspace({
  mode,
  templateId,
}: {
  mode?: keyof typeof OPTIONS;
  templateId?: ResumeTemplateId;
}) {
  const auth = useAuth();
  const router = useRouter();
  const [method, setMethod] = useState<ResumeInputTab>("file");
  const [file, setFile] = useState<File | null>(null);
  const [raw, setRaw] = useState("");
  const [draft, setDraft] = useState<ParsedResumeDraft | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const requestId = useRef<string | null>(null);
  const starting = useRef(false);

  useEffect(() => {
    if (!auth.loading && !auth.user && auth.isConfigured) {
      const target = `${window.location.pathname}${window.location.search}`;
      router.replace(buildSignInHref(target));
    }
  }, [auth.loading, auth.user, auth.isConfigured, router]);

  const start = useCallback(async (selected: "blank" | "import" | "tailor", imported?: ParsedResumeDraft) => {
    if (starting.current || !auth.user) return;
    starting.current = true;
    setPending(true);
    setError("");
    try {
      if (selected === "tailor") {
        router.push(templateId ? `/tailor?template=${templateId}` : "/tailor");
      } else if (selected === "import" && !imported) {
        const result = await ingestResume(method === "file" && file ? { file } : { rawText: raw });
        requestId.current = null;
        setDraft(result.draft);
      } else {
        requestId.current ??= crypto.randomUUID();
        const result = await createResume(imported
          ? { kind: "import", request_id: requestId.current, draft: imported }
          : {
              kind: "manual",
              request_id: requestId.current,
              ...(templateId ? { template_id: templateId } : {}),
            });
        router.push(`/resumes/${result.resume.id}`);
      }
    } catch (failure) {
      if (failure instanceof ApiClientError) {
        setError(failure.message);
        return;
      }
      setError(selected === "import"
        ? "We could not import that resume. Check the file format and size, or try pasting selectable text. Try again in a moment if the AI service is busy."
        : "We could not open your workspace. Try again in a moment.");
    } finally {
      setPending(false);
      starting.current = false;
    }
  }, [auth.user, router, method, file, raw, templateId]);

  if (auth.loading || (!auth.user && auth.isConfigured)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas text-ink">
        <div className="flex items-center gap-3 rounded-2xl border border-border bg-surface px-5 py-3 shadow-xs dark:border-white/[0.1]">
          <Loader2 className="h-4 w-4 animate-spin text-accent" />
          <span className="text-sm font-medium text-ink-muted">
            {auth.loading ? "Checking your session..." : "Redirecting to sign in..."}
          </span>
        </div>
      </div>
    );
  }

  const eligible = method === "file" ? Boolean(file) : countNonWhitespaceChars(raw) >= MIN_PASTE_NON_WS_CHARS;
  const selectedTemplate = templateId
    ? TEMPLATE_REGISTRY.find((item) => item.id === templateId)
    : undefined;
  const breadcrumbs = mode
    ? [
        { label: "My Resumes", href: "/dashboard" },
        { label: "Create resume", href: "/create" },
        { label: OPTIONS[mode].title },
      ]
    : [{ label: "My Resumes", href: "/dashboard" }, { label: "Create resume" }];

  return (
    <>
      {auth.user ? <WorkspaceHeader /> : <MarketingHeader />}
      <main id="main-content" className="workspace-enter mx-auto min-h-[65vh] max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <ContextualPageHeader
          title={mode ? OPTIONS[mode].title : "Create resume"}
          subtitle={
            selectedTemplate
              ? `${mode ? OPTIONS[mode].description : "Choose how to start."} Template: ${selectedTemplate.name}.`
              : mode
                ? OPTIONS[mode].description
                : "Choose how you would like to start your resume."
          }
          breadcrumbs={breadcrumbs}
          actions={
            mode ? (
              <Link href={templateId ? `/create?template=${templateId}` : "/create"} className={secondaryClass}>
                <ArrowLeft aria-hidden="true" className="size-4" />
                All starting points
              </Link>
            ) : undefined
          }
        />

        {!mode && (
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {(Object.entries(OPTIONS) as Array<[keyof typeof OPTIONS, typeof OPTIONS[keyof typeof OPTIONS]]>).map(([key, option]) => (
              <Link
                key={key}
                href={templateId ? `/create?mode=${key}&template=${templateId}` : `/create?mode=${key}`}
                className="group flex flex-col items-start rounded-2xl border border-border bg-surface p-4 shadow-2xs transition hover:-translate-y-0.5 hover:border-accent/45 hover:shadow-md sm:p-5 dark:border-white/[0.08]"
              >
                <span className="grid size-9 place-items-center rounded-xl bg-accent-soft text-accent dark:text-purple-300">
                  <option.icon aria-hidden="true" className="size-4" />
                </span>
                <strong className="mt-3 font-display">{option.title}</strong>
                <span className="mt-2 text-sm leading-6 text-ink-muted">{option.description}</span>
                <ArrowRight aria-hidden="true" className="mt-auto size-5 pt-1 text-violet-700 dark:text-violet-300" />
              </Link>
            ))}
          </div>
        )}

        {mode === "import" && !draft && (
          <div className="mt-6 max-w-2xl rounded-3xl border border-border bg-surface p-5 shadow-sm sm:p-6 dark:border-white/[0.08]">
            <ResumeSourceInput
              mode={method}
              onModeChange={setMethod}
              rawText={raw}
              onRawTextChange={setRaw}
              selectedFile={file}
              onFileSelect={setFile}
              disabled={pending}
              recommendedPasteBadge={false}
              pasteLabel="Resume text"
              pastePlaceholder="Paste the text of your resume"
            />
            <p className="mt-4 text-sm text-ink-muted">
              Import sends the extracted text to the configured AI provider. You can review and edit the result before using it.
            </p>
          </div>
        )}

        {mode === "import" && draft && (
          <div className="mt-6 max-w-2xl space-y-3 rounded-3xl border border-border bg-surface p-5 shadow-sm sm:p-6 dark:border-white/[0.08]">
            <h2 className="font-display text-xl font-bold">{draft.profile.full_name || "Imported draft"}</h2>
            <p className="text-sm text-ink-muted">{draft.items.length} career entries found. Open the editor to verify each entry and make changes.</p>
            <button
              type="button"
              className="min-h-10 text-sm font-semibold text-violet-700 hover:underline dark:text-violet-300"
              onClick={() => setDraft(null)}
              disabled={pending}
            >
              Choose a different source
            </button>
          </div>
        )}

        {!auth.isConfigured && (
          <p role="status" className="mt-5 text-sm text-ink-muted">
            Sign-in is unavailable in this environment. You can still preview the templates.
          </p>
        )}

        {error && <p role="alert" className="mt-4 text-sm text-red-700 dark:text-red-300">{error}</p>}

        <div className="mt-6 flex flex-wrap items-center gap-3">
          {mode && (
            <button
              className={`${actionClass} disabled:cursor-not-allowed disabled:opacity-55`}
              type="button"
              disabled={pending || !auth.isConfigured || !auth.user || (mode === "import" && !draft && !eligible)}
              onClick={() => void start(mode, draft ?? undefined)}
            >
              {pending
                ? "Opening your workspace…"
                : mode === "import"
                  ? (draft ? "Open in editor" : "Import and review")
                  : mode === "tailor"
                    ? "Open Job Tailoring"
                    : "Continue"}
            </button>
          )}
          {auth.user && <Link href="/dashboard" className={secondaryClass}>My Resumes</Link>}
        </div>
      </main>
      <MarketingFooter />
    </>
  );
}
