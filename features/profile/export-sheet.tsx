"use client";

import { useQuery } from "@tanstack/react-query";
import { Check, Download, FileArchive, Minus } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { Sheet } from "@/components/ui/sheet";
import { useWakeLock } from "@/features/focus/use-wake-lock";
import { cn } from "@/lib/cn";
import { estimateExport, type ExportMode } from "@/lib/export/plan";
import { formatBytes } from "@/lib/files/files";
import { friendlyError } from "@/lib/supabase/errors";
import type { CollectedData, ExportProgress, ExportResult, ExportStep } from "./export-data";

/** The module that fetches and zips: only loaded when the sheet opens (JSZip, pdf-lib). */
const loadExporter = () => import("./export-data");

type Stage =
  | { kind: "escolher" }
  | { kind: "preparando"; progress: ExportProgress | null }
  | { kind: "pronto"; result: ExportResult }
  | { kind: "erro"; message: string };

const OPTIONS: readonly { mode: ExportMode; title: string; description: string }[] = [
  { mode: "tudo", title: "Tudo", description: "Seus dados, os arquivos que você enviou e cada caderno em PDF." },
  { mode: "dados", title: "Só os dados", description: "Sem os arquivos e os PDFs. Bom para guardar um backup leve." },
];

/** What goes in the zip; `true`: also with "Só os dados". */
const CONTENTS: readonly [string, boolean][] = [
  ["Matérias, tópicos, provas e metas", true],
  ["Sessões de foco e atividade no grupo", true],
  ["Resumos, testes e suas respostas", true],
  ["Cadernos: os traços em JSON", true],
  ["Cadernos em PDF", false],
  ["Arquivos que você enviou", false],
  ["Extensão: tarefas, horas e cronograma", true],
  ["Fotos da extensão", false],
];

const STEP_LABELS: Record<ExportStep, string> = {
  dados: "Seus dados",
  cadernos: "Cadernos em PDF",
  arquivos: "Arquivos que você enviou",
  fotos: "Fotos da extensão",
};

function sizeLine(data: CollectedData | undefined, mode: ExportMode): string {
  if (!data) return "Calculando o tamanho…";
  const { bytes, parts } = estimateExport(data.sizes, mode);
  return `Cerca de ${formatBytes(bytes)} · ${parts > 1 ? `vai em ${parts} partes de até 150 MB` : "1 arquivo"}`;
}

