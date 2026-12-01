"use client";

import {
  Box,
  Image as ImageIcon,
  Layers,
  ListChecks,
  Minus,
  NotebookPen,
  Plus,
  RotateCw,
  ScanEye,
  Search,
  X,
  type LucideIcon,
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Component, useId, useRef, useState, type ReactNode } from "react";
import { preload } from "react-dom";
import { PageHeader } from "@/components/layout/page-header";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { useSubjects } from "@/features/subjects/queries";
import { cn } from "@/lib/cn";
import {
  isLayer,
  LAYER_LABEL,
  LAYERS,
  preferredMode,
  searchStructures,
  structureById,
  structuresOf,
  subjectsFor,
  type AtlasMode,
  type Layer,
  type Structure,
} from "@/lib/atlas/model";
import { newTestHref } from "@/lib/study/links";
import { SUBJECT_BG } from "@/lib/subjects/colors";
import { modelUrl } from "./model-nodes";
import { SaveStructureSheet } from "./save-structure-sheet";
import { Stage2D } from "./stage-2d";
import type { StageControls } from "./stage-3d";

// three and React Three Fiber only load when the 3D is shown (section 9: the Atlas on demand).
const Stage3D = dynamic(() => import("./stage-3d"), {
  ssr: false,
  loading: () => (
    <p role="status" className="absolute inset-0 m-0 flex items-center justify-center text-sm text-[#C2CFD8]">
      Carregando o modelo…
    </p>
  ),
});

const MODE_KEY = "lanima:atlas-modo";

function hasWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

/** Her choice on this device, else what the device can do; and whether the device decided. */
function initialMode(): { mode: AtlasMode; automatic: boolean } {
  let chosen: string | null = null;
  try {
    chosen = localStorage.getItem(MODE_KEY);
  } catch {
    // Storage blocked: decide by the device.
  }
  const device = preferredMode({
    webgl: hasWebGL(),
    deviceMemory: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
    cores: navigator.hardwareConcurrency || undefined,
  });
  if (chosen === "2d") return { mode: "2d", automatic: false };
  if (chosen === "3d" && device === "3d") return { mode: "3d", automatic: false };
  return { mode: device, automatic: device === "2d" };
}

function saveMode(mode: AtlasMode) {
  try {
    localStorage.setItem(MODE_KEY, mode);
  } catch {
    // Not kept: it decides again next time.
  }
}

/** A failed 3D (lost context, a driver that refuses WebGL) falls back to 2D instead of a blank card. */
class Stage3DBoundary extends Component<{ onFail: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.error("[lanima] atlas 3D:", error);
    this.props.onFail();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/**
 * Atlas 3D (Atlas3D.html, section 7.6): the layers, the model (or its 2D drawing), the side buttons
 * and the panel of the touched structure. ?camada= and ?estrutura= open a structure directly (the
 * search and the subject's tab link to it). Client only: it needs the device (WebGL, storage).
 */
export default function AtlasView() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const asked = structureById(params.get("estrutura"));
  const [layer, setLayer] = useState<Layer>(
    () => asked?.layer ?? (isLayer(params.get("camada")) ? (params.get("camada") as Layer) : "ossos"),
  );
  const [selected, setSelected] = useState<string | null>(asked?.id ?? null);
  const [{ mode, automatic }, setMode] = useState(initialMode);
  const [xray, setXray] = useState(false);
  const [layersOpen, setLayersOpen] = useState(false);
  const controls = useRef<StageControls | null>(null);
  // The model downloads beside the 3D code, not after it (same request as the loader's: a fetch,
  // same-origin credentials). Under the muscles the skeleton shows too.
  if (mode === "3d" && (layer === "ossos" || layer === "musculos")) {
    for (const model of layer === "musculos" ? (["musculos", "ossos"] as const) : (["ossos"] as const)) {
      preload(modelUrl(model), { as: "fetch", crossOrigin: "anonymous" });
    }
  }

