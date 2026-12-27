import { createClient } from "@/lib/supabase/client";

const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
  "image/bmp",
]);
const ALLOWED_IMAGE_EXT = /\.(jpe?g|png|webp|gif|avif|bmp)$/i;
const MAX_RAW_IMAGE_BYTES = 20 * 1024 * 1024; // 20 MB raw input (compressed before upload)
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB max uploaded payload

export type MediaFolder =
  | "avatars"
  | "covers"
  | "posts"
  | "projects"
  | "attachments";

export interface UploadMediaResult {
  url: string | null;
  error: string | null;
  originalBytes?: number;
  compressedBytes?: number;
  savedPercent?: number;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getFolderMaxBounds(folder: MediaFolder): {
  maxWidth: number;
  maxHeight: number;
} {
  switch (folder) {
    case "avatars":
      return { maxWidth: 512, maxHeight: 512 };
    case "covers":
      return { maxWidth: 1440, maxHeight: 540 };
    default:
      // Projects, posts, attachments
      return { maxWidth: 1280, maxHeight: 960 };
  }
}

async function decodeImageSource(file: File): Promise<{
  width: number;
  height: number;
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        width: bitmap.width,
        height: bitmap.height,
        draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fallback to HTMLImageElement below
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not decode image."));
      el.src = objectUrl;
    });
    return {
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mime: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mime, quality);
  });
}

/**
 * Compresses raster images client-side using WebP (JPEG fallback) until at least
 * 80% smaller than the original file size (<= 20% of real size), or smallest achievable.
 */
async function compressImageToTarget(
  file: File,
  folder: MediaFolder
): Promise<File> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return file;
  }

  const originalBytes = file.size;
  // Minimum 8 KB floor so tiny thumbnails do not degrade into unreadable artifacts
  const targetBytes = Math.max(8 * 1024, Math.floor(originalBytes * 0.2));

  let source: Awaited<ReturnType<typeof decodeImageSource>> | null = null;
  try {
    source = await decodeImageSource(file);
    if (source.width <= 0 || source.height <= 0) return file;

    const { maxWidth, maxHeight } = getFolderMaxBounds(folder);
    const fitScale = Math.min(
      1,
      maxWidth / source.width,
      maxHeight / source.height
    );
    const baseW = Math.max(1, Math.round(source.width * fitScale));
    const baseH = Math.max(1, Math.round(source.height * fitScale));

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;

    // Progressive (scale, quality) passes: stops as soon as >= 80% reduction is achieved
    const passes: [number, number][] = [
      [1.0, 0.72],
      [1.0, 0.5],
      [0.85, 0.36],
      [0.68, 0.3],
      [0.52, 0.26],
      [0.38, 0.22],
      [0.28, 0.18],
    ];

    let bestBlob: Blob | null = null;
    for (const [scale, quality] of passes) {
      const w = Math.max(64, Math.round(baseW * scale));
      const h = Math.max(64, Math.round(baseH * scale));
      canvas.width = w;
      canvas.height = h;
      ctx.clearRect(0, 0, w, h);
      source.draw(ctx, w, h);

      let blob = await canvasToBlob(canvas, "image/webp", quality);
      if (!blob || (blob.type !== "image/webp" && blob.size >= originalBytes)) {
        blob = await canvasToBlob(canvas, "image/jpeg", quality);
      }
      if (!blob) continue;

      if (!bestBlob || blob.size < bestBlob.size) {
        bestBlob = blob;
      }
      if (blob.size <= targetBytes) {
        bestBlob = blob;
        break;
      }
    }

    if (!bestBlob || bestBlob.size >= originalBytes) {
      return file;
    }

    const outExt = bestBlob.type === "image/webp" ? ".webp" : ".jpg";
    const baseName = file.name.replace(/\.[^.]+$/, "") || "image";
    return new File([bestBlob], `${baseName}${outExt}`, {
      type: bestBlob.type,
      lastModified: Date.now(),
    });
  } catch {
    return file;
  } finally {
    source?.cleanup();
  }
}

