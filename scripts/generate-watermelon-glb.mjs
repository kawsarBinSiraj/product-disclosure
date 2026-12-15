#!/usr/bin/env node
/**
 * Builds public/models/watermelon.glb: a realistic, sliceable watermelon.
 *
 *   node scripts/generate-watermelon-glb.mjs
 *
 * Everything is generated here (no source assets, no licences to track):
 * an organic, slightly lumpy shell; hi-res rind maps (jagged stripes, fine
 * netting, lenticels, field spot, stem ring, blossom scar); a crystalline
 * cut face (granular flesh cells, pale rind band, locule streaks, seed
 * pockets); glossy mature seeds plus a few pale immature ones; a tapered,
 * drying stem. PBR via glTF core + KHR_materials_sheen (natural bloom on the
 * rind) + KHR_materials_clearcoat (juicy, wet flesh).
 *
 * Node layout (the viewer relies on these names to slice it open):
 *
 *   Watermelon
 *   ├─ Half_Stem      world -X, cut face at x = 0 facing +X
 *   │  ├─ Shell_Stem
 *   │  ├─ Stem
 *   │  └─ Inside_Stem  (cut face + seeds; hidden while closed)
 *   └─ Half_Blossom   world +X, cut face facing -X
 *      ├─ Shell_Blossom
 *      └─ Inside_Blossom
 *
 * Size: long axis on X spanning about -1..1, semi-axes about (1, 0.9, 0.9),
 * the same envelope as the procedural model so hotspots still sit on it.
 */

import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import * as THREE from "three";

const OUT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../public/models/watermelon.glb",
);

const RIND_W = 2048;
const RIND_H = 1024;
const FLESH_SIZE = 1024;

/* ------------------------------------------------------------------ */
/* Math, noise                                                          */
/* ------------------------------------------------------------------ */

const TAU = Math.PI * 2;
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;
const mixRGB = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const scaleRGB = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

function hash3(x, y, z, seed) {
  let h =
    Math.imul(x, 374761393) ^
    Math.imul(y, 668265263) ^
    Math.imul(z, 1103515245) ^
    Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}
const hash2 = (x, y, seed) => hash3(x, y, 0, seed);

const fade = (t) => t * t * (3 - 2 * t);

/** 2D value noise, wrapping on x with period `px` (pass 0 for no wrap). */
function noise2(x, y, px, seed) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = fade(x - x0);
  const fy = fade(y - y0);
  const wrap = (i) => (px ? ((i % px) + px) % px : i);
  const xa = wrap(x0);
  const xb = wrap(x0 + 1);
  const a = hash2(xa, y0, seed);
  const b = hash2(xb, y0, seed);
  const c = hash2(xa, y0 + 1, seed);
  const d = hash2(xb, y0 + 1, seed);
  return mix(mix(a, b, fx), mix(c, d, fx), fy);
}

/** Fractal noise over (u, v) in [0,1]; `fu` must be an integer so U tiles. */
function fbm2(u, v, fu, fv, octaves, seed) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += amp * noise2(u * fu, v * fv, fu, seed + o * 17);
    norm += amp;
    amp *= 0.5;
    fu *= 2;
    fv *= 2;
  }
  return sum / norm;
}

function noise3(x, y, z, seed) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const z0 = Math.floor(z);
  const fx = fade(x - x0);
  const fy = fade(y - y0);
  const fz = fade(z - z0);
  const h = (i, j, k) => hash3(x0 + i, y0 + j, z0 + k, seed);
  const x00 = mix(h(0, 0, 0), h(1, 0, 0), fx);
  const x10 = mix(h(0, 1, 0), h(1, 1, 0), fx);
  const x01 = mix(h(0, 0, 1), h(1, 0, 1), fx);
  const x11 = mix(h(0, 1, 1), h(1, 1, 1), fx);
  return mix(mix(x00, x10, fy), mix(x01, x11, fy), fz);
}

