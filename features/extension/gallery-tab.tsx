"use client";

import { Camera, CloudOff, ImageOff, Images, ImagePlus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { cn } from "@/lib/cn";
import { spokenDate, type IsoDate } from "@/lib/dates/calendar";
import { localParts, weekdayShort, type PhotoRow } from "@/lib/extension/model";
import { formatBytes } from "@/lib/files/files";
import type { QueuedItem } from "./outbox";
import { usePhotoFile } from "./queries";

/** A photo as the gallery shows it: on the server, or still in this device's queue (with its file). */
export interface GalleryPhoto {
  id: string;
  project_id: string;
  storage_path: string;
  caption: string | null;
  taken_at: string;
  size_bytes: number;
  /** Who sent it (null: still in this device's queue, so hers). */
  user_id: string | null;
  /** In a team: the name of who sent it (shown when it isn't hers). */
  author?: string;
  queued: boolean;
  blob?: Blob;
}

/** The project's photos: the server's, plus those queued here that it doesn't have yet. */
export function projectPhotos(
  server: readonly PhotoRow[],
  queue: readonly QueuedItem[],
  projectId: string,
): GalleryPhoto[] {
  const onServer = server.filter((p) => p.project_id === projectId);
  const known = new Set(onServer.map((p) => p.id));
  const queued = queue.flatMap((q) =>
    q.kind === "photo" && q.photo.project_id === projectId && !known.has(q.id)
      ? [{ ...q.photo, user_id: null, queued: true, blob: q.blob }]
      : [],
  );
  return [...onServer.map((p) => ({ ...p, queued: false })), ...queued].sort((a, b) =>
    b.taken_at.localeCompare(a.taken_at),
  );
}

/** Object URLs of queued files, made once per file. */
const blobUrls = new WeakMap<Blob, string>();
function urlOf(blob: Blob): string {
  let url = blobUrls.get(blob);
  if (!url) {
    url = URL.createObjectURL(blob);
    blobUrls.set(blob, url);
  }
  return url;
}

/** The picture of a photo: its queued file, or the server's (kept on the device once seen). */
export function usePhotoUrl(photo: GalleryPhoto | null): { url: string | null; loading: boolean } {
  const file = usePhotoFile(photo && !photo.queued ? photo : null);
  if (!photo) return { url: null, loading: false };
  if (photo.blob) return { url: urlOf(photo.blob), loading: false };
  return { url: file.data ?? null, loading: file.isPending };
}

/** "Hoje, 28 de novembro" or "Sáb, 21 de novembro" (the year only when it isn't this one). */
export function dayTitle(day: IsoDate, today: IsoDate): string {
  const spoken = spokenDate(day);
  const date = day.slice(0, 4) === today.slice(0, 4) ? spoken.replace(/ de \d{4}$/, "") : spoken;
  if (day === today) return `Hoje, ${date}`;
  const weekday = weekdayShort(day);
  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)}, ${date}`;
}

/** "8h12" */
export function photoTime(iso: string): string {
  const [h, m] = localParts(iso).time.split(":");
  return `${Number(h)}h${m}`;
}

export function PhotoThumb({
  photo,
  className,
  iconSize = 26,
}: {
  photo: GalleryPhoto;
  className?: string;
  iconSize?: number;
}) {
  const { url, loading } = usePhotoUrl(photo);
  return (
    <span className={cn("relative flex items-center justify-center overflow-hidden bg-active", className)}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- A local object URL: next/image can't optimize it.
        <img src={url} alt="" className="size-full object-cover" />
      ) : loading ? (
        <span aria-hidden className="size-full animate-pulse bg-subtle motion-reduce:animate-none" />
      ) : (
        <ImageOff aria-hidden size={iconSize} strokeWidth={1.5} className="text-accent" />
      )}
    </span>
  );
}

interface GalleryTabProps {
  photos: readonly GalleryPhoto[];
  today: IsoDate;
  onOpen: (index: number) => void;
  onPick: () => void;
  onCamera: () => void;
}

/** Galeria (approved drawing): by day, with caption and time; queued photos marked "Na fila". */
export function GalleryTab({ photos, today, onOpen, onPick, onCamera }: GalleryTabProps) {
  const [order, setOrder] = useState<"recentes" | "antigas">("recentes");
  if (photos.length === 0) {
    return (
      <EmptyState
        icon={Images}
        title="Nenhuma foto ainda"
        description="Registre as ações do projeto: as fotos vão para o relatório final. Sem internet, elas ficam na fila e sobem depois."
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button icon={ImagePlus} onClick={onPick}>
              Enviar fotos
            </Button>
            <Button variant="secondary" icon={Camera} onClick={onCamera}>
              Tirar foto
            </Button>
          </div>
        }
      />
    );
  }

  const ordered = order === "recentes" ? photos : [...photos].reverse();
  const days = new Map<string, { photo: GalleryPhoto; index: number }[]>();
  for (const photo of ordered) {
    const day = localParts(photo.taken_at).day;
    days.set(day, [...(days.get(day) ?? []), { photo, index: photos.indexOf(photo) }]);
  }
  const bytes = photos.reduce((sum, p) => sum + p.size_bytes, 0);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="type-body m-0 text-fg-2">
          {photos.length === 1 ? "1 foto" : `${photos.length} fotos`} · {formatBytes(bytes)}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="s" icon={Camera} onClick={onCamera}>
            Tirar foto
          </Button>
          <SegmentedControl
            label="Ordem"
            options={[
              { value: "recentes", label: "Mais recentes" },
              { value: "antigas", label: "Mais antigas" },
            ]}
            value={order}
            onChange={setOrder}
          />
        </div>
      </div>
      {[...days.entries()].map(([day, list]) => (
        <section key={day} aria-label={dayTitle(day as IsoDate, today)} className="flex flex-col gap-3">
          <h2 className="m-0 text-[15px] font-semibold text-fg">
            {dayTitle(day as IsoDate, today)}{" "}
            <span className="font-medium text-fg-2">· {list.length === 1 ? "1 foto" : `${list.length} fotos`}</span>
          </h2>
          <ul className="m-0 grid list-none grid-cols-2 gap-3.5 p-0 md:grid-cols-4 xl:grid-cols-5">
            {list.map(({ photo, index }) => (
              <li key={photo.id} className="flex min-w-0 flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => onOpen(index)}
                  aria-label={`Abrir foto: ${photo.caption ?? "sem legenda"}`}
                  className="relative cursor-zoom-in overflow-hidden rounded-[14px]"
                >
                  <PhotoThumb photo={photo} className="aspect-[4/3] w-full" />
                  {photo.queued && (
                    <span className="absolute bottom-2 left-2 inline-flex h-6 items-center gap-1 rounded-full bg-surface px-2.5 text-xs font-semibold text-fg shadow-[0_1px_3px_rgba(0,0,0,0.15)]">
                      <CloudOff aria-hidden size={14} strokeWidth={2} />
                      Na fila
                    </span>
                  )}
                </button>
                <span
                  className={cn(
                    "truncate text-[13px] leading-[18px]",
                    photo.caption ? "font-medium text-fg" : "font-semibold text-accent",
                  )}
                >
                  {photo.caption ?? (photo.queued ? "Sem legenda" : "Adicionar legenda")}
                </span>
                <span className="-mt-1 text-xs text-fg-2">
                  {photoTime(photo.taken_at)}
                  {photo.queued && " · sobe quando a conexão voltar"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** "Galeria · 24 fotos" on the board's side column, with the last six. */
export function GalleryPreviewCard({ photos, onSeeAll }: { photos: readonly GalleryPhoto[]; onSeeAll: () => void }) {
  return (
    <Card padding="compact" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="m-0 text-base font-semibold text-fg">Galeria</h2>
        <Button variant="ghost" size="s" onClick={onSeeAll}>
          {photos.length === 1 ? "1 foto" : `${photos.length} fotos`}
        </Button>
      </div>
      {photos.length === 0 ? (
        <p className="type-caption m-0 text-fg-2">Nenhuma foto ainda.</p>
      ) : (
        <div className="grid grid-cols-3 gap-1.5">
          {photos.slice(0, 6).map((photo) => (
            <PhotoThumb key={photo.id} photo={photo} iconSize={20} className="aspect-square rounded-md" />
          ))}
        </div>
      )}
    </Card>
  );
}
