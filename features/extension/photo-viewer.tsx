"use client";

import { ChevronLeft, ChevronRight, CloudOff, ImageOff, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type PointerEvent } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { toast } from "@/components/ui/toast";
import { useAuth } from "@/features/auth/auth-provider";
import { todayIn } from "@/lib/dates/calendar";
import { captionSchema, localParts } from "@/lib/extension/model";
import { useOnline } from "@/lib/hooks/use-online";
import { friendlyError } from "@/lib/supabase/errors";
import { dayTitle, photoTime, usePhotoUrl, type GalleryPhoto } from "./gallery-tab";
import { unqueue } from "./outbox";
import { useDeletePhoto, useSaveCaption } from "./queries";

interface PhotoViewerProps {
  photos: readonly GalleryPhoto[];
  /** The photo shown; null: closed. */
  index: number | null;
  onIndex: (index: number | null) => void;
}

/** Swipe this far (CSS px) to go to the next or the previous photo. */
const SWIPE_PX = 50;

/**
 * The gallery's full-screen viewer (section 7.8): swipe or the arrows (screen and keyboard) to move,
 * the caption to write or fix, and "Excluir".
 */
export function PhotoViewer({ photos, index, onIndex }: PhotoViewerProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const open = index !== null && photos[index] !== undefined;

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      aria-label="Foto da galeria"
      // React passes on the "close" of a dialog inside (the delete confirmation): only this one's counts.
      onClose={(event) => {
        if (event.target === event.currentTarget) onIndex(null);
      }}
      className="m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden border-0 bg-[#0B0F12] p-0 text-white backdrop:bg-black/80"
    >
      {open && <Viewer key={photos[index].id} photos={photos} index={index} onIndex={onIndex} />}
    </dialog>
  );
}

