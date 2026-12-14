"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Rotate3d } from "lucide-react";

const easeOut = [0.16, 1, 0.3, 1] as const;

/**
 * Vertical status rail on the right edge of the viewer: spaced uppercase
 * label reading top-to-bottom, a fading hairline, and a round 3D badge.
 * Purely informational, so it never blocks dragging the model.
 */
export function StatusRail({ status }: { status: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, x: 12 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.6, ease: easeOut, delay: 0.4 }}
      className="pointer-events-none absolute inset-y-0 right-6 z-30 hidden flex-col items-center justify-center gap-5 md:flex"
    >
      {/* Fixed-length slot sized for the longest label, so swapping text
          never resizes the rail (no jump); text sits against the line. */}
      <span
        aria-live="polite"
        className="relative flex h-44 flex-col items-center justify-end overflow-hidden"
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={status}
            initial={{ y: 28, opacity: 0, filter: "blur(4px)" }}
            animate={{ y: 0, opacity: 1, filter: "blur(0px)" }}
            exit={{ y: -28, opacity: 0, filter: "blur(4px)" }}
            transition={{ duration: 0.45, ease: easeOut }}
            className="block text-[11px] font-semibold tracking-[0.35em] whitespace-nowrap text-forest/70 uppercase [writing-mode:vertical-rl]"
          >
            {status}
          </motion.span>
        </AnimatePresence>
      </span>

      <span aria-hidden className="h-24 w-px bg-linear-to-b from-transparent to-forest/40" />

      <span
        aria-hidden
        className="relative grid size-10 place-items-center rounded-full bg-forest text-white shadow-[0_10px_24px_-10px_rgba(15,61,36,0.7)]"
      >
        <Rotate3d className="size-[18px]" />
        <span className="absolute top-0 right-0 grid size-2.5 place-items-center">
          <span className="absolute inset-0 animate-ping rounded-full bg-green-400/70 motion-reduce:animate-none" />
          <span className="size-2.5 rounded-full bg-green-400 ring-2 ring-white" />
        </span>
      </span>
    </motion.div>
  );
}
