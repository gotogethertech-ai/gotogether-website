import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/database.types";
import { isMissingRelation } from "@/lib/travel-plans";

/** Trip photo/video gallery — organiser uploads (browser side). */

export type TripMedia = Database["public"]["Tables"]["trip_media"]["Row"];

const BUCKET = "trip-media";
const MAX_IMAGE_EDGE = 2000;
const MAX_VIDEO_BYTES = 30 * 1024 * 1024;

/**
 * Downscale + re-encode a photo in the browser (longest edge 2000px, WebP
 * ~82%) so a 6 MB phone photo uploads as ~400 KB and loads fast for
 * visitors. Falls back to the original file if the browser can't encode.
 */
export async function compressImage(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_IMAGE_EDGE / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, w, h);
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/webp", 0.82));
    return blob && blob.size < file.size ? blob : file;
  } catch {
    return file;
  }
}

export async function listTripMedia(tripId: string): Promise<{ media: TripMedia[]; unavailable: boolean }> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("trip_media")
    .select("*")
    .eq("trip_id", tripId)
    .order("display_order", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) return { media: [], unavailable: isMissingRelation(error) };
  return { media: data ?? [], unavailable: false };
}

export async function uploadTripMedia(
  userId: string,
  tripId: string,
  file: File,
  displayOrder: number
): Promise<{ media?: TripMedia; error?: string }> {
  const isVideo = file.type.startsWith("video/");
  if (!isVideo && !file.type.startsWith("image/")) return { error: "Only photos and videos can be uploaded." };
  if (isVideo && file.size > MAX_VIDEO_BYTES) return { error: "Videos must be under 30 MB. Try a shorter clip." };

  const body = isVideo ? file : await compressImage(file);
  const ext = isVideo ? (file.type === "video/webm" ? "webm" : "mp4") : body.type === "image/webp" ? "webp" : (file.name.split(".").pop() || "jpg").toLowerCase();
  const path = `${userId}/${tripId}/${crypto.randomUUID()}.${ext}`;

  const supabase = createClient();
  const { error: upErr } = await supabase.storage
    .from(BUCKET)
    .upload(path, body, { contentType: body.type || file.type, cacheControl: "31536000", upsert: false });
  if (upErr) return { error: upErr.message.includes("Bucket not found") ? "Photo uploads are launching soon." : upErr.message };

  const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(path);
  const { data, error } = await supabase
    .from("trip_media")
    .insert({
      trip_id: tripId,
      uploaded_by: userId,
      media_type: isVideo ? "video" : "image",
      url: pub.publicUrl,
      storage_path: path,
      display_order: displayOrder,
    })
    .select("*")
    .single();
  if (error) {
    await supabase.storage.from(BUCKET).remove([path]);
    return { error: isMissingRelation(error) ? "Photo uploads are launching soon." : error.message.replace(/^ERROR:\s*/, "") };
  }
  return { media: data };
}

export async function deleteTripMedia(item: TripMedia): Promise<string | null> {
  const supabase = createClient();
  const { error } = await supabase.from("trip_media").delete().eq("id", item.id);
  if (error) return error.message;
  if (item.storage_path) await supabase.storage.from(BUCKET).remove([item.storage_path]);
  return null;
}

/** Persist a new order (index = display_order). First photo = cover. */
export async function reorderTripMedia(items: TripMedia[]): Promise<string | null> {
  const supabase = createClient();
  const results = await Promise.all(
    items.map((m, i) => supabase.from("trip_media").update({ display_order: i }).eq("id", m.id))
  );
  return results.find((r) => r.error)?.error?.message ?? null;
}

/** Staff-only: upload a destination cover to trip-media/destinations/{slug}/… */
export async function uploadDestinationCover(slug: string, file: File): Promise<{ url?: string; error?: string }> {
  const body = await compressImage(file);
  const path = `destinations/${slug || "misc"}/${crypto.randomUUID()}.${body.type === "image/webp" ? "webp" : "jpg"}`;
  const supabase = createClient();
  const { error } = await supabase.storage.from(BUCKET).upload(path, body, { contentType: body.type, cacheControl: "31536000" });
  if (error) return { error: error.message.includes("Bucket not found") ? "Apply the trip-media migration to enable uploads." : error.message };
  return { url: supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl };
}
