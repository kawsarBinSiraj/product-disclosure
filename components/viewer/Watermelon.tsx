"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";

/* ------------------------------------------------------------------ */
/* Tunables                                                            */
/* ------------------------------------------------------------------ */

const RADIUS = 1;
/**
 * The melon is modelled with its long axis on local Y (so sphere UVs give
 * stem-to-blossom stripes), then rotated onto world X. Net world scale is
 * roughly (1, 0.9, 0.9).
 */
const LOCAL_SCALE: [number, number, number] = [0.9, 1, 0.9];
const LOCAL_ROTATION: [number, number, number] = [0, 0, Math.PI / 2];

export const OPEN_OFFSET = 0.85; // how far each half travels on X
export const OPEN_ANGLE = THREE.MathUtils.degToRad(55); // halves swing to face the camera
export const OPEN_LIFT = 0.05;
export const OPEN_SHRINK = 0.18; // shrink a little so both halves fit the frame
export const SPRING_K = 180; // stiffness
export const SPRING_C = 16; // damping (under-damped: a small, juicy overshoot)

/* ------------------------------------------------------------------ */
/* Noise helpers (deterministic, tileable on U)                         */
/* ------------------------------------------------------------------ */

function hash(x: number, y: number, seed: number) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

/** 2D value noise. `periodX` makes it wrap horizontally (for the sphere seam). */
function valueNoise(x: number, y: number, periodX: number, seed: number) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const xa = ((x0 % periodX) + periodX) % periodX;
  const xb = (((x0 + 1) % periodX) + periodX) % periodX;
  const a = hash(xa, y0, seed);
  const b = hash(xb, y0, seed);
  const c = hash(xa, y0 + 1, seed);
  const d = hash(xb, y0 + 1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

/** Fractal noise over (u, v) in [0,1]; `fu` must be an integer so U tiles. */
function fbm(u: number, v: number, fu: number, fv: number, octaves: number, seed: number) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += amp * valueNoise(u * fu, v * fv, fu, seed + o * 17);
    norm += amp;
    amp *= 0.5;
    fu *= 2;
    fv *= 2;
  }
  return sum / norm;
}

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
type RGB = [number, number, number];
const mixRGB = (a: RGB, b: RGB, t: number): RGB => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ------------------------------------------------------------------ */
/* Procedural textures                                                  */
/* ------------------------------------------------------------------ */

function createCanvas(w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas unavailable");
  return { canvas, ctx, img: ctx.createImageData(w, h) };
}

/**
 * Rind colour + bump maps in equirectangular layout.
 * Row 0 = stem pole, last row = blossom pole; columns wrap around the melon.
 */
