"use client";

import { useEffect, useState, type ReactNode } from "react";
import { animate, motion, MotionConfig } from "framer-motion";
import { EDITORIAL_EASE } from "@/lib/motion";

export function MotionRoot({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

export function BrandMark({ size = 32 }: { size?: number }) {
  return (
    <span
      style={{ width: size, height: size }}
      className="relative inline-flex shrink-0 items-center justify-center rounded-xl bg-primary text-primary-ink shadow-xs"
      aria-hidden="true"
    >
      <svg
        width={Math.round(size * 0.58)}
        height={Math.round(size * 0.58)}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M6 3.75H14.25L18.75 8.25V19.25C18.75 20.0784 18.0784 20.75 17.25 20.75H6.75C5.92157 20.75 5.25 20.0784 5.25 19.25V4.5C5.25 4.08579 5.58579 3.75 6 3.75Z"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        <path
          d="M14 3.75V8.5H18.75"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        <path
          d="M8.5 12.25H15.5M8.5 15.75H13"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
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
