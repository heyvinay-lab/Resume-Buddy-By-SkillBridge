import { AlertCircle } from "lucide-react";

export function AuthError({ message }: { message: string | null }) {
  if (!message) return null;

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50/95 px-3.5 py-2.5 text-xs leading-relaxed font-medium text-red-800 dark:border-red-500/30 dark:bg-red-500/12 dark:text-red-200"
    >
      <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-300" />
      <span>{message}</span>
    </div>
  );
}
