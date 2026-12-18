"use client";

import { useEffect, useState, type ReactNode } from "react";
import { animate, motion, MotionConfig } from "framer-motion";
import { Logo, type LogoMotion } from "@/components/ui/Logo";
import { EDITORIAL_EASE } from "@/lib/motion";

export function MotionRoot({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

export function BrandMark({
  size = 32,
  motion = "none",
}: {
  size?: number;
  motion?: LogoMotion;
}) {
  return <Logo size={size} motion={motion} className="shrink-0" />;
}

export function AnimatedNumber({
  value,
  from = 0,
  suffix = "",
  className = "",
}: {
  value: number;
  from?: number;
  suffix?: string;
  className?: string;
}) {
  const [displayValue, setDisplayValue] = useState(value);

  useEffect(() => {
    const startVal = from;
    const controls = animate(startVal, value, {
      duration: 0.75,
      ease: EDITORIAL_EASE,
      onUpdate(latest) {
        setDisplayValue(Math.round(latest));
      },
    });
    return () => controls.stop();
  }, [value, from]);

  return (
    <span className={`tabular-nums ${className}`}>
      {displayValue}
      {suffix}
    </span>
  );
}

export function AnimatedCheckIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <motion.path
        d="M5 13l4 4L19 7"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0, opacity: 0.3 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.35, ease: EDITORIAL_EASE }}
      />
    </svg>
  );
}
