"use client";

import { motion } from "framer-motion";
import type { ReactNode } from "react";

const lift = { y: -3, boxShadow: "0 10px 24px -12px rgba(20,83,45,0.35)" };

/** Shared bottom-bar tile shell with hover lift. Renders a button when `onClick` is set. */
export function Tile({
  icon,
  label,
  children,
  onClick,
  ariaLabel,
  iconClassName = "bg-forest-soft text-forest",
}: {
  icon: ReactNode;
  iconClassName?: string;
  label: string;
  children: ReactNode;
  onClick?: () => void;
  ariaLabel?: string;
}) {
  const className =
    "flex h-full w-full items-start gap-3 rounded-2xl border border-amber-200/80 bg-white/80 p-3.5 text-left shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest";
  const content = (
    <>
      <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${iconClassName}`}>
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[11px] font-medium tracking-wider text-stone-500 uppercase">
          {label}
        </span>
        {children}
      </span>
    </>
  );

  if (onClick) {
    return (
      <motion.button
        type="button"
        whileHover={lift}
        whileTap={{ scale: 0.99 }}
        onClick={onClick}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        className={className}
      >
        {content}
      </motion.button>
    );
  }
  return (
    <motion.div whileHover={lift} className={className}>
      {content}
    </motion.div>
  );
}
