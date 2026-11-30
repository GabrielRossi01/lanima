"use client";

import { useGLTF } from "@react-three/drei";
import { useLayoutEffect, useMemo, type ReactNode } from "react";
import * as THREE from "three";
import { CONTEXT_NODE, labelPoint, modelUrl, parseNodeName, type BodyLayer } from "./model-nodes";

interface Piece {
  key: string;
  id: string;
  geometry: THREE.BufferGeometry;
  /** Where the node puts it. */
  matrix: THREE.Matrix4;
}

/**
 * The meshes of a converted model, each with its structure id. The positions are quantized (16-bit
 * integers read as -1…1) and the node's scale and translation bring them to meters: that matrix goes
 * on the mesh, never into the geometry (the integers would be clipped).
 */
function usePieces(layer: BodyLayer): Piece[] {
  // Meshopt-compressed (scripts/atlas/optimize.mjs); no Draco, so no decoder fetched from elsewhere.
  const gltf = useGLTF(modelUrl(layer), false, true);
  return useMemo(() => {
    const out: Piece[] = [];
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      const name = object.name || object.parent?.name || "";
      out.push({
        key: object.uuid,
        id: parseNodeName(name).id,
        geometry: object.geometry as THREE.BufferGeometry,
        matrix: object.matrixWorld.clone(),
      });
    });
    return out;
  }, [gltf]);
}

/** A mesh placed by its node's matrix. */
function placed(p: Piece) {
  return { geometry: p.geometry, matrix: p.matrix, matrixAutoUpdate: false };
}

/** Label points from the real meshes (what the stand-ins' anchors were). */
function anchorsOf(gltf: { scene: THREE.Object3D }): Record<string, [number, number, number]> {
  const boxes = new Map<
    string,
    { side: "l" | "r" | null; box: { min: [number, number, number]; max: [number, number, number] } }[]
  >();
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const { id, side } = parseNodeName(object.name || object.parent?.name || "");
    if (id === CONTEXT_NODE) return;
    const box = new THREE.Box3().setFromObject(object);
    boxes.set(id, [...(boxes.get(id) ?? []), { side, box: { min: box.min.toArray(), max: box.max.toArray() } }]);
  });
  const out: Record<string, [number, number, number]> = {};
  for (const [id, list] of boxes) {
    const point = labelPoint(list);
    if (point) out[id] = point;
  }
  return out;
}

/**
 * Ossos and Músculos with the Z-Anatomy models: each structure touchable (both sides), the rest of
 * the skeleton as context, and under the muscles the skeleton faint. Suspends while downloading.
 */
export function BodyModel({
  layer,
  onAnchors,
  material,
  context,
  faint,
  onTap,
}: {
  layer: BodyLayer;
  onAnchors: (anchors: Record<string, [number, number, number]>) => void;
  /** The material of a structure (selected, dimmed by the x-ray…). */
  material: (id: string) => ReactNode;
  /** The rest of the skeleton on Ossos (hands, feet, teeth): looks like bone, can't be touched. */
  context: ReactNode;
  /** The skeleton under the muscles. */
  faint: ReactNode;
  onTap: (id: string) => Record<string, unknown>;
}) {
  const pieces = usePieces(layer);
  const bones = usePieces("ossos");
  const gltf = useGLTF(modelUrl(layer), false, true);
  useLayoutEffect(() => onAnchors(anchorsOf(gltf)), [gltf, onAnchors]);
  return (
    <>
      {layer === "musculos" &&
        bones.map((p) => (
          <mesh key={`b-${p.key}`} {...placed(p)}>
            {faint}
          </mesh>
        ))}
      {pieces.map((p) =>
        p.id === CONTEXT_NODE ? (
          <mesh key={p.key} {...placed(p)}>
            {context}
          </mesh>
        ) : (
          <mesh key={p.key} {...placed(p)} {...onTap(p.id)}>
            {material(p.id)}
          </mesh>
        ),
      )}
    </>
  );
}
