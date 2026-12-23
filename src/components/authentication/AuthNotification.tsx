"use client";

import React from "react";
import { motion } from "framer-motion";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

export type NotificationTone = "error" | "success" | "info";

interface AuthNotificationProps {
  tone: NotificationTone;
  title?: string;
  message: string;
  onDismiss?: () => void;
}

const TONE_STYLES: Record<
  NotificationTone,
  {
    wrapper: string;
    iconColor: string;
    titleColor: string;
    Icon: typeof AlertCircle;
  }
> = {
  error: {
    wrapper:
      "border-red-400/30 bg-red-950/45 text-red-100 shadow-[0_8px_24px_rgba(239,68,68,0.12)]",
    iconColor: "text-red-400",
    titleColor: "text-red-200",
    Icon: AlertCircle,
  },
  success: {
    wrapper:
      "border-[#F5A623]/35 bg-[#241D13]/75 text-[#FFF3DC] shadow-[0_8px_28px_rgba(245,166,35,0.16)]",
    iconColor: "text-[#F5A623]",
    titleColor: "text-[#FFF3DC]",
    Icon: CheckCircle2,
  },
  info: {
    wrapper:
      "border-[#D49B4B]/28 bg-[#181614]/80 text-zinc-200 shadow-[0_8px_20px_rgba(0,0,0,0.28)]",
    iconColor: "text-[#D49B4B]",
    titleColor: "text-[#FFF3DC]",
    Icon: Info,
  },
};

export function AuthNotification({
  tone,
  title,
  message,
  onDismiss,
}: AuthNotificationProps) {
  const style = TONE_STYLES[tone];
  const Icon = style.Icon;

  return (
    <motion.div
      initial={{ opacity: 0, y: -6, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -4, scale: 0.98 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      role={tone === "error" ? "alert" : "status"}
      className={`relative flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed backdrop-blur-md ${style.wrapper}`}
    >
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${style.iconColor}`} />
      <div className="flex-1 space-y-0.5">
        {title && (
          <p className={`font-semibold tracking-wide ${style.titleColor}`}>
            {title}
          </p>
        )}
        <p>{message}</p>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="rounded-md p-0.5 text-zinc-400 transition-colors hover:text-zinc-100 focus-visible:outline-2 focus-visible:outline-[#F5A623]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </motion.div>
  );
}