function Viewer({
  photos,
  index,
  onIndex,
}: {
  photos: readonly GalleryPhoto[];
  index: number;
  onIndex: (i: number | null) => void;
}) {
  const userId = useAuth().user?.id;
  const online = useOnline();
  const saveCaption = useSaveCaption();
  const remove = useDeletePhoto();
  const photo = photos[index];
  // Only who sent a photo changes its caption or deletes it.
  const mine = photo.queued || photo.user_id === userId;
  const { url, loading } = usePhotoUrl(photo);
  const [caption, setCaption] = useState(photo.caption ?? "");
  const [error, setError] = useState<string | undefined>();
  const [confirming, setConfirming] = useState(false);
  const start = useRef<number | null>(null);

  const go = (delta: number) => {
    const next = index + delta;
    if (next >= 0 && next < photos.length) onIndex(next);
  };

  // The arrow keys move between photos wherever the focus is (the last photo's "Próxima" button
  // goes away, and the focus with it), except while typing the caption.
  const count = photos.length;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement) return;
      const delta = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
      const next = index + delta;
      if (delta && next >= 0 && next < count) onIndex(next);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, count, onIndex]);
  const today = todayIn(new Date());
  const when = `${dayTitle(localParts(photo.taken_at).day, today)} · ${photoTime(photo.taken_at)}`;
  const changed = (caption.trim() || null) !== photo.caption;

  function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = captionSchema.safeParse(caption);
    if (!parsed.success) return setError(parsed.error.issues[0]?.message);
    saveCaption.mutate(
      { id: photo.id, caption: parsed.data || null },
      {
        onSuccess: () => toast({ title: "Legenda salva", tone: "success" }),
        onError: (failure) =>
          toast({ title: "Não foi possível salvar a legenda", description: friendlyError(failure), tone: "danger" }),
      },
    );
  }

  function deletePhoto() {
    setConfirming(false);
    if (!userId) return;
    const after = photos.length === 1 ? null : Math.min(index, photos.length - 2);
    if (photo.queued) {
      void unqueue(userId, photo.id);
      toast({ title: "Foto excluída" });
    } else {
      // A promise, not mutate's callbacks: this viewer goes away (it shows the next photo) before
      // the answer, and its callbacks would never run.
      remove.mutateAsync(photo).then(
        () => toast({ title: "Foto excluída" }),
        (failure: unknown) =>
          toast({ title: "Não foi possível excluir a foto", description: friendlyError(failure), tone: "danger" }),
      );
    }
    onIndex(after);
  }

  const onPointerDown = (event: PointerEvent) => {
    start.current = event.clientX;
  };
  const onPointerUp = (event: PointerEvent) => {
    if (start.current === null) return;
    const dx = event.clientX - start.current;
    start.current = null;
    if (Math.abs(dx) >= SWIPE_PX) go(dx < 0 ? 1 : -1);
  };

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-2 px-3 py-2 md:px-5">
        <button
          type="button"
          aria-label="Fechar"
          onClick={() => onIndex(null)}
          className="flex size-11 items-center justify-center rounded-full hover:bg-white/10"
        >
          <X aria-hidden size={22} strokeWidth={1.75} />
        </button>
        <span className="flex-1 text-sm text-white/80" aria-live="polite">
          {index + 1} de {photos.length}
        </span>
        {mine && (
          <button
            type="button"
            aria-label="Excluir foto"
            disabled={!photo.queued && !online}
            onClick={() => setConfirming(true)}
            className="flex size-11 items-center justify-center rounded-full hover:bg-white/10 disabled:opacity-40"
          >
            <Trash2 aria-hidden size={20} strokeWidth={1.75} />
          </button>
        )}
      </header>

      <div
        className="relative flex min-h-0 flex-1 touch-pan-y items-center justify-center select-none"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (start.current = null)}
      >
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element -- A local object URL: next/image can't optimize it.
          <img
            src={url}
            alt={photo.caption ?? "Foto sem legenda"}
            draggable={false}
            className="max-h-full max-w-full object-contain"
          />
        ) : loading ? (
          <span className="text-sm text-white/70">Carregando a foto…</span>
        ) : (
          <span className="flex flex-col items-center gap-2 text-sm text-white/70">
            <ImageOff aria-hidden size={32} strokeWidth={1.5} />
            Esta foto abre quando houver internet.
          </span>
        )}
        {index > 0 && (
          <button
            type="button"
            aria-label="Foto anterior"
            onClick={() => go(-1)}
            className="absolute left-2 flex size-12 items-center justify-center rounded-full bg-black/40 hover:bg-black/60 md:left-5"
          >
            <ChevronLeft aria-hidden size={26} strokeWidth={1.75} />
          </button>
        )}
        {index < photos.length - 1 && (
          <button
            type="button"
            aria-label="Próxima foto"
            onClick={() => go(1)}
            className="absolute right-2 flex size-12 items-center justify-center rounded-full bg-black/40 hover:bg-black/60 md:right-5"
          >
            <ChevronRight aria-hidden size={26} strokeWidth={1.75} />
          </button>
        )}
      </div>

      <footer className="flex flex-col gap-2 px-4 pt-3 pb-[max(env(safe-area-inset-bottom),16px)] md:px-6">
        <p className="m-0 text-[13px] text-white/75">
          {when}
          {!mine && ` · Foto de ${photo.author || "alguém da equipe"}`}
        </p>
        {!mine ? (
          photo.caption && <p className="m-0 text-sm text-white">{photo.caption}</p>
        ) : photo.queued ? (
          <p className="m-0 flex items-center gap-2 text-sm text-white/85">
            <CloudOff aria-hidden size={16} strokeWidth={2} />
            Na fila: sobe quando a conexão voltar. A legenda pode ser escrita depois.
          </p>
        ) : (
          <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
            <label className="flex min-w-0 flex-1 basis-60 flex-col gap-1 text-[13px] font-semibold">
              Legenda
              <input
                value={caption}
                maxLength={300}
                placeholder="O que aparece na foto"
                onChange={(e) => {
                  setCaption(e.target.value);
                  setError(undefined);
                }}
                aria-invalid={error ? true : undefined}
                className="h-11 rounded-md border border-white/25 bg-white/10 px-3.5 text-sm font-normal text-white placeholder:text-white/50 focus-visible:border-white"
              />
            </label>
            <Button type="submit" variant="inverse" disabled={!changed || !online || saveCaption.isPending}>
              Salvar legenda
            </Button>
            {error && <p className="m-0 w-full text-[13px] text-[#F08A84]">{error}</p>}
            {!online && <p className="m-0 w-full text-[13px] text-white/70">A legenda muda quando houver internet.</p>}
          </form>
        )}
      </footer>

      <ConfirmDialog
        open={confirming}
        title="Excluir esta foto?"
        description={
          photo.queued
            ? "Ela ainda não subiu: sai deste aparelho."
            : "Ela sai da galeria e libera espaço nos seus 250 MB."
        }
        confirmLabel="Excluir foto"
        danger
        onConfirm={deletePhoto}
        onClose={() => setConfirming(false)}
      />
    </div>
  );
}
