import type { Transition, Variants } from "framer-motion";

export const SNAPPY_SPRING: Transition = {
  type: "spring",
  stiffness: 380,
  damping: 30,
  mass: 0.8,
};

export const EDITORIAL_EASE = [0.22, 1, 0.36, 1] as const;

export const EDITORIAL_TRANSITION: Transition = {
  duration: 0.38,
  ease: EDITORIAL_EASE,
};

export const PAGE_TRANSITION: Transition = {
  duration: 0.36,
  ease: EDITORIAL_EASE,
};

export function staggerContainer(delayChildren = 0): Variants {
  return {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.06,
        delayChildren,
      },
    },
  };
}

export const staggerItem: Variants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: EDITORIAL_TRANSITION,
  },
};

export const cardHoverMotion = {
  whileHover: { y: -3, transition: SNAPPY_SPRING },
} as const;

export const buttonPressMotion = {
  whileTap: { scale: 0.98 },
} as const;
