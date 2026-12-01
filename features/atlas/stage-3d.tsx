"use client";

import { OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import {
  Component,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { structureById, type Layer } from "@/lib/atlas/model";
import { cn } from "@/lib/cn";
import { BodyModel } from "./body-model";
import { anchorOf, BONE_PARTS, COLORS, expand, MUSCLE_PARTS, tissueCell, viewFor, type Part } from "./scene-parts";

type ModelPoints = Record<string, [number, number, number]>;

/** A model that can't be downloaded (offline the first time): the stand-ins instead. */
class ModelBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.warn("[lanima] modelo do Atlas indisponível, usando as formas simples:", error);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/** What the buttons beside the model do (they live outside the canvas). */
export interface StageControls {
  rotate: () => void;
  zoom: (direction: 1 | -1) => void;
}

export interface Stage3DProps {
  layer: Layer;
  selected: string | null;
  xray: boolean;
  onSelect: (id: string) => void;
  /** The structures that keep a label on the model (and the selected one). */
  labelled: readonly string[];
  controlsRef: RefObject<StageControls | null>;
}

/** A tap, not the end of a drag that turned the model. */
const TAP_PX = 6;

const BONES = expand(BONE_PARTS);
const MUSCLES = expand(MUSCLE_PARTS);

/**
 * "center": the label sits over its point (the neuron, the tissues, where it is placed above).
 * "side": its dot is on the structure and the name goes left, away from the side buttons and
 * without covering the structure (the body).
 */
type LabelAlign = "center" | "side";
interface Anchor {
  at: THREE.Vector3;
  align: LabelAlign;
}

/**
 * The Atlas in 3D (section 7.6): drag turns, a pinch zooms, two fingers move (OrbitControls). It only
 * draws when something changes (frameloop "demand"): the tablet's battery isn't spent on a still
 * model. The labels are buttons over the canvas, placed where their structure is on the screen.
 */
export default function Stage3D({ layer, selected, xray, onSelect, labelled, controlsRef }: Stage3DProps) {
  const ids = useMemo(() => [...new Set([...labelled, ...(selected ? [selected] : [])])], [labelled, selected]);
  const [screen, setScreen] = useState<Record<string, { x: number; y: number }>>({});
  // The label points of the real model, once it is in (the stand-ins' until then).
  const [modelPoints, setModelPoints] = useState<{ layer: Layer; points: ModelPoints } | null>(null);
  const points = modelPoints?.layer === layer ? modelPoints.points : null;
  const onAnchors = useCallback((points: ModelPoints) => setModelPoints({ layer, points }), [layer]);
  const body = layer === "ossos" || layer === "musculos";
  return (
    // Which model is on screen: the converted Z-Anatomy one, or the stand-ins (tests read it).
    <div className="absolute inset-0" data-modelo={body ? (points ? "z-anatomy" : "simples") : "lanima"}>
      <Canvas
        frameloop="demand"
        dpr={[1, 2]}
        camera={{ fov: 36, near: 0.05, far: 60, position: viewFor(layer, false).position }}
        gl={{ alpha: true, antialias: true }}
      >
        <ambientLight intensity={0.75} />
        <directionalLight position={[2, 3, 4]} intensity={1.5} />
        <directionalLight position={[-3, 1.5, -2]} intensity={0.6} />
        <OrbitControls makeDefault enableDamping={false} minDistance={0.6} maxDistance={9} />
        <CameraRig layer={layer} controlsRef={controlsRef} />
        {layer === "ossos" || layer === "musculos" ? (
          // The stand-ins while the model downloads, and if it can't be had (offline before the first
          // download): the Atlas still works.
          <ModelBoundary
            key={layer}
            fallback={<Body layer={layer} selected={selected} xray={xray} onSelect={onSelect} />}
          >
            <Suspense fallback={<Body layer={layer} selected={selected} xray={xray} onSelect={onSelect} />}>
              <BodyModel
                layer={layer}
                onAnchors={onAnchors}
                material={(id) => (
                  <Material
                    color={layer === "ossos" ? COLORS.bone : COLORS.muscle}
                    selected={id === selected}
                    dim={xray && id !== selected}
                  />
                )}
                context={<Material color={COLORS.bone} selected={false} dim={xray} />}
                faint={<meshStandardMaterial color={COLORS.boneFaint} transparent opacity={0.22} depthWrite={false} />}
                onTap={(id) => ({ onClick: tap(onSelect, id), ...hover })}
              />
            </Suspense>
          </ModelBoundary>
        ) : layer === "celulas" ? (
          <Neuron selected={selected} xray={xray} onSelect={onSelect} />
        ) : (
          <Tissues selected={selected} xray={xray} onSelect={onSelect} />
        )}
        <Projector layer={layer} ids={ids} points={points} onScreen={setScreen} />
      </Canvas>
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {ids.map((id) => {
          const point = screen[id];
          const structure = structureById(id);
          if (!point || !structure) return null;
          const on = id === selected;
          const side = layer === "ossos" || layer === "musculos";
          return (
            <button
              key={id}
              type="button"
              aria-pressed={on}
              onClick={() => onSelect(id)}
              style={{ left: point.x, top: point.y }}
              className={cn(
                "pointer-events-auto absolute hit-44 inline-flex h-9 -translate-y-1/2 items-center gap-2 rounded-full text-[13px] font-semibold whitespace-nowrap",
                side
                  ? // Dot last, its center (15 px from the right edge) on the point.
                    "-translate-x-[calc(100%-15px)] flex-row-reverse pr-2.5 pl-3.5"
                  : "-translate-x-1/2 pr-3.5 pl-2.5",
                on ? "bg-[#F7E38A] text-[#1F2A33]" : "border border-white/20 bg-[#141B21]/75 text-[#ECEEED]",
              )}
            >
              <span aria-hidden className={cn("size-2.5 rounded-full", on ? "bg-[#1F2A33]" : "bg-[#F7E38A]")} />
              {structure.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** A stage taller than wide: the neuron stands up and the tissues go in 2 columns. */
function usePortrait(): boolean {
  return useThree((s) => s.size.height > s.size.width);
}

/**
 * Places the labels: after each frame drawn, where their points fell on the screen (only what
 * moved is set again). Points behind the camera are left out.
 */
function Projector({
  layer,
  ids,
  points,
  onScreen,
}: {
  layer: Layer;
  ids: readonly string[];
  /** The real model's label points, when it is in. */
  points: ModelPoints | null;
  onScreen: (points: Record<string, { x: number; y: number }>) => void;
}) {
  const invalidate = useThree((s) => s.invalidate);
  const last = useRef("");
  const point = useMemo(() => new THREE.Vector3(), []);
  // A new label to place, or the model arrived: draw once more.
  useEffect(() => invalidate(), [ids, layer, points, invalidate]);
  useFrame(({ camera, size }) => {
    const anchors = anchorsFor(layer, size.height > size.width, points);
    const out: Record<string, { x: number; y: number }> = {};
    for (const id of ids) {
      const anchor = anchors[id];
      if (!anchor) continue;
      point.copy(anchor.at).project(camera);
      if (point.z > 1) continue;
      out[id] = { x: Math.round(((point.x + 1) / 2) * size.width), y: Math.round(((1 - point.y) / 2) * size.height) };
    }
    const key = JSON.stringify(out);
    if (key !== last.current) {
      last.current = key;
      onScreen(out);
    }
  });
  return null;
}

/** Puts the camera at the layer's view, and gives the side buttons their turn and zoom. */
function CameraRig({ layer, controlsRef }: { layer: Layer; controlsRef: RefObject<StageControls | null> }) {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null;
  const invalidate = useThree((s) => s.invalidate);
  const portrait = usePortrait();

  useEffect(() => {
    if (!controls) return;
    const view = viewFor(layer, portrait);
    camera.position.set(...view.position);
    controls.target.set(...view.target);
    controls.update();
    invalidate();
  }, [layer, portrait, camera, controls, invalidate]);

  useEffect(() => {
    if (!controls) return;
    controlsRef.current = {
      // A quarter-turn step around the model (no endless spin: kind to reduced motion and battery).
      rotate: () => {
        const offset = camera.position.clone().sub(controls.target);
        offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 4);
        camera.position.copy(controls.target).add(offset);
        controls.update();
        invalidate();
      },
      zoom: (direction) => {
        const offset = camera.position.clone().sub(controls.target);
        const distance = THREE.MathUtils.clamp(
          offset.length() * (direction > 0 ? 0.8 : 1.25),
          controls.minDistance,
          controls.maxDistance,
        );
        camera.position.copy(controls.target).add(offset.setLength(distance));
        controls.update();
        invalidate();
      },
    };
    return () => {
      controlsRef.current = null;
    };
  }, [camera, controls, controlsRef, invalidate]);
  return null;
}

interface SceneProps {
  selected: string | null;
  xray: boolean;
  onSelect: (id: string) => void;
}

function tap(onSelect: (id: string) => void, id: string) {
  return (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    if (event.delta > TAP_PX) return;
    onSelect(id);
  };
}

/** Pointer cursor over what can be touched. */
const hover = {
  onPointerOver: (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    document.body.style.cursor = "pointer";
  },
  onPointerOut: () => {
    document.body.style.cursor = "";
  },
};

function Material({ color, selected, dim }: { color: string; selected: boolean; dim: boolean }) {
  return (
    <meshStandardMaterial
      color={selected ? COLORS.selected : color}
      emissive={selected ? COLORS.selected : "#000000"}
      emissiveIntensity={selected ? 0.25 : 0}
      roughness={0.7}
      transparent={dim}
      opacity={dim ? 0.16 : 1}
      depthWrite={!dim}
    />
  );
}

function ShapeGeometry({ part }: { part: Part }) {
  const { shape } = part;
  if (shape.kind === "sphere") return <sphereGeometry args={[shape.radius, 24, 16]} />;
  if (shape.kind === "capsule") return <capsuleGeometry args={[shape.radius, shape.length, 6, 14]} />;
  if (shape.kind === "box") return <boxGeometry args={shape.size} />;
  return <cylinderGeometry args={[shape.top, shape.bottom, shape.height, 20, 1, shape.open ?? false]} />;
}

function Body({ layer, selected, xray, onSelect }: SceneProps & { layer: "ossos" | "musculos" }) {
  const active = layer === "ossos" ? BONES : MUSCLES;
  return (
    <>
      {/* Under the muscles, the skeleton stays as a faint guide (not touchable). */}
      {layer === "musculos" &&
        BONES.map((part, i) => (
          <mesh key={`b${i}`} position={part.position} rotation={part.rotation} scale={part.scale}>
            <ShapeGeometry part={part} />
            <meshStandardMaterial color={COLORS.boneFaint} transparent opacity={0.22} depthWrite={false} />
          </mesh>
        ))}
      {active.map((part, i) => (
        <mesh
          key={`${part.id}-${i}`}
          position={part.position}
          rotation={part.rotation}
          scale={part.scale}
          onClick={tap(onSelect, part.id)}
          {...hover}
        >
          <ShapeGeometry part={part} />
          <Material
            color={layer === "ossos" ? COLORS.bone : COLORS.muscle}
            selected={part.id === selected}
            dim={xray && part.id !== selected}
          />
        </mesh>
      ))}
    </>
  );
}

// ---------------------------------------------------------------------------------------------
// The neuron (Células): Lanima's own model.
// ---------------------------------------------------------------------------------------------

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

const DENDRITES = [
  [v(-0.3, 0.15, 0), v(-0.7, 0.45, 0.1), v(-1.1, 0.8, 0.05)],
  [v(-0.7, 0.45, 0.1), v(-1.0, 0.35, 0.3), v(-1.35, 0.4, 0.35)],
  [v(-0.32, -0.1, 0), v(-0.75, -0.35, -0.1), v(-1.15, -0.75, -0.1)],
  [v(-0.75, -0.35, -0.1), v(-1.1, -0.2, -0.35), v(-1.4, -0.25, -0.4)],
  [v(-0.1, 0.32, 0.05), v(-0.2, 0.8, 0.1), v(-0.1, 1.2, 0.2)],
  [v(-0.1, -0.32, 0.05), v(-0.25, -0.85, 0.15), v(-0.15, -1.2, 0.25)],
];
const AXON_END = 3.0;
const MYELIN_AT = [0.85, 1.35, 1.85, 2.35];
const TERMINALS = [v(3.35, 0.3, 0.05), v(3.4, 0.05, -0.1), v(3.35, -0.25, 0.1), v(3.25, -0.45, -0.05)];

function Neuron({ selected, xray, onSelect }: SceneProps) {
  const dendrites = useMemo(
    () => DENDRITES.map((points) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 24, 0.035, 8)),
    [],
  );
  const terminals = useMemo(
    () =>
      TERMINALS.map((end) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([v(AXON_END, 0, 0), end]), 8, 0.025, 6)),
    [],
  );
  const portrait = usePortrait();
  const mat = (id: string, color: string) => (
    <Material color={color} selected={id === selected} dim={xray && id !== selected} />
  );
  return (
    <group rotation={neuronTurn(portrait)}>
      <mesh onClick={tap(onSelect, "corpo-celular")} {...hover}>
        <sphereGeometry args={[0.35, 32, 24]} />
        {mat("corpo-celular", COLORS.soma)}
      </mesh>
      {/* In front of the cell body, so it can be touched without x-ray. */}
      <mesh position={[0.05, 0, 0.26]} onClick={tap(onSelect, "nucleo")} {...hover}>
        <sphereGeometry args={[0.14, 24, 16]} />
        {mat("nucleo", COLORS.nucleus)}
      </mesh>
      {dendrites.map((geometry, i) => (
        <mesh key={i} geometry={geometry} onClick={tap(onSelect, "dendritos")} {...hover}>
          {mat("dendritos", COLORS.dendrite)}
        </mesh>
      ))}
      <mesh
        position={[(0.33 + AXON_END) / 2, 0, 0]}
        rotation={[0, 0, Math.PI / 2]}
        onClick={tap(onSelect, "axonio")}
        {...hover}
      >
        <cylinderGeometry args={[0.045, 0.045, AXON_END - 0.33, 12]} />
        {mat("axonio", COLORS.axon)}
      </mesh>
      {MYELIN_AT.map((x) => (
        <mesh
          key={x}
          position={[x, 0, 0]}
          rotation={[0, 0, Math.PI / 2]}
          onClick={tap(onSelect, "bainha-de-mielina")}
          {...hover}
        >
          <capsuleGeometry args={[0.1, 0.32, 6, 16]} />
          {mat("bainha-de-mielina", COLORS.myelin)}
        </mesh>
      ))}
      <group onClick={tap(onSelect, "terminais-axonicos")} {...hover}>
        {terminals.map((geometry, i) => (
          <mesh key={i} geometry={geometry}>
            {mat("terminais-axonicos", COLORS.axon)}
          </mesh>
        ))}
        {TERMINALS.map((end, i) => (
          <mesh key={`k${i}`} position={end}>
            <sphereGeometry args={[0.07, 16, 12]} />
            {mat("terminais-axonicos", COLORS.terminal)}
          </mesh>
        ))}
      </group>
    </group>
  );
}

// ---------------------------------------------------------------------------------------------
// The tissue cuts (Tecidos): Lanima's own models, six blocks with what tells each one apart.
// ---------------------------------------------------------------------------------------------

/** Turned a little toward the camera, so the top of each block (what tells them apart) shows. */
const TISSUE_TILT = new THREE.Euler(0.4, -0.15, 0);
const TISSUES: { id: string; color: string; detail: string }[] = [
  { id: "tecido-epitelial", color: "#F2C4CE", detail: "#E59AAE" },
  { id: "tecido-conjuntivo", color: "#F1E4C4", detail: "#D9B87A" },
  { id: "tecido-cartilaginoso", color: "#CFE3EE", detail: "#7FA9C4" },
  { id: "tecido-osseo", color: "#E6DDC8", detail: "#B8A57E" },
  { id: "tecido-muscular", color: "#D98880", detail: "#B5534C" },
  { id: "tecido-nervoso", color: "#C8DCEA", detail: "#6F9CC0" },
];

/** Standing up, the neuron turns a quarter: the axon goes down the stage. */
const neuronTurn = (portrait: boolean) => new THREE.Euler(0, 0, portrait ? -Math.PI / 2 : 0);

function TissueDetail({ id, color, mat }: { id: string; color: string; mat: (color: string) => ReactNode }) {
  const top = 0.29;
  if (id === "tecido-epitelial") {
    // A layer of cells side by side.
    return (
      <>
        {Array.from({ length: 15 }, (_, i) => (
          <mesh key={i} position={[-0.4 + (i % 5) * 0.2, top, -0.24 + Math.floor(i / 5) * 0.24]}>
            <boxGeometry args={[0.17, 0.08, 0.2]} />
            {mat(color)}
          </mesh>
        ))}
      </>
    );
  }
  if (id === "tecido-conjuntivo") {
    // Collagen fibers lying in the matrix.
    return (
      <>
        {[-0.2, 0, 0.2].map((z, i) => (
          <mesh key={z} position={[0, top, z]} rotation={[0, 0.4 - i * 0.4, Math.PI / 2]}>
            <capsuleGeometry args={[0.025, 0.8, 4, 8]} />
            {mat(color)}
          </mesh>
        ))}
      </>
    );
  }
  if (id === "tecido-cartilaginoso") {
    // Chondrocytes in their lacunae.
    return (
      <>
        {[
          [-0.3, -0.12],
          [0, 0.1],
          [0.3, -0.1],
          [-0.15, 0.2],
          [0.2, 0.22],
        ].map(([x, z]) => (
          <mesh key={`${x}${z}`} position={[x, top - 0.02, z]}>
            <sphereGeometry args={[0.06, 14, 10]} />
            {mat(color)}
          </mesh>
        ))}
      </>
    );
  }
  if (id === "tecido-osseo") {
    // Osteons: rings around a central canal.
    return (
      <>
        {[-0.28, 0.02, 0.32].map((x) => (
          <group key={x} position={[x, top - 0.01, 0]}>
            {[0.06, 0.1, 0.14].map((r) => (
              <mesh key={r} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[r, 0.012, 6, 28]} />
                {mat(color)}
              </mesh>
            ))}
          </group>
        ))}
      </>
    );
  }
  if (id === "tecido-muscular") {
    // Long fibers side by side.
    return (
      <>
        {[-0.24, -0.12, 0, 0.12, 0.24].map((z) => (
          <mesh key={z} position={[0, top, z]} rotation={[0, 0, Math.PI / 2]}>
            <capsuleGeometry args={[0.05, 0.75, 4, 10]} />
            {mat(color)}
          </mesh>
        ))}
      </>
    );
  }
  // Nervous: small neurons and their processes.
  return (
    <>
      {[
        [-0.25, -0.1],
        [0.2, 0.12],
      ].map(([x, z]) => (
        <group key={`${x}${z}`} position={[x, top, z]}>
          <mesh>
            <sphereGeometry args={[0.07, 14, 10]} />
            {mat(color)}
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 2]} position={[0.2, 0, 0]}>
            <capsuleGeometry args={[0.015, 0.3, 4, 6]} />
            {mat(color)}
          </mesh>
        </group>
      ))}
    </>
  );
}

function Tissues({ selected, xray, onSelect }: SceneProps) {
  const portrait = usePortrait();
  return (
    <group rotation={TISSUE_TILT}>
      {TISSUES.map((t, i) => {
        const on = t.id === selected;
        const dim = xray && !on;
        const mat = (color: string) => <Material color={color} selected={on} dim={dim} />;
        return (
          <group key={t.id} position={tissueCell(i, portrait)} onClick={tap(onSelect, t.id)} {...hover}>
            <mesh>
              <boxGeometry args={[1.05, 0.5, 0.75]} />
              {mat(t.color)}
            </mesh>
            <TissueDetail id={t.id} color={t.detail} mat={mat} />
          </group>
        );
      })}
    </group>
  );
}

// ---------------------------------------------------------------------------------------------
// Label points
// ---------------------------------------------------------------------------------------------

function bodyAnchors(parts: readonly Part[]): Record<string, Anchor> {
  const out: Record<string, Anchor> = {};
  for (const id of new Set(parts.map((p) => p.id))) {
    const at = anchorOf(parts, id)!;
    // On the structure's left-hand copy (the screen's left) and just in front of it; one in the
    // middle (skull, spine) gets its point a little left of center.
    out[id] = { at: v(-Math.max(Math.abs(at[0]), 0.06), at[1], at[2] + 0.12), align: "side" };
  }
  return out;
}

const center = (x: number, y: number, z: number): Anchor => ({ at: v(x, y, z), align: "center" });

const BODY_ANCHORS = { ossos: bodyAnchors(BONES), musculos: bodyAnchors(MUSCLES) };

const NEURON_ANCHORS: Record<string, Anchor> = {
  "corpo-celular": center(-0.05, 0.42, 0.2),
  nucleo: center(0.05, -0.05, 0.5),
  dendritos: center(-1.1, 0.85, 0.1),
  axonio: center(0.55, 0.1, 0.15),
  "bainha-de-mielina": center(1.6, 0.18, 0.15),
  "terminais-axonicos": center(3.45, 0.45, 0.1),
};

/** Where each structure's label goes, in the scene's coordinates (turned as the model is). */
function anchorsFor(layer: Layer, portrait: boolean, points: ModelPoints | null): Record<string, Anchor> {
  if (layer === "ossos" || layer === "musculos") {
    if (!points) return BODY_ANCHORS[layer];
    return Object.fromEntries(Object.entries(points).map(([id, [x, y, z]]) => [id, { at: v(x, y, z), align: "side" }]));
  }
  if (layer === "celulas") {
    const turn = neuronTurn(portrait);
    return Object.fromEntries(
      Object.entries(NEURON_ANCHORS).map(([id, a]) => [id, { ...a, at: a.at.clone().applyEuler(turn) }]),
    );
  }
  // Above each block, tilted like the blocks are.
  return Object.fromEntries(
    TISSUES.map((t, i) => {
      const [x, y, z] = tissueCell(i, portrait);
      return [t.id, { at: v(x, y + 0.48, z).applyEuler(TISSUE_TILT), align: "center" as const }];
    }),
  );
}
