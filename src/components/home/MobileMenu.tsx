"use client";

import { useRef } from "react";
import Link from "next/link";
import { Menu } from "lucide-react";
import { ThemeSelect } from "@/components/theme/ThemeSelect";

export function MobileMenu({ links }: { links: ReadonlyArray<readonly [string, string]> }) {
  const menu = useRef<HTMLDetailsElement>(null);
  const trigger = useRef<HTMLElement>(null);

  return <details ref={menu} onKeyDown={(event) => {
    if (event.key !== "Escape" || !menu.current?.open) return;
    menu.current.open = false;
    trigger.current?.focus();
  }}>
    <summary ref={trigger} className="grid size-11 cursor-pointer list-none place-items-center rounded-lg border border-border [&::-webkit-details-marker]:hidden">
      <Menu aria-hidden="true" className="size-5" /><span className="sr-only">Navigation menu</span>
    </summary>
    <nav aria-label="Mobile primary" className="absolute inset-x-0 top-full grid gap-1 border-y border-border bg-surface px-4 py-3 shadow-lg">
      {[...links, ["Sign In", "/sign-in"], ["Get Started", "/create"]].map(([name, href]) => (
        <Link key={href} href={href} prefetch={false} className="rounded-lg px-3 py-3 text-sm font-medium hover:bg-canvas"
          onClick={() => { if (menu.current) menu.current.open = false; }}>{name}</Link>
      ))}
      <div className="px-3 py-2"><ThemeSelect /></div>
    </nav>
  </details>;
}
