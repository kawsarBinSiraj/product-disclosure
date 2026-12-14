"use client";

import { CalendarClock } from "lucide-react";
import { useSyncExternalStore } from "react";
import { formatDate, formatTime } from "@/components/ui/format";
import { Tile } from "./Tile";

// The current time is read only in the browser (never during prerender),
// and refreshed once a minute.
let cachedNow: number | null = null;
function subscribe(onChange: () => void) {
  const id = window.setInterval(() => {
    cachedNow = Date.now();
    onChange();
  }, 60_000);
  return () => window.clearInterval(id);
}
function getNow() {
  if (cachedNow === null) cachedNow = Date.now();
  return cachedNow;
}
function getServerNow() {
  return null;
}

const DAY = 86_400_000;
/** Bangladesh is UTC+6 all year (no DST). Matches the TZ used by ./format. */
const DHAKA_OFFSET = 6 * 3_600_000;

/** Calendar day number in Bangladesh time. */
const dhakaDay = (ms: number) => Math.floor((ms + DHAKA_OFFSET) / DAY);

/** `daysAgo` calendar days before `now`, at the same Bangladesh time of day as `iso`. */
function rollBack(iso: string, daysAgo: number, now: number) {
  const ms = new Date(iso).getTime();
  const timeOfDay = (ms + DHAKA_OFFSET) - dhakaDay(ms) * DAY;
  return (dhakaDay(now) - daysAgo) * DAY + timeOfDay - DHAKA_OFFSET;
}

function freshness(harvested: number, now: number) {
  // Calendar days (Bangladesh), so "yesterday" means yesterday, not "24h+ ago".
  const days = dhakaDay(now) - dhakaDay(harvested);
  if (days < 0) return { text: "Scheduled harvest", tone: "text-stone-600", dot: "bg-stone-400" };
  if (days === 0) return { text: "Today · just harvested", tone: "text-forest", dot: "bg-green-500" };
  if (days === 1) return { text: "1 day ago · fresh", tone: "text-forest", dot: "bg-green-500" };
  if (days <= 4) return { text: `${days} days ago · fresh`, tone: "text-forest", dot: "bg-green-500" };
  if (days <= 10) return { text: `${days} days ago`, tone: "text-amber-700", dot: "bg-amber-500" };
  return { text: `${days} days ago`, tone: "text-stone-600", dot: "bg-stone-400" };
}

export function HarvestInfo({ harvestedAt, daysAgo }: { harvestedAt: string; daysAgo?: number }) {
  const now = useSyncExternalStore(subscribe, getNow, getServerNow);
  // A rolling date depends on "today", so it is only known in the browser.
  const shown =
    daysAgo === undefined
      ? harvestedAt
      : now === null
        ? null
        : new Date(rollBack(harvestedAt, daysAgo, now)).toISOString();
  const f = now === null || shown === null ? null : freshness(new Date(shown).getTime(), now);

  return (
    <Tile icon={<CalendarClock className="size-5" aria-hidden />} label="Harvested">
      {shown ? (
        <time dateTime={shown} className="mt-0.5 block font-display text-[17px] font-bold text-ink">
          {formatDate(shown)}, {formatTime(shown)}
        </time>
      ) : (
        // Same size as the real line, so nothing shifts once the date appears.
        <span aria-hidden className="invisible mt-0.5 block font-display text-[17px] font-bold">
          {formatDate(harvestedAt)}, {formatTime(harvestedAt)}
        </span>
      )}
      <span
        className={`mt-1 inline-flex min-h-5 items-center gap-1.5 text-sm font-medium ${f?.tone ?? "text-stone-400"}`}
        aria-live="polite"
      >
        <span className={`size-2 rounded-full ${f?.dot ?? "bg-stone-300"}`} aria-hidden />
        {f?.text ?? "Checking freshness…"}
      </span>
    </Tile>
  );
}
