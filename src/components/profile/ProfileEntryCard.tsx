"use client";

import { ChevronDown, ExternalLink } from "lucide-react";
import { normalizeImportedUrl, safeResumeUrl } from "@/lib/resume/links";
import type { MasterBankItem, MasterBankItemType } from "@/types/resume";
import { ProfileEntryActions } from "./ProfileEntryActions";
import {
  formatEntryDateRange,
  sanitizeEntryBullets,
  sanitizeEntryTags,
} from "./profile-sections";

interface ProfileEntryCardProps {
  item: MasterBankItem;
  itemType: Exclude<MasterBankItemType, "skill">;
  isExpanded: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onToggleExpanded: () => void;
  onEdit: () => void;
  onDuplicate: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDelete: () => void;
}

export function ProfileEntryCard({
  item,
  itemType,
  isExpanded,
  canMoveUp,
  canMoveDown,
  onToggleExpanded,
  onEdit,
  onDuplicate,
  onMoveUp,
  onMoveDown,
  onDelete,
}: ProfileEntryCardProps) {
  const title = item.title.trim();
  const secondary = item.subtitle?.trim() || "";
  const location = item.location?.trim() || "";
  const dateLabel = formatEntryDateRange({
    startDate: item.start_date,
    endDate: item.end_date,
    isCurrent: item.is_current,
    yearLabel: typeof item.metadata.year_label === "string" ? item.metadata.year_label : null,
  });

  const gpaOrScore =
    typeof item.metadata.gpa_or_score === "string"
      ? item.metadata.gpa_or_score.trim()
      : "";
  const employmentType =
    typeof item.metadata.employment_type === "string"
      ? item.metadata.employment_type.trim()
      : "";
  const roleLabel =
    typeof item.metadata.role_label === "string"
      ? item.metadata.role_label.trim()
      : "";
  const credentialId =
    typeof item.metadata.credential_id === "string"
      ? item.metadata.credential_id.trim()
      : "";

  const metaParts = [
    employmentType,
    roleLabel,
    dateLabel,
    location,
    gpaOrScore,
    credentialId ? `ID: ${credentialId}` : "",
  ].filter(Boolean);

  const tags = sanitizeEntryTags(item.tags);
  const bullets = sanitizeEntryBullets(item.bullets);
  const safeLive = safeResumeUrl(
    normalizeImportedUrl(
      typeof item.metadata.live_url === "string" ? item.metadata.live_url : ""
    )
  );
  const safeGithub = safeResumeUrl(
    normalizeImportedUrl(
      typeof item.metadata.github_url === "string" ? item.metadata.github_url : ""
    )
  );

  const hasLinks = Boolean(safeGithub || safeLive);
  const hasBullets = bullets.length > 0;

  return (
    <article className="rounded-xl border border-border/80 bg-surface p-4 transition-colors duration-150 hover:border-accent/35 sm:px-5 sm:py-4 dark:border-white/[0.08] dark:bg-white/[0.02]">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-base leading-snug font-semibold text-ink break-words">
            {title}
          </h3>

          {secondary ? (
            <p className="mt-0.5 text-sm leading-snug font-medium text-ink/85 break-words">
              {secondary}
            </p>
          ) : null}

          {metaParts.length > 0 ? (
            <p className="mt-1 text-[13px] leading-relaxed text-ink-muted break-words">
              {metaParts.join(" · ")}
            </p>
          ) : null}

          {tags.length > 0 ? (
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              {(isExpanded ? tags : tags.slice(0, 6)).map((tag, tIdx) => (
                <span
                  key={`${item.id}-tag-${tIdx}`}
                  className="rounded-full border border-border bg-canvas/70 px-2.5 py-0.5 text-[11px] font-medium text-ink dark:border-white/[0.1] dark:bg-white/[0.05]"
                >
                  {tag}
                </span>
              ))}
              {!isExpanded && tags.length > 6 ? (
                <span className="text-[11px] font-medium text-ink-muted">
                  +{tags.length - 6} more
                </span>
              ) : null}
            </div>
          ) : null}

          {hasLinks || hasBullets ? (
            <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
              {hasBullets ? (
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  onClick={onToggleExpanded}
                  className="inline-flex items-center gap-1 font-medium text-ink-muted transition hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded"
                >
                  <span>{isExpanded ? "Hide details" : `Details (${bullets.length})`}</span>
                  <ChevronDown
                    aria-hidden="true"
                    className={`size-3.5 transition-transform duration-150 ${
                      isExpanded ? "rotate-180" : ""
                    }`}
                  />
                </button>
              ) : null}

              {safeGithub ? (
                <a
                  href={safeGithub}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-accent hover:underline dark:text-emerald-300"
                >
                  <span>Repository</span>
                  <ExternalLink aria-hidden="true" className="size-3" />
                </a>
              ) : null}

              {safeLive ? (
                <a
                  href={safeLive}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-accent hover:underline dark:text-emerald-300"
                >
                  <span>
                    {itemType === "certification" ? "Credential Link" : "Reference Link"}
                  </span>
                  <ExternalLink aria-hidden="true" className="size-3" />
                </a>
              ) : null}
            </div>
          ) : null}
        </div>

        <ProfileEntryActions
          entryTitle={title}
          canMoveUp={canMoveUp}
          canMoveDown={canMoveDown}
          onEdit={onEdit}
          onDuplicate={onDuplicate}
          onMoveUp={onMoveUp}
          onMoveDown={onMoveDown}
          onDelete={onDelete}
        />
      </div>

      {isExpanded && hasBullets ? (
        <div className="mt-3 border-t border-border/70 pt-3 dark:border-white/[0.08]">
          <ul className="list-disc space-y-1 pl-4 text-xs leading-relaxed text-ink-muted">
            {bullets.map((bullet, bIdx) => (
              <li key={bIdx}>{bullet}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </article>
  );
}
