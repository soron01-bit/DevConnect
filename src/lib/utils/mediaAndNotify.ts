import { createClient } from "@/lib/supabase/client";

const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

export async function uploadUserMedia(
  userId: string,
  folder: "avatars" | "covers" | "posts" | "projects" | "attachments",
  file: File,
  allowAnyFile = false
): Promise<{ url: string | null; error: string | null }> {
  if (file.size > MAX_UPLOAD_BYTES) {
    return { url: null, error: "File exceeds the 5 MB upload limit." };
  }

  if (!allowAnyFile && !ALLOWED_IMAGE_TYPES.has(file.type)) {
    return {
      url: null,
      error: "Only JPEG, PNG, WEBP, or GIF images are supported.",
    };
  }

  try {
    const supabase = createClient();
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const path = `${userId}/${folder}/${Date.now()}_${safeName}`;

    const { error: uploadError } = await supabase.storage
      .from("devconnect-media")
      .upload(path, file, { upsert: true });

    if (uploadError) {
      return { url: null, error: uploadError.message };
    }

    const { data } = supabase.storage
      .from("devconnect-media")
      .getPublicUrl(path);

    return { url: data.publicUrl, error: null };
  } catch (err) {
    return {
      url: null,
      error: err instanceof Error ? err.message : "Upload failed.",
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

