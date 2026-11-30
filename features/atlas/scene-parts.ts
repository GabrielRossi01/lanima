import type { Layer } from "@/lib/atlas/model";

/**
 * The stand-ins of Ossos and Músculos (section 7.6: "use primitives as stand-ins"): shown while the
 * converted Z-Anatomy model downloads, and instead of it when it can't be had (offline before the
 * first download). Each structure is a few simple shapes at its place in a 1.75 m body (y up, feet
 * at 0, facing +z), the real models' space. Paired structures are mirrored. The neuron and the
 * tissue cuts are Lanima's own models.
 */

export type Shape =
  | { kind: "sphere"; radius: number }
  | { kind: "capsule"; radius: number; length: number }
  | { kind: "box"; size: [number, number, number] }
  | { kind: "cylinder"; top: number; bottom: number; height: number; open?: boolean };

export interface Part {
  id: string;
  shape: Shape;
  position: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number];
  /** Also on the other side of the body (x mirrored). */
  pair?: boolean;
}

const sphere = (radius: number): Shape => ({ kind: "sphere", radius });
const capsule = (radius: number, length: number): Shape => ({ kind: "capsule", radius, length });
const box = (x: number, y: number, z: number): Shape => ({ kind: "box", size: [x, y, z] });

export const BONE_PARTS: Part[] = [
  { id: "cranio", shape: sphere(0.105), position: [0, 1.63, 0], scale: [0.9, 1, 1.05] },
  { id: "mandibula", shape: box(0.1, 0.04, 0.08), position: [0, 1.51, 0.045] },
  { id: "coluna-vertebral", shape: capsule(0.024, 0.66), position: [0, 1.12, -0.07] },
  {
    id: "costelas",
    shape: { kind: "cylinder", top: 0.13, bottom: 0.15, height: 0.3, open: true },
    position: [0, 1.2, 0],
  },
  { id: "esterno", shape: box(0.04, 0.2, 0.02), position: [0, 1.22, 0.15] },
  { id: "clavicula", shape: capsule(0.013, 0.14), position: [0.09, 1.38, 0.07], rotation: [0, 0, 1.45], pair: true },
  { id: "escapula", shape: box(0.1, 0.14, 0.02), position: [0.12, 1.27, -0.12], pair: true },
  { id: "umero", shape: capsule(0.024, 0.27), position: [0.22, 1.19, 0], pair: true },
  { id: "radio", shape: capsule(0.016, 0.23), position: [0.255, 0.9, 0.025], pair: true },
  { id: "ulna", shape: capsule(0.016, 0.24), position: [0.215, 0.9, -0.015], pair: true },
  {
    id: "osso-do-quadril",
    shape: box(0.14, 0.13, 0.1),
    position: [0.075, 0.93, 0],
    rotation: [0, 0, -0.25],
    pair: true,
  },
  { id: "femur", shape: capsule(0.028, 0.38), position: [0.09, 0.62, 0], rotation: [0, 0, 0.06], pair: true },
  { id: "patela", shape: sphere(0.028), position: [0.095, 0.4, 0.05], pair: true },
  { id: "tibia", shape: capsule(0.024, 0.34), position: [0.085, 0.2, 0.01], pair: true },
  { id: "fibula", shape: capsule(0.012, 0.34), position: [0.125, 0.2, -0.01], pair: true },
];

