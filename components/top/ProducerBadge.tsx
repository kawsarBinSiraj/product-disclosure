"use client";

import { BadgeCheck, CalendarDays, ChevronRight, MapPin, Phone, Sprout } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import type { Producer } from "@/types/product";
import { Dialog } from "@/components/ui/Dialog";

export function ProducerBadge({ producer }: { producer: Producer }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={`Producer: ${producer.name}, ${producer.farm}. Open profile`}
        className="group relative isolate flex h-full w-full cursor-pointer items-center gap-3.5 rounded-xl p-3 text-left before:absolute before:inset-0 before:-z-10 before:rounded-xl before:bg-forest-soft/60 before:opacity-0 before:transition-opacity before:duration-300 before:ease-out hover:before:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
      >
        <span className="relative shrink-0">
          <Image
            src={producer.avatar}
            alt=""
            width={52}
            height={52}
            unoptimized
            className="size-13 rounded-full object-cover ring-1 ring-line"
          />
          {producer.verified && (
            <span className="absolute -right-0.5 -bottom-0.5 grid size-5 place-items-center rounded-full bg-white">
              <BadgeCheck className="size-4.5 text-forest" aria-hidden />
            </span>
          )}
        </span>
        <span className="min-w-0 flex-1 transition-transform duration-300 ease-out group-hover:translate-x-1 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0">
          <span className="block text-[13px] text-stone-500">
            Producer
          </span>
          <span className="block truncate font-display text-[17px] font-bold text-ink transition-colors duration-300 ease-out group-hover:text-forest">
            {producer.name}
          </span>
          <span className="block truncate text-sm text-stone-600">{producer.farm}</span>
          {producer.verified && (
            <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-forest-soft px-2 py-0.5 text-xs font-semibold text-forest">
              <BadgeCheck className="size-3" aria-hidden />
              Verified Producer
            </span>
          )}
        </span>
        <ChevronRight
          className="size-4 shrink-0 text-stone-400 transition duration-300 ease-out group-hover:translate-x-0.5 group-hover:text-forest"
          aria-hidden
        />
      </button>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        variant="sheet"
        title="Producer profile"
        description="Verified by on-farm visit and land records."
      >
        <div className="flex items-center gap-4">
          <Image
            src={producer.avatar}
            alt={`Portrait of ${producer.name}`}
            width={80}
            height={80}
            unoptimized
            className="size-20 rounded-full ring-4 ring-white shadow-md"
          />
          <div>
            <p className="font-display text-2xl font-extrabold text-ink">
              {producer.name}
            </p>
            <p className="text-stone-600">{producer.farm}</p>
            {producer.verified && (
              <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-forest px-2.5 py-0.5 text-xs font-semibold text-white">
                <BadgeCheck className="size-3.5" aria-hidden />
                Verified Producer
              </span>
            )}
          </div>
        </div>

        {producer.location && (
          <p className="mt-4 flex items-center gap-1.5 text-sm text-stone-600">
            <MapPin className="size-4 text-melon" aria-hidden />
            {producer.location}
          </p>
        )}

        <dl className="mt-5 grid grid-cols-3 gap-2 text-center">
          <Stat icon={<Sprout className="size-4" aria-hidden />} label="Years farming" value={producer.yearsFarming} />
          {producer.harvestsVerified !== undefined && (
            <Stat icon={<BadgeCheck className="size-4" aria-hidden />} label="Verified harvests" value={producer.harvestsVerified} />
          )}
          {producer.memberSince && (
            <Stat icon={<CalendarDays className="size-4" aria-hidden />} label="Member since" value={producer.memberSince} />
          )}
        </dl>

        <h3 className="mt-6 text-sm font-semibold text-ink">
          About
        </h3>
        <p className="mt-1.5 leading-relaxed text-stone-700">{producer.bio}</p>

        {producer.farmPhoto && (
          <figure className="mt-6">
            <Image
              src={producer.farmPhoto}
              alt={`Illustration of ${producer.farm}`}
              width={640}
              height={360}
              unoptimized
              className="aspect-video w-full rounded-2xl object-cover ring-1 ring-line"
            />
            <figcaption className="mt-1.5 text-xs text-stone-500">
              {producer.farm}. Photo placeholder.
            </figcaption>
          </figure>
        )}

        {producer.phone && (
          <a
            href={`tel:${producer.phone}`}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-forest px-5 py-3 font-semibold text-white shadow-sm transition hover:bg-forest/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
          >
            <Phone className="size-4" aria-hidden />
            Contact {producer.name.split(" ")[0]}
          </a>
        )}
      </Dialog>
    </>
  );
}

function Stat({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
}) {
  return (
    <div className="rounded-2xl bg-white px-2 py-3 ring-1 ring-line">
      <span className="mx-auto mb-1 grid size-7 place-items-center rounded-full bg-forest-soft text-forest">
        {icon}
      </span>
      <dd className="font-display text-xl font-extrabold text-ink tabular-nums">{value}</dd>
      <dt className="text-[11px] text-stone-500">{label}</dt>
    </div>
  );
}
