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

function freshness(harvested: number, now: number) {
  const days = Math.floor((now - harvested) / DAY);
  if (days < 0) return { text: "Scheduled harvest", tone: "text-stone-600", dot: "bg-stone-400" };
  if (days === 0) return { text: "Today · just harvested", tone: "text-forest", dot: "bg-green-500" };
  if (days === 1) return { text: "Yesterday · fresh", tone: "text-forest", dot: "bg-green-500" };
  if (days <= 4) return { text: `${days} days ago · fresh`, tone: "text-forest", dot: "bg-green-500" };
  if (days <= 10) return { text: `${days} days ago`, tone: "text-amber-700", dot: "bg-amber-500" };
  return { text: `${days} days ago`, tone: "text-stone-600", dot: "bg-stone-400" };
}

export function HarvestInfo({ harvestedAt }: { harvestedAt: string }) {
  const now = useSyncExternalStore(subscribe, getNow, getServerNow);
  const f = now === null ? null : freshness(new Date(harvestedAt).getTime(), now);

  return (
    <Tile icon={<CalendarClock className="size-5" aria-hidden />} label="Harvested">
      <time dateTime={harvestedAt} className="mt-0.5 block font-display text-[17px] font-bold text-ink">
        {formatDate(harvestedAt)}, {formatTime(harvestedAt)}
      </time>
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