export async function uploadUserMedia(
  userId: string,
  folder: MediaFolder,
  file: File,
  allowAnyFile = false
): Promise<UploadMediaResult> {
  const hasValidMime = ALLOWED_IMAGE_TYPES.has(file.type.toLowerCase());
  const hasValidExt = ALLOWED_IMAGE_EXT.test(file.name);
  const isImage = hasValidMime || hasValidExt;

  if (!allowAnyFile && !isImage) {
    return {
      url: null,
      error: "Only JPEG, PNG, WEBP, GIF, AVIF, or BMP images are supported.",
    };
  }

  const maxInitialBytes = isImage ? MAX_RAW_IMAGE_BYTES : MAX_UPLOAD_BYTES;
  if (file.size > maxInitialBytes) {
    return {
      url: null,
      error: isImage
        ? "Image exceeds the 20 MB maximum raw size."
        : "File exceeds the 5 MB upload limit.",
    };
  }

  const originalBytes = file.size;
  const uploadFile = isImage ? await compressImageToTarget(file, folder) : file;
  const compressedBytes = uploadFile.size;
  const savedPercent =
    originalBytes > 0 && compressedBytes < originalBytes
      ? Math.round(((originalBytes - compressedBytes) / originalBytes) * 100)
      : 0;

  if (uploadFile.size > MAX_UPLOAD_BYTES) {
    return {
      url: null,
      error: "Compressed file still exceeds the 5 MB upload limit.",
    };
  }

  try {
    const supabase = createClient();
    const safeName = uploadFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const path = `${userId}/${folder}/${Date.now()}_${safeName}`;

    const { error: uploadError } = await supabase.storage
      .from("devconnect-media")
      .upload(path, uploadFile, {
        upsert: true,
        contentType: uploadFile.type || undefined,
      });

    if (uploadError) {
      if (uploadError.message.toLowerCase().includes("bucket")) {
        return {
          url: null,
          error:
            "Storage bucket 'devconnect-media' was not found. Run 003_full_platform.sql in Supabase SQL Editor or create a public 'devconnect-media' bucket in Storage.",
        };
      }
      return { url: null, error: uploadError.message };
    }

    const { data } = supabase.storage
      .from("devconnect-media")
      .getPublicUrl(path);

    return {
      url: data.publicUrl,
      error: null,
      originalBytes,
      compressedBytes,
      savedPercent,
    };
  } catch (err) {
    return {
      url: null,
      error: err instanceof Error ? err.message : "Upload failed.",
    };
  }
}

export async function saveProfileMedia(
  userId: string,
  kind: "avatars" | "covers",
  url: string | null
): Promise<{ error: string | null }> {
  try {
    const supabase = createClient();
    const field = kind === "avatars" ? "avatar_url" : "cover_url";

    const { error: dbErr } = await supabase
      .from("profiles")
      .upsert({ id: userId, [field]: url }, { onConflict: "id" });

    if (dbErr) {
      return { error: dbErr.message };
    }

    if (kind === "avatars") {
      await supabase.auth.updateUser({
        data: { avatar_url: url },
      });
    }

    return { error: null };
  } catch (err) {
    return {
      error:
        err instanceof Error ? err.message : "Could not update profile media.",
    };
  }
}

export async function emitNotification(params: {
  userId: string;
  actorId: string;
  type: string;
  title: string;
  body?: string;
  link?: string;
}): Promise<void> {
  if (params.userId === params.actorId) return;
  try {
    const supabase = createClient();
    await supabase.from("notifications").insert({
      user_id: params.userId,
      actor_id: params.actorId,
      type: params.type,
      title: params.title,
      body: params.body ?? null,
      link: params.link ?? null,
    });
  } catch {
    // Gracefully skip if notifications table is not migrated yet
  }
}

