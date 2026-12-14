"use client";

import { Html, useProgress } from "@react-three/drei";

/** In-canvas progress loader used as the Suspense fallback for models. */
export default function Loader() {
  const { progress } = useProgress();
  const size = 56;
  const r = 24;
  const c = 2 * Math.PI * r;

  return (
    <Html center>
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
    </Html>
  );
}
