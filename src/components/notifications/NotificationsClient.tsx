"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, Check, CheckCheck, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Badge, Card } from "@/components/ui/primitives";
import { SchemaNoticeBanner } from "@/components/shared/SchemaNoticeBanner";
import type { ShellNotificationItem } from "@/types/dashboard";

export function NotificationsClient({
  userId,
  initialNotifications,
  schemaReady,
}: {
  userId: string;
  initialNotifications: ShellNotificationItem[];
  schemaReady: boolean;
}) {
  const [items, setItems] =
    useState<ShellNotificationItem[]>(initialNotifications);

  useEffect(() => {
    if (!schemaReady) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`user-notifications-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const n = payload.new as Record<string, unknown>;
          setItems((prev) => [
            {
              id: String(n.id),
              type: String(n.type),
              title: String(n.title),
              body: n.body ? String(n.body) : null,
              link: n.link ? String(n.link) : null,
              isRead: Boolean(n.is_read),
              createdAt: String(n.created_at),
            },
            ...prev,
          ]);
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [schemaReady, userId]);

  const markRead = async (id: string) => {
    setItems((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );
    const supabase = createClient();
    await supabase.from("notifications").update({ is_read: true }).eq("id", id);
  };

  const markAllRead = async () => {
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    const supabase = createClient();
    await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("user_id", userId)
      .eq("is_read", false);
  };

  const deleteNotification = async (id: string) => {
    setItems((prev) => prev.filter((n) => n.id !== id));
    const supabase = createClient();
    await supabase.from("notifications").delete().eq("id", id);
  };

  const unreadCount = items.filter((i) => !i.isRead).length;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#FFF3DC] sm:text-3xl">
            Notifications
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Real-time updates for followers, invitations, tasks, and messages.
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={markAllRead}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D49B4B]/35 bg-[#F5A623]/12 px-3.5 py-2 text-xs font-medium text-[#FFF3DC]"
          >
            <CheckCheck className="h-3.5 w-3.5 text-[#F5A623]" />
            <span>Mark all as read</span>
          </button>
        )}
      </div>

      <SchemaNoticeBanner visible={!schemaReady} />

      {items.length === 0 ? (
        <Card className="p-10 text-center">
          <Bell className="mx-auto h-7 w-7 text-zinc-500" />
          <p className="mt-3 text-sm font-medium text-[#FFF3DC]">
            No notifications yet
          </p>
          <p className="mt-1 text-xs text-zinc-400">
            Activity across your profile, projects, and chats appears here.
          </p>
        </Card>
      ) : (
        <div className="space-y-2.5">
          {items.map((n) => (
            <Card
              key={n.id}
              className={`flex items-start justify-between gap-4 p-4 ${
                n.isRead ? "opacity-80" : "border-[#D49B4B]/35"
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Badge variant={n.isRead ? "muted" : "amber"}>
                    {n.type}
                  </Badge>
                  <span className="text-[11px] text-zinc-500">
                    {n.createdAt.slice(0, 10)}
                  </span>
                </div>
                <p className="text-sm font-medium text-[#FFF3DC]">{n.title}</p>
                {n.body && <p className="text-xs text-zinc-400">{n.body}</p>}
                {n.link && (
                  <Link
                    href={n.link}
                    className="inline-block pt-1 text-xs font-medium text-[#F5A623] hover:underline"
                  >
                    Open
                  </Link>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => markRead(n.id)}
                    aria-label="Mark as read"
                    className="rounded-lg border border-white/10 p-1.5 text-zinc-300 hover:border-[#F5A623]/40"
                  >
                    <Check className="h-3.5 w-3.5 text-[#F5A623]" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => deleteNotification(n.id)}
                  aria-label="Delete notification"
                  className="rounded-lg border border-white/10 p-1.5 text-zinc-400 hover:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

