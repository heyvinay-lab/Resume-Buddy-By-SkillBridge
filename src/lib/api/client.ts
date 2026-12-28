"use client";

import type { ResumeCreateSchema } from "@/lib/ai/schemas";
import type { z } from "zod";

import { isFirebaseClientConfigured } from "@/lib/firebase/config";

async function getFirebaseIdToken(forceRefresh = false): Promise<string | null> {
  const { getFirebaseIdToken: getToken } = await import("@/lib/firebase/client");
  return getToken(forceRefresh);
}
import type { ParsedResumeDraft } from "@/lib/ai/schemas";
import { markPerf, PERF_MARKS } from "@/lib/perf/user-timing";
import type {
  DiffItem,
  MasterBankItem,
  MasterBankItemType,
  MasterBankMetadata,
  Profile,
  ResumeListItem,
  ResumeTemplateId,
  SpacingMode,
  TailoredResume,
  TailoredResumeContent,
} from "@/types/resume";

export class ApiClientError extends Error {
  readonly status: number;
  readonly details?: unknown;
  readonly retryAfterMs?: number;

  constructor(message: string, status: number, details?: unknown, retryAfterMs?: number) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.details = details;
    this.retryAfterMs = retryAfterMs;
  }
}

function parseRetryAfterMs(headerValue: string | null): number | undefined {
  if (!headerValue) return undefined;
  const trimmed = headerValue.trim();
  if (/^\d+$/.test(trimmed)) {
    const secs = Number(trimmed);
    return Number.isFinite(secs) && secs >= 0 ? Math.min(secs * 1000, 60_000) : undefined;
  }
  const dateMs = Date.parse(trimmed);
  if (Number.isFinite(dateMs)) {
    return Math.min(Math.max(0, dateMs - Date.now()), 60_000);
  }
  return undefined;
}

export interface ApiFetchOptions extends RequestInit {
  onErrorToast?: (message: string) => void;
  skipAuth?: boolean;
  timeoutMs?: number;
}

const DEFAULT_API_TIMEOUT_MS = 20_000;
const AI_API_TIMEOUT_MS = 45_000;

function combineRequestSignals(
  callerSignal: AbortSignal | null | undefined,
  timeoutMs: number
): { signal: AbortSignal | undefined; didTimeout: () => boolean; cleanup: () => void } {
  if (typeof AbortController === "undefined" || timeoutMs <= 0) {
    return { signal: callerSignal ?? undefined, didTimeout: () => false, cleanup: () => {} };
  }
  const controller = new AbortController();
  let timedOut = false;
  const timerId = setTimeout(() => {
    timedOut = true;
    controller.abort(new DOMException("Request timeout", "TimeoutError"));
  }, timeoutMs);

  const onCallerAbort = () => {
    controller.abort(callerSignal?.reason);
  };
  if (callerSignal) {
    if (callerSignal.aborted) {
      clearTimeout(timerId);
      controller.abort(callerSignal.reason);
    } else {
      callerSignal.addEventListener("abort", onCallerAbort, { once: true });
    }
  }

  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    cleanup: () => {
      clearTimeout(timerId);
      if (callerSignal) {
        callerSignal.removeEventListener("abort", onCallerAbort);
      }
    },
  };
}

