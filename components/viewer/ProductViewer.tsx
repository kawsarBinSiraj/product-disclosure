"use client";

import {
  ContactShadows,
  Environment,
  Lightformer,
  TrackballControls,
} from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import Image from "next/image";
import {
  Component,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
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
import { RotateHint } from "./RotateHint";
import { StatusRail } from "./StatusRail";
import GLBModel from "./GLBModel";
import { ViewerToolbar } from "./ViewerToolbar";
import Watermelon from "./Watermelon";

const DEFAULT_CAMERA: Vec3 = [0, 0.7, 3.65];
/** Pull back this much while sliced, so both open halves fit. */
const SLICED_ZOOM_OUT = 1.12;
/** Stages narrower than this aspect ratio get a proportionally farther camera. */
const FIT_ASPECT = 1.4;

/** Default camera position, pulled back on narrow (e.g. square mobile) stages. */
function defaultCameraFor(aspect: number, sliced = false) {
  const k = THREE.MathUtils.clamp(FIT_ASPECT / aspect, 1, 1.5) * (sliced ? SLICED_ZOOM_OUT : 1);
  return new THREE.Vector3(...DEFAULT_CAMERA).multiplyScalar(k);
}
const IDLE_RESUME_MS = 3000;
/** Auto-rotate speed in rad/s (≈ one turn every 70 s). */
const AUTO_ROTATE_SPEED = 0.09;

type ControlsRef = ComponentRef<typeof TrackballControls>;

export interface ProductViewerProps {
  productName: string;
  hotspots: HotspotData[];
  /**
   * Optional GLB/GLTF. When omitted, or if it fails to load, the procedural
   * watermelon is rendered. Models with `Half_Stem` / `Half_Blossom` halves can be sliced.
   */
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
  const [modelSliceable, setModelSliceable] = useState(false);
  const [modelReady, setModelReady] = useState(false);
  const handleModelReady = useCallback(() => setModelReady(true), []);
  const [autoRotatePref, setAutoRotatePref] = useState<boolean | null>(null);
  const [idle, setIdle] = useState(true);
  const [hasDragged, setHasDragged] = useState(false);
  const [activeHotspot, setActiveHotspot] = useState<string | null>(null);
  const [focusRequest, setFocusRequest] = useState(0);
  const { fullscreen, pseudoFullscreen, toggleFullscreen } = useFullscreen(stageRef);

  // Reduced motion: auto-rotate starts off, but the user can still turn it on.
  const autoRotateEnabled = autoRotatePref ?? !reducedMotion;
  const autoRotating = autoRotateEnabled && idle && !activeHotspot && !sliced;
  const canSlice = !modelUrl || modelSliceable;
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
    // Swing to the front: open, to show the cut faces (pulled back a little);
    // closed, back to the default framing.
    setFocusRequest((n) => n + 1);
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
            // TrackballControls only moves the camera inside a frame (it doesn't
            // invalidate on pointermove), so keep rendering while the user is
            // interacting and until the damping has settled (idle resumes 3 s later).
            frameloop={autoRotating || !idle ? "always" : "demand"}
            dpr={[1, 2]}
            camera={{ position: DEFAULT_CAMERA, fov: 38, near: 0.1, far: 50 }}
            gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
            onPointerMissed={() => setActiveHotspot(null)}
            // Drag-to-rotate affordance: open hand on hover, closed while dragging.
            className="cursor-grab active:cursor-grabbing"
            style={{ touchAction: "none" }}
          >
            <ambientLight intensity={0.4} />
            {/* Key from above-front (near-symmetric so both cut faces read the same), fill, warm rim */}
            <directionalLight position={[1, 5, 4.5]} intensity={1.05} />
            <directionalLight position={[-3.5, 2, 3]} intensity={0.35} />
            <directionalLight position={[-4, 2, -3]} intensity={0.5} color="#fff1cc" />
            <StudioEnvironment />

            <Suspense fallback={null}>
              {/* Mounts only once the model (or its fallback) has resolved. */}
              <OnMount callback={handleModelReady} />
              {modelUrl ? (
                // A missing or broken file falls back to the procedural watermelon.
                <ViewerBoundary
                  fallback={
                    <Watermelon sliced={sliced} reducedMotion={reducedMotion} onRest={handleRest} />
                  }
                >
                  <GLBModel
                    url={modelUrl}
                    sliced={sliced}
                    reducedMotion={reducedMotion}
                    onRest={handleRest}
                    onSliceable={setModelSliceable}
                  />
                </ViewerBoundary>
              ) : (
                <Watermelon sliced={sliced} reducedMotion={reducedMotion} onRest={handleRest} />
              )}
            </Suspense>

            <HotspotProjector hotspots={hotspots} anchors={anchorsRef} />

            <FloorShadow />

            {/* Trackball (not Orbit) so the model turns a full 360° in every direction, over the top and underneath too. */}
            <TrackballControls
              ref={controlsRef}
              makeDefault
              noPan
              rotateSpeed={2.6}
              zoomSpeed={0.9}
              dynamicDampingFactor={0.12}
              minDistance={2.8}
              maxDistance={8}
              onStart={handleStart}
              onEnd={handleEnd}
              onChange={handleChange}
            />
            <AutoRotate enabled={autoRotating} controlsRef={controlsRef} />
            <CameraRig
              request={focusRequest}
              rigRef={rigRef}
              controlsRef={controlsRef}
              instant={reducedMotion}
              autoFit={!hasDragged}
              sliced={sliced}
            />
            <ViewLift />
          </Canvas>

          {modelUrl && <Loader visible={!modelReady} />}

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

      {/* Status rail, right edge */}
      {webglOk && <StatusRail status={sliced ? "Inside view" : "Interactive 3D"} />}

      {/* Viewer controls: floating dock, bottom-centre */}
      {webglOk && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 z-40 flex justify-center px-3 sm:bottom-4">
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
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="pointer-events-none absolute inset-x-0 top-4 z-30 mx-auto w-fit max-w-[90%] rounded-full bg-stone-900/80 px-3 py-1 text-center text-xs font-medium text-white backdrop-blur"
            aria-live="polite"
          >
            Deep red flesh · mature black seeds · thin, firm rind
          </motion.p>
        )}
      </AnimatePresence>

      {/* 360° hint: under the model (fades after the first drag) */}
      <AnimatePresence>
        {webglOk && !hasDragged && !sliced && <RotateHint key="rotate-hint" />}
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
  /** Camera "up" when the move started (trackball may have rolled it). */
  fromUp?: THREE.Vector3;
  t: number;
  instant: boolean;
}