export const MUSCLE_PARTS: Part[] = [
  {
    id: "esternocleidomastoideo",
    shape: capsule(0.018, 0.13),
    position: [0.045, 1.45, 0.04],
    rotation: [0.3, 0, 0.35],
    pair: true,
  },
  { id: "trapezio", shape: box(0.32, 0.22, 0.03), position: [0, 1.32, -0.13] },
  { id: "deltoide", shape: sphere(0.06), position: [0.205, 1.33, 0], scale: [1, 1.2, 1], pair: true },
  { id: "peitoral-maior", shape: box(0.13, 0.12, 0.04), position: [0.08, 1.25, 0.13], pair: true },
  { id: "biceps-braquial", shape: capsule(0.034, 0.17), position: [0.225, 1.16, 0.035], pair: true },
  { id: "triceps-braquial", shape: capsule(0.034, 0.19), position: [0.225, 1.16, -0.04], pair: true },
  { id: "reto-do-abdome", shape: box(0.12, 0.3, 0.04), position: [0, 1.0, 0.14] },
  { id: "obliquo-externo", shape: box(0.06, 0.22, 0.12), position: [0.13, 1.02, 0.06], pair: true },
  { id: "gluteo-maximo", shape: sphere(0.09), position: [0.08, 0.88, -0.1], scale: [1, 1, 0.7], pair: true },
  { id: "quadriceps-femoral", shape: capsule(0.052, 0.28), position: [0.095, 0.63, 0.04], pair: true },
  { id: "sartorio", shape: capsule(0.014, 0.4), position: [0.06, 0.64, 0.085], rotation: [0, 0, -0.35], pair: true },
  { id: "gastrocnemio", shape: capsule(0.042, 0.17), position: [0.09, 0.27, -0.045], pair: true },
  { id: "tibial-anterior", shape: capsule(0.022, 0.25), position: [0.07, 0.2, 0.045], pair: true },
];

/** Every part, with its mirror made explicit. */
export function expand(parts: readonly Part[]): Part[] {
  return parts.flatMap((p) =>
    p.pair
      ? [
          p,
          {
            ...p,
            position: [-p.position[0], p.position[1], p.position[2]] as [number, number, number],
            rotation: p.rotation
              ? ([p.rotation[0], -p.rotation[1], -p.rotation[2]] as [number, number, number])
              : undefined,
          },
        ]
      : [p],
  );
}

/** Where a structure's label sits: its first part (the body's left side, on the right of the screen). */
export function anchorOf(parts: readonly Part[], id: string): [number, number, number] | null {
  const part = parts.find((p) => p.id === id);
  return part ? part.position : null;
}

type View = { position: [number, number, number]; target: [number, number, number] };

/**
 * The camera of each layer: where it looks from, and at. A stage taller than wide (a phone, a
 * tablet upright) gets the neuron standing up and the tissues in 2 columns (see stage-3d), seen
 * from where they fit.
 */
export function viewFor(layer: Layer, portrait: boolean): View {
  // The whole body fits a phone's narrow stage too.
  if (layer === "ossos" || layer === "musculos") return { position: [0, 0.92, 2.85], target: [0, 0.88, 0] };
  // From the dendrites to the terminals, the neuron's middle at the center.
  // Standing up, the view looks a little right of the model: it sits left of the side buttons.
  if (layer === "celulas") {
    return portrait
      ? { position: [0.6, -1.1, 8.9], target: [0.35, -1.1, 0] }
      : { position: [1.0, 0.4, 5.6], target: [1.0, 0, 0] };
  }
  return portrait
    ? { position: [0.35, 1.6, 7.6], target: [0.35, 0, 0] }
    : { position: [0, 1.6, 5.4], target: [0, 0, 0] };
}

/** The tissue blocks: 3 columns and 2 rows lying down, 2 columns and 3 rows standing up. */
export function tissueCell(index: number, portrait: boolean): [number, number, number] {
  const cols = portrait ? 2 : 3;
  const rows = portrait ? 3 : 2;
  const col = index % cols;
  const row = Math.floor(index / cols);
  return [(col - (cols - 1) / 2) * 1.45, ((rows - 1) / 2 - row) * 1.3, 0];
}

export const COLORS = {
  bone: "#E6DDC8",
  boneFaint: "#8FA3B0",
  muscle: "#C9726A",
  selected: "#F7E38A",
  soma: "#9DC3DD",
  nucleus: "#6E5A9E",
  dendrite: "#86B4D4",
  axon: "#86B4D4",
  myelin: "#E9E1CF",
  terminal: "#D7C26A",
} as const;