function mulberry32(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const srgbToLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

/* ------------------------------------------------------------------ */
/* Image encoding (JPEG via sharp, which ships with Next.js)            */
/* ------------------------------------------------------------------ */

/** RGB bytes -> JPEG. Normal maps keep full chroma so their vectors don't smear. */
function encodeJPEG(width, height, rgb, { quality, fullChroma = false }) {
  return sharp(Buffer.from(rgb.buffer, rgb.byteOffset, rgb.byteLength), {
    raw: { width, height, channels: 3 },
  })
    .jpeg({ quality, mozjpeg: true, chromaSubsampling: fullChroma ? "4:4:4" : "4:2:0" })
    .toBuffer();
}

/** Tangent-space normal map (glTF convention: +X along +u, +Y toward -v). */
function normalMapFromHeight(width, height, h, { strength, wrapX, metricX }) {
  const out = new Uint8Array(width * height * 3);
  const at = (x, y) => {
    if (wrapX) x = (x + width) % width;
    else x = Math.min(width - 1, Math.max(0, x));
    y = Math.min(height - 1, Math.max(0, y));
    return h[y * width + x];
  };
  for (let y = 0; y < height; y++) {
    const kx = metricX ? metricX(y) : 1;
    for (let x = 0; x < width; x++) {
      const dx = ((at(x + 1, y) - at(x - 1, y)) / 2) * kx;
      const dy = (at(x, y + 1) - at(x, y - 1)) / 2;
      let nx = -dx * strength;
      let ny = dy * strength;
      let nz = 1;
      const l = Math.hypot(nx, ny, nz);
      nx /= l;
      ny /= l;
      nz /= l;
      const i = (y * width + x) * 3;
      out[i] = Math.round((nx * 0.5 + 0.5) * 255);
      out[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      out[i + 2] = Math.round((nz * 0.5 + 0.5) * 255);
    }
  }
  return out;
}

const put = (buf, i, c) => {
  buf[i] = Math.max(0, Math.min(255, Math.round(c[0])));
  buf[i + 1] = Math.max(0, Math.min(255, Math.round(c[1])));
  buf[i + 2] = Math.max(0, Math.min(255, Math.round(c[2])));
};

/* ------------------------------------------------------------------ */
/* Shape                                                                */
/* ------------------------------------------------------------------ */

const AXES = [1, 0.9, 0.9];
/**
 * Where the melon rested on the soil. Placed on the lower front (y -0.5, z +0.87)
 * so the default camera shows it straight away.
 */
const FIELD_SPOT_PHI = TAU / 3;
const FIELD_SPOT_U = FIELD_SPOT_PHI / TAU;

/** Angular distance on the rind (in u) between u and the field spot, wrapped. */
function fieldSpotWeight(u, v) {
  let du = Math.abs(u - FIELD_SPOT_U);
  du = Math.min(du, 1 - du);
  const dv = v - 0.5;
  return Math.exp(-((du * du) / 0.006 + (dv * dv) / 0.03));
}

/**
 * Surface point for polar angle t (0 = stem pole at -X, PI = blossom pole at +X)
 * and azimuth phi around X.
 */
function surface(t, phi) {
  const st = Math.sin(t);
  const d = [-Math.cos(t), st * Math.cos(phi), st * Math.sin(phi)];
  // Gentle organic lumps, smooth across every seam (3D noise on the direction).
  const lumps =
    (noise3(d[0] * 1.5 + 4, d[1] * 1.5 + 4, d[2] * 1.5 + 4, 3) - 0.5) * 0.036 +
    (noise3(d[0] * 3.6 + 9, d[1] * 3.6 + 9, d[2] * 3.6 + 9, 5) - 0.5) * 0.012;
  // Slightly flattened where it lay on the ground.
  const flat = fieldSpotWeight(phi / TAU, t / Math.PI) * 0.03;
  const r = 1 + lumps - flat;
  // Blossom end a touch fuller than the stem end.
  const fat = 1 + 0.02 * d[0];
  return [d[0] * r * AXES[0], d[1] * r * AXES[1] * fat, d[2] * r * AXES[2] * fat];
}

function surfaceNormal(t, phi) {
  const e = 1e-3;
  const tc = Math.min(Math.max(t, 2e-3), Math.PI - 2e-3);
  const a = surface(tc + e, phi);
  const b = surface(tc - e, phi);
  const c = surface(tc, phi + e);
  const d = surface(tc, phi - e);
  const dt = [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dp = [c[0] - d[0], c[1] - d[1], c[2] - d[2]];
  // dphi x dt points outward.
  let n = [dp[1] * dt[2] - dp[2] * dt[1], dp[2] * dt[0] - dp[0] * dt[2], dp[0] * dt[1] - dp[1] * dt[0]];
  const l = Math.hypot(...n) || 1;
  n = n.map((x) => x / l);
  if (t < 2e-3) return [-1, 0, 0];
  if (t > Math.PI - 2e-3) return [1, 0, 0];
  return n;
}

/* ------------------------------------------------------------------ */
/* Geometry                                                             */
/* ------------------------------------------------------------------ */

const SHELL_COLS = 192;
const SHELL_ROWS = 64; // per half

function buildShell(half) {
  const t0 = half === "stem" ? 0 : Math.PI / 2;
  const rows = SHELL_ROWS;
  const cols = SHELL_COLS;
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  for (let i = 0; i <= rows; i++) {
    const t = t0 + (i / rows) * (Math.PI / 2);
    for (let j = 0; j <= cols; j++) {
      const phi = (j / cols) * TAU;
      positions.push(...surface(t, phi));
      normals.push(...surfaceNormal(t, phi));
      uvs.push(j / cols, t / Math.PI);
    }
  }
  const w = cols + 1;
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const a = i * w + j;
      const b = (i + 1) * w + j;
      const c = i * w + j + 1;
      const d = (i + 1) * w + j + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  return { positions, normals, uvs, indices };
}

const DISC_RINGS = 24;
const DISC_COLS = 96;

/** Cut face at x = 0. `side` +1 faces +X (stem half), -1 faces -X (blossom half). */
function buildCutFace(side) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  const cols = DISC_COLS;
  for (let k = 0; k <= DISC_RINGS; k++) {
    const rho = k / DISC_RINGS;
    for (let j = 0; j <= cols; j++) {
      const phi = (j / cols) * TAU;
      const edge = surface(Math.PI / 2, phi);
      // Tiny undulation so highlights break up like a real knife cut.
      const wob = (noise2(rho * 6 * Math.cos(phi) + 20, rho * 6 * Math.sin(phi) + 20, 0, 77) - 0.5) * 0.004;
      positions.push(-side * Math.abs(wob) * smoothstep(0.98, 0.6, rho), edge[1] * rho * 0.997, edge[2] * rho * 0.997);
      normals.push(side, 0, 0);
      uvs.push(0.5 + 0.5 * rho * Math.cos(phi), 0.5 + 0.5 * rho * Math.sin(phi));
    }
  }
  const w = cols + 1;
  for (let k = 0; k < DISC_RINGS; k++) {
    for (let j = 0; j < cols; j++) {
      const a = k * w + j;
      const b = (k + 1) * w + j;
      const c = k * w + j + 1;
      const d = (k + 1) * w + j + 1;
      if (side > 0) indices.push(a, b, c, b, d, c);
      else indices.push(a, c, b, b, c, d);
    }
  }
  return { positions, normals, uvs, indices };
}

/**
 * Seed layout on the cut face, in normalised disc coords (rho 0..1, angle).
 * Seeds cluster in rows either side of the three placental lines, like a real
 * cross-cut melon; a few pale immature seeds sit closer to the core.
 */
const LOCULE_ANGLES = [0, 1, 2].map((k) => Math.PI / 2 + 0.35 + (k * TAU) / 3);

function layoutSeeds() {
  const rand = mulberry32(42);
  const seeds = [];
  const fits = (x, y, minD) => seeds.every((s) => Math.hypot(s.x - x, s.y - y) > minD);
  for (const base of LOCULE_ANGLES) {
    // Mature seeds scattered through each locule, densest near the placental line.
    let placed = 0;
    for (let attempt = 0; attempt < 600 && placed < 11; attempt++) {
      const rho = 0.36 + rand() * 0.38;
      const spread = (rand() + rand() + rand() - 1.5) / 1.5; // roughly normal, -1..1
      const a = base + spread * 0.75;
      const x = rho * Math.cos(a);
      const y = rho * Math.sin(a);
      if (!fits(x, y, 0.105)) continue;
      // Point outward, with a natural scatter.
      seeds.push({ x, y, rho, angle: a + (rand() - 0.5) * 0.9, size: 0.82 + rand() * 0.32, white: false });
      placed++;
    }
    // Immature seeds: small, pale, nearer the heart.
    placed = 0;
    for (let attempt = 0; attempt < 120 && placed < 3; attempt++) {
      const rho = 0.22 + rand() * 0.18;
      const a = base + (rand() - 0.5) * 0.7;
      const x = rho * Math.cos(a);
      const y = rho * Math.sin(a);
      if (!fits(x, y, 0.07)) continue;
      seeds.push({ x, y, rho, angle: a + (rand() - 0.5) * 0.8, size: 0.55 + rand() * 0.15, white: true });
      placed++;
    }
  }
  return seeds;
}

const SEED_L = 0.048; // half-length (radial)
const SEED_W = 0.029; // half-width (tangential)
const SEED_T = 0.012; // half-thickness (along the cut normal)

/** All seeds of one half merged into one primitive per colour. */
function buildSeeds(seeds, side, white) {
  const proto = new THREE.SphereGeometry(1, 14, 9);
  const pp = proto.attributes.position;
  const pn = proto.attributes.normal;
  const pi = proto.index.array;
  const positions = [];
  const normals = [];
  const indices = [];
  for (const s of seeds.filter((s) => s.white === white)) {
    const phi = Math.atan2(s.y, s.x);
    const edge = surface(Math.PI / 2, phi);
    const R = Math.hypot(edge[1], edge[2]);
    const cy = s.x * R * 0.997;
    const cz = s.y * R * 0.997;
    const L = SEED_L * s.size;
    const W = SEED_W * s.size;
    const T = SEED_T * s.size * (white ? 0.7 : 1);
    // Local frame: long axis radial-ish, width tangential, thickness along X.
    const ca = Math.cos(s.angle);
    const sa = Math.sin(s.angle);
    const base = positions.length / 3;
    for (let i = 0; i < pp.count; i++) {
      const lx = pp.getX(i);
      const ly = pp.getY(i);
      const lz = pp.getZ(i);
      // Teardrop: taper toward the outer (+long) end.
      const taper = 1 - 0.5 * Math.max(0, lx) ** 1.3;
      const along = lx * L;
      const across = lz * W * taper;
      const thick = ly * T * taper;
      // Half-buried in the flesh, standing proud of the cut by ~60%.
      const x = side * (thick + T * 0.25);
      positions.push(x, cy + along * ca - across * sa, cz + along * sa + across * ca);
      const nAlong = pn.getX(i) / L;
      const nAcross = pn.getZ(i) / (W * taper);
      const nThick = pn.getY(i) / (T * taper);
      let n = [side * nThick, nAlong * ca - nAcross * sa, nAlong * sa + nAcross * ca];
      const l = Math.hypot(...n) || 1;
      n = n.map((v) => v / l);
      normals.push(...n);
    }
    for (let i = 0; i < pi.length; i += 3) {
      // The (along, thickness, across) -> (y/z, x, y/z) frame is a reflection when
      // side = +1, so flip winding there to keep faces pointing outward.
      if (side > 0) indices.push(base + pi[i], base + pi[i + 2], base + pi[i + 1]);
      else indices.push(base + pi[i], base + pi[i + 1], base + pi[i + 2]);
    }
  }
  return { positions, normals, indices };
}

function buildStem() {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.965, 0, 0),
    new THREE.Vector3(-1.035, 0.008, 0.004),
    new THREE.Vector3(-1.095, 0.045, 0.022),
    new THREE.Vector3(-1.13, 0.105, 0.05),
    new THREE.Vector3(-1.135, 0.16, 0.085),
  ]);
  const tubular = 48;
  const radial = 14;
  const tube = new THREE.TubeGeometry(curve, tubular, 0.03, radial, false);
  const pos = tube.attributes.position;
  const nor = tube.attributes.normal;
  const colors = [];
  const GREEN = [0.33, 0.4, 0.16];
  const TAN = [0.55, 0.47, 0.3];
  const DRY = [0.42, 0.33, 0.2];
  const center = new THREE.Vector3();
  const p = new THREE.Vector3();
  for (let i = 0; i <= tubular; i++) {
    const s = i / tubular;
    curve.getPointAt(s, center);
    // Taper, plus slight ridges like a real pedicel.
    for (let j = 0; j <= radial; j++) {
      const idx = i * (radial + 1) + j;
      p.fromBufferAttribute(pos, idx);
      const ridge = 1 + 0.08 * Math.cos((j / radial) * TAU * 5);
      const k = (1 - 0.38 * s) * ridge;
      p.sub(center).multiplyScalar(k).add(center);
      pos.setXYZ(idx, p.x, p.y, p.z);
      const g = noise2(s * 12, (j / radial) * 6, 0, 91);
      let col = mixRGB(GREEN, TAN, smoothstep(0.35, 0.95, s + (g - 0.5) * 0.3));
      if (s > 0.94) col = mixRGB(col, DRY, 0.8);
      colors.push(...col.map((c) => srgbToLinear(c)));
    }
  }
  const positions = Array.from(pos.array);
  const normals = Array.from(nor.array);
  const indices = Array.from(tube.index.array);

  // Rounded dry tip so the tube isn't open.
  const tipC = curve.getPointAt(1);
  const tipR = 0.03 * (1 - 0.38);
  const cap = new THREE.SphereGeometry(tipR * 1.02, 12, 8);
  const base = positions.length / 3;
  for (let i = 0; i < cap.attributes.position.count; i++) {
    positions.push(
      cap.attributes.position.getX(i) + tipC.x,
      cap.attributes.position.getY(i) * 0.7 + tipC.y,
      cap.attributes.position.getZ(i) + tipC.z,
    );
    normals.push(cap.attributes.normal.getX(i), cap.attributes.normal.getY(i), cap.attributes.normal.getZ(i));
    colors.push(...DRY.map((c) => srgbToLinear(c * 0.85)));
  }
  for (const i of cap.index.array) indices.push(base + i);

  // Flared base where the stem joins the rind.
  const collar = new THREE.CylinderGeometry(0.034, 0.06, 0.05, 20, 1, true);
  collar.rotateZ(Math.PI / 2); // axis along X (top toward -X)
  collar.translate(-0.99, 0, 0);
  const cb = positions.length / 3;
  for (let i = 0; i < collar.attributes.position.count; i++) {
    positions.push(
      collar.attributes.position.getX(i),
      collar.attributes.position.getY(i),
      collar.attributes.position.getZ(i),
    );
    normals.push(collar.attributes.normal.getX(i), collar.attributes.normal.getY(i), collar.attributes.normal.getZ(i));
    colors.push(...[0.36, 0.38, 0.18].map((c) => srgbToLinear(c)));
  }
  for (const i of collar.index.array) indices.push(cb + i);

  return { positions, normals, indices, colors };
}