const rigSpherical = new THREE.Spherical();
const WORLD_UP = new THREE.Vector3(0, 1, 0);
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

function CameraRig({
  request,
  rigRef,
  controlsRef,
  instant,
  autoFit,
  sliced,
}: {
  /** Bump to animate back to the default view. */
  request: number;
  rigRef: RefObject<RigState | null>;
  controlsRef: RefObject<ControlsRef | null>;
  instant: boolean;
  /** Re-fit the camera distance when the stage aspect changes (until the user drags). */
  autoFit: boolean;
  /** Frame the open halves (a little farther back) instead of the whole melon. */
  sliced: boolean;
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
        defaultCameraFor(state.size.width / state.size.height, sliced),
      );
      // Take the short way around.
      const d =
        THREE.MathUtils.euclideanModulo(rig.to.theta - rig.from.theta + Math.PI, Math.PI * 2) -
        Math.PI;
      rig.to.theta = rig.from.theta + d;
      rig.fromUp = camera.up.clone();
      // Drop any leftover trackball spin so it can't fight the move.
      if (controlsRef.current) (controlsRef.current as unknown as { _lastAngle: number })._lastAngle = 0;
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
    // Level the camera again (undo any trackball roll) along the way.
    camera.up.lerpVectors(rig.fromUp ?? WORLD_UP, WORLD_UP, e);
    if (camera.up.lengthSq() < 1e-6) camera.up.copy(WORLD_UP);
    camera.up.normalize();
    camera.lookAt(0, 0, 0);
    controlsRef.current?.update();

    if (rig.t < 1) state.invalidate();
    else rigRef.current = null;
  }, -1); // before the hotspot projector (priority 0) reads the camera

  return null;
}

