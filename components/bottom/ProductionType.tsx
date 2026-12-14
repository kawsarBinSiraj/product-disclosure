import { BadgeCheck, Droplets, Leaf, Tractor } from "lucide-react";
import type { ProductionKind, ProductionType as ProductionTypeData } from "@/types/product";
import { Tile } from "./Tile";

const STYLES: Record<
  ProductionKind,
  { icon: typeof Leaf; text: string; badge: string; iconWrap: string }
> = {
  Organic: {
    icon: Leaf,
    text: "text-green-800",
    badge: "bg-green-700 text-white",
    iconWrap: "bg-green-100 text-green-800",
  },
  Conventional: {
    icon: Tractor,
    text: "text-amber-800",
    badge: "bg-amber-600 text-white",
    iconWrap: "bg-amber-100 text-amber-800",
  },
  Hydroponic: {
    icon: Droplets,
    text: "text-sky-800",
    badge: "bg-sky-700 text-white",
    iconWrap: "bg-sky-100 text-sky-800",
  },
};

export function ProductionType({ data }: { data: ProductionTypeData }) {
  const style = STYLES[data.type];
  const Icon = style.icon;

  return (
    <Tile
      icon={<Icon className="size-5" aria-hidden />}
      iconClassName={style.iconWrap}
      label="Production type"
    >
      <span className="mt-0.5 flex flex-wrap items-center gap-2">
        <span className={`font-display text-xl font-extrabold ${style.text}`}>{data.type}</span>
        {data.certified && (
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${style.badge}`}
            title={data.certificateId ? `Certificate ${data.certificateId}` : undefined}
          >
            <BadgeCheck className="size-3.5" aria-hidden />
            Certified
          </span>
        )}
      </span>
      <span className="mt-0.5 block text-sm text-stone-600">{data.notes.join(" · ")}</span>
    </Tile>
  );
}
