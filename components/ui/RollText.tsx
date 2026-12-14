import { Fragment } from "react";

const roll =
  "block transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-full motion-reduce:transition-none motion-reduce:group-hover:translate-y-0";

/** Total stagger spread across the whole string, so long text doesn't drag. */
const MAX_STAGGER_MS = 300;
const STEP_MS = 20;

/**
 * Text that rolls up character by character on hover of the nearest `group`
 * ancestor: each letter slides out the top while an identical letter slides
 * in from below, staggered left to right.
 */
export function RollText({
  text,
  className = "",
  innerClassName = "",
}: {
  text: string;
  className?: string;
  /** Applied to the visible line, e.g. `truncate`. */
  innerClassName?: string;
}) {
  const step = Math.min(STEP_MS, MAX_STAGGER_MS / Math.max(text.length, 1));
  const words = text.split(" ");
  let index = 0;

  return (
    <span className={`block ${className}`}>
      <span className="sr-only">{text}</span>
      <span aria-hidden className={`block ${innerClassName}`}>
        {words.map((word, w) => {
          if (w > 0) index++; // the space between words takes a beat too
          return (
            <Fragment key={w}>
              {w > 0 && " "}
              <span className="inline-block whitespace-nowrap">
                {Array.from(word).map((char, c) => {
                  const delay = { transitionDelay: `${Math.round(index++ * step)}ms` };
                  return (
                    <span key={c} className="relative inline-block overflow-hidden align-top">
                      <span className={roll} style={delay}>
                        {char}
                      </span>
                      <span className={`absolute top-full left-0 ${roll}`} style={delay}>
                        {char}
                      </span>
                    </span>
                  );
                })}
              </span>
            </Fragment>
          );
        })}
      </span>
    </span>
  );
}