function createRindTextures(width: number) {
  const height = width / 2;
  const color = createCanvas(width, height);
  const bump = createCanvas(width, height);
  const c = color.img.data;
  const b = bump.img.data;

  const LIGHT: RGB = [134, 170, 84];
  const PALE: RGB = [168, 194, 112];
  const DARK: RGB = [20, 56, 26];
  const DARK_2: RGB = [40, 84, 38];
  const FIELD_SPOT: RGB = [224, 202, 120];
  const STEM_RING: RGB = [86, 84, 46];
  const BLOSSOM: RGB = [128, 110, 66];
  const STRIPES = 15;

  for (let y = 0; y < height; y++) {
    const v = (y + 0.5) / height;
    for (let x = 0; x < width; x++) {
      const u = (x + 0.5) / width;

      // Organic stripe shape: low-frequency warp + fine jagged edges.
      const warp = fbm(u, v, 4, 3, 3, 11) - 0.5;
      const jag = fbm(u, v, 48, 36, 2, 23) - 0.5;
      const widthN = fbm(u, v, 6, 4, 2, 37);
      const phase =
        u * STRIPES + warp * 1.6 + jag * 0.45 + Math.sin(v * 10 + u * Math.PI * 4) * 0.05;
      const s = Math.cos(phase * Math.PI * 2);
      const threshold = 0.5 - widthN * 0.85;
      const dark = smoothstep(threshold - 0.1, threshold + 0.1, s);

      const mott = fbm(u, v, 24, 18, 3, 51);
      const base = mixRGB(LIGHT, PALE, mott * 0.8);
      const darkCol = mixRGB(DARK, DARK_2, mott);
      let col = mixRGB(base, darkCol, dark);

      const grain = 0.92 + 0.16 * valueNoise(u * 256, v * 128, 256, 71);
      col = [col[0] * grain, col[1] * grain, col[2] * grain];

      // Creamy "field spot" where the melon rested on the ground.
      let du = Math.abs(u - 0.12);
      du = Math.min(du, 1 - du);
      const dv = v - 0.55;
      const spot = Math.exp(-((du * du) / 0.005 + (dv * dv) / 0.02));
      col = mixRGB(col, FIELD_SPOT, smoothstep(0.35, 0.8, spot + (mott - 0.5) * 0.5) * 0.85);

      // Stem ring and blossom scar at the poles.
      col = mixRGB(col, STEM_RING, 1 - smoothstep(0.012, 0.035, v + jag * 0.01));
      col = mixRGB(col, BLOSSOM, smoothstep(0.975, 0.99, v + jag * 0.01));

      const i = (y * width + x) * 4;
      c[i] = col[0];
      c[i + 1] = col[1];
      c[i + 2] = col[2];
      c[i + 3] = 255;

      const h = 128 + ((mott - 0.5) * 0.35 + jag * 0.3 + (grain - 1) * 1.4 - dark * 0.05) * 255;
      b[i] = b[i + 1] = b[i + 2] = h;
      b[i + 3] = 255;
    }
  }

  color.ctx.putImageData(color.img, 0, 0);
  bump.ctx.putImageData(bump.img, 0, 0);

  const map = new THREE.CanvasTexture(color.canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const bumpMap = new THREE.CanvasTexture(bump.canvas);
  return { map, bumpMap };
}

/** Cut-face texture: dark skin, pale rind band, then red, slightly grainy flesh. */
function createFleshTexture(size: number) {
  const { canvas, ctx, img } = createCanvas(size, size);
  const data = img.data;

  const SKIN: RGB = [28, 70, 34];
  const SKIN_2: RGB = [56, 104, 48];
  const RIND_OUT: RGB = [186, 214, 136];
  const RIND_IN: RGB = [242, 246, 224];
  const HEART: RGB = [232, 52, 72];
  const EDGE: RGB = [212, 30, 54];
  const BIG = 1 << 20;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = ((x + 0.5) / size) * 2 - 1;
      const ny = ((y + 0.5) / size) * 2 - 1;
      const d = Math.min(Math.hypot(nx, ny), 1);
      const angle = Math.atan2(ny, nx) / (Math.PI * 2) + 0.5;
      const n = valueNoise(nx * 24 + 64, ny * 24 + 64, BIG, 5);
      const wobble = (valueNoise(angle * 32, 3, 32, 13) - 0.5) * 0.012;
      const dd = d + wobble;

      let col: RGB;
      if (dd > 0.965) {
        col = mixRGB(SKIN, SKIN_2, n);
      } else if (dd > 0.885) {
        col = mixRGB(RIND_IN, RIND_OUT, smoothstep(0.885, 0.965, dd));
      } else {
        const fiber = valueNoise(angle * 96, dd * 10, 96, 9);
        let flesh = mixRGB(HEART, EDGE, smoothstep(0, 0.85, dd));
        const k = (0.9 + 0.16 * n) * (0.95 + 0.08 * fiber);
        flesh = [flesh[0] * k, flesh[1] * k, flesh[2] * k];
        // Sugar-crystal sparkle.
        const sparkle = valueNoise(nx * 110 + 9, ny * 110 + 9, BIG, 21);
        if (sparkle > 0.86) flesh = mixRGB(flesh, [255, 170, 175], (sparkle - 0.86) * 4);
        // Blend into the white rind.
        col = mixRGB(flesh, RIND_IN, smoothstep(0.83, 0.885, dd));
      }

      const i = (y * size + x) * 4;
      data[i] = col[0];
      data[i + 1] = col[1];
      data[i + 2] = col[2];
      data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/* ------------------------------------------------------------------ */
/* Geometry                                                             */
/* ------------------------------------------------------------------ */

/** Hemisphere shell whose V coordinate is global (0..1 pole to pole). */
function createShell(half: "top" | "bottom") {
  const geo = new THREE.SphereGeometry(
    RADIUS,
    96,
    40,
    0,
    Math.PI * 2,
    half === "top" ? 0 : Math.PI / 2,
    Math.PI / 2,
  );
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const theta = Math.acos(Math.min(Math.max(pos.getY(i) / RADIUS, -1), 1));
    uv.setY(i, 1 - theta / Math.PI);
  }
  uv.needsUpdate = true;
  return geo;
}

/** Teardrop seed: a flattened sphere that tapers toward +X. */
function createSeedGeometry() {
  const geo = new THREE.SphereGeometry(1, 14, 10);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    pos.setZ(i, pos.getZ(i) * (1 - 0.45 * Math.max(0, x)));
  }
  geo.computeVertexNormals();
  return geo;
}