export async function apiFetch<T>(
  path: string,
  options: ApiFetchOptions = {}
): Promise<T> {
  const {
    onErrorToast,
    skipAuth = false,
    headers: customHeaders,
    body,
    timeoutMs = DEFAULT_API_TIMEOUT_MS,
    signal: callerSignal,
    ...rest
  } = options;

  const buildHeaders = async (forceRefresh: boolean): Promise<Headers> => {
    const headers = new Headers(customHeaders);
    const isFormData =
      typeof FormData !== "undefined" && body instanceof FormData;

    if (!isFormData && body !== undefined && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }

    if (!skipAuth && isFirebaseClientConfigured()) {
      const token = await getFirebaseIdToken(forceRefresh);
      if (token) {
        headers.set("Authorization", `Bearer ${token}`);
      }
    }

    return headers;
  };

  const trackSummary = path.startsWith("/api/resumes");
  if (trackSummary) {
    markPerf(PERF_MARKS.resumeRequestStart, { once: true });
  }

  const runAttempt = async (forceRefresh: boolean): Promise<Response> => {
    const combined = combineRequestSignals(callerSignal, timeoutMs);
    try {
      return await fetch(path, {
        ...rest,
        body,
        signal: combined.signal,
        headers: await buildHeaders(forceRefresh),
      });
    } catch (err) {
      if (combined.didTimeout()) {
        const msg = "The request timed out. Your changes are still preserved — please try again.";
        if (onErrorToast) onErrorToast(msg);
        throw new ApiClientError(msg, 408);
      }
      throw err;
    } finally {
      combined.cleanup();
    }
  };

  let response = await runAttempt(false);

  // Retry once with a forced token refresh if Firebase ID token just expired
  if (response.status === 401 && !skipAuth && isFirebaseClientConfigured()) {
    const refreshedToken = await getFirebaseIdToken(true);
    if (refreshedToken) {
      response = await runAttempt(true);
    }
  }

  if (trackSummary) {
    markPerf(PERF_MARKS.resumeResponseReceived, { once: true });
  }

  const rawText = await response.text();
  let parsed: unknown = null;
  if (rawText) {
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = null;
    }
  }

  if (trackSummary) {
    markPerf(PERF_MARKS.resumeDataParsed, { once: true });
  }

  if (!response.ok) {
    const errorObj =
      parsed && typeof parsed === "object"
        ? (parsed as { error?: string; details?: unknown })
        : {};
    const message =
      errorObj.error ||
      (response.status === 401
        ? "Your session expired. Please sign in again."
        : response.status === 429
          ? "Too many requests. Please wait a moment and try again."
          : "Something went wrong while completing that request. Please try again.");

    if (onErrorToast) {
      onErrorToast(message);
    }
    throw new ApiClientError(
      message,
      response.status,
      errorObj.details,
      parseRetryAfterMs(response.headers.get("retry-after"))
    );
  }

  return parsed as T;
}

// ============================================================================
// Typed API Resource Helpers
// ============================================================================

export interface MasterBankResponse {
  status: string;
  profile: Profile;
  items: MasterBankItem[];
}

export interface MasterBankItemInput {
  item_type: MasterBankItemType;
  title: string;
  subtitle?: string | null;
  location?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  is_current?: boolean;
  bullets?: string[];
  tags?: string[];
  metadata?: MasterBankMetadata;
  sort_order?: number;
}

export type ProfileUpdatePayload = Partial<
  Pick<
    Profile,
    | "email"
    | "full_name"
    | "phone"
    | "location"
    | "linkedin_url"
    | "github_url"
    | "portfolio_url"
    | "social_links"
    | "summary"
    | "languages"
  >
>;

export function fetchMasterBank(
  onErrorToast?: (msg: string) => void,
  signal?: AbortSignal
) {
  return apiFetch<MasterBankResponse>("/api/master-bank", {
    method: "GET",
    onErrorToast,
    signal,
  });
}

export function createMasterBankItems(
  payload:
    | MasterBankItemInput
    | { profile?: ProfileUpdatePayload; items: MasterBankItemInput[] },
  onErrorToast?: (msg: string) => void
) {
  return apiFetch<MasterBankResponse>("/api/master-bank", {
    method: "POST",
    body: JSON.stringify(payload),
    onErrorToast,
  });
}

export function updateProfile(
  profile: ProfileUpdatePayload,
  onErrorToast?: (msg: string) => void
) {
  return apiFetch<{ status: string; profile: Profile }>("/api/master-bank", {
    method: "PATCH",
    body: JSON.stringify({ kind: "profile", profile }),
    onErrorToast,
  });
}

export function updateMasterBankItem(
  id: string,
  updates: Partial<MasterBankItemInput>,
  onErrorToast?: (msg: string) => void
) {
  return apiFetch<{ status: string; item: MasterBankItem }>("/api/master-bank", {
    method: "PATCH",
    body: JSON.stringify({ kind: "item", id, updates }),
    onErrorToast,
  });
}

export function reorderMasterBankItems(
  items: Array<{ id: string; sort_order: number }>,
  onErrorToast?: (msg: string) => void
) {
  return apiFetch<{ status: string; updated_count: number }>("/api/master-bank", {
    method: "PATCH",
    body: JSON.stringify({ kind: "reorder", items }),
    onErrorToast,
  });
}

