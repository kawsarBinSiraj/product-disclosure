"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { CalendarCheck, ShieldCheck } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { QCInspector } from "@/types/product";
import { CountUp } from "@/components/ui/CountUp";
import { formatDateTime } from "@/components/ui/format";

type OpenMode = "hover" | "click";

const POPOVER_WIDTH = 288; // px
const EDGE_GAP = 12; // min px between popover and viewport edge
const ARROW_INSET = 18; // keep arrow clear of the rounded corners

export function QCInspectors({ inspectors }: { inspectors: QCInspector[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const modeRef = useRef<OpenMode>("hover");
  const closeTimer = useRef<number | undefined>(undefined);
  const rootRef = useRef<HTMLDivElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const buttonRefs = useRef(new Map<string, HTMLButtonElement>());
  // Popover x-offset inside the row, and the arrow's x inside the popover.
  const [pos, setPos] = useState<{ left: number; arrow: number } | null>(null);

  // Center the popover under the avatar, keep it on screen, aim the arrow at the avatar.
  const measure = (btn: HTMLElement) => {
    const row = rowRef.current;
    if (!row) return null;
    const width = Math.min(POPOVER_WIDTH, window.innerWidth - 40);
    const center = btn.getBoundingClientRect().left + btn.offsetWidth / 2;
    const left = Math.min(
      Math.max(center - width / 2, EDGE_GAP),
      window.innerWidth - EDGE_GAP - width,
    );
    const arrow = Math.min(Math.max(center - left, ARROW_INSET), width - ARROW_INSET);
    return { left: left - row.getBoundingClientRect().left, arrow };
  };

  const openFor = (id: string, btn: HTMLElement) => {
    setPos(measure(btn));
    setOpenId(id);
  };

  const average =
    inspectors.reduce((sum, i) => sum + i.score, 0) / Math.max(inspectors.length, 1);
  const active = inspectors.find((i) => i.id === openId) ?? null;

  const cancelClose = () => window.clearTimeout(closeTimer.current);
  const scheduleClose = () => {
    cancelClose();
    closeTimer.current = window.setTimeout(() => setOpenId(null), 160);
  };

  // Close on outside tap and Escape.
  useEffect(() => {
    if (!openId) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpenId(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenId(null);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [openId]);

  // Re-aim on resize (rotation, mobile URL bar) while open.
  useEffect(() => {
    if (!openId) return;
    const onResize = () => {
      const btn = buttonRefs.current.get(openId);
      if (btn) setPos(measure(btn));
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [openId]);

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  return (
    <div
      ref={rootRef}
      className="relative flex h-full flex-col justify-center gap-2.5 p-3"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] text-stone-500">
          Quality checked by
        </span>
        <span
          className="inline-flex items-center gap-1 rounded-full bg-forest px-2.5 py-1 text-xs font-semibold text-white"
          aria-label={`Overall QC score ${average.toFixed(1)} out of 10`}
        >
          <ShieldCheck className="size-3.5" aria-hidden />
          QC Score <CountUp value={average} className="tabular-nums" />
          <span className="font-normal opacity-80">/10</span>
        </span>
      </div>

      {/* Popover anchors to the avatar row, not the whole cell */}
      <div ref={rowRef} className="relative">
        <ul className="flex items-center gap-2.5" aria-label="QC inspectors">
          {inspectors.map((inspector) => {
            const isOpen = openId === inspector.id;
            return (
              <li key={inspector.id}>
                <button
                  ref={(el) => {
                    if (el) buttonRefs.current.set(inspector.id, el);
                    else buttonRefs.current.delete(inspector.id);
                  }}
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls="qc-popover"
                  aria-label={`${inspector.name}, ${inspector.role}. Score ${inspector.score} out of 10. Show details`}
                  onPointerEnter={(e) => {
                    if (e.pointerType !== "mouse") return;
                    cancelClose();
                    if (openId === null || modeRef.current === "hover") {
                      modeRef.current = "hover";
                      openFor(inspector.id, e.currentTarget);
                    }
                  }}
                  onPointerLeave={(e) => {
                    if (e.pointerType === "mouse" && modeRef.current === "hover") scheduleClose();
                  }}
                  onClick={(e) => {
                    cancelClose();
                    if (isOpen && modeRef.current === "click") {
                      setOpenId(null);
                    } else {
                      modeRef.current = "click";
                      openFor(inspector.id, e.currentTarget);
                    }
                  }}
                  className="group relative block cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
                >
                  {/* Fixed 48px circle. Hover/open: soft shadow on the frame, badge turns melon. */}
                  <span
                    className={`relative isolate block size-12 overflow-hidden rounded-full ring-1 ring-line transition-shadow duration-200 ease-out ${
                      isOpen
                        ? "shadow-[0px_8px_20px_-6px_rgba(15,61,36,0.45)]"
                        : "group-hover:shadow-[0px_8px_20px_-6px_rgba(15,61,36,0.45)]"
                    }`}
                  >
                    <Image
                      src={inspector.avatar}
                      alt=""
                      width={48}
                      height={48}
                      unoptimized
                      className="size-full object-cover"
                    />
                  </span>
                  <span
                    className={`absolute -top-1.5 -right-1.5 rounded-full px-1.5 py-px text-[10px] leading-4 font-bold text-white tabular-nums shadow ring-2 ring-white transition-colors duration-200 ${
                      isOpen ? "bg-melon" : "bg-forest group-hover:bg-melon"
                    }`}
                  >
                    {inspector.score.toFixed(1)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        <AnimatePresence>
          {active && pos && (
            <motion.div
              id="qc-popover"
              key={active.id}
              role="dialog"
              aria-label={`Inspection by ${active.name}`}
              initial={{ opacity: 0, y: -6, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.98 }}
              transition={{ duration: 0.18 }}
              onPointerEnter={(e) => e.pointerType === "mouse" && cancelClose()}
              onPointerLeave={(e) => {
                if (e.pointerType === "mouse" && modeRef.current === "hover") scheduleClose();
              }}
              style={{
                left: pos.left,
                width: `min(${POPOVER_WIDTH}px, calc(100vw - 40px))`,
                transformOrigin: `${pos.arrow}px top`,
              }}
              className="absolute top-full z-40 mt-3 rounded-lg bg-white p-4 shadow-[0_24px_48px_-20px_rgba(15,61,36,0.35)] ring-1 ring-line"
            >
              {/* Arrow pointing at the hovered avatar */}
              <span
                aria-hidden
                style={{ left: pos.arrow }}
                className="absolute top-[-6.5px] size-3 -translate-x-1/2 rotate-45 rounded-tl-xs border-t border-l border-line bg-white"
              />
              <InspectorDetail inspector={active} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function InspectorDetail({ inspector }: { inspector: QCInspector }) {
  return (
    <>
      <div className="flex items-center gap-3">
        <Image
          src={inspector.avatar}
          alt=""
          width={40}
          height={40}
          unoptimized
          className="size-10 rounded-full object-cover"
        />
        <div className="min-w-0">
          <p className="truncate font-semibold text-stone-900">{inspector.name}</p>
          <p className="truncate text-xs text-stone-500">{inspector.role}</p>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-4 rounded-xl bg-paper p-3">
        <ScoreRing score={inspector.score} />
        <div className="min-w-0">
          <p className="text-xs text-stone-500">
            Checked
          </p>
          <p className="font-semibold text-forest">{inspector.checked}</p>
        </div>
      </div>

      {inspector.note && (
        <p className="mt-3 text-sm leading-snug text-stone-600">{inspector.note}</p>
      )}

      <p className="mt-3 flex items-center gap-1.5 text-xs text-stone-500">
        <CalendarCheck className="size-3.5" aria-hidden />
        Inspected <time dateTime={inspector.date}>{formatDateTime(inspector.date)}</time>
      </p>
    </>
  );
}

function ScoreRing({ score }: { score: number }) {
  const reduced = useReducedMotion();
  const size = 64;
  const stroke = 6;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.min(Math.max(score / 10, 0), 1);

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#e3ecdc" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="#0f3d24"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: reduced ? c * (1 - pct) : c }}
          animate={{ strokeDashoffset: c * (1 - pct) }}
          transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center">
        <span className="text-center leading-none">
          <CountUp value={score} className="block font-display text-lg font-extrabold text-ink tabular-nums" />
          <span className="text-[10px] text-stone-500">/10</span>
        </span>
      </span>
    </div>
  );
}