/* ------------------------------------------------------------------ */
/* Rind textures (equirectangular: row 0 = stem pole)                   */
/* ------------------------------------------------------------------ */

function buildRindTextures() {
  const W = RIND_W;
  const H = RIND_H;
  const color = new Uint8Array(W * H * 3);
  const orm = new Uint8Array(W * H * 3);
  const height = new Float32Array(W * H);

  const LIGHT = [150, 182, 96];
  const PALE = [184, 204, 124];
  const NET = [74, 118, 52];
  const DARK = [22, 58, 28];
  const DARK_2 = [44, 88, 40];
  const FIELD = [226, 204, 124];
  const FIELD_2 = [204, 178, 98];
  const STEM_RING = [96, 92, 52];
  const BLOSSOM = [122, 104, 64];
  const LENTICEL = [196, 214, 150];
  const STRIPES = 16;

  for (let y = 0; y < H; y++) {
    const v = (y + 0.5) / H;
    for (let x = 0; x < W; x++) {
      const u = (x + 0.5) / W;

      // Stripes: broad warp, feathered (along-the-stripe) jag, varying width.
      const warp = fbm2(u, v, 4, 3, 3, 11) - 0.5;
      const feather = fbm2(u, v, 96, 14, 3, 23) - 0.5;
      const jag = fbm2(u, v, 40, 30, 2, 29) - 0.5;
      const widthN = fbm2(u, v, 7, 5, 2, 37);
      const phase = u * STRIPES + warp * 1.5 + jag * 0.3 + Math.sin(v * 9 + u * TAU * 3) * 0.04;
      const s = Math.cos(phase * TAU) + feather * 0.9;
      const th = 0.42 - widthN * 0.8;
      const dark = smoothstep(th - 0.08, th + 0.08, s);

      const mott = fbm2(u, v, 24, 18, 4, 51);
      // Fine netting in the light ground colour (ridged noise lines).
      const nn = fbm2(u, v, 64, 40, 3, 61);
      const net = smoothstep(0.9, 0.975, 1 - Math.abs(nn * 2 - 1));
      // Pale lenticels (tiny dots).
      const lent = smoothstep(0.88, 0.95, noise2(u * 700, v * 350, 700, 71));

      let col = mixRGB(LIGHT, PALE, mott * 0.9);
      col = mixRGB(col, NET, net * 0.3 * (1 - dark));
      const darkCol = mixRGB(DARK, DARK_2, smoothstep(0.3, 0.8, mott));
      col = mixRGB(col, darkCol, dark);
      col = mixRGB(col, LENTICEL, lent * 0.35);

      const grain = 0.94 + 0.12 * noise2(u * 512, v * 256, 512, 81);
      col = scaleRGB(col, grain);

      // Natural bloom: a faint dusty haze, stronger on the dark stripes.
      const bloom = fbm2(u, v, 10, 8, 3, 101);
      col = mixRGB(col, [170, 186, 160], smoothstep(0.45, 0.8, bloom) * 0.12 * (0.4 + dark));

      // Field spot where it rested on the soil.
      const spotW = fieldSpotWeight(u, v);
      const spot = smoothstep(0.3, 0.75, spotW + (mott - 0.5) * 0.45 + feather * 0.2);
      col = mixRGB(col, mixRGB(FIELD, FIELD_2, mott), spot * 0.92);

      // Stem ring and blossom scar.
      const stemR = 1 - smoothstep(0.01, 0.04, v + jag * 0.012);
      const blos = smoothstep(0.972, 0.99, v + jag * 0.01);
      col = mixRGB(col, STEM_RING, stemR);
      col = mixRGB(col, BLOSSOM, blos);

      const i = y * W + x;
      put(color, i * 3, col);

      // Height: fine pores + gentle stripe swell + netting ridges + field-spot roughness.
      height[i] =
        (grain - 1) * 0.9 +
        dark * 0.06 +
        net * 0.06 +
        (mott - 0.5) * 0.35 +
        lent * 0.08 +
        spot * (noise2(u * 300, v * 150, 300, 131) - 0.5) * 0.5 +
        blos * (noise2(u * 200, v * 400, 200, 141) - 0.5) * 0.8;

      const rough = clamp01(0.52 - dark * 0.06 + (mott - 0.5) * 0.12 + spot * 0.3 + (stemR + blos) * 0.35);
      const ao = 1 - 0.25 * stemR - 0.15 * blos;
      put(orm, i * 3, [ao * 255, rough * 255, 0]);
    }
  }

  const normal = normalMapFromHeight(W, H, height, {
    strength: 2.2,
    wrapX: true,
    // Columns bunch up toward the poles; scale the u-gradient by true spacing.
    metricX: (y) => {
      const st = Math.sin(((y + 0.5) / H) * Math.PI);
      return Math.min(4, 0.5 / Math.max(st, 0.125));
    },
  });

  return Promise.all([
    encodeJPEG(W, H, color, { quality: 86 }),
    encodeJPEG(W, H, normal, { quality: 90, fullChroma: true }),
    encodeJPEG(W, H, orm, { quality: 82, fullChroma: true }),
  ]).then(([color, normal, orm]) => ({ color, normal, orm }));
}

