"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useEffect, useMemo, type Ref, type RefObject } from "react";
import * as THREE from "three";
import type { Hotspot as HotspotData } from "@/types/product";

/*
 * Hotspots are plain DOM in the same React tree as the page (so focus,
 * tab order, framer-motion and a11y all behave normally). A tiny projector
 * inside the Canvas pins each one to its 3D point every rendered frame.
 *
 * (drei's <Html> mounts a separate React root per label; under React 19 that
 * can race on unmount and leave a label empty, so it isn't used here.)
 */

/** Semi-axes of the melon in world space; used to get the surface normal. */
const SEMI_AXES = new THREE.Vector3(1, 0.9, 0.9);
const projected = new THREE.Vector3();
const toCamera = new THREE.Vector3();

export type HotspotAnchors = Map<string, HTMLDivElement>;

/** R3F component: projects hotspot points to screen space and hides back-facing ones. */
export function HotspotProjector({
  hotspots,
  anchors,
}: {
  hotspots: HotspotData[];
  anchors: RefObject<HotspotAnchors>;
}) {
  const invalidate = useThree((s) => s.invalidate);

  const points = useMemo(
    () =>
      hotspots.map(({ id, position: [x, y, z] }) => ({
        id,
        point: new THREE.Vector3(x, y, z),
        normal: new THREE.Vector3(
          x / SEMI_AXES.x ** 2,
          y / SEMI_AXES.y ** 2,
          z / SEMI_AXES.z ** 2,
        ).normalize(),
      })),
    [hotspots],
  );

  useEffect(() => {
    invalidate();
  }, [points, invalidate]);

  useFrame(({ camera, size }) => {
    // The controls moved the camera earlier this frame, but its world matrix is
    // only refreshed at render time: refresh it now, or the pins lag a frame and jitter.
    camera.updateMatrixWorld();
    for (const { id, point, normal } of points) {
      const el = anchors.current.get(id);
      if (!el) continue;
      projected.copy(point).project(camera);
      const x = (projected.x * 0.5 + 0.5) * size.width;
      const y = (-projected.y * 0.5 + 0.5) * size.height;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;

      toCamera.copy(camera.position).sub(point).normalize();
      const facing = toCamera.dot(normal) > 0.12 && projected.z < 1;
      if (el.dataset.facing !== String(facing)) {
        el.dataset.facing = String(facing);
        el.inert = !facing;
      }
    }
  });

  return null;
}

interface HotspotProps {
  data: HotspotData;
  index: number;
  active: boolean;
  /** Hidden from view and from the tab order (e.g. while sliced). */
  hidden: boolean;
  onToggle: () => void;
  onClose: () => void;
  anchorRef: Ref<HTMLDivElement>;
}

/** DOM hotspot: a pulsing numbered dot plus its info card. */
export function Hotspot({ data, index, active, hidden, onToggle, onClose, anchorRef }: HotspotProps) {
  const cardOnLeft = data.position[0] > 0.25;
  const cardId = `hotspot-card-${data.id}`;

  return (
    <div
      ref={anchorRef}
      className="absolute top-0 left-0 opacity-0 transition-opacity duration-300 data-[facing=true]:opacity-100"
      style={{ zIndex: active ? 2 : 1 }}
    >
      <div
        inert={hidden}
        className={`relative transition-opacity duration-300 ${hidden ? "opacity-0" : "opacity-100"}`}
      >
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={active}
          aria-controls={active ? cardId : undefined}
          aria-label={`${data.title}. ${active ? "Hide" : "Show"} details`}
          className="group pointer-events-auto absolute grid size-8 -translate-x-1/2 -translate-y-1/2 cursor-pointer place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
        >
          <span
            className="absolute inset-1 animate-hotspot-ping rounded-full bg-white/80 motion-reduce:animate-none"
            aria-hidden
          />
          <span
            className={`relative grid size-6 place-items-center rounded-full text-[11px] font-bold shadow-md ring-2 transition ${
              active
                ? "bg-forest text-white ring-white"
                : "bg-white text-forest ring-forest group-hover:scale-110"
            }`}
            aria-hidden
          >
            {index + 1}
          </span>
          {!active && (
            <span
              className="pointer-events-none absolute top-full left-1/2 mt-1 -translate-x-1/2 rounded-full bg-stone-900/80 px-2 py-0.5 text-[11px] font-medium whitespace-nowrap text-white opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100"
              aria-hidden
            >
              {data.title}
            </span>
          )}
        </button>

        <AnimatePresence>
          {active && !hidden && (
            <motion.div
              id={cardId}
              role="dialog"
              aria-label={data.title}
              initial={{ opacity: 0, scale: 0.92, y: 4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.18 }}
              className={`pointer-events-auto absolute top-5 w-56 rounded-2xl bg-white/95 ring-1 ring-line p-3 text-left shadow-xl backdrop-blur ${
                cardOnLeft ? "right-3 origin-top-right" : "left-3 origin-top-left"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-semibold text-forest">{data.title}</p>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close details"
                  className="-mt-1 -mr-1 rounded-full p-1 text-stone-500 hover:bg-forest-soft hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-forest"
                >
                  <X className="size-3.5" aria-hidden />
                </button>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-stone-600">{data.detail}</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