export function deleteMasterBankItem(
  id: string,
  onErrorToast?: (msg: string) => void
) {
  return apiFetch<{ status: string; deleted_id: string }>(
    `/api/master-bank?id=${encodeURIComponent(id)}`,
    { method: "DELETE", onErrorToast }
  );
}

export interface IngestResumeResponse {
  status: string;
  source_type: "pdf" | "docx" | "raw_text";
  total_pages: number | null;
  extracted_char_count: number;
  provider_used: "gemini" | "groq";
  model: string;
  draft: ParsedResumeDraft;
  auto_saved: boolean;
  profile?: Profile;
  saved_items?: MasterBankItem[];
}

export type ParsePdfResponse = IngestResumeResponse;

export function ingestResume(
  input:
    | { file: File; autoSave?: boolean }
    | { rawText: string; autoSave?: boolean },
  onErrorToast?: (msg: string) => void
) {
  if ("file" in input) {
    const formData = new FormData();
    formData.append("file", input.file);
    if (input.autoSave) {
      formData.append("auto_save", "true");
    }
    return apiFetch<IngestResumeResponse>("/api/ingest-resume", {
      method: "POST",
      body: formData,
      onErrorToast,
      timeoutMs: AI_API_TIMEOUT_MS,
    });
  }

  return apiFetch<IngestResumeResponse>("/api/ingest-resume", {
    method: "POST",
    body: JSON.stringify({
      raw_text: input.rawText,
      auto_save: Boolean(input.autoSave),
    }),
    onErrorToast,
    timeoutMs: AI_API_TIMEOUT_MS,
  });
}

export function parseResumePdf(file: File, onErrorToast?: (msg: string) => void) {
  return ingestResume({ file, autoSave: false }, onErrorToast);
}

export interface OnboardingStatusResponse {
  status: string;
  needs_onboarding: boolean;
  completed: boolean;
  dismissed: boolean;
  resume_count: number;
  item_count?: number;
  has_usable_profile?: boolean;
  profile: Profile;
  items: MasterBankItem[];
}

const SUMMARY_CACHE_TTL_MS = 15_000;
const summaryInFlightByUid = new Map<string, Promise<OnboardingStatusResponse>>();
const summaryCacheByUid = new Map<
  string,
  { expiresAt: number; data: OnboardingStatusResponse }
>();

export function clearOnboardingSummaryCache(uid?: string) {
  if (uid) {
    summaryInFlightByUid.delete(uid);
    summaryCacheByUid.delete(uid);
    return;
  }
  summaryInFlightByUid.clear();
  summaryCacheByUid.clear();
}

export function fetchOnboardingStatus(
  onErrorToast?: (msg: string) => void,
  signal?: AbortSignal,
  options?: { summaryOnly?: boolean; uid?: string; bypassCache?: boolean }
) {
  const path = options?.summaryOnly
    ? "/api/onboarding?summary=1"
    : "/api/onboarding";

  if (!options?.summaryOnly || options.bypassCache || signal) {
    return apiFetch<OnboardingStatusResponse>(path, {
      method: "GET",
      onErrorToast,
      signal,
    });
  }

  const cacheKey = options.uid?.trim() || "__active__";
  const cached = summaryCacheByUid.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return Promise.resolve(cached.data);
  }

  const existingInFlight = summaryInFlightByUid.get(cacheKey);
  if (existingInFlight) {
    return existingInFlight;
  }

  const request = apiFetch<OnboardingStatusResponse>(path, {
    method: "GET",
    onErrorToast,
  })
    .then((res) => {
      const resolvedUid = res.profile?.id?.trim();
      const entry = { expiresAt: Date.now() + SUMMARY_CACHE_TTL_MS, data: res };
      summaryCacheByUid.set(cacheKey, entry);
      if (resolvedUid && resolvedUid !== cacheKey) {
        summaryCacheByUid.set(resolvedUid, entry);
      }
      return res;
    })
    .finally(() => {
      summaryInFlightByUid.delete(cacheKey);
    });

  summaryInFlightByUid.set(cacheKey, request);
  return request;
}

