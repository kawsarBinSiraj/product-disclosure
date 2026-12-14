import { Leaf, ScanLine } from "lucide-react";
import { ProductCard } from "@/components/ProductCard";
import { productPassport } from "@/data/product";

export default function Home() {
  const { product } = productPassport;

  return (
    <main className="relative flex-1 overflow-x-clip pb-10">
      {/* Soft background washes */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[620px] bg-[radial-gradient(60%_60%_at_15%_0%,#fde68a55_0%,transparent_70%),radial-gradient(50%_50%_at_90%_10%,#bbf7d055_0%,transparent_70%)]" />

      <nav className="mx-auto flex max-w-[1100px] items-center justify-between px-4 pt-5 sm:px-6">
        <span className="flex items-center gap-2 font-display text-lg font-semibold text-forest">
          <span className="grid size-8 place-items-center rounded-full bg-forest text-white">
            <Leaf className="size-4" aria-hidden />
          </span>
          Shobuj Passport
        </span>
        <span className="hidden items-center gap-1.5 rounded-full bg-white/70 px-3 py-1 text-xs font-medium text-stone-600 ring-1 ring-amber-200 sm:inline-flex">
          <ScanLine className="size-3.5 text-forest" aria-hidden />
          Traceable from farm to table
        </span>
      </nav>

      <section className="mx-auto max-w-2xl px-4 pt-8 pb-6 text-center sm:pt-10">
        <p className="text-xs font-semibold tracking-[0.2em] text-melon uppercase">
          Active window
        </p>
        <p className="mt-2 font-display text-3xl leading-tight font-semibold tracking-tight text-stone-900 sm:text-4xl">
          Know who grew it. See how it was checked.
        </p>
        <p className="mt-3 text-stone-600">
          Every fruit carries a passport: the farmer, the inspectors and their scores,
          when and where it was harvested, and how it was grown.
        </p>
      </section>

      <div className="px-2.5 sm:px-6">
        <ProductCard data={productPassport} />
      </div>

      <footer className="mx-auto max-w-[1100px] px-4 pt-6 text-center text-xs text-stone-500">
        Passport {product.batchId} · Sample data for demonstration.
      </footer>
    </main>
  );
}