/** Seed layout on the cut face (local XZ plane), shared by both halves so they mirror. */
function createSeedMatrices() {
  const rand = mulberry32(7);
  const rings = [
    { r: 0.3, n: 7 },
    { r: 0.48, n: 13 },
    { r: 0.64, n: 17 },
  ];
  const matrices: THREE.Matrix4[] = [];
  const p = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const e = new THREE.Euler();
  for (const ring of rings) {
    const offset = rand() * Math.PI * 2;
    for (let i = 0; i < ring.n; i++) {
      const a = offset + (i / ring.n) * Math.PI * 2 + (rand() - 0.5) * 0.25;
      const rr = (ring.r + (rand() - 0.5) * 0.06) * RADIUS;
      p.set(Math.cos(a) * rr, 0, Math.sin(a) * rr);
      // Long axis points outward from the centre, like a real melon.
      e.set(0, -a + (rand() - 0.5) * 0.4, 0);
      q.setFromEuler(e);
      const k = 0.85 + rand() * 0.3;
      s.set(0.05 * k, 0.013, 0.03 * k);
      matrices.push(new THREE.Matrix4().compose(p, q, s));
    }
  }
  return matrices;
}

function createAssets() {
  const textureWidth = window.innerWidth < 640 ? 768 : 1024;
  const { map, bumpMap } = createRindTextures(textureWidth);
  const fleshMap = createFleshTexture(512);

  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.96, 0),
    new THREE.Vector3(0.01, 1.04, 0),
    new THREE.Vector3(0.05, 1.1, 0.02),
    new THREE.Vector3(0.12, 1.13, 0.05),
  ]);

  const assets = {
    topShell: createShell("top"),
    bottomShell: createShell("bottom"),
    // A hair smaller than the shell so its edge never pokes through the seam.
    cap: new THREE.CircleGeometry(RADIUS * 0.992, 96),
    seedGeo: createSeedGeometry(),
    stem: new THREE.TubeGeometry(stemCurve, 24, 0.026, 10, false),
    stemBase: new THREE.CylinderGeometry(0.03, 0.05, 0.05, 16),
    seedMatrices: createSeedMatrices(),
    rindMat: new THREE.MeshStandardMaterial({
      map,
      bumpMap,
      bumpScale: 0.6,
      roughness: 0.5,
      metalness: 0,
      envMapIntensity: 0.75,
    }),
    fleshMat: new THREE.MeshPhysicalMaterial({
      map: fleshMap,
      roughness: 0.55,
      clearcoat: 0.2,
      clearcoatRoughness: 0.45,
      envMapIntensity: 0.55,
    }),
    seedMat: new THREE.MeshStandardMaterial({ color: "#1a120d", roughness: 0.25 }),
    stemMat: new THREE.MeshStandardMaterial({ color: "#6b6a35", roughness: 0.85 }),
  };

  const dispose = () => {
    for (const value of Object.values(assets)) {
      if (value instanceof THREE.BufferGeometry || value instanceof THREE.Material) value.dispose();
    }
    map.dispose();
    bumpMap.dispose();
    fleshMap.dispose();
  };

  return { ...assets, dispose };
}

/* ------------------------------------------------------------------ */
/* Component                                                            */
/* ------------------------------------------------------------------ */

export interface WatermelonProps {
  sliced: boolean;
  reducedMotion?: boolean;
  /** Called once the slice animation settles; `open` is the settled state. */
  onRest?: (open: boolean) => void;
}

