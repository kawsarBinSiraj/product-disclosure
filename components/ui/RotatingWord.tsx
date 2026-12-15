"use client";

import {
  AnimatePresence,
  motion,
  useReducedMotion,
  type Transition,
  type Variants,
} from "framer-motion";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

type RotatingWordProps = {
  words: string[];
  /** Time each word stays on screen, in ms. */
  interval?: number;
  /** Extra wait before the first change, in ms (offset several rotating words). */
  delay?: number;
  className?: string;
};

/** Same letter roll as RollText, slowed down, with an ease-in-out curve so letters glide in and settle softly. */
const roll: Transition = { duration: 0.55, ease: [0.65, 0, 0.35, 1] };

const word: Variants = {
  initial: {},
  animate: { transition: { staggerChildren: 0.028 } },
  exit: { transition: { staggerChildren: 0.028 } },
};

// Distances are a touch over one line so a letter fully clears its clip box (which has descender room).
const letter: Variants = {
  initial: { y: "1.2em" },
  animate: { y: 0, transition: roll },
  exit: { y: "-1.2em", transition: roll },
};

// Reduced motion: same elements (so server and client markup match), no movement.
const still: Variants = { initial: {}, animate: {}, exit: {} };
const stillLetter: Variants = { initial: { y: 0 }, animate: { y: 0 }, exit: { y: 0 } };

/**
 * Cycles through `words` in place with the same letter roll as RollText: each letter of
 * the old word slides up out of its own clip box while the new word's letters slide in
 * from below, staggered left to right. No fades, only movement.
 */
export function RotatingWord({ words, interval = 3400, delay = 0, className }: RotatingWordProps) {
  const [index, setIndex] = useState(0);
  const [width, setWidth] = useState<number | null>(null);
  const measureRef = useRef<HTMLSpanElement>(null);
  const reduceMotion = useReducedMotion();
  const current = words[index];

  useEffect(() => {
    if (words.length < 2) return;
    let id: number | undefined;
    const start = window.setTimeout(() => {
      setIndex((i) => (i + 1) % words.length);
      id = window.setInterval(() => setIndex((i) => (i + 1) % words.length), interval);
    }, interval + delay);
    return () => {
      window.clearTimeout(start);
      window.clearInterval(id);
    };
  }, [words.length, interval, delay]);

  // Measure the incoming word; re-measures when web fonts load or the viewport resizes.
  useLayoutEffect(() => {
    const el = measureRef.current;
    if (!el) return;
    const update = () => setWidth(el.getBoundingClientRect().width);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [current]);

  return (
    <>
      {/* Screen readers get one stable sentence instead of a word that keeps changing. */}
      <span className="sr-only">{words[0]}</span>
      <motion.span
        aria-hidden
        className="relative inline-block overflow-x-clip whitespace-nowrap"
        initial={false}
        animate={width == null ? undefined : { width }}
        transition={reduceMotion ? { duration: 0 } : roll}
      >
        {/* Invisible copy, built the same way, used only to measure the next word's width. */}
        <span ref={measureRef} className={`invisible absolute top-0 left-0 ${className ?? ""}`}>
          <Letters text={current} />
        </span>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={current}
            className={`inline-block ${className ?? ""}`}
            variants={reduceMotion ? still : word}
            initial="initial"
            animate="animate"
            exit="exit"
          >
            <Letters text={current} variants={reduceMotion ? stillLetter : letter} />
          </motion.span>
        </AnimatePresence>
      </motion.span>
    </>
  );
}

/** Each letter sits in its own clip box; padding gives descenders room without growing the line. */
function Letters({ text, variants }: { text: string; variants?: Variants }) {
  return Array.from(text).map((char, i) => (
    <span key={i} className="relative inline-block overflow-hidden pb-[0.12em] mb-[-0.12em] align-top">
      {variants ? (
        <motion.span variants={variants} className="inline-block will-change-transform">
          {char}
        </motion.span>
      ) : (
        <span className="inline-block">{char}</span>
      )}
    </span>
  ));
}
