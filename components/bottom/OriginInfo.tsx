"use client";

import { ArrowRight, ExternalLink, Map as MapIcon, MapPin, Truck } from "lucide-react";
import { useState } from "react";
import type { Origin } from "@/types/product";
import { Dialog } from "@/components/ui/Dialog";
import { RollText } from "@/components/ui/RollText";
import { Tile } from "./Tile";

export function OriginInfo({ origin }: { origin: Origin }) {
  const [open, setOpen] = useState(false);
  const full = `${origin.place}, ${origin.district}, ${origin.country}`;

  return (
    <>
      <Tile
        icon={<MapPin className="size-5" aria-hidden />}
        label="Origin & availability"
        onClick={() => setOpen(true)}
        ariaLabel={`Origin: ${full}. Available in ${origin.availableIn.join(", ")}. Open map`}
      >
        <RollText className="mt-0.5 font-display text-[17px] font-bold text-ink" text={full} />
        <span className="mt-1.5 flex flex-wrap items-center gap-1">
          {origin.availableIn.map((city) => (
            <span
              key={city}
              className="rounded-full bg-forest-soft px-2 py-0.5 text-xs font-medium text-forest"
            >
              {city}
            </span>
          ))}
          <span className="ml-1 inline-flex items-center gap-1 text-xs font-semibold text-melon">
            <MapIcon className="size-3.5" aria-hidden />
            View map
            <ArrowRight
              className="size-3.5 transition-transform duration-300 ease-out group-hover:translate-x-0.5 motion-reduce:transition-none"
              aria-hidden
            />
          </span>
        </span>
      </Tile>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Origin & availability"
        description={full}
      >
        <StaticMap origin={origin} />
        <p className="mt-2 text-xs text-stone-500 tabular-nums">
          {origin.lat.toFixed(4)}° N, {origin.lng.toFixed(4)}° E
          {origin.division ? ` · ${origin.division} Division` : ""}
        </p>

        <h3 className="mt-5 flex items-center gap-1.5 text-sm font-semibold text-ink">
          <Truck className="size-4" aria-hidden />
          Available now in
        </h3>
        <ul className="mt-2 flex flex-wrap gap-2">
          {origin.availableIn.map((city) => (
            <li
              key={city}
              className="rounded-full bg-forest-soft px-3 py-1 text-sm font-medium text-forest"
            >
              {city}
            </li>
          ))}
        </ul>

        <a
          href={`https://www.google.com/maps/search/?api=1&query=${origin.lat},${origin.lng}`}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-6 inline-flex items-center gap-1.5 rounded-full border border-forest/30 px-4 py-2 text-sm font-semibold text-forest transition hover:bg-forest-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
        >
          Open in Google Maps
          <ExternalLink className="size-4" aria-hidden />
        </a>
      </Dialog>
    </>
  );
}

/** Stylised static map of the Patuakhali coast (placeholder for a real map embed). */
function StaticMap({ origin }: { origin: Origin }) {
  return (
    <figure className="overflow-hidden rounded-2xl ring-1 ring-line">
      <svg viewBox="0 0 480 280" className="block h-auto w-full" role="img" aria-label={`Map showing ${origin.place} on the coast of ${origin.district}`}>
        <defs>
          <pattern id="map-grid" width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M24 0H0v24" fill="none" stroke="#d6d3c4" strokeWidth="0.6" />
          </pattern>
        </defs>
        <rect width="480" height="280" fill="#f4f1e1" />
        <rect width="480" height="280" fill="url(#map-grid)" />
        {/* sea */}
        <path d="M0 196c60-10 110 8 160-2s90-26 150-14 120 18 170 6v94H0z" fill="#bfe3f2" />
        <text x="380" y="262" fontSize="12" fill="#2b7a9c" fontStyle="italic">Bay of Bengal</text>
        {/* rivers */}
        <path d="M120 0c10 50-20 90 0 130s-10 60 10 80" fill="none" stroke="#9fd2ea" strokeWidth="7" />
        <path d="M300 0c-16 40 20 70 0 110s30 60 16 96" fill="none" stroke="#9fd2ea" strokeWidth="9" />
        <path d="M210 40c20 30-8 70 14 100s-4 50 12 68" fill="none" stroke="#9fd2ea" strokeWidth="4" />
        {/* chars / islands */}
        <path d="M232 214c18-10 46-10 62 0s-14 18-34 18-40-8-28-18z" fill="#cfe3a6" stroke="#a3c47a" />
        <path d="M330 222c14-6 32-4 40 4s-10 12-24 12-26-10-16-16z" fill="#cfe3a6" stroke="#a3c47a" />
        {/* labels */}
        <text x="140" y="96" fontSize="12" fill="#57534e">{origin.district}</text>
        <text x="30" y="40" fontSize="11" fill="#78716c">Barguna</text>
        <text x="370" y="60" fontSize="11" fill="#78716c">Bhola</text>
        {/* pin */}
        <g transform="translate(262 212)">
          <circle r="22" fill="#e11d48" opacity="0.15">
            <animate attributeName="r" values="10;26;10" dur="2.4s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="0.35;0;0.35" dur="2.4s" repeatCount="indefinite" />
          </circle>
          <path d="M0 0c-10-14-16-22-16-30a16 16 0 0 1 32 0c0 8-6 16-16 30z" fill="#e11d48" stroke="#fff" strokeWidth="2" />
          <circle cy="-30" r="5.5" fill="#fff" />
        </g>
        <rect x="200" y="152" width="124" height="24" rx="12" fill="#14532d" />
        <text x="262" y="168" fontSize="12" fill="#fff" fontWeight="600" textAnchor="middle">{origin.place}</text>
      </svg>
      <figcaption className="sr-only">Static map placeholder</figcaption>
    </figure>
  );
}