export default function Watermelon({ sliced, reducedMotion = false, onRest }: WatermelonProps) {
  const invalidate = useThree((s) => s.invalidate);
  const rootRef = useRef<THREE.Group>(null);
  const leftRef = useRef<THREE.Group>(null);
  const rightRef = useRef<THREE.Group>(null);
  const innerLeftRef = useRef<THREE.Group>(null);
  const innerRightRef = useRef<THREE.Group>(null);
  const seedsLeftRef = useRef<THREE.InstancedMesh>(null);
  const seedsRightRef = useRef<THREE.InstancedMesh>(null);
  const spring = useRef({ x: 0, v: 0, rested: 0 });
  const onRestRef = useRef(onRest);

  const assets = useMemo(() => createAssets(), []);

  useEffect(() => {
    onRestRef.current = onRest;
  }, [onRest]);

  useEffect(() => () => assets.dispose(), [assets]);

  useLayoutEffect(() => {
    for (const mesh of [seedsLeftRef.current, seedsRightRef.current]) {
      if (!mesh) continue;
      assets.seedMatrices.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
    invalidate();
  }, [assets, invalidate]);

  // Kick the render loop when the target changes (frameloop may be "demand").
  useEffect(() => {
    invalidate();
  }, [sliced, invalidate]);

  useFrame((state, delta) => {
    const s = spring.current;
    const target = sliced ? 1 : 0;

    if (reducedMotion) {
      s.x = target;
      s.v = 0;
    } else {
      const steps = 4;
      const h = Math.min(delta, 1 / 30) / steps;
      for (let i = 0; i < steps; i++) {
        const accel = -SPRING_K * (s.x - target) - SPRING_C * s.v;
        s.v += accel * h;
        s.x += s.v * h;
      }
    }

    const settled = Math.abs(s.x - target) < 1e-3 && Math.abs(s.v) < 1e-3;
    if (settled) {
      s.x = target;
      s.v = 0;
    }

    const x = s.x;
    const left = leftRef.current;
    const right = rightRef.current;
    const root = rootRef.current;
    if (left && right && root) {
      left.position.set(-OPEN_OFFSET * x, OPEN_LIFT * x, 0);
      left.rotation.set(0, -OPEN_ANGLE * x, 0);
      right.position.set(OPEN_OFFSET * x, OPEN_LIFT * x, 0);
      right.rotation.set(0, OPEN_ANGLE * x, 0);
      root.scale.setScalar(1 - OPEN_SHRINK * clamp01(x));
    }
    // Cut faces exist only while open; when closed they would z-fight with
    // the shell along the seam.
    const showInside = x > 1e-3;
    if (innerLeftRef.current) innerLeftRef.current.visible = showInside;
    if (innerRightRef.current) innerRightRef.current.visible = showInside;

    if (!settled) {
      state.invalidate();
    } else if (s.rested !== target) {
      s.rested = target;
      onRestRef.current?.(target === 1);
    }
  });

  const seedCount = assets.seedMatrices.length;

  return (
    <group ref={rootRef}>
      {/* Stem half (world -X) */}
      <group ref={leftRef}>
        <group rotation={LOCAL_ROTATION} scale={LOCAL_SCALE}>
          <mesh geometry={assets.topShell} material={assets.rindMat} />
          <group ref={innerLeftRef} visible={false}>
            <mesh geometry={assets.cap} material={assets.fleshMat} rotation={[Math.PI / 2, 0, 0]} />
            <instancedMesh
              ref={seedsLeftRef}
              args={[assets.seedGeo, assets.seedMat, seedCount]}
            />
          </group>
          <mesh geometry={assets.stemBase} material={assets.stemMat} position={[0, 0.985, 0]} />
          <mesh geometry={assets.stem} material={assets.stemMat} />
        </group>
      </group>

      {/* Blossom half (world +X) */}
      <group ref={rightRef}>
        <group rotation={LOCAL_ROTATION} scale={LOCAL_SCALE}>
          <mesh geometry={assets.bottomShell} material={assets.rindMat} />
          <group ref={innerRightRef} visible={false}>
            <mesh geometry={assets.cap} material={assets.fleshMat} rotation={[-Math.PI / 2, 0, 0]} />
            <instancedMesh
              ref={seedsRightRef}
              args={[assets.seedGeo, assets.seedMat, seedCount]}
            />
          </group>
        </group>
      </group>
    </group>
  );
}
