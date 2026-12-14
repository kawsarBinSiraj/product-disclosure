"use client";

import { motion } from "framer-motion";

/**
 * "360° · drag to rotate" hint, under the model just above the dock. Rendered inside
 * <AnimatePresence> so it fades after the first drag.
 */
export function RotateHint() {
  return (
    <motion.div
      aria-hidden
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, y: 6 }}
      transition={{ duration: 0.4 }}
      className="pointer-events-none absolute inset-x-0 bottom-14 z-20 flex flex-col items-center text-forest/70 sm:bottom-16"
    >
      <svg width="120" height="27" viewBox="0 0 150 34" fill="none">
        <path
          d="M14 10 A 61 13 0 1 0 136 10"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray="4 5"
        />
        <path
          d="M130 4 L137 10 L128 13"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="-mt-1 text-[11px] font-semibold tracking-wide">360° · drag to rotate</span>
    </motion.div>
  );
}