/* ------------------------------------------------------------------ */
/* Flesh texture (cut face, radial)                                     */
/* ------------------------------------------------------------------ */

/** Anisotropic cellular noise: cells stretched along the radius. */
function cellular(nx, ny, cellsAcross, seed) {
  const g = cellsAcross / 2;
  const px = (nx + 1) * g;
  const py = (ny + 1) * g;
  const r = Math.hypot(nx, ny) || 1e-6;
  const rx = nx / r;
  const ry = ny / r;
  const ix = Math.floor(px);
  const iy = Math.floor(py);
  let d1 = Infinity;
  let d2 = Infinity;
  let id = 0;
  for (let oy = -2; oy <= 2; oy++) {
    for (let ox = -2; ox <= 2; ox++) {
      const cx = ix + ox;
      const cy = iy + oy;
      const fx = cx + hash2(cx, cy, seed);
      const fy = cy + hash2(cx, cy, seed + 1);
      const dx = fx - px;
      const dy = fy - py;
      // Radial component counts less, so cells elongate outward.
      const along = dx * rx + dy * ry;
      const across = -dx * ry + dy * rx;
      const d = Math.hypot(along * 0.62, across);
      if (d < d1) {
        d2 = d1;
        d1 = d;
        id = hash2(cx, cy, seed + 2);
      } else if (d < d2) d2 = d;
    }
  }
  return { d1, d2, id };
}

