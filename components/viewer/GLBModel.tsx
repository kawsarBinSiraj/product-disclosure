"use client";

import { Center, useGLTF } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import {
  OPEN_ANGLE,
  OPEN_LIFT,
  OPEN_OFFSET,
  OPEN_SHRINK,
  SPRING_C,
  SPRING_K,
} from "./Watermelon";

export interface GLBModelProps {
  url: string;
  sliced: boolean;
  reducedMotion?: boolean;
  /** Called once the slice animation settles; `open` is the settled state. */
  onRest?: (open: boolean) => void;
  /** Reports whether the loaded file has halves the viewer can slice open. */
  onSliceable?: (sliceable: boolean) => void;
}

/**
 * Loads a GLB/GLTF model.
 *
 * Sliceable models (see scripts/generate-watermelon-glb.mjs) are authored at
 * viewer scale, centred, with two halves named `Half_Stem` (-X) and
 * `Half_Blossom` (+X), each holding an `Inside_*` node with its cut face.
 * Those halves spring apart exactly like the procedural watermelon.
 *
 * Any other model is scaled to fit and centred, and can't be sliced.
 */
export default function GLBModel({
  url,
  sliced,
  reducedMotion = false,
  onRest,
  onSliceable,
}: GLBModelProps) {
  const { scene } = useGLTF(url);
  const gl = useThree((s) => s.gl);

  const model = useMemo(() => {
    const object = scene.clone(true);
    const maxAniso = Math.min(8, gl.capabilities.getMaxAnisotropy());
    object.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        for (const key of ["map", "normalMap", "roughnessMap", "clearcoatNormalMap"] as const) {
          const tex = (m as Partial<Record<typeof key, THREE.Texture | null>>)[key];
          if (tex) tex.anisotropy = maxAniso;
        }
      }
    });

    if (findHalves(object)) return { object, sliceable: true, scale: 1 };

    const size = new THREE.Box3().setFromObject(object).getSize(new THREE.Vector3());
    const longest = Math.max(size.x, size.y, size.z) || 1;
    return { object, sliceable: false, scale: 2 / longest };
  }, [scene, gl]);

  const { sliceable } = model;
  useEffect(() => {
    onSliceable?.(sliceable);
  }, [sliceable, onSliceable]);

  if (!sliceable) {
    return (
      <Center>
        <primitive object={model.object} scale={model.scale} />
      </Center>
    );
  }

  return (
    <SliceRig
      object={model.object}
      sliced={sliced}
      reducedMotion={reducedMotion}
      onRest={onRest}
    />
  );
}

const HALF_NAMES = { left: "Half_Stem", right: "Half_Blossom" } as const;
const INSIDE_NAMES = ["Inside_Stem", "Inside_Blossom"];

function findHalves(root: THREE.Object3D) {
  const left = root.getObjectByName(HALF_NAMES.left);
  const right = root.getObjectByName(HALF_NAMES.right);
  if (!left || !right) return null;
  const insides = INSIDE_NAMES.map((n) => root.getObjectByName(n)).filter(
    (o): o is THREE.Object3D => !!o,
  );
  return { left, right, insides };
}

function SliceRig({
  object,
  sliced,
  reducedMotion,
  onRest,
}: {
  object: THREE.Object3D;
  sliced: boolean;
  reducedMotion: boolean;
  onRest?: (open: boolean) => void;
}) {
  const invalidate = useThree((s) => s.invalidate);
  const rootRef = useRef<THREE.Group>(null);
  const spring = useRef({ x: 0, v: 0, rested: 0 });
  const onRestRef = useRef(onRest);

  useEffect(() => {
    onRestRef.current = onRest;
  }, [onRest]);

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
    const root = rootRef.current;
    const halves = root && findHalves(root);
    if (!root || !halves) return;
    halves.left.position.set(-OPEN_OFFSET * x, OPEN_LIFT * x, 0);
    halves.left.rotation.set(0, -OPEN_ANGLE * x, 0);
    halves.right.position.set(OPEN_OFFSET * x, OPEN_LIFT * x, 0);
    halves.right.rotation.set(0, OPEN_ANGLE * x, 0);
    root.scale.setScalar(1 - OPEN_SHRINK * THREE.MathUtils.clamp(x, 0, 1));
    // Cut faces exist only while open; closed, they'd z-fight along the seam.
    const showInside = x > 1e-3;
    for (const o of halves.insides) o.visible = showInside;

    if (!settled) {
      state.invalidate();
    } else if (s.rested !== target) {
      s.rested = target;
      onRestRef.current?.(target === 1);
    }
  });

  return (
    <group ref={rootRef}>
      <primitive object={object} />
    </group>
  );
}
