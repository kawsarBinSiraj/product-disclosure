"use client";

import { motion } from "framer-motion";
import type { ReactNode } from "react";

/** Shared bottom-bar cell. Renders a button (with a hover tint) when `onClick` is set. */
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
    "flex h-full w-full items-start gap-3.5 rounded-xl p-3.5 text-left";
  const content = (
    <>
      <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${iconClassName}`}>
        {icon}
      </span>
      <span
        className={`min-w-0 flex-1 ${
          onClick
            ? "transition-transform duration-300 ease-out group-hover:translate-x-1 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0"
            : ""
        }`}
      >
        <span className="block text-[13px] text-stone-500">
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
        whileTap={{ scale: 0.99 }}
        onClick={onClick}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        className={`${className} group relative isolate cursor-pointer before:absolute before:inset-0 before:-z-10 before:rounded-xl before:bg-forest-soft/60 before:opacity-0 before:transition-opacity before:duration-300 before:ease-out hover:before:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest`}
      >
        {content}
      </motion.button>
    );
  }
  return (
    <div className={className}>{content}</div>
  );
}