/** "Exportar meus dados" (Perfil, section 7.11): choose, wait, then save each part. */
export function ExportDataSheet({ open, onClose, userId }: { open: boolean; onClose: () => void; userId: string }) {
  const [mode, setMode] = useState<ExportMode>("tudo");
  const [stage, setStage] = useState<Stage>({ kind: "escolher" });
  const [saved, setSaved] = useState<ReadonlySet<number>>(new Set());
  const abort = useRef<AbortController | null>(null);
  // Read fresh each time the sheet opens, and dropped when it closes.
  const collected = useQuery({
    queryKey: ["export-data", userId],
    queryFn: async () => (await loadExporter()).collectData(userId),
    enabled: open,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
  useWakeLock(open && stage.kind === "preparando");

  const stop = () => {
    abort.current?.abort();
    abort.current = null;
  };

  const close = () => {
    stop();
    setStage({ kind: "escolher" });
    setSaved(new Set());
    onClose();
  };

  const start = async () => {
    if (!collected.data) return;
    const controller = new AbortController();
    abort.current = controller;
    setStage({ kind: "preparando", progress: null });
    try {
      const { buildExport } = await loadExporter();
      const result = await buildExport(
        userId,
        mode,
        collected.data,
        (progress) => {
          if (!controller.signal.aborted) setStage({ kind: "preparando", progress });
        },
        controller.signal,
      );
      if (!controller.signal.aborted) setStage({ kind: "pronto", result });
    } catch (error) {
      if (!controller.signal.aborted) setStage({ kind: "erro", message: friendlyError(error) });
    }
  };

  const save = async (index: number) => {
    if (stage.kind !== "pronto") return;
    const { savePart } = await loadExporter();
    if ((await savePart(stage.result.parts[index])) === "salvo") setSaved((s) => new Set(s).add(index));
  };

  const ready = stage.kind === "pronto";
  return (
    <Sheet
      open={open}
      onClose={close}
      title={ready ? "Seus dados estão prontos" : "Exportar meus dados"}
      description={stage.kind === "escolher" ? "Um arquivo .zip para guardar ou levar para outro lugar." : undefined}
      footer={
        stage.kind === "escolher" ? (
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={close}>
              Cancelar
            </Button>
            <Button icon={Download} onClick={() => void start()} disabled={!collected.data}>
              Exportar
            </Button>
          </div>
        ) : stage.kind === "preparando" ? (
          <Button
            variant="secondary"
            className="w-full"
            onClick={() => {
              stop();
              setStage({ kind: "escolher" });
            }}
          >
            Cancelar
          </Button>
        ) : stage.kind === "erro" ? (
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={close}>
              Fechar
            </Button>
            <Button onClick={() => void start()}>Tentar de novo</Button>
          </div>
        ) : (
          <Button className="w-full" onClick={close}>
            Concluir
          </Button>
        )
      }
    >
      {stage.kind === "escolher" && (
        <Choose
          mode={mode}
          onMode={setMode}
          data={collected.data}
          failed={collected.isError ? friendlyError(collected.error) : null}
          onRetry={() => void collected.refetch()}
        />
      )}
      {stage.kind === "preparando" && <Working progress={stage.progress} mode={mode} />}
      {stage.kind === "erro" && (
        <p role="alert" className="type-body m-0 text-danger-text">
          Não foi possível exportar. {stage.message}
        </p>
      )}
      {ready && <Done result={stage.result} saved={saved} onSave={(i) => void save(i)} />}
    </Sheet>
  );
}

function Choose({
  mode,
  onMode,
  data,
  failed,
  onRetry,
}: {
  mode: ExportMode;
  onMode: (mode: ExportMode) => void;
  data: CollectedData | undefined;
  failed: string | null;
  onRetry: () => void;
}) {
  return (
    <div className="flex flex-col gap-5">
      <div role="radiogroup" aria-label="O que exportar" className="flex flex-col gap-2.5">
        {OPTIONS.map((option) => {
          const on = option.mode === mode;
          return (
            <button
              key={option.mode}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onMode(option.mode)}
              className={cn(
                "flex items-start gap-3.5 rounded-lg px-4 py-3.5 text-left",
                on ? "border-[1.5px] border-brand bg-active" : "border-[1.5px] border-line bg-surface",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "mt-px flex size-[22px] shrink-0 items-center justify-center rounded-full border-2",
                  on ? "border-btn" : "border-checkbox",
                )}
              >
                {on && <span className="size-2.5 rounded-full bg-btn" />}
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-[15px] font-semibold text-fg">{option.title}</span>
                <span className="text-[13px] leading-[18px] text-fg-2">{option.description}</span>
                <span className="mt-0.5 text-[13px] font-semibold text-accent">
                  {failed ? "Tamanho indisponível" : sizeLine(data, option.mode)}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {failed && (
        <div role="alert" className="flex flex-wrap items-center gap-3">
          <p className="type-body m-0 text-danger-text">Não foi possível ler seus dados. {failed}</p>
          <Button variant="secondary" size="s" onClick={onRetry}>
            Tentar de novo
          </Button>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <span className="text-[13px] font-semibold text-fg">O que vai no arquivo</span>
        <ul className="m-0 grid list-none grid-cols-1 gap-x-4 gap-y-1.5 p-0 text-[13px] leading-[18px] md:grid-cols-2">
          {CONTENTS.map(([label, always]) => {
            const included = always || mode === "tudo";
            return (
              <li key={label} className={cn("flex items-start gap-2", included ? "text-fg" : "text-fg-2")}>
                {included ? (
                  <Check aria-hidden size={16} strokeWidth={2} className="mt-px shrink-0 text-success" />
                ) : (
                  <Minus aria-hidden size={16} strokeWidth={2} className="mt-px shrink-0" />
                )}
                <span>{included ? label : `${label} (fica de fora)`}</span>
              </li>
            );
          })}
        </ul>
      </div>

      <p className="m-0 rounded-md bg-surface-alt px-3.5 py-3 text-[13px] leading-[19px] text-accent">
        Do grupo e da equipe da extensão, vai só o que é seu. Precisa de internet: deixe o Lanima aberto até terminar.
      </p>
    </div>
  );
}

function Working({ progress, mode }: { progress: ExportProgress | null; mode: ExportMode }) {
  const status = !progress
    ? "Lendo seus dados…"
    : progress.part === 0
      ? "Fazendo os PDFs dos cadernos…"
      : progress.parts > 1
        ? `Preparando a parte ${progress.part} de ${progress.parts}…`
        : "Preparando o arquivo…";
  const percent = progress && progress.totalBytes > 0 ? (progress.doneBytes / progress.totalBytes) * 100 : 0;
  const steps = (Object.keys(STEP_LABELS) as ExportStep[]).filter(
    (step) => step === "dados" || (mode === "tudo" && (progress?.steps[step].total ?? 0) > 0),
  );
  return (
    <div className="flex flex-col gap-5">
      <p role="status" className="type-body m-0 text-fg-2">
        {status}
      </p>
      <div className="flex flex-col gap-2">
        <ProgressBar value={percent} label="Progresso da exportação" />
        {progress && progress.totalBytes > 0 && (
          <span className="text-[13px] text-fg-2 tabular-nums">
            {Math.round(percent)}% · {formatBytes(progress.doneBytes)} de {formatBytes(progress.totalBytes)}
          </span>
        )}
      </div>
      <ol aria-label="Etapas" className="m-0 flex list-none flex-col gap-3 p-0">
        {steps.map((step) => {
          const counts = progress?.steps[step];
          const done = !!counts && counts.done >= counts.total;
          const now = !done && progress?.current === step;
          return (
            <li key={step} className="flex min-h-7 items-center gap-3">
              <span
                aria-hidden
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-full",
                  done
                    ? "bg-success text-white"
                    : now
                      ? "animate-spin border-[3px] border-btn border-r-active motion-reduce:animate-none"
                      : "border-2 border-line-strong",
                )}
              >
                {done && <Check size={14} strokeWidth={2.5} />}
              </span>
              <span className={cn("flex-1 text-sm", now ? "font-semibold text-fg" : done ? "text-fg" : "text-fg-2")}>
                {STEP_LABELS[step]}
                <span className="sr-only">{done ? ": pronto" : now ? ": agora" : ": a seguir"}</span>
              </span>
              {counts && step !== "dados" && (
                <span className="text-[13px] text-fg-2 tabular-nums">
                  {counts.done} de {counts.total}
                </span>
              )}
            </li>
          );
        })}
      </ol>
      <p className="m-0 rounded-md bg-surface-alt px-3.5 py-3 text-[13px] leading-[19px] text-accent">
        Deixe o Lanima aberto nesta tela. Se ele fechar, é só começar de novo.
      </p>
    </div>
  );
}

function Done({
  result,
  saved,
  onSave,
}: {
  result: ExportResult;
  saved: ReadonlySet<number>;
  onSave: (index: number) => void;
}) {
  const total = result.parts.reduce((sum, p) => sum + p.blob.size, 0);
  const many = result.parts.length > 1;
  const left = result.leftOut.length;
  return (
    <div className="flex flex-col gap-4">
      <p className="type-body m-0 text-fg-2">
        {many ? `${formatBytes(total)} em ${result.parts.length} partes` : formatBytes(total)}
      </p>
      <ul aria-label="Partes" className="m-0 flex list-none flex-col gap-2.5 p-0">
        {result.parts.map((part, i) => {
          const done = saved.has(i);
          const size = formatBytes(part.blob.size);
          const which = many ? `parte ${i + 1} de ${result.parts.length}` : part.name;
          return (
            <li key={part.name} className="flex items-center gap-3 rounded-lg border border-line py-3 pr-3 pl-3.5">
              <span
                aria-hidden
                className="flex size-10 shrink-0 items-center justify-center rounded-md bg-surface-alt text-accent"
              >
                <FileArchive size={20} strokeWidth={1.75} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-semibold text-fg">
                  {many ? `Parte ${i + 1} de ${result.parts.length} · ${size}` : part.name}
                </span>
                <span className="text-xs text-fg-2">{many ? part.description : `${part.description} · ${size}`}</span>
              </span>
              {/* The name starts with the visible word, and says which part. */}
              <Button
                variant={done ? "secondary" : "primary"}
                size="s"
                onClick={() => onSave(i)}
                aria-label={done ? `Baixada: ${which}` : `Baixar ${which}`}
              >
                {done ? "Baixada" : "Baixar"}
              </Button>
            </li>
          );
        })}
      </ul>
      {left > 0 && (
        <p className="m-0 text-[13px] leading-[19px] text-warning-text">
          {left === 1 ? "1 item ficou de fora" : `${left} itens ficaram de fora`}: o LEIA-ME.txt diz{" "}
          {left === 1 ? "qual" : "quais"}.
        </p>
      )}
      <p className="m-0 text-[13px] leading-[19px] text-fg-2">
        {many && "Cada parte abre sozinha. "}No iPhone e no iPad, escolha “Salvar em Arquivos”.
      </p>
    </div>
  );
}
