"use client";

import { Printer } from "lucide-react";

export function PrintResumeButton() {
  return <button className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-white print:hidden"
    type="button" onClick={() => window.print()}><Printer className="size-4" aria-hidden="true" />Save as PDF</button>;
}
