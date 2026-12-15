"use client";

import { useProgress } from "@react-three/drei";
import { AnimatePresence, motion } from "framer-motion";

/**
 * Model-loading progress, drawn as a DOM overlay over the stage (outside the
 * Canvas). drei's <Html> would mount a separate React root inside the Canvas,
 * which under React 19 can race on unmount when Suspense resolves.
 *
 * `visible` is driven by the model itself, not by useProgress().active: that
 * also counts other loads (e.g. the studio HDR from a CDN), which could keep
 * the spinner over a model that is already on screen.
 */
export default function Loader({ visible }: { visible: boolean }) {
  const { progress } = useProgress();
  const size = 56;
  const r = 24;
  const c = 2 * Math.PI * r;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="loader"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center"
        >
          <div role="status" className="flex flex-col items-center gap-2 text-forest">
            <svg width={size} height={size} viewBox="0 0 56 56" className="-rotate-90" aria-hidden>
              <circle cx="28" cy="28" r={r} fill="none" stroke="#14532d22" strokeWidth="5" />
              <circle
                cx="28"
                cy="28"
                r={r}
                fill="none"
                stroke="#14532d"
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={c}
                strokeDashoffset={c * (1 - progress / 100)}
                style={{ transition: "stroke-dashoffset 200ms ease-out" }}
              />
            </svg>
            <span className="text-xs font-semibold tabular-nums whitespace-nowrap">
              Loading 3D… {Math.round(progress)}%
            </span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
