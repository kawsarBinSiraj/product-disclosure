"use client";

import { MotionConfig, motion, type Variants } from "framer-motion";
import dynamic from "next/dynamic";
import type { ProductPassport } from "@/types/product";
import { HarvestInfo } from "./bottom/HarvestInfo";
import { OriginInfo } from "./bottom/OriginInfo";
import { ProductionType } from "./bottom/ProductionType";
import { ProducerBadge } from "./top/ProducerBadge";
import { ProductTitle } from "./top/ProductTitle";
import { QCInspectors } from "./top/QCInspectors";

// three.js touches `window`/WebGL, so the viewer loads only in the browser,
// in its own chunk.
const ProductViewer = dynamic(() => import("./viewer/ProductViewer"), {
  ssr: false,
  loading: () => <StageSkeleton />,
});

const container: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08, delayChildren: 0.05 } },
};

const item: Variants = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: [0.16, 1, 0.3, 1] } },
};

export function ProductCard({ data }: { data: ProductPassport }) {
  const { producer, product, qcInspectors, harvestedAt, origin, productionType, hotspots } = data;

  return (
    <MotionConfig reducedMotion="user">
      <motion.article
        variants={container}
        initial="hidden"
        animate="show"
        aria-label={`${product.name} product passport`}
        className="mx-auto w-full max-w-[1100px] rounded-[1.75rem] bg-frame p-2.5 shadow-[0_30px_60px_-30px_rgba(120,90,10,0.45),0_0_0_1px_rgba(214,180,70,0.45)] sm:p-3.5"
      >
        {/* 1 · Top bar: producer · product · QC inspectors */}
        <header className="relative z-20 grid gap-2.5 md:grid-cols-[1fr_1.35fr_1fr] md:gap-3">
          <motion.div variants={item}>
            <ProducerBadge producer={producer} />
          </motion.div>
          <motion.div variants={item}>
            <ProductTitle product={product} />
          </motion.div>
          <motion.div variants={item}>
            <QCInspectors inspectors={qcInspectors} />
          </motion.div>
        </header>

        {/* 2 · Center stage: 360° viewer */}
        <motion.section
          variants={item}
          aria-label="360° product viewer"
          className="relative z-10 mt-2.5 aspect-square overflow-hidden rounded-2xl border border-stone-300/70 shadow-[inset_0_2px_12px_rgba(0,0,0,0.08)] sm:mt-3 sm:aspect-[4/3] md:aspect-auto md:h-[min(62vh,640px)] md:min-h-[460px]"
        >
          <ProductViewer
            productName={product.name}
            hotspots={hotspots}
            modelUrl={product.modelUrl}
          />
        </motion.section>

        {/* 3 · Bottom bar: harvested · origin · production type */}
        <footer className="mt-2.5 grid gap-2.5 sm:mt-3 md:grid-cols-[1fr_auto_1fr_auto_1fr] md:gap-3">
          <motion.div variants={item}>
            <HarvestInfo harvestedAt={harvestedAt} />
          </motion.div>
          <Divider />
          <motion.div variants={item}>
            <OriginInfo origin={origin} />
          </motion.div>
          <Divider />
          <motion.div variants={item}>
            <ProductionType data={productionType} />
          </motion.div>
        </footer>
      </motion.article>
    </MotionConfig>
  );
}

function Divider() {
  return (
    <div
      aria-hidden
      className="hidden w-px self-stretch bg-linear-to-b from-transparent via-amber-500/50 to-transparent md:block"
    />
  );
}

function StageSkeleton() {
  return (
    <div
      role="status"
      className="grid h-full w-full place-items-center bg-[radial-gradient(120%_90%_at_50%_28%,#ffffff_0%,#fdf8e6_55%,#f1e6c6_100%)]"
    >
      <div className="flex flex-col items-center gap-3 text-forest/70">
        <div className="h-24 w-28 animate-pulse rounded-[50%] bg-forest/10" />
        <span className="text-sm font-medium">Preparing 3D view…</span>
      </div>
    </div>
  );
}
