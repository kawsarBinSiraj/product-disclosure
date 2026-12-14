import { Package, Scale } from "lucide-react";
import type { ProductInfo } from "@/types/product";

export function ProductTitle({ product }: { product: ProductInfo }) {
  return (
    <div className="flex h-full flex-col justify-center px-4 py-4 text-center">
      {product.batchId && (
        <p className="text-[13px] text-stone-500 tabular-nums">
          Batch {product.batchId}
        </p>
      )}
      <h1 className="mt-1 font-display text-[1.65rem] leading-[1.02] font-extrabold text-forest sm:text-[1.9rem]">
        {product.name}
      </h1>
      <p className="mx-auto mt-2 line-clamp-2 max-w-md text-sm text-stone-600">
        {product.description}
      </p>
      <ul className="mt-3 flex flex-wrap justify-center gap-1.5" aria-label="Order details">
        <li className="inline-flex items-center gap-1 rounded-full bg-forest-soft px-2.5 py-1 text-xs font-medium text-forest">
          <Package className="size-3.5" aria-hidden />
          Min. order: {product.minOrder}
        </li>
        <li className="inline-flex items-center gap-1 rounded-full bg-forest-soft px-2.5 py-1 text-xs font-medium text-forest">
          <Scale className="size-3.5" aria-hidden />
          Weight: {product.weightRange}
        </li>
      </ul>
    </div>
  );
}
