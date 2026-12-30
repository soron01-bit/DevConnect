"use client";

import React, { useState } from "react";
import { cn } from "@/lib/utils/cn";

export function Card({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-white/10 bg-[#111116]/85 shadow-[0_12px_40px_rgba(0,0,0,0.45)] backdrop-blur-xl",
        className
      )}
      {...props}
    />
  );
}

export function Badge({
  variant = "default",
  className,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & {
  variant?: "default" | "amber" | "success" | "muted";
}) {
  const styles = {
    default: "border-white/12 bg-white/[0.05] text-zinc-300",
    amber: "border-[#D49B4B]/35 bg-[#F5A623]/12 text-[#FFF3DC]",
    success: "border-emerald-400/30 bg-emerald-500/12 text-emerald-300",
    muted: "border-white/8 bg-white/[0.03] text-zinc-400",
  }[variant];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide",
        styles,
        className
      )}
      {...props}
    />
  );
}

export function Avatar({
  name,
  src,
  size = "md",
  className,
}: {
  name: string;
  src?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const dims =
    size === "sm"
      ? "h-8 w-8 text-xs"
      : size === "lg"
      ? "h-14 w-14 text-lg"
      : "h-10 w-10 text-sm";

  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("") || "D";

  if (src && failedSrc !== src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={name}
        onError={() => setFailedSrc(src)}
        className={cn(
          "shrink-0 rounded-full border border-[#D49B4B]/35 object-cover",
          dims,
          className
        )}
      />
    );
  }

  return (
    <div
      aria-label={name}
      className={cn(
        "devconnect-avatar-fallback flex shrink-0 items-center justify-center rounded-full border border-[#D49B4B]/35 bg-gradient-to-br from-[#2A2216] via-[#191714] to-[#111115] font-display font-semibold text-[#FFF3DC]",
        dims,
        className
      )}
    >
      {initials}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-xl bg-white/[0.06]",
        className
      )}
    />
  );
}

