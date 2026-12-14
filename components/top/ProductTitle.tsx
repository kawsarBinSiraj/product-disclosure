import { Package, Scale } from "lucide-react";
import type { ProductInfo } from "@/types/product";

export function ProductTitle({ product }: { product: ProductInfo }) {
  return (
    <div className="flex h-full flex-col justify-center rounded-2xl border border-amber-200/80 bg-white/80 px-4 py-3 text-center shadow-sm">
      {product.batchId && (
        <p className="text-[11px] font-medium tracking-wider text-stone-500 uppercase">
          Product passport · Batch {product.batchId}
        </p>
      )}
      <h1 className="mt-0.5 font-display text-2xl leading-tight font-semibold tracking-tight text-forest sm:text-[1.75rem]">
        {product.name}
      </h1>
      <p className="mx-auto mt-1 line-clamp-2 max-w-md text-sm text-stone-600">
        {product.description}
      </p>
      <ul className="mt-2 flex flex-wrap justify-center gap-1.5" aria-label="Order details">
        <li className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-900">
          <Package className="size-3.5" aria-hidden />
          Min. order: {product.minOrder}
        </li>
        <li className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-900">
          <Scale className="size-3.5" aria-hidden />
          Weight: {product.weightRange}
        </li>
      </ul>
    </div>
  );
}
