"use client";

import { compressPhoto } from "@/features/files/reader";
import { MAX_FILE_BYTES } from "@/lib/files/files";
import { queuePhoto } from "./outbox";

export interface AddedPhotos {
  added: number;
  refused: { name: string; reason: string }[];
}

/**
 * "Enviar fotos" (section 7.8): each picked photo is compressed here (longest side 1600 px, about
 * 400 KB) and queued with its date; the watcher sends it now or when the network is back.
 */
export async function addPhotos(userId: string, projectId: string, files: readonly File[]): Promise<AddedPhotos> {
  const result: AddedPhotos = { added: 0, refused: [] };
  for (const file of files) {
    if (!file.type.startsWith("image/")) {
      result.refused.push({ name: file.name, reason: "Não é uma foto." });
      continue;
    }
    if (file.size > MAX_FILE_BYTES) {
      result.refused.push({ name: file.name, reason: "Passa de 25 MB." });
      continue;
    }
    try {
      const { blob } = await compressPhoto(file);
      const id = crypto.randomUUID();
      // The camera's file is made now; a picked one keeps the day it was taken (as the system says).
      const taken = file.lastModified > 0 ? new Date(file.lastModified) : new Date();
      await queuePhoto(
        userId,
        {
          id,
          project_id: projectId,
          mime_type: blob.type === "image/webp" ? "image/webp" : "image/jpeg",
          size_bytes: blob.size,
          storage_path: `${userId}/${id}`,
          caption: null,
          taken_at: taken.toISOString(),
        },
        blob,
      );
      result.added += 1;
    } catch (error) {
      result.refused.push({
        name: file.name,
        reason: error instanceof Error ? error.message : "Não foi possível abrir esta foto.",
      });
    }
  }
  return result;
}
