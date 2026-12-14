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
        className="mx-auto w-full max-w-[1120px] rounded-[2rem] bg-white shadow-[0_1px_2px_rgba(15,61,36,0.06),0_40px_80px_-48px_rgba(15,61,36,0.5)] ring-1 ring-line"
      >
        {/* 1 · Top bar: producer · product · QC inspectors */}
        <header className="relative z-20 grid divide-y divide-line md:grid-cols-[1fr_1.4fr_1fr] md:divide-x md:divide-y-0">
          <motion.div variants={item} className="p-2">
            <ProducerBadge producer={producer} />
          </motion.div>
          <motion.div variants={item} className="p-2">
            <ProductTitle product={product} />
          </motion.div>
          <motion.div variants={item} className="p-2">
            <QCInspectors inspectors={qcInspectors} />
          </motion.div>
        </header>

        {/* 2 · Center stage: 360° viewer */}
        <motion.section
          variants={item}
          aria-label="360° product viewer"
          className="relative z-10 aspect-square overflow-hidden border-y border-line sm:aspect-[4/3] md:aspect-auto md:h-[min(62vh,640px)] md:min-h-[460px]"
        >
          <ProductViewer
            productName={product.name}
            hotspots={hotspots}
            modelUrl={product.modelUrl}
          />
        </motion.section>

        {/* 3 · Bottom bar: harvested · origin · production type */}
        <footer className="grid divide-y divide-line md:grid-cols-3 md:divide-x md:divide-y-0">
          <motion.div variants={item} className="p-2">
            <HarvestInfo harvestedAt={harvestedAt} />
          </motion.div>
          <motion.div variants={item} className="p-2">
            <OriginInfo origin={origin} />
          </motion.div>
          <motion.div variants={item} className="p-2">
            <ProductionType data={productionType} />
          </motion.div>
        </footer>
      </motion.article>
    </MotionConfig>
  );
}

function StageSkeleton() {
  return (
    <div
      role="status"
      className="grid h-full w-full place-items-center bg-[radial-gradient(120%_90%_at_50%_28%,#ffffff_0%,#f4f7f1_55%,#e2eadb_100%)]"
    >
      <div className="flex flex-col items-center gap-3 text-forest/70">
        <div className="h-24 w-28 animate-pulse rounded-[50%] bg-forest/10" />
        <span className="text-sm font-medium">Preparing 3D view…</span>
      </div>
    </div>
  );
}
