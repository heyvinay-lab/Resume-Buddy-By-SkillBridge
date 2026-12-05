"use client";

import { Printer } from "lucide-react";

export function PrintResumeButton() {
  return (
    <button
      className="inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-xl bg-accent px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors duration-150 hover:bg-purple-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 print:hidden"
      type="button"
      onClick={() => window.print()}
    >
      <Printer className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>Save as PDF</span>
    </button>
  );
}