  const structure = structureById(selected);
  const labelled = structuresOf(layer)
    .filter((s) => s.featured)
    .map((s) => s.id);

  function show(nextLayer: Layer, id: string | null) {
    setLayer(nextLayer);
    setSelected(id);
    const query = new URLSearchParams({ camada: nextLayer });
    if (id) query.set("estrutura", id);
    router.replace(`${pathname}?${query}`, { scroll: false });
  }

  function switchMode(next: AtlasMode) {
    saveMode(next);
    setMode({ mode: next, automatic: false });
  }

  return (
    <>
      <PageHeader
        title="Atlas 3D"
        subtitle="Explore o corpo humano em camadas"
        actions={<StructureSearch onPick={(s) => show(s.layer, s.id)} />}
      />

      <SegmentedControl
        label="Camada"
        options={LAYERS.map((value) => ({ value, label: LAYER_LABEL[value] }))}
        value={layer}
        onChange={(value) => show(value, null)}
        className="mb-4 self-start"
      />

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_290px]">
        <section
          aria-label={`Modelo: ${LAYER_LABEL[layer]}`}
          className="relative h-[min(62dvh,560px)] min-h-[380px] overflow-hidden rounded-[28px] border border-line bg-[radial-gradient(circle_at_50%_40%,#2E404D_0%,#1F2A33_70%)] text-[#ECEEED] xl:h-[calc(100dvh-220px)] xl:min-h-[520px]"
        >
          {mode === "3d" ? (
            <Stage3DBoundary onFail={() => setMode({ mode: "2d", automatic: true })}>
              <Stage3D
                layer={layer}
                selected={selected}
                xray={xray}
                onSelect={(id) => show(layer, id)}
                labelled={labelled}
                controlsRef={controls}
              />
            </Stage3DBoundary>
          ) : (
            <Stage2D layer={layer} selected={selected} onSelect={(id) => show(layer, id)} labelled={labelled} />
          )}

          {mode === "2d" && automatic && (
            <div
              role="status"
              className="absolute inset-x-4 top-4 flex flex-wrap items-center gap-3 rounded-lg border border-white/12 bg-[#141B21]/75 py-2.5 pr-3 pl-4"
            >
              <Layers aria-hidden size={18} strokeWidth={1.75} className="shrink-0 text-[#C2CFD8]" />
              <span className="min-w-0 flex-1 text-[13px] leading-[18px] text-[#D6DEE4]">
                Mostrando em 2D: este aparelho não abre o modelo 3D. Os mesmos pontos funcionam aqui.
              </span>
              <button
                type="button"
                onClick={() => switchMode("3d")}
                className="h-9 rounded-full border border-white/25 px-3.5 text-[13px] font-semibold text-[#ECEEED]"
              >
                Tentar o 3D
              </button>
            </div>
          )}

