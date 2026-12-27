"use client";

import React, { useRef, useState } from "react";
import { Camera, ImagePlus, Loader2, Trash2 } from "lucide-react";
import { Avatar } from "@/components/ui/primitives";
import { saveProfileMedia, uploadUserMedia } from "@/lib/utils/mediaAndNotify";

interface MediaUploadHookArgs {
  userId: string;
  kind: "avatars" | "covers";
  persistImmediately: boolean;
  onChange: (nextUrl: string | null) => void;
  onStatus?: (status: { tone: "success" | "error"; text: string }) => void;
}

function useProfileMediaActions({
  userId,
  kind,
  persistImmediately,
  onChange,
  onStatus,
}: MediaUploadHookArgs) {
  const [busy, setBusy] = useState(false);

  const handleFile = async (file?: File | null) => {
    if (!file) return;
    setBusy(true);
    try {
      const { url, error: uploadErr, savedPercent } = await uploadUserMedia(
        userId,
        kind,
        file
      );
      if (uploadErr || !url) {
        onStatus?.({
          tone: "error",
          text: uploadErr ?? "Failed to upload image.",
        });
        return;
      }

      if (persistImmediately) {
        const { error: dbErr } = await saveProfileMedia(userId, kind, url);
        if (dbErr) {
          onStatus?.({ tone: "error", text: dbErr });
          return;
        }
      }

      const savedNote =
        savedPercent && savedPercent > 0 ? ` (compressed ${savedPercent}%)` : "";
      onChange(url);
      onStatus?.({
        tone: "success",
        text:
          kind === "avatars"
            ? `Profile photo updated${savedNote}.`
            : `Cover banner updated${savedNote}.`,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async () => {
    setBusy(true);
    try {
      if (persistImmediately) {
        const { error: dbErr } = await saveProfileMedia(userId, kind, null);
        if (dbErr) {
          onStatus?.({ tone: "error", text: dbErr });
          return;
        }
      }
      onChange(null);
      onStatus?.({
        tone: "success",
        text:
          kind === "avatars"
            ? "Profile photo removed."
            : "Cover banner removed.",
      });
    } finally {
      setBusy(false);
    }
  };

  return { busy, handleFile, handleRemove };
}

interface ProfilePhotoControlProps {
  userId: string;
  fullName: string;
  avatarUrl: string | null;
  onChange: (nextUrl: string | null) => void;
  onStatus?: (status: { tone: "success" | "error"; text: string }) => void;
  persistImmediately?: boolean;
  label?: string;
}

/**
 * Reusable profile photo uploader with preview, file validation, loading state, and remove action.
 */
export function ProfilePhotoControl({
  userId,
  fullName,
  avatarUrl,
  onChange,
  onStatus,
  persistImmediately = true,
  label = "Profile Photo",
}: ProfilePhotoControlProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { busy, handleFile, handleRemove } = useProfileMediaActions({
    userId,
    kind: "avatars",
    persistImmediately,
    onChange,
    onStatus,
  });

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#0B0B10]/80 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-4">
        <div className="relative">
          <Avatar
            name={fullName || "Developer"}
            src={avatarUrl}
            size="lg"
            className="h-16 w-16 ring-2 ring-[#F5A623]/25"
          />
          {busy && (
            <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/65">
              <Loader2 className="h-5 w-5 animate-spin text-[#F5A623]" />
            </div>
          )}
        </div>
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[#FFF3DC]">{label}</p>
          <p className="text-[11px] text-zinc-400">
            JPEG, PNG, WEBP, GIF, or AVIF up to 5 MB.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            void handleFile(file);
          }}
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center gap-2 rounded-xl border border-[#D49B4B]/40 bg-[#F5A623]/12 px-3.5 py-2 text-xs font-semibold text-[#FFF3DC] transition-colors hover:bg-[#F5A623]/20 disabled:opacity-50"
        >
          {busy ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#F5A623]" />
          ) : (
            <Camera className="h-3.5 w-3.5 text-[#F5A623]" />
          )}
          <span>{avatarUrl ? "Change Photo" : "Upload Photo"}</span>
        </button>

        {avatarUrl && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleRemove()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 px-3 py-2 text-xs font-medium text-zinc-400 transition-colors hover:border-red-400/30 hover:text-red-300 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Remove</span>
          </button>
        )}
      </div>
    </div>
  );
}

interface ProfileCoverControlProps {
  userId: string;
  fullName: string;
  coverUrl: string | null;
  onChange: (nextUrl: string | null) => void;
  onStatus?: (status: { tone: "success" | "error"; text: string }) => void;
  persistImmediately?: boolean;
}

/**
 * Reusable profile cover banner uploader with preview and remove action.
 */
export function ProfileCoverControl({
  userId,
  fullName,
  coverUrl,
  onChange,
  onStatus,
  persistImmediately = true,
}: ProfileCoverControlProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { busy, handleFile, handleRemove } = useProfileMediaActions({
    userId,
    kind: "covers",
    persistImmediately,
    onChange,
    onStatus,
  });

  return (
    <div className="space-y-3 rounded-2xl border border-white/10 bg-[#0B0B10]/80 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-[#FFF3DC]">Cover Banner</p>
          <p className="text-[11px] text-zinc-400">
            Wide banner displayed at the top of your developer profile.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              void handleFile(file);
            }}
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-[#F5A623]/40 disabled:opacity-50"
          >
            {busy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#F5A623]" />
            ) : (
              <ImagePlus className="h-3.5 w-3.5 text-[#F5A623]" />
            )}
            <span>{coverUrl ? "Change Cover" : "Upload Cover"}</span>
          </button>
          {coverUrl && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleRemove()}
              className="inline-flex items-center gap-1 rounded-xl border border-white/10 px-2.5 py-1.5 text-xs text-zinc-400 hover:border-red-400/30 hover:text-red-300 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="relative h-24 w-full overflow-hidden rounded-xl border border-white/8 bg-gradient-to-r from-[#21180E] via-[#13131A] to-[#1A1612]">
        {coverUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={coverUrl}
            alt={`${fullName} cover preview`}
            className="h-full w-full object-cover"
          />
        )}
        {busy && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/60">
            <Loader2 className="h-5 w-5 animate-spin text-[#F5A623]" />
          </div>
        )}
      </div>
    </div>
  );
}