export function dismissOnboarding(onErrorToast?: (msg: string) => void) {
  clearOnboardingSummaryCache();
  return apiFetch<{ status: string; dismissed: boolean }>("/api/onboarding", {
    method: "PATCH",
    body: JSON.stringify({ action: "dismiss" }),
    onErrorToast,
  });
}

export interface OnboardingSubmitResponse {
  status: string;
  profile: Profile;
  items: MasterBankItem[];
  base_resume: TailoredResume;
  duplicate?: boolean;
}

export function submitOnboarding(
  payload: {
    request_id?: string;
    save_to_profile?: boolean;
    resume_kind?: "base" | "manual";
    resume_title?: string;
    profile: ProfileUpdatePayload & { full_name: string };
    items: MasterBankItemInput[];
    template_id?: ResumeTemplateId;
  },
  onErrorToast?: (msg: string) => void
) {
  clearOnboardingSummaryCache();
  return apiFetch<OnboardingSubmitResponse>("/api/onboarding", {
    method: "POST",
    body: JSON.stringify(payload),
    onErrorToast,
  });
}

export type OnboardingWritingObjectivePayload =
  | "improve_clarity"
  | "make_concise"
  | "fix_grammar"
  | "stronger_verbs"
  | "make_professional";

export interface OnboardingRedactionContextPayload {
  full_name?: string | null;
  email?: string | null;
  phone?: string | null;
  location?: string | null;
  linkedin_url?: string | null;
  github_url?: string | null;
  portfolio_url?: string | null;
  social_links?: Array<{ url?: string | null }>;
}

export interface OnboardingAssistPayload {
  mode: "improve_writing" | "suggest_summary" | "project_bullets";
  objective?: OnboardingWritingObjectivePayload;
  text: string;
  target_role?: string;
  career_stage?: string | null;
  skills?: string[];
  redaction_context?: OnboardingRedactionContextPayload;
}

export interface OnboardingAssistApiResponse {
  status: string;
  provider_used?: "gemini" | "groq";
  original_text: string;
  suggested_text?: string;
  suggested_bullets?: string[];
  rationale: string;
  unchanged?: boolean;
}

export function requestOnboardingAssist(
  payload: OnboardingAssistPayload,
  onErrorToast?: (msg: string) => void,
  signal?: AbortSignal
) {
  return apiFetch<OnboardingAssistApiResponse>("/api/onboarding/assist", {
    method: "POST",
    body: JSON.stringify(payload),
    onErrorToast,
    signal,
    timeoutMs: AI_API_TIMEOUT_MS,
  });
}

export interface TailorResumeRequest {
  company_name?: string;
  role_title?: string;
  job_description: string;
  source_resume_id?: string;
  job_url?: string;
  template_id?: ResumeTemplateId;
  spacing_mode?: SpacingMode;
  follow_up_answers?: Array<Record<string, unknown>>;
  save_confirmed_to_profile?: boolean;
  confirmed_profile_additions?: Array<Record<string, unknown>>;
  persist?: boolean;
  client_request_id?: string;
  approved_content?: TailoredResumeContent;
  approved_changes?: Array<Record<string, unknown>>;
  acknowledged_mismatch?: boolean;
  preserve_formatting?: boolean;
  excluded_entry_ids?: string[];
  regenerate_section?: string;
}

export function createBaseResume(
  payload?: {
    template_id?: ResumeTemplateId;
    spacing_mode?: SpacingMode;
  },
  onErrorToast?: (msg: string) => void
) {
  return apiFetch<{ status: string; resume: TailoredResume }>("/api/resumes", {
    method: "POST",
    body: JSON.stringify(payload ?? {}),
    onErrorToast,
  });
}

export function createResume(input: z.infer<typeof ResumeCreateSchema>) {
  return apiFetch<{ status: string; resume: TailoredResume }>("/api/resumes", {
    method: "POST", body: JSON.stringify(input),
  });
}

export interface TailorResumeResponse {
  status: string;
  persisted?: boolean;
  duplicate?: boolean;
  provider_used?: "gemini" | "groq";
  model?: string;
  matched_keywords?: string[];
  missing_keywords?: string[];
  ats_score_before?: number;
  ats_score_after?: number;
  spacing_mode?: SpacingMode;
  diff_items?: DiffItem[];
  tailoring?: import("@/features/tailoring/schemas").TailoringResponseBundle;
  resume?: TailoredResume;
}

