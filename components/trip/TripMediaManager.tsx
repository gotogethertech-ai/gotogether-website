"use client";

import { useEffect, useRef, useState } from "react";
import { SmartImage } from "@/components/ui/SmartImage";
import { deleteTripMedia, listTripMedia, reorderTripMedia, uploadTripMedia, type TripMedia } from "@/lib/real-trip-media";

/**
 * Host → Manage trip → Photos. Upload up to 12 photos + 1 video, reorder
 * (first photo becomes the cover on cards and the trip page), delete.
 * Photos are compressed in the browser before upload.
 */
export function TripMediaManager({ tripId, userId }: { tripId: string; userId: string }) {
  const [media, setMedia] = useState<TripMedia[] | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [uploading, setUploading] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    listTripMedia(tripId).then((r) => {
      if (cancelled) return;
      setMedia(r.media);
      setUnavailable(r.unavailable);
    });
    return () => {
      cancelled = true;
    };
  }, [tripId]);

  const images = (media ?? []).filter((m) => m.media_type === "image");
  const video = (media ?? []).find((m) => m.media_type === "video");

  async function handleFiles(list: FileList | File[]) {
    const files = Array.from(list);
    if (!files.length) return;
    setError(null);
    const room = 12 - images.length;
    const imgs = files.filter((f) => f.type.startsWith("image/")).slice(0, Math.max(0, room));
    const vids = video ? [] : files.filter((f) => f.type.startsWith("video/")).slice(0, 1);
    const queue = [...imgs, ...vids];
    if (!queue.length) {
      setError(room <= 0 ? "You've reached 12 photos. Remove one to add more." : "Choose photos (JPG, PNG, WebP) or an MP4 video.");
      return;
    }
    setUploading({ done: 0, total: queue.length });
    let order = media?.length ?? 0;
    const added: TripMedia[] = [];
    for (const f of queue) {
      const res = await uploadTripMedia(userId, tripId, f, order++);
      if (res.error) {
        setError(res.error);
        break;
      }
      if (res.media) added.push(res.media);
      setUploading((u) => (u ? { ...u, done: u.done + 1 } : u));
    }
    setMedia((m) => [...(m ?? []), ...added]);
    setUploading(null);
  }

  async function remove(item: TripMedia) {
    if (!window.confirm("Remove this from the trip gallery?")) return;
    const err = await deleteTripMedia(item);
    if (err) return setError(err);
    setMedia((m) => (m ?? []).filter((x) => x.id !== item.id));
  }

  async function makeCover(item: TripMedia) {
    const next = [item, ...images.filter((x) => x.id !== item.id), ...(video ? [video] : [])];
    setMedia(next);
    const err = await reorderTripMedia(next);
    if (err) setError(err);
  }

  if (unavailable) {
    return (
      <div className="rounded-2xl border border-dashed border-border p-8 text-center text-[13.5px] text-text-tertiary">
        Trip photo uploads are launching soon.
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4">
        <h2 className="font-display text-[18px] font-bold">Trip photos & video</h2>
        <p className="text-[13px] text-text-tertiary">
          Great photos get far more joins. Add up to 12 photos and one short video. The first photo is your cover
          everywhere on GoTogether.
        </p>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          handleFiles(e.dataTransfer.files);
        }}
        className={`mb-5 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-8 text-center transition-colors ${
          dragOver ? "border-primary bg-tile-blue" : "border-border bg-surface-alt"
        }`}
      >
        <p className="text-[28px]">📸</p>
        <p className="mt-1 text-[14px] font-semibold">Drag photos here, or</p>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={!!uploading}
          className="mt-2 rounded-full bg-primary px-5 py-2.5 text-[13.5px] font-bold text-white disabled:opacity-60"
        >
          {uploading ? `Uploading ${uploading.done + 1} of ${uploading.total}…` : "Choose files"}
        </button>
        <p className="mt-2 text-[11.5px] text-text-muted">
          JPG, PNG or WebP · MP4 video up to 30 MB · {images.length}/12 photos{video ? " · 1 video" : ""}
        </p>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files) handleFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      {error && <p className="mb-4 rounded-xl bg-[oklch(97%_0.02_25)] px-4 py-3 text-[13px] font-semibold text-danger">{error}</p>}

      {media === null ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="aspect-[4/3] rounded-xl skeleton" />
          ))}
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {images.map((m, i) => (
            <li key={m.id} className="group relative aspect-[4/3] overflow-hidden rounded-xl bg-surface-hover">
              <SmartImage src={m.url} alt="" fill sizes="240px" className="object-cover" />
              {i === 0 && (
                <span className="absolute top-2 left-2 rounded-full bg-accent px-2 py-0.5 text-[10.5px] font-bold text-white">Cover</span>
              )}
              <div className="absolute inset-x-0 bottom-0 flex justify-between gap-1 bg-[linear-gradient(180deg,transparent,oklch(10%_0.02_255/0.7))] p-2 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
                {i !== 0 ? (
                  <button onClick={() => makeCover(m)} className="rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-bold text-text-primary">
                    Make cover
                  </button>
                ) : (
                  <span />
                )}
                <button onClick={() => remove(m)} className="rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-bold text-danger">
                  Remove
                </button>
              </div>
            </li>
          ))}
          {video && (
            <li className="relative aspect-[4/3] overflow-hidden rounded-xl bg-black">
              <video src={video.url} muted playsInline className="h-full w-full object-cover" />
              <span className="absolute top-2 left-2 rounded-full bg-black/60 px-2 py-0.5 text-[10.5px] font-bold text-white">▶ Video</span>
              <button
                onClick={() => remove(video)}
                className="absolute right-2 bottom-2 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-bold text-danger"
              >
                Remove
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