function buildFleshTextures(seeds) {
  const S = FLESH_SIZE;
  const color = new Uint8Array(S * S * 3);
  const orm = new Uint8Array(S * S * 3);
  const height = new Float32Array(S * S);

  const SKIN = [26, 66, 32];
  const SKIN_2 = [52, 98, 46];
  const RIND_OUT = [178, 208, 136];
  const RIND_IN = [238, 242, 218];
  const BLUSH = [246, 176, 166];
  const HEART = [214, 24, 46];
  const OUTER = [232, 58, 70];

  for (let y = 0; y < S; y++) {
    const ny = ((y + 0.5) / S) * 2 - 1;
    for (let x = 0; x < S; x++) {
      const nx = ((x + 0.5) / S) * 2 - 1;
      const rho = Math.hypot(nx, ny);
      const a = Math.atan2(ny, nx);
      const au = a / TAU + 0.5;
      const i = y * S + x;
      if (rho > 1.02) {
        put(color, i * 3, SKIN);
        put(orm, i * 3, [255, 128, 0]);
        height[i] = 0;
        continue;
      }
      const wob = (noise2(au * 48, 3, 48, 13) - 0.5) * 0.014 + (noise2(au * 160, 7, 160, 17) - 0.5) * 0.006;
      const d = rho + wob;
      const n = noise2(nx * 30 + 64, ny * 30 + 64, 0, 5);

      let col;
      let rough;
      let h = 0;

      if (d > 0.972) {
        // Thin dark skin.
        col = mixRGB(SKIN, SKIN_2, n);
        rough = 0.45;
        h = (n - 0.5) * 0.2;
      } else if (d > 0.89) {
        // Pale rind, fibrous along the circumference.
        const fib = noise2(au * 420, d * 30, 420, 19);
        col = mixRGB(RIND_IN, RIND_OUT, smoothstep(0.895, 0.972, d));
        col = scaleRGB(col, 0.95 + 0.08 * fib);
        rough = 0.42;
        h = (fib - 0.5) * 0.25;
      } else {
        // Crystalline flesh: granular cells, darker heart, paler toward the rind.
        const c = cellular(nx, ny, 92, 7);
        const edge = smoothstep(0.0, 0.22, c.d2 - c.d1);
        const fine = cellular(nx, ny, 210, 11);
        const fineEdge = smoothstep(0.0, 0.2, fine.d2 - fine.d1);

        let flesh = mixRGB(HEART, OUTER, smoothstep(0.05, 0.8, d));
        flesh = scaleRGB(flesh, 0.9 + 0.16 * c.id + 0.05 * (n - 0.5));
        // Cell walls catch light: slightly paler, pinker.
        flesh = mixRGB(flesh, [255, 142, 150], (1 - edge) * 0.22 + (1 - fineEdge) * 0.07);
        // Sugar-crystal glints inside some cells.
        if (c.id > 0.9) flesh = mixRGB(flesh, [255, 196, 200], (c.id - 0.9) * 2.2 * edge);

        // Three faint locule streaks from the heart.
        let streak = 0;
        for (const la of LOCULE_ANGLES) {
          let da = Math.abs(a - la);
          da = Math.min(da, TAU - da);
          const dist = da * Math.max(rho, 0.05);
          streak = Math.max(streak, Math.exp(-(dist * dist) / 0.00018) * smoothstep(0.72, 0.12, rho));
        }
        flesh = mixRGB(flesh, [250, 186, 186], streak * 0.38);

        // Seed pockets: a pale, slightly translucent halo around each seed.
        let pocket = 0;
        for (const s of seeds) {
          const dx = nx - s.x;
          const dy = ny - s.y;
          const ca = Math.cos(s.angle);
          const sa = Math.sin(s.angle);
          const along = (dx * ca + dy * sa) / (SEED_L * s.size * 1.35 / 0.9);
          const across = (-dx * sa + dy * ca) / (SEED_W * s.size * 1.5 / 0.9);
          const e = Math.hypot(along, across);
          pocket = Math.max(pocket, smoothstep(1.25, 0.85, e));
        }
        flesh = mixRGB(flesh, [244, 150, 150], pocket * 0.35);

        // Blend into the white rind through a soft blush.
        col = mixRGB(flesh, BLUSH, smoothstep(0.8, 0.87, d));
        col = mixRGB(col, RIND_IN, smoothstep(0.865, 0.895, d));

        rough = 0.14 + (1 - edge) * 0.3 + streak * 0.1 + smoothstep(0.82, 0.89, d) * 0.2;
        h = edge * 0.55 + fineEdge * 0.18 + (n - 0.5) * 0.15 - pocket * 0.2;
      }

      put(color, i * 3, col);
      put(orm, i * 3, [255, clamp01(rough) * 255, 0]);
      height[i] = h;
    }
  }

  const normal = normalMapFromHeight(S, S, height, { strength: 2.4, wrapX: false });
  return Promise.all([
    encodeJPEG(S, S, color, { quality: 88 }),
    encodeJPEG(S, S, normal, { quality: 90, fullChroma: true }),
    encodeJPEG(S, S, orm, { quality: 82, fullChroma: true }),
  ]).then(([color, normal, orm]) => ({ color, normal, orm }));
}

