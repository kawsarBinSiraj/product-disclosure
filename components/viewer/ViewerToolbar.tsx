"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Slice,
  X,
} from "lucide-react";
import {
  useState,
  type FocusEvent,
  type PointerEvent,
  type ReactNode,
} from "react";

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

const spring = { type: "spring", stiffness: 420, damping: 32 } as const;
const easeOut = [0.16, 1, 0.3, 1] as const;

/**
 * Floating dock for the 3D viewer. A highlight pill glides between buttons on
 * hover, each icon button shows a tooltip, and icons morph when state changes.
 */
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
  const [hovered, setHovered] = useState<string | null>(null);
  const [resetSpins, setResetSpins] = useState(0);

  const hover = { hovered, setHovered };

  return (
    <motion.div
      role="toolbar"
      aria-label="3D viewer controls"
      initial={{ opacity: 0, y: 16, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ ...spring, delay: 0.35 }}
      onPointerLeave={() => setHovered(null)}
      className="pointer-events-auto flex items-center gap-0.5 rounded-full bg-white/75 p-1 shadow-[0_18px_40px_-18px_rgba(15,61,36,0.5),0_0_0_1px_rgba(0,0,0,0.06)] backdrop-blur-xl"
    >
      <IconButton
        id="reset"
        label="Reset view"
        onClick={() => {
          setResetSpins((n) => n + 1);
          onReset();
        }}
        {...hover}
      >
        <motion.span
          className="grid"
          animate={{ rotate: resetSpins * -360 }}
          transition={{ duration: 0.7, ease: easeOut }}
        >
          <RotateCcw className="size-4" aria-hidden />
        </motion.span>
      </IconButton>

      <IconButton
        id="rotate"
        label={autoRotate ? "Pause auto-rotate" : "Start auto-rotate"}
        pressed={autoRotate}
        onClick={onToggleAutoRotate}
        {...hover}
      >
        <SwapIcon swapKey={autoRotate ? "pause" : "play"}>
          {autoRotate ? (
            <Pause className="size-4" aria-hidden />
          ) : (
            <Play className="size-4" aria-hidden />
          )}
        </SwapIcon>
      </IconButton>

      <IconButton
        id="fullscreen"
        label={fullscreen ? "Exit fullscreen" : "Fullscreen"}
        onClick={onToggleFullscreen}
        {...hover}
      >
        <SwapIcon swapKey={fullscreen ? "min" : "max"}>
          {fullscreen ? (
            <Minimize2 className="size-4" aria-hidden />
          ) : (
            <Maximize2 className="size-4" aria-hidden />
          )}
        </SwapIcon>
      </IconButton>

      {canSlice && (
        <>
          <span aria-hidden className="mx-1 h-5 w-px bg-black/10" />
          <motion.button
            type="button"
            layout
            onClick={onToggleSlice}
            aria-pressed={sliced}
            aria-label={
              sliced ? "Close the watermelon" : "Slice the watermelon open"
            }
            onPointerEnter={() => setHovered(null)}
            animate={{ backgroundColor: sliced ? "#0f3d24" : "#e5344e" }}
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.95 }}
            transition={spring}
            className="relative inline-flex h-8 cursor-pointer items-center gap-1.5 overflow-hidden rounded-full px-3 text-[13px] font-semibold text-white shadow-[0_8px_20px_-8px_rgba(229,52,78,0.7)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
          >
            <SwapIcon swapKey={sliced ? "close" : "slice"}>
              {sliced ? (
                <X className="size-3.5" aria-hidden />
              ) : (
                <Slice className="size-3.5" aria-hidden />
              )}
            </SwapIcon>
            <span className="relative grid overflow-hidden">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={sliced ? "close" : "slice"}
                  initial={{ y: "110%", opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: "-110%", opacity: 0 }}
                  transition={{ duration: 0.35, ease: easeOut }}
                  className="block"
                >
                  {sliced ? "Close" : "Slice"}
                </motion.span>
              </AnimatePresence>
            </span>
          </motion.button>
        </>
      )}
    </motion.div>
  );
}

/** Cross-fades + spins one icon into the next when `swapKey` changes. */
function SwapIcon({
  swapKey,
  children,
}: {
  swapKey: string;
  children: ReactNode;
}) {
  return (
    <span className="grid">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={swapKey}
          className="col-start-1 row-start-1 grid"
          initial={{ opacity: 0, scale: 0.5, rotate: -45 }}
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          exit={{ opacity: 0, scale: 0.5, rotate: 45 }}
          transition={{ duration: 0.3, ease: easeOut }}
        >
          {children}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

function IconButton({
  id,
  label,
  pressed,
  onClick,
  hovered,
  setHovered,
  children,
}: {
  id: string;
  label: string;
  pressed?: boolean;
  onClick: () => void;
  hovered: string | null;
  setHovered: (id: string | null) => void;
  children: ReactNode;
}) {
  const active = hovered === id;

  // Mouse hover and keyboard focus drive the highlight; touch taps don't,
  // so the tooltip never sticks after a tap.
  const onPointerEnter = (e: PointerEvent) => {
    if (e.pointerType === "mouse") setHovered(id);
  };
  const onFocus = (e: FocusEvent<HTMLButtonElement>) => {
    if (e.currentTarget.matches(":focus-visible")) setHovered(id);
  };

  return (
    <motion.button
      type="button"
      onClick={onClick}
      onPointerEnter={onPointerEnter}
      onFocus={onFocus}
      onBlur={() => setHovered(null)}
      whileTap={{ scale: 0.88 }}
      transition={spring}
      aria-label={label}
      aria-pressed={pressed}
      className={`relative isolate grid size-8 cursor-pointer place-items-center rounded-full transition-colors duration-200 focus-visible:outline-none ${
        active || pressed ? "text-forest" : "text-stone-600"
      }`}
    >
      {active && (
        <motion.span
          layoutId="viewer-dock-hover"
          aria-hidden
          className="absolute inset-0 -z-10 rounded-full bg-forest-soft"
          transition={spring}
        />
      )}
      {children}

      {/* "On" indicator for toggles */}
      <AnimatePresence>
        {pressed && (
          <motion.span
            aria-hidden
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            exit={{ scale: 0 }}
            className="absolute bottom-0.5 size-1 rounded-full bg-melon"
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {active && (
          <motion.span
            role="tooltip"
            initial={{ opacity: 0, y: 6, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.95 }}
            transition={{ duration: 0.18, ease: easeOut }}
            style={{ x: "-50%" }}
            className="pointer-events-none absolute bottom-full left-1/2 mb-2.5 rounded-md bg-ink px-2 py-1 text-[11px] font-medium whitespace-nowrap text-white shadow-lg"
          >
            {label}
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}
