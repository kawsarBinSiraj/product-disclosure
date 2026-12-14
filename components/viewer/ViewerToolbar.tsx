"use client";

import { Maximize2, Minimize2, Pause, Play, RotateCcw, Slice, X } from "lucide-react";
import type { ReactNode } from "react";

interface ViewerToolbarProps {
  sliced: boolean;
  canSlice: boolean;
  onToggleSlice: () => void;
  autoRotate: boolean;
  onToggleAutoRotate: () => void;
  onReset: () => void;
  fullscreen: boolean;
  onToggleFullscreen: () => void;
}

export function ViewerToolbar({
  sliced,
  canSlice,
  onToggleSlice,
  autoRotate,
  onToggleAutoRotate,
  onReset,
  fullscreen,
  onToggleFullscreen,
}: ViewerToolbarProps) {
  return (
    <div
      role="toolbar"
      aria-label="3D viewer controls"
      className="absolute right-3 bottom-3 z-40 flex items-center gap-1 rounded-full bg-white/90 p-1 shadow-[0_12px_32px_-12px_rgba(15,61,36,0.4)] ring-1 ring-line backdrop-blur"
    >
      <IconButton label="Reset view" onClick={onReset}>
        <RotateCcw className="size-4" aria-hidden />
      </IconButton>
      <IconButton
        label={autoRotate ? "Pause auto-rotate" : "Start auto-rotate"}
        pressed={autoRotate}
        onClick={onToggleAutoRotate}
      >
        {autoRotate ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
      </IconButton>
      <IconButton
        label={fullscreen ? "Exit fullscreen" : "Enter fullscreen"}
        onClick={onToggleFullscreen}
      >
        {fullscreen ? (
          <Minimize2 className="size-4" aria-hidden />
        ) : (
          <Maximize2 className="size-4" aria-hidden />
        )}
      </IconButton>
      {canSlice && (
        <button
          type="button"
          onClick={onToggleSlice}
          aria-pressed={sliced}
          aria-label={sliced ? "Close the watermelon" : "Slice the watermelon open"}
          className={`ml-0.5 inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold shadow-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest ${
            sliced
              ? "bg-forest text-white hover:bg-forest/90"
              : "bg-melon text-white hover:bg-melon/90"
          }`}
        >
          {sliced ? <X className="size-4" aria-hidden /> : <Slice className="size-4" aria-hidden />}
          {sliced ? "Close" : "Slice"}
        </button>
      )}
    </div>
  );
}

function IconButton({
  label,
  pressed,
  onClick,
  children,
}: {
  label: string;
  pressed?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      className="grid size-9 place-items-center rounded-full text-stone-700 transition hover:bg-forest-soft hover:text-forest focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
    >
      {children}
    </button>
  );
}