export interface AnalyzeTailorApiResponse {
  status: string;
  jobAnalysis: import("@/features/tailoring/schemas").JobAnalysis;
  evidenceMatches: import("@/features/tailoring/schemas").RequirementEvidenceMatch[];
  experienceReport: import("@/features/tailoring/schemas").ExperienceCalculationReport;
  eligibility: import("@/features/tailoring/schemas").EligibilityAnalysis;
  strategy: import("@/features/tailoring/schemas").TailoringStrategy;
  compatibilityWarning: import("@/features/tailoring/schemas").CompatibilityWarning;
  followUpQuestions: import("@/features/tailoring/schemas").FollowUpQuestion[];
  evidenceCount: number;
  sourceResumeVersion: number | null;
}

export function analyzeTailoringFit(
  payload: {
    company_name?: string;
    role_title?: string;
    job_description: string;
    source_resume_id?: string;
    use_ai?: boolean;
    follow_up_answers?: Array<Record<string, unknown>>;
  },
  signal?: AbortSignal,
  onErrorToast?: (msg: string) => void
) {
  return apiFetch<AnalyzeTailorApiResponse>("/api/tailor/analyze", {
    method: "POST",
    body: JSON.stringify(payload),
    signal,
    onErrorToast,
    timeoutMs: AI_API_TIMEOUT_MS,
  });
}

export function reviewJobFit(
  payload: {
    job_description: string;
    source_resume_id?: string;
  },
  signal?: AbortSignal,
  onErrorToast?: (msg: string) => void
) {
  return apiFetch<import("@/lib/ai/job-fit").JobFit>("/api/tailor?mode=fit", {
    method: "POST",
    body: JSON.stringify(payload),
    signal,
    onErrorToast,
    timeoutMs: AI_API_TIMEOUT_MS,
  });
}

export function tailorResume(
  payload: TailorResumeRequest,
  onErrorToast?: (msg: string) => void,
  signal?: AbortSignal
) {
  return apiFetch<TailorResumeResponse>("/api/tailor", {
    method: "POST",
    body: JSON.stringify(payload),
    onErrorToast,
    signal,
    timeoutMs: AI_API_TIMEOUT_MS,
  });
}

export function fetchResumes(
  onErrorToast?: (msg: string) => void,
  signal?: AbortSignal
) {
  return apiFetch<{ status: string; resumes: TailoredResume[] }>("/api/resumes", {
    method: "GET",
    onErrorToast,
    signal,
  });
}

export function fetchResumeSummaries(
  onErrorToast?: (msg: string) => void,
  signal?: AbortSignal
) {
  return apiFetch<{ status: string; resumes: ResumeListItem[] }>(
    "/api/resumes?view=summary",
    {
      method: "GET",
      onErrorToast,
      signal,
    }
  );
}

export function fetchResumeById(
  id: string,
  onErrorToast?: (msg: string) => void,
  signal?: AbortSignal
) {
  return apiFetch<{ status: string; resume: TailoredResume }>(
    `/api/resumes/${encodeURIComponent(id)}`,
    { method: "GET", onErrorToast, signal }
  );
}

export function patchResumeById(
  id: string,
  payload: {
    title?: string;
    revision?: number;
    template_id?: ResumeTemplateId;
    spacing_mode?: SpacingMode;
    diff_items?: DiffItem[];
    tailored_content?: TailoredResumeContent;
  },
  onErrorToast?: (msg: string) => void,
  fetchOptions?: { keepalive?: boolean }
) {
  const body = JSON.stringify(payload);
  const allowKeepalive = Boolean(fetchOptions?.keepalive) && body.length < 60_000;
  return apiFetch<{
    status: string;
    resume: TailoredResume;
    spacing_fallback?: boolean;
  }>(
    `/api/resumes/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body,
      keepalive: allowKeepalive,
      onErrorToast,
    }
  );
}

export function deleteResumeById(
  id: string,
  onErrorToast?: (msg: string) => void
) {
  return apiFetch<{ status: string; deleted_id: string }>(
    `/api/resumes/${encodeURIComponent(id)}`,
    { method: "DELETE", onErrorToast }
  );
}
