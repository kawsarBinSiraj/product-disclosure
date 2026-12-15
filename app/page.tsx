import { ProductCard } from "@/components/ProductCard";
import { RotatingWord } from "@/components/ui/RotatingWord";
import { productDisclosure } from "@/data/product";

export default function Home() {
  const { product } = productDisclosure;

  return (
    <main className="relative flex-1 overflow-x-clip pb-10">
      {/* Soft background wash: rind green on the left, flesh pink on the right */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[680px] bg-[radial-gradient(55%_60%_at_8%_0%,#d5e6c855_0%,transparent_70%),radial-gradient(45%_50%_at_95%_6%,#fecdd355_0%,transparent_70%)]" />

      <section className="mx-auto max-w-3xl px-4 pt-6 pb-5 text-center sm:px-6 sm:pt-8">
        <p className="inline-flex items-center gap-2 rounded-full bg-forest-soft px-3 py-1 text-xs font-semibold text-forest ring-1 ring-forest/10">
          <span className="size-1.5 rounded-full bg-melon" aria-hidden />
          Traceable from farm to you
        </p>
        <p className="mt-2.5 font-display text-[2rem] leading-[1.02] font-extrabold text-balance text-forest sm:text-5xl lg:text-[3.25rem]">
          <span className="sm:block">
            Know who{" "}
            <RotatingWord words={["grew", "picked", "packed", "shipped"]} /> it.
          </span>{" "}
          <span className="sm:block">
            See how it was{" "}
            <RotatingWord words={["checked", "tested", "graded", "grown"]} />.
          </span>
        </p>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-stone-600 sm:text-base">
          Every fruit comes with full disclosure: the farmer, the inspectors and their scores,
          when and where it was harvested, and how it was grown.
        </p>
      </section>

      <div className="px-2.5 sm:px-6">
        <ProductCard data={productDisclosure} />
      </div>

      <footer className="mx-auto max-w-[1120px] px-4 pt-6 text-center text-xs text-stone-500">
        Product Disclosure · Batch {product.batchId} · Sample data for demonstration.
      </footer>
    </main>
  );
}
