import { safeRandomUuid } from "@/lib/uuid";
import type { TailoringDiagnostics } from "@/features/tailoring/schemas";

export function createCorrelationId(): string {
  return safeRandomUuid();
}

export function buildSafeTailoringDiagnostics(
  input: Omit<TailoringDiagnostics, "correlationId"> & { correlationId?: string }
): TailoringDiagnostics | undefined {
  // Strip verbose diagnostic details in production unless safe structural summary only.
  const isDev = process.env.NODE_ENV !== "production";
  if (!isDev) {
    return undefined;
  }

  return {
    correlationId: input.correlationId ?? createCorrelationId(),
    selectedResumeId: input.selectedResumeId,
    baseResumeVersion: input.baseResumeVersion,
    jobDescriptionLength: input.jobDescriptionLength,
    inputSectionCount: input.inputSectionCount,
    selectedEvidenceCount: input.selectedEvidenceCount,
    aiProviderStatus: input.aiProviderStatus,
    modelIdentifier: input.modelIdentifier,
    responseDurationMs: Math.max(0, Math.round(input.responseDurationMs)),
    structuredValidationStatus: input.structuredValidationStatus,
    changedSectionCount: input.changedSectionCount,
    addedBulletCount: input.addedBulletCount,
    removedBulletCount: input.removedBulletCount,
    reorderedItemCount: input.reorderedItemCount,
    rejectedClaimCount: input.rejectedClaimCount,
    ...(typeof input.malformedResponseCount === "number"
      ? { malformedResponseCount: input.malformedResponseCount }
      : {}),
    ...(typeof input.validAiEditCount === "number"
      ? { validAiEditCount: input.validAiEditCount }
      : {}),
    ...(typeof input.appliedAiEditCount === "number"
      ? { appliedAiEditCount: input.appliedAiEditCount }
      : {}),
    ...(typeof input.deterministicChangeCount === "number"
      ? { deterministicChangeCount: input.deterministicChangeCount }
      : {}),
    fallbackReason: input.fallbackReason ? input.fallbackReason.slice(0, 160) : null,
    databasePersistenceStatus: input.databasePersistenceStatus,
    renderedDocumentVersion: input.renderedDocumentVersion,
    finalPageCount: input.finalPageCount,
    ...(input.tokenUsage ? { tokenUsage: input.tokenUsage } : {}),
  };
}

/**
 * Logs only aggregate, zero-PII diagnostic metrics in non-production environments.
 * Never logs resume text, personal contact data, raw prompts, tokens, or API keys.
 */
export function emitDevTailoringDiagnostic(
  diagnostics: TailoringDiagnostics | undefined
): void {
  if (!diagnostics || process.env.NODE_ENV === "production") return;
  console.info("[TailorDiag]", JSON.stringify(diagnostics));
}