/* ------------------------------------------------------------------ */
/* GLB writer                                                           */
/* ------------------------------------------------------------------ */

class GLBBuilder {
  constructor() {
    this.chunks = [];
    this.byteLength = 0;
    this.json = {
      asset: { version: "2.0", generator: "generate-watermelon-glb.mjs" },
      extensionsUsed: ["KHR_materials_clearcoat", "KHR_materials_sheen"],
      scene: 0,
      scenes: [{ name: "Scene", nodes: [] }],
      nodes: [],
      meshes: [],
      materials: [],
      textures: [],
      images: [],
      samplers: [],
      accessors: [],
      bufferViews: [],
      buffers: [{ byteLength: 0 }],
    };
  }

  view(buf, target) {
    const pad = (4 - (this.byteLength % 4)) % 4;
    if (pad) {
      this.chunks.push(Buffer.alloc(pad));
      this.byteLength += pad;
    }
    const bv = { buffer: 0, byteOffset: this.byteLength, byteLength: buf.length };
    if (target) bv.target = target;
    this.chunks.push(buf);
    this.byteLength += buf.length;
    this.json.bufferViews.push(bv);
    return this.json.bufferViews.length - 1;
  }

  accessor(array, type, { componentType = 5126, minmax = false, target = 34962 } = {}) {
    const ctor = componentType === 5126 ? Float32Array : componentType === 5125 ? Uint32Array : Uint16Array;
    const typed = new ctor(array);
    const bv = this.view(Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength), target);
    const size = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[type];
    const acc = { bufferView: bv, componentType, count: typed.length / size, type };
    if (minmax) {
      const min = Array(size).fill(Infinity);
      const max = Array(size).fill(-Infinity);
      for (let i = 0; i < typed.length; i++) {
        const k = i % size;
        min[k] = Math.min(min[k], typed[i]);
        max[k] = Math.max(max[k], typed[i]);
      }
      acc.min = min;
      acc.max = max;
    }
    this.json.accessors.push(acc);
    return this.json.accessors.length - 1;
  }

  sampler(wrapS, wrapT) {
    this.json.samplers.push({ magFilter: 9729, minFilter: 9987, wrapS, wrapT });
    return this.json.samplers.length - 1;
  }

  texture(jpeg, sampler, name) {
    const bv = this.view(jpeg);
    this.json.images.push({ name, bufferView: bv, mimeType: "image/jpeg" });
    this.json.textures.push({ sampler, source: this.json.images.length - 1 });
    return this.json.textures.length - 1;
  }

  material(def) {
    this.json.materials.push(def);
    return this.json.materials.length - 1;
  }

  primitive({ positions, normals, uvs, colors, indices }, material) {
    const attributes = {
      POSITION: this.accessor(positions, "VEC3", { minmax: true }),
      NORMAL: this.accessor(normals, "VEC3"),
    };
    if (uvs) attributes.TEXCOORD_0 = this.accessor(uvs, "VEC2");
    if (colors) attributes.COLOR_0 = this.accessor(colors, "VEC3");
    const vertexCount = positions.length / 3;
    const componentType = vertexCount > 65535 ? 5125 : 5123;
    const idx = this.accessor(indices, "SCALAR", { componentType, target: 34963 });
    return { attributes, indices: idx, material };
  }

  mesh(name, primitives) {
    this.json.meshes.push({ name, primitives });
    return this.json.meshes.length - 1;
  }

  node(def) {
    this.json.nodes.push(def);
    return this.json.nodes.length - 1;
  }

  build(rootNode) {
    this.json.scenes[0].nodes.push(rootNode);
    for (const key of ["samplers", "images", "textures"]) if (!this.json[key].length) delete this.json[key];
    const binPad = (4 - (this.byteLength % 4)) % 4;
    const bin = Buffer.concat([...this.chunks, Buffer.alloc(binPad)]);
    this.json.buffers[0].byteLength = bin.length;
    let jsonBuf = Buffer.from(JSON.stringify(this.json), "utf8");
    const jsonPad = (4 - (jsonBuf.length % 4)) % 4;
    jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(jsonPad, 0x20)]);

    const header = Buffer.alloc(12);
    header.writeUInt32LE(0x46546c67, 0); // "glTF"
    header.writeUInt32LE(2, 4);
    header.writeUInt32LE(12 + 8 + jsonBuf.length + 8 + bin.length, 8);
    const jsonHeader = Buffer.alloc(8);
    jsonHeader.writeUInt32LE(jsonBuf.length, 0);
    jsonHeader.writeUInt32LE(0x4e4f534a, 4); // "JSON"
    const binHeader = Buffer.alloc(8);
    binHeader.writeUInt32LE(bin.length, 0);
    binHeader.writeUInt32LE(0x004e4942, 4); // "BIN\0"
    return Buffer.concat([header, jsonHeader, jsonBuf, binHeader, bin]);
  }
}

