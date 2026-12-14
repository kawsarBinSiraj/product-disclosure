"use client";

import {
  Center,
  ContactShadows,
  Environment,
  Lightformer,
  OrbitControls,
  useGLTF,
} from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import Image from "next/image";
import {
  Component,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
  type RefObject,
} from "react";
import * as THREE from "three";
import type { Hotspot as HotspotData, Vec3 } from "@/types/product";
import { Hotspot, HotspotProjector, type HotspotAnchors } from "./Hotspot";
import Loader from "./Loader";
import { ViewerToolbar } from "./ViewerToolbar";
import Watermelon from "./Watermelon";

const DEFAULT_CAMERA: Vec3 = [0, 0.85, 4.3];
/** Stages narrower than this aspect ratio get a proportionally farther camera. */
const FIT_ASPECT = 1.4;

/** Default camera position, pulled back on narrow (e.g. square mobile) stages. */
function defaultCameraFor(aspect: number) {
  const k = THREE.MathUtils.clamp(FIT_ASPECT / aspect, 1, 1.5);
  return new THREE.Vector3(...DEFAULT_CAMERA).multiplyScalar(k);
}
const IDLE_RESUME_MS = 3000;

type ControlsRef = ComponentRef<typeof OrbitControls>;

export interface ProductViewerProps {
  productName: string;
  hotspots: HotspotData[];
  /** Optional GLB/GLTF. When omitted, the procedural watermelon is rendered. */
  modelUrl?: string;
}