          <div className="absolute top-1/2 right-3 flex -translate-y-1/2 flex-col gap-2.5 md:right-4">
            {mode === "3d" && (
              <>
                <StageButton icon={RotateCw} label="Girar modelo" onClick={() => controls.current?.rotate()} />
                <StageButton icon={Plus} label="Aproximar" onClick={() => controls.current?.zoom(1)} />
                <StageButton icon={Minus} label="Afastar" onClick={() => controls.current?.zoom(-1)} />
                <StageButton icon={ScanEye} label="Modo raio-x" pressed={xray} onClick={() => setXray((x) => !x)} />
              </>
            )}
            <div className="relative">
              <StageButton
                icon={Layers}
                label="Camadas"
                expanded={layersOpen}
                onClick={() => setLayersOpen((open) => !open)}
              />
              {layersOpen && (
                <ul
                  aria-label="Camadas"
                  className="absolute top-0 right-14 m-0 flex w-40 list-none flex-col gap-1 rounded-lg border border-white/12 bg-[#141B21]/90 p-1.5"
                >
                  {LAYERS.map((value) => (
                    <li key={value}>
                      <button
                        type="button"
                        aria-current={value === layer ? "true" : undefined}
                        onClick={() => {
                          setLayersOpen(false);
                          show(value, null);
                        }}
                        className={cn(
                          "flex min-h-11 w-full items-center rounded-xl px-3 text-left text-sm font-semibold",
                          value === layer ? "bg-[#ECEEED] text-[#1F2A33]" : "text-[#ECEEED] hover:bg-white/10",
                        )}
                      >
                        {LAYER_LABEL[value]}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <StageButton
              icon={mode === "3d" ? ImageIcon : Box}
              label={mode === "3d" ? "Ver em 2D" : "Ver em 3D"}
              onClick={() => switchMode(mode === "3d" ? "2d" : "3d")}
            />
          </div>

          {/* A pill (mockup), so the hint reads over the model; it stops short of the button column. */}
          <p className="pointer-events-none absolute bottom-4 left-4 m-0 inline-flex max-w-[calc(100%-5.5rem)] items-center gap-2 rounded-full bg-[#141B21]/60 px-3.5 py-2 text-[13px] leading-[18px] text-[#C2CFD8] md:bottom-5 md:left-5">
            {mode === "3d" && <RotateCw aria-hidden size={16} strokeWidth={1.75} className="shrink-0" />}
            {mode === "3d"
              ? "Arraste para girar · pinça para zoom · toque num ponto"
              : "Toque num ponto para ver a estrutura"}
          </p>
        </section>

        <aside aria-label="Estrutura" className="flex min-w-0 flex-col gap-4">
          {structure ? (
            <StructurePanel structure={structure} onClose={() => show(layer, null)} />
          ) : (
            <LayerList layer={layer} onPick={(id) => show(layer, id)} />
          )}
          {/* The attribution the models' license asks for, beside the models. */}
          {(layer === "ossos" || layer === "musculos") && (
            <p className="type-caption m-0 px-1 text-fg-2">
              Modelos: Z-Anatomy e BodyParts3D, CC BY-SA.{" "}
              <Link href="/sobre" className="font-semibold">
                Créditos
              </Link>
            </p>
          )}
        </aside>
      </div>
    </>
  );
}

function StageButton({
  icon: Icon,
  label,
  onClick,
  pressed,
  expanded,
}: {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  pressed?: boolean;
  expanded?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      aria-expanded={expanded}
      onClick={onClick}
      className={cn(
        "flex size-11 items-center justify-center rounded-full border border-white/12 transition-colors duration-150",
        pressed ? "bg-[#ECEEED] text-[#1F2A33]" : "bg-[#2E404D] text-[#ECEEED] hover:bg-[#3A5060]",
      )}
    >
      <Icon aria-hidden size={20} strokeWidth={1.75} />
    </button>
  );
}

function StructurePanel({ structure, onClose }: { structure: Structure; onClose: () => void }) {
  const subjects = (useSubjects().data ?? []).filter((s) => !s.archived);
  const usedIn = subjectsFor(structure, subjects);
  const [saving, setSaving] = useState(false);
  return (
    <>
      <Card className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-2">
          <span className="type-overline text-accent">{LAYER_LABEL[structure.layer]} · selecionado</span>
          <button
            type="button"
            aria-label="Fechar a estrutura"
            onClick={onClose}
            className="-mt-2 -mr-2 flex size-11 shrink-0 items-center justify-center rounded-full text-fg-2 hover:bg-surface-alt"
          >
            <X aria-hidden size={18} strokeWidth={1.75} />
          </button>
        </div>
        <h2 className="m-0 font-serif text-[26px] leading-8 font-semibold">{structure.name}</h2>
        <ul
          aria-label={`Fatos sobre ${structure.name}`}
          className="m-0 flex flex-col gap-1.5 pl-5 text-sm leading-5 text-fg"
        >
          {structure.facts.map((fact) => (
            <li key={fact}>{fact}</li>
          ))}
        </ul>
        <Button variant="secondary" icon={NotebookPen} onClick={() => setSaving(true)}>
          Salvar no caderno
        </Button>
        {/* The test creator with the facts as a source and the name as topic; one matching subject comes chosen. */}
        <ButtonLink
          icon={ListChecks}
          href={newTestHref({ atlasIds: [structure.id], subjectId: usedIn.length === 1 ? usedIn[0].id : null })}
        >
          Gerar questões sobre isto
        </ButtonLink>
      </Card>
      {usedIn.length > 0 && (
        <Card padding="compact" className="flex flex-col gap-2.5">
          <h2 className="m-0 text-base font-semibold">Usado nas matérias</h2>
          <ul aria-label="Usado nas matérias" className="m-0 flex list-none flex-wrap gap-2 p-0">
            {usedIn.map((s) => (
              <li key={s.id}>
                <Link
                  href={`/materias/${s.id}`}
                  className={cn(
                    "inline-flex min-h-9 items-center rounded-full px-3 text-[13px] font-medium text-ink",
                    SUBJECT_BG[s.color],
                  )}
                >
                  {s.name}
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <SaveStructureSheet structure={structure} open={saving} onClose={() => setSaving(false)} />
    </>
  );
}

/** Nothing touched yet: every structure of the layer as a button (keyboard and screen readers too). */
function LayerList({ layer, onPick }: { layer: Layer; onPick: (id: string) => void }) {
  return (
    <Card padding="compact" className="flex flex-col gap-2">
      <h2 className="m-0 text-base font-semibold">Nesta camada</h2>
      <p className="type-caption m-0 text-fg-2">Toque numa estrutura no modelo ou escolha aqui.</p>
      <ul aria-label={`Estruturas: ${LAYER_LABEL[layer]}`} className="m-0 flex list-none flex-col p-0">
        {structuresOf(layer).map((s) => (
          <li key={s.id}>
            <button
              type="button"
              onClick={() => onPick(s.id)}
              className="flex min-h-11 w-full items-center rounded-md px-2 text-left text-sm font-medium text-fg hover:bg-surface-alt"
            >
              {s.name}
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** "Buscar estrutura": names in every layer; choosing one opens its layer with it selected. */
function StructureSearch({ onPick }: { onPick: (structure: Structure) => void }) {
  const [query, setQuery] = useState("");
  const id = useId();
  const results = searchStructures(query);
  return (
    <div className="relative w-full sm:w-72">
      {/* The whole 44 px pill is the field's label: a tap anywhere on it focuses the search. */}
      <label
        htmlFor={id}
        className="flex h-11 cursor-text items-center gap-2 rounded-full border border-line-strong bg-surface px-3.5 text-fg-2 focus-within:border-brand"
      >
        <span className="sr-only">Buscar estrutura</span>
        <Search aria-hidden size={18} strokeWidth={1.75} className="shrink-0" />
        <input
          id={id}
          type="search"
          value={query}
          placeholder="Buscar estrutura"
          autoComplete="off"
          onChange={(e) => setQuery(e.target.value)}
          className="min-w-0 flex-1 self-stretch bg-transparent text-sm text-fg outline-none placeholder:text-fg-2"
        />
      </label>
      {query.trim() && (
        <ul
          aria-label="Estruturas encontradas"
          className="absolute inset-x-0 top-12 z-30 m-0 flex list-none flex-col rounded-lg border border-line bg-surface p-1.5 shadow-float"
        >
          {results.length === 0 ? (
            <li className="px-3 py-2.5 text-sm text-fg-2">Nenhuma estrutura com esse nome.</li>
          ) : (
            results.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    onPick(s);
                  }}
                  className="flex min-h-11 w-full items-center justify-between gap-3 rounded-md px-3 text-left hover:bg-surface-alt"
                >
                  <span className="text-sm font-semibold text-fg">{s.name}</span>
                  <span className="text-xs text-fg-2">{LAYER_LABEL[s.layer]}</span>
                </button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
