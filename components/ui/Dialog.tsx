"use client";

import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import {
  useEffect,
  useId,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

const noopSubscribe = () => () => {};

/**
 * Lock page scroll and return the unlock function. Hiding the scrollbar would
 * widen the page and make it jump sideways, so the body is padded by the
 * scrollbar's width instead.
 */
function lockScroll() {
  const { overflow, paddingRight } = document.body.style;
  const scrollbar = window.innerWidth - document.documentElement.clientWidth;
  document.body.style.overflow = "hidden";
  if (scrollbar > 0) {
    const current = parseFloat(getComputedStyle(document.body).paddingRight) || 0;
    document.body.style.paddingRight = `${current + scrollbar}px`;
  }
  return () => {
    document.body.style.overflow = overflow;
    document.body.style.paddingRight = paddingRight;
  };
}

interface DialogProps {
  open: boolean;
  onClose: () => void;
  /** "sheet" slides in from the right, "modal" is centered. */
  variant?: "sheet" | "modal";
  title: string;
  description?: string;
  children: ReactNode;
}

/**
 * Accessible dialog: portal, focus trap, Escape to close, scroll lock,
 * and focus restored to the trigger on close.
 */
export function Dialog({
  open,
  onClose,
  variant = "modal",
  title,
  description,
  children,
}: DialogProps) {
  const mounted = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descId = useId();
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // Scroll lock is taken on open but released only after the exit animation
  // finishes: releasing it on close would bring the scrollbar back mid-animation,
  // narrowing the overlay and nudging the closing panel sideways.
  const unlockRef = useRef<(() => void) | null>(null);
  const releaseScroll = () => {
    unlockRef.current?.();
    unlockRef.current = null;
  };

  useEffect(() => {
    if (open && !unlockRef.current) unlockRef.current = lockScroll();
  }, [open]);

  useEffect(() => releaseScroll, []);

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;

    const raf = requestAnimationFrame(() => {
      panelRef.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab" || !panelRef.current) return;
      const items = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE),
      );
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);

    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("keydown", onKeyDown);
      previouslyFocused?.focus?.();
    };
  }, [open]);

  if (!mounted) return null;

  const isSheet = variant === "sheet";

  return createPortal(
    <AnimatePresence onExitComplete={releaseScroll}>
      {open && (
        <div className="fixed inset-0 z-[100]">
          <motion.div
            className="absolute inset-0 bg-stone-900/40 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            aria-hidden="true"
          />
          <div
            className={
              isSheet
                ? "pointer-events-none absolute inset-y-0 right-0 flex w-full max-w-md"
                : "pointer-events-none absolute inset-0 flex items-end justify-center p-3 sm:items-center sm:p-6"
            }
          >
            <motion.div
              ref={panelRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby={titleId}
              aria-describedby={description ? descId : undefined}
              className={
                isSheet
                  ? "pointer-events-auto relative flex h-full w-full flex-col overflow-y-auto bg-paper shadow-2xl"
                  : "pointer-events-auto relative max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-xl bg-paper shadow-2xl"
              }
              initial={isSheet ? { x: "100%" } : { opacity: 0, y: 24, scale: 0.97 }}
              animate={isSheet ? { x: 0 } : { opacity: 1, y: 0, scale: 1 }}
              exit={isSheet ? { x: "100%" } : { opacity: 0, y: 16, scale: 0.98 }}
              transition={{ type: "spring", stiffness: 320, damping: 34 }}
            >
              <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-line bg-paper/95 px-6 py-4 backdrop-blur">
                <div>
                  <h2
                    id={titleId}
                    className="font-display text-xl font-extrabold text-forest"
                  >
                    {title}
                  </h2>
                  {description && (
                    <p id={descId} className="mt-0.5 text-sm text-stone-600">
                      {description}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  className="-mr-2 rounded-full p-2 text-stone-600 transition hover:bg-forest-soft hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
                >
                  <X className="size-5" aria-hidden />
                </button>
              </div>
              <div className="px-6 py-5">{children}</div>
            </motion.div>
          </div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
