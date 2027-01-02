"use client";

import { Check, Circle } from "lucide-react";

export const MIN_PASSWORD_LENGTH = 8;
export const RECOMMENDED_PASSWORD_LENGTH = 12;

export function getPasswordValidation(
  newPassword: string,
  confirmPassword: string,
  currentPassword?: string
) {
  const meetsMinimum = newPassword.length >= MIN_PASSWORD_LENGTH;
  const meetsRecommended = newPassword.length >= RECOMMENDED_PASSWORD_LENGTH;
  const matchesConfirmation =
    newPassword.length > 0 && newPassword === confirmPassword;
  const differsFromCurrent =
    currentPassword === undefined ||
    currentPassword.length === 0 ||
    newPassword !== currentPassword;

  return {
    meetsMinimum,
    meetsRecommended,
    matchesConfirmation,
    differsFromCurrent,
    isValid: meetsMinimum && matchesConfirmation && differsFromCurrent,
  };
}

export function PasswordRequirements({
  id,
  newPassword,
  confirmPassword,
  currentPassword,
}: {
  id?: string;
  newPassword: string;
  confirmPassword: string;
  currentPassword?: string;
}) {
  const {
    meetsMinimum,
    meetsRecommended,
    matchesConfirmation,
    differsFromCurrent,
  } = getPasswordValidation(newPassword, confirmPassword, currentPassword);

  const items: Array<{ label: string; met: boolean; mutedWhenUnmet?: boolean }> = [
    { label: `At least ${MIN_PASSWORD_LENGTH} characters (required)`, met: meetsMinimum },
    {
      label: `${RECOMMENDED_PASSWORD_LENGTH}+ characters recommended for stronger security`,
      met: meetsRecommended,
      mutedWhenUnmet: true,
    },
    ...(currentPassword !== undefined
      ? [{ label: "Different from current password", met: differsFromCurrent }]
      : []),
    { label: "Passwords match", met: matchesConfirmation },
  ];

  return (
    <ul id={id} className="space-y-1.5 rounded-xl bg-canvas px-3.5 py-2.5 text-xs dark:bg-[#0B0B10]">
      {items.map((item) => (
        <li
          key={item.label}
          className={`flex items-center gap-2 ${
            item.met
              ? "text-accent dark:text-emerald-300"
              : item.mutedWhenUnmet
                ? "text-ink-muted"
                : "text-ink-muted"
          }`}
        >
          {item.met ? (
            <Check aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
          ) : (
            <Circle aria-hidden="true" className="h-3.5 w-3.5 shrink-0 opacity-45" />
          )}
          <span>{item.label}</span>
        </li>
      ))}
    </ul>
  );
}