export default function ProductViewer({ productName, hotspots, modelUrl }: ProductViewerProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef<ControlsRef>(null);
  const rigRef = useRef<RigState | null>(null);
  const idleTimer = useRef<number | undefined>(undefined);
  const interactingRef = useRef(false);
  const anchorsRef = useRef<HotspotAnchors>(new Map());

  const reducedMotion = useReducedMotion() ?? false;
  const [webglOk] = useState(hasWebGL);
  const [sliced, setSliced] = useState(false);
  const [closedAtRest, setClosedAtRest] = useState(true);
  const [autoRotatePref, setAutoRotatePref] = useState<boolean | null>(null);
  const [idle, setIdle] = useState(true);
  const [hasDragged, setHasDragged] = useState(false);
  const [activeHotspot, setActiveHotspot] = useState<string | null>(null);
  const [focusRequest, setFocusRequest] = useState(0);
  const { fullscreen, pseudoFullscreen, toggleFullscreen } = useFullscreen(stageRef);

  // Reduced motion: auto-rotate starts off, but the user can still turn it on.
  const autoRotateEnabled = autoRotatePref ?? !reducedMotion;
  const autoRotating = autoRotateEnabled && idle && !activeHotspot && !sliced;
  const canSlice = !modelUrl;
  const showHotspots = !sliced && closedAtRest;

  const handleStart = useCallback(() => {
    interactingRef.current = true;
    rigRef.current = null; // the user takes over from any camera animation
    window.clearTimeout(idleTimer.current);
    setIdle(false);
  }, []);

  const handleEnd = useCallback(() => {
    interactingRef.current = false;
    window.clearTimeout(idleTimer.current);
    idleTimer.current = window.setTimeout(() => setIdle(true), IDLE_RESUME_MS);
  }, []);

  const handleChange = useCallback(() => {
    if (interactingRef.current) setHasDragged(true);
  }, []);

  const handleRest = useCallback((open: boolean) => {
    if (!open) setClosedAtRest(true);
  }, []);

  const toggleSlice = () => {
    const next = !sliced;
    setActiveHotspot(null);
    setSliced(next);
    setClosedAtRest(false);
    // Swing the camera to the front so the cut faces are in view.
    if (next) setFocusRequest((n) => n + 1);
  };

  const resetView = () => {
    setActiveHotspot(null);
    setFocusRequest((n) => n + 1);
  };

  useEffect(() => () => window.clearTimeout(idleTimer.current), []);

  useEffect(() => {
    if (!activeHotspot) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveHotspot(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [activeHotspot]);

  return (
    <div
      ref={stageRef}
      role="group"
      aria-roledescription="3D viewer"
      aria-label={`${productName}, interactive 3D model. Drag to rotate, scroll or pinch to zoom.`}
      className={`isolate h-full w-full overflow-hidden bg-[radial-gradient(120%_90%_at_50%_28%,#ffffff_0%,#f4f7f1_55%,#e2eadb_100%)] ${
        pseudoFullscreen ? "fixed inset-0 z-[90]" : "relative"
      }`}
    >
      {webglOk ? (
        <ViewerBoundary fallback={<NoWebGL productName={productName} />}>
          <Canvas
            frameloop={autoRotating ? "always" : "demand"}
            dpr={[1, 2]}
            camera={{ position: DEFAULT_CAMERA, fov: 38, near: 0.1, far: 50 }}
            gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
            onPointerMissed={() => setActiveHotspot(null)}
            style={{ touchAction: "none" }}
          >
            <ambientLight intensity={0.4} />
            {/* Key from above-front (near-symmetric so both cut faces read the same), fill, warm rim */}
            <directionalLight position={[1, 5, 4.5]} intensity={1.05} />
            <directionalLight position={[-3.5, 2, 3]} intensity={0.35} />
            <directionalLight position={[-4, 2, -3]} intensity={0.5} color="#fff1cc" />
            <StudioEnvironment />

            <Suspense fallback={<Loader />}>
              {modelUrl ? (
                <GLBModel url={modelUrl} />
              ) : (
                <Watermelon sliced={sliced} reducedMotion={reducedMotion} onRest={handleRest} />
              )}
            </Suspense>

            <HotspotProjector hotspots={hotspots} anchors={anchorsRef} />

            <ContactShadows
              position={[0, -0.93, 0]}
              opacity={0.42}
              scale={7}
              blur={2.6}
              far={2.2}
              resolution={512}
              color="#4a3510"
            />

            <OrbitControls
              ref={controlsRef}
              makeDefault
              enableDamping
              dampingFactor={0.08}
              enablePan={false}
              minDistance={2.8}
              maxDistance={8}
              minPolarAngle={0.2}
              maxPolarAngle={Math.PI * 0.62}
              autoRotate={autoRotating}
              autoRotateSpeed={0.9}
              onStart={handleStart}
              onEnd={handleEnd}
              onChange={handleChange}
            />
            <CameraRig
              request={focusRequest}
              rigRef={rigRef}
              controlsRef={controlsRef}
              instant={reducedMotion}
              autoFit={!hasDragged}
            />
          </Canvas>

          {/* Hotspots: DOM overlay pinned to 3D points by <HotspotProjector /> */}
          <div className="pointer-events-none absolute inset-0 z-20">
            {hotspots.map((h, i) => (
              <Hotspot
                key={h.id}
                data={h}
                index={i}
                active={activeHotspot === h.id}
                hidden={!showHotspots}
                onToggle={() => setActiveHotspot((cur) => (cur === h.id ? null : h.id))}
                onClose={() => setActiveHotspot(null)}
                anchorRef={(el) => {
                  if (!el) return;
                  anchorsRef.current.set(h.id, el);
                  return () => {
                    anchorsRef.current.delete(h.id);
                  };
                }}
              />
            ))}
          </div>
        </ViewerBoundary>
      ) : (
        <NoWebGL productName={productName} />
      )}

      {/* Top bar: status chip (left) + viewer controls (right), one row */}
      {webglOk && (
        <div className="pointer-events-none absolute inset-x-3 top-3 z-40 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 rounded-full bg-white/80 px-2.5 py-1 text-[11px] font-semibold text-forest shadow-sm ring-1 ring-black/5 backdrop-blur">
            <span className="size-1.5 rounded-full bg-green-500" aria-hidden />
            {sliced ? "Inside view" : "Interactive 3D"}
          </div>
          <ViewerToolbar
            sliced={sliced}
            canSlice={canSlice}
            onToggleSlice={toggleSlice}
            autoRotate={autoRotateEnabled}
            onToggleAutoRotate={() => setAutoRotatePref(!autoRotateEnabled)}
            onReset={resetView}
            fullscreen={fullscreen}
            onToggleFullscreen={toggleFullscreen}
          />
        </div>
      )}

      {/* Caption while sliced */}
      <AnimatePresence>
        {sliced && (
          <motion.p
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            className="pointer-events-none absolute inset-x-0 bottom-4 z-30 mx-auto w-fit max-w-[90%] rounded-full bg-stone-900/80 px-3 py-1 text-center text-xs font-medium text-white backdrop-blur"
            aria-live="polite"
          >
            Deep red flesh · mature black seeds · thin, firm rind
          </motion.p>
        )}
      </AnimatePresence>

      {/* 360° indicator (fades after the first drag) */}
      <AnimatePresence>
        {webglOk && !hasDragged && !sliced && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.4 }}
            className="pointer-events-none absolute inset-x-0 bottom-6 z-20 flex flex-col items-center text-forest/70"
            aria-hidden
          >
            <svg width="150" height="34" viewBox="0 0 150 34" fill="none">
              <path
                d="M14 10 A 61 13 0 1 0 136 10"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeDasharray="4 5"
              />
              <path d="M130 4 L137 10 L128 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="-mt-1 text-xs font-semibold tracking-wide">360° · drag to rotate</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Camera rig: smooth move back to the default (front) view             */
/* ------------------------------------------------------------------ */

interface RigState {
  from: THREE.Spherical | null;
  to: THREE.Spherical | null;
  t: number;
  instant: boolean;
}

const rigSpherical = new THREE.Spherical();
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

function CameraRig({
  request,
  rigRef,
  controlsRef,
  instant,
  autoFit,
}: {
  /** Bump to animate back to the default view. */
  request: number;
  rigRef: RefObject<RigState | null>;
  controlsRef: RefObject<ControlsRef | null>;
  instant: boolean;
  /** Re-fit the camera distance when the stage aspect changes (until the user drags). */
  autoFit: boolean;
}) {
  const invalidate = useThree((s) => s.invalidate);
  const aspect = useThree((s) => Math.round((s.size.width / s.size.height) * 20) / 20);

  useEffect(() => {
    if (request === 0) return;
    rigRef.current = { from: null, to: null, t: 0, instant };
    invalidate();
  }, [request, rigRef, invalidate, instant]);

  useEffect(() => {
    if (!autoFit) return;
    rigRef.current = { from: null, to: null, t: 0, instant: true };
    invalidate();
  }, [aspect, autoFit, rigRef, invalidate]);

  useFrame((state, delta) => {
    const rig = rigRef.current;
    if (!rig) return;
    const camera = state.camera;

    if (!rig.from || !rig.to) {
      rig.from = new THREE.Spherical().setFromVector3(camera.position);
      rig.to = new THREE.Spherical().setFromVector3(
        defaultCameraFor(state.size.width / state.size.height),
      );
      // Take the short way around.
      const d =
        THREE.MathUtils.euclideanModulo(rig.to.theta - rig.from.theta + Math.PI, Math.PI * 2) -
        Math.PI;
      rig.to.theta = rig.from.theta + d;
    }

    rig.t = rig.instant ? 1 : Math.min(1, rig.t + Math.min(delta, 1 / 30) / 0.9);
    const e = easeInOutCubic(rig.t);
    const { from, to } = rig;
    rigSpherical.set(
      THREE.MathUtils.lerp(from.radius, to.radius, e),
      THREE.MathUtils.lerp(from.phi, to.phi, e),
      THREE.MathUtils.lerp(from.theta, to.theta, e),
    );
    camera.position.setFromSpherical(rigSpherical);
    camera.lookAt(0, 0, 0);
    controlsRef.current?.update();

    if (rig.t < 1) state.invalidate();
    else rigRef.current = null;
  });

  return null;
}

/* ------------------------------------------------------------------ */
/* Optional GLB model                                                   */
/* ------------------------------------------------------------------ */

function GLBModel({ url }: { url: string }) {
  const { scene } = useGLTF(url);
  const { object, scale } = useMemo(() => {
    const object = scene.clone(true);
    const size = new THREE.Box3().setFromObject(object).getSize(new THREE.Vector3());
    const longest = Math.max(size.x, size.y, size.z) || 1;
    return { object, scale: 2 / longest };
  }, [scene]);

  return (
    <Center>
      <primitive object={object} scale={scale} />
    </Center>
  );
}

/* ------------------------------------------------------------------ */
/* Lighting environment                                                 */
/* ------------------------------------------------------------------ */

/** Offline studio: soft boxes built from Lightformers (no network needed). */
function LocalStudio() {
  return (
    <Environment resolution={256} frames={1}>
      <Lightformer form="rect" intensity={3} color="#fffaf0" position={[0, 4, 2]} rotation={[Math.PI / 2, 0, 0]} scale={[8, 3, 1]} />
      <Lightformer form="rect" intensity={1.5} position={[-5, 1, 1]} rotation={[0, Math.PI / 2, 0]} scale={[4, 3, 1]} />
      <Lightformer form="rect" intensity={1.5} position={[5, 1, -1]} rotation={[0, -Math.PI / 2, 0]} scale={[4, 3, 1]} />
      <Lightformer form="ring" intensity={0.8} color="#fde68a" position={[0, 1, -6]} scale={3} />
    </Environment>
  );
}

/**
 * drei's "studio" preset loads an HDR from a CDN. While it loads, or if it
 * fails (offline, blocked), the local studio lights the scene instead.
 */
function StudioEnvironment() {
  return (
    <ViewerBoundary fallback={<LocalStudio />}>
      <Suspense fallback={<LocalStudio />}>
        <Environment preset="studio" environmentIntensity={0.4} />
      </Suspense>
    </ViewerBoundary>
  );
}

/* ------------------------------------------------------------------ */
/* Fallbacks & helpers                                                  */
/* ------------------------------------------------------------------ */

class ViewerBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.warn("[ProductViewer] falling back:", error);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function NoWebGL({ productName }: { productName: string }) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center">
      <Image
        src="/watermelon-fallback.svg"
        alt={`Illustration of ${productName}`}
        width={400}
        height={300}
        unoptimized
        className="h-auto w-full max-w-sm"
      />
      <p className="max-w-xs text-sm text-stone-600">
        3D view isn&apos;t available on this device, so here is a picture instead.
      </p>
    </div>
  );
}

function hasWebGL() {
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    if (!gl) return false;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}

/**
 * Native Fullscreen API where available; otherwise (e.g. iPhone Safari)
 * a CSS "fixed inset-0" pseudo-fullscreen.
 */
function useFullscreen(ref: RefObject<HTMLDivElement | null>) {
  const [native, setNative] = useState(false);
  const [pseudo, setPseudo] = useState(false);

  useEffect(() => {
    const onChange = () => setNative(document.fullscreenElement === ref.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, [ref]);

  useEffect(() => {
    if (!pseudo) return;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPseudo(false);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [pseudo]);

  const toggleFullscreen = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    if (pseudo) {
      setPseudo(false);
      return;
    }
    if (document.fullscreenElement) {
      void document.exitFullscreen();
      return;
    }
    if (typeof el.requestFullscreen === "function") {
      el.requestFullscreen().catch(() => setPseudo(true));
    } else {
      setPseudo(true);
    }
  }, [pseudo, ref]);

  return { fullscreen: native || pseudo, pseudoFullscreen: pseudo, toggleFullscreen };
}