/**
 * Idle auto-rotate (TrackballControls has none): orbits the camera around its
 * own "up" axis, so the model keeps spinning sideways on screen at any tilt.
 */
function AutoRotate({
  enabled,
  controlsRef,
}: {
  enabled: boolean;
  controlsRef: RefObject<ControlsRef | null>;
}) {
  useFrame(({ camera }, delta) => {
    if (!enabled) return;
    const target = controlsRef.current?.target ?? new THREE.Vector3();
    camera.position
      .sub(target)
      .applyAxisAngle(camera.up, AUTO_ROTATE_SPEED * Math.min(delta, 1 / 20))
      .add(target);
    camera.lookAt(target);
  }, -1); // before the hotspot projector (priority 0) reads the camera
  return null;
}

const SHADOW_OPACITY = 0.42;
const camUp = new THREE.Vector3();

/**
 * Contact shadow on the floor. It only makes sense while the floor reads as
 * "below" the model, so it fades out when the camera dips under the floor or
 * the view is rolled far enough that the floor would show above or beside
 * the model (where it looks like a smudge, not a shadow).
 */
function FloorShadow() {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ camera }) => {
    const group = ref.current;
    if (!group) return;
    // Camera height above the model's centre, as a fraction of its distance.
    const elevation = camera.position.y / Math.max(camera.position.length(), 1e-6);
    // World "up" seen on screen: 1 = straight up, 0 = sideways, -1 = upside down.
    camera.updateMatrixWorld();
    camUp.set(0, 1, 0).transformDirection(camera.matrixWorldInverse);
    const screenLen = Math.hypot(camUp.x, camUp.y);
    const upright = screenLen < 0.05 ? 1 : camUp.y / screenLen;
    const k =
      THREE.MathUtils.smoothstep(elevation, -0.15, 0.05) *
      THREE.MathUtils.smoothstep(upright, 0.4, 0.85);
    group.visible = k > 0.01;
    group.traverse((o) => {
      if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshBasicMaterial) {
        o.material.opacity = SHADOW_OPACITY * k;
      }
    });
  });
  // Toggle a wrapper: ContactShadows resets its own group's `visible` every frame.
  return (
    <group ref={ref}>
      <ContactShadows
        position={[0, -0.93, 0]}
        opacity={SHADOW_OPACITY}
        scale={7}
        blur={2.6}
        far={2.2}
        resolution={512}
        color="#4a3510"
      />
    </group>
  );
}

/**
 * Renders the scene shifted up by half the dock strip, so the model sits
 * centred in the space above the controls while the canvas (and the contact
 * shadow) still fills the whole stage. Hotspot projection uses the same
 * projection matrix, so pins stay aligned.
 */
function ViewLift() {
  const camera = useThree((s) => s.camera);
  const { width, height } = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);

  useLayoutEffect(() => {
    if (!(camera instanceof THREE.PerspectiveCamera) || !width || !height) return;
    const lift = width >= 640 ? 32 : 28; // half of the dock strip (bottom-16 / bottom-14)
    camera.setViewOffset(width, height, 0, lift, width, height);
    camera.updateProjectionMatrix();
    invalidate();
    return () => {
      camera.clearViewOffset();
      camera.updateProjectionMatrix();
    };
  }, [camera, width, height, invalidate]);

  return null;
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

/** Calls `callback` once, when mounted (inside Suspense: when everything around it has loaded). */
function OnMount({ callback }: { callback: () => void }) {
  useEffect(() => {
    callback();
  }, [callback]);
  return null;
}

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
