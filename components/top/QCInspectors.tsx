"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { CalendarCheck, ShieldCheck } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { QCInspector } from "@/types/product";
import { CountUp } from "@/components/ui/CountUp";
import { formatDateTime } from "@/components/ui/format";

type OpenMode = "hover" | "click";

export function QCInspectors({ inspectors }: { inspectors: QCInspector[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const modeRef = useRef<OpenMode>("hover");
  const closeTimer = useRef<number | undefined>(undefined);
  const rootRef = useRef<HTMLDivElement>(null);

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

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  return (
    <div
      ref={rootRef}
      className="relative flex h-full flex-col justify-center gap-2 rounded-2xl border border-amber-200/80 bg-white/80 p-3 shadow-sm"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium tracking-wider text-stone-500 uppercase">
          Quality checked by
        </span>
        <span
          className="inline-flex items-center gap-1 rounded-full bg-forest px-2.5 py-1 text-xs font-semibold text-white shadow-sm"
          aria-label={`Overall QC score ${average.toFixed(1)} out of 10`}
        >
          <ShieldCheck className="size-3.5" aria-hidden />
          QC Score <CountUp value={average} className="tabular-nums" />
          <span className="font-normal opacity-80">/10</span>
        </span>
      </div>

      <ul className="flex items-center gap-2.5" aria-label="QC inspectors">
        {inspectors.map((inspector) => {
          const isOpen = openId === inspector.id;
          return (
            <li key={inspector.id}>
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls="qc-popover"
                aria-label={`${inspector.name}, ${inspector.role}. Score ${inspector.score} out of 10. Show details`}
                onPointerEnter={(e) => {
                  if (e.pointerType !== "mouse") return;
                  cancelClose();
                  if (openId === null || modeRef.current === "hover") {
                    modeRef.current = "hover";
                    setOpenId(inspector.id);
                  }
                }}
                onPointerLeave={(e) => {
                  if (e.pointerType === "mouse" && modeRef.current === "hover") scheduleClose();
                }}
                onClick={() => {
                  cancelClose();
                  if (isOpen && modeRef.current === "click") {
                    setOpenId(null);
                  } else {
                    modeRef.current = "click";
                    setOpenId(inspector.id);
                  }
                }}
                className={`relative block rounded-xl transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest ${
                  isOpen ? "-translate-y-0.5 ring-2 ring-forest" : "hover:-translate-y-0.5"
                }`}
              >
                <Image
                  src={inspector.avatar}
                  alt=""
                  width={48}
                  height={48}
                  unoptimized
                  className="size-12 rounded-xl object-cover shadow-sm"
                />
                <span className="absolute -top-1.5 -right-1.5 rounded-full bg-melon px-1.5 py-px text-[10px] leading-4 font-bold text-white tabular-nums shadow ring-2 ring-white">
                  {inspector.score.toFixed(1)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <AnimatePresence>
        {active && (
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
            className="absolute top-full right-0 z-40 mt-2 w-72 max-w-[calc(100vw-2.5rem)] origin-top-right rounded-2xl border border-amber-200 bg-white p-4 shadow-xl"
          >
            <InspectorDetail inspector={active} />
          </motion.div>
        )}
      </AnimatePresence>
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
          className="size-10 rounded-xl"
        />
        <div className="min-w-0">
          <p className="truncate font-semibold text-stone-900">{inspector.name}</p>
          <p className="truncate text-xs text-stone-500">{inspector.role}</p>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-4 rounded-xl bg-cream p-3">
        <ScoreRing score={inspector.score} />
        <div className="min-w-0">
          <p className="text-[11px] font-medium tracking-wider text-stone-500 uppercase">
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
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#e7e5e4" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="#14532d"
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
          <CountUp value={score} className="block font-display text-lg font-semibold text-stone-900 tabular-nums" />
          <span className="text-[10px] text-stone-500">/10</span>
        </span>
      </span>
    </div>
  );
}