/* ------------------------------------------------------------------ */
/* Assemble                                                             */
/* ------------------------------------------------------------------ */

async function main() {
  const started = Date.now();
  const seeds = layoutSeeds();

  console.log("Rind textures…");
  const rind = await buildRindTextures();
  console.log("Flesh textures…");
  const flesh = await buildFleshTextures(seeds);

  const g = new GLBBuilder();
  const REPEAT = 10497;
  const CLAMP = 33071;
  const rindSampler = g.sampler(REPEAT, CLAMP);
  const fleshSampler = g.sampler(CLAMP, CLAMP);

  const rindColor = g.texture(rind.color, rindSampler, "rind_color");
  const rindNormal = g.texture(rind.normal, rindSampler, "rind_normal");
  const rindOrm = g.texture(rind.orm, rindSampler, "rind_orm");
  const fleshColor = g.texture(flesh.color, fleshSampler, "flesh_color");
  const fleshNormal = g.texture(flesh.normal, fleshSampler, "flesh_normal");
  const fleshOrm = g.texture(flesh.orm, fleshSampler, "flesh_orm");

  const rindMat = g.material({
    name: "Rind",
    pbrMetallicRoughness: {
      baseColorTexture: { index: rindColor },
      metallicRoughnessTexture: { index: rindOrm },
      metallicFactor: 0,
      roughnessFactor: 1,
    },
    normalTexture: { index: rindNormal, scale: 1 },
    occlusionTexture: { index: rindOrm, strength: 0.8 },
    extensions: {
      // Natural bloom (no wax): a soft, dusty sheen at grazing angles.
      KHR_materials_sheen: { sheenColorFactor: [0.1, 0.12, 0.1], sheenRoughnessFactor: 0.7 },
    },
  });

  const fleshMat = g.material({
    name: "Flesh",
    pbrMetallicRoughness: {
      baseColorTexture: { index: fleshColor },
      metallicRoughnessTexture: { index: fleshOrm },
      metallicFactor: 0,
      roughnessFactor: 1,
    },
    normalTexture: { index: fleshNormal, scale: 1 },
    extensions: {
      // Juice film over the crystalline cells.
      KHR_materials_clearcoat: {
        clearcoatFactor: 0.55,
        clearcoatRoughnessFactor: 0.1,
        clearcoatNormalTexture: { index: fleshNormal, scale: 0.7 },
      },
    },
  });

  const seedMat = g.material({
    name: "Seed",
    pbrMetallicRoughness: { baseColorFactor: [0.02, 0.013, 0.009, 1], metallicFactor: 0, roughnessFactor: 0.34 },
    extensions: { KHR_materials_clearcoat: { clearcoatFactor: 0.9, clearcoatRoughnessFactor: 0.12 } },
  });

  const seedWhiteMat = g.material({
    name: "SeedImmature",
    pbrMetallicRoughness: { baseColorFactor: [0.78, 0.7, 0.55, 1], metallicFactor: 0, roughnessFactor: 0.45 },
    extensions: { KHR_materials_clearcoat: { clearcoatFactor: 0.5, clearcoatRoughnessFactor: 0.2 } },
  });

  const stemMat = g.material({
    name: "Stem",
    pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 0.85 },
  });

  console.log("Geometry…");
  const shellStem = g.mesh("Shell_Stem", [g.primitive(buildShell("stem"), rindMat)]);
  const shellBlossom = g.mesh("Shell_Blossom", [g.primitive(buildShell("blossom"), rindMat)]);
  const stem = g.mesh("Stem", [g.primitive(buildStem(), stemMat)]);

  const inside = (side) => {
    const prims = [g.primitive(buildCutFace(side), fleshMat)];
    prims.push(g.primitive(buildSeeds(seeds, side, false), seedMat));
    prims.push(g.primitive(buildSeeds(seeds, side, true), seedWhiteMat));
    return prims;
  };
  const insideStem = g.mesh("Inside_Stem", inside(1));
  const insideBlossom = g.mesh("Inside_Blossom", inside(-1));

  const nShellStem = g.node({ name: "Shell_Stem", mesh: shellStem });
  const nStem = g.node({ name: "Stem", mesh: stem });
  const nInsideStem = g.node({ name: "Inside_Stem", mesh: insideStem });
  const nHalfStem = g.node({ name: "Half_Stem", children: [nShellStem, nStem, nInsideStem] });

  const nShellBlossom = g.node({ name: "Shell_Blossom", mesh: shellBlossom });
  const nInsideBlossom = g.node({ name: "Inside_Blossom", mesh: insideBlossom });
  const nHalfBlossom = g.node({ name: "Half_Blossom", children: [nShellBlossom, nInsideBlossom] });

  const root = g.node({ name: "Watermelon", children: [nHalfStem, nHalfBlossom] });

  const glb = g.build(root);
  mkdirSync(path.dirname(OUT), { recursive: true });
  writeFileSync(OUT, glb);
  const kb = (b) => `${Math.round(b.length / 1024)} KB`;
  console.log(
    `  rind: color ${kb(rind.color)}, normal ${kb(rind.normal)}, orm ${kb(rind.orm)}\n` +
      `  flesh: color ${kb(flesh.color)}, normal ${kb(flesh.normal)}, orm ${kb(flesh.orm)}`,
  );
  console.log(
    `Wrote ${path.relative(process.cwd(), OUT)} (${(glb.length / 1024 / 1024).toFixed(2)} MB) in ${((Date.now() - started) / 1000).toFixed(1)}s`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
