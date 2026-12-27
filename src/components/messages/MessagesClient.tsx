"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCheck,
  Loader2,
  MessageSquare,
  Paperclip,
  Plus,
  Search,
  Send,
  Trash2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { emitNotification, uploadUserMedia } from "@/lib/utils/mediaAndNotify";
import { Avatar, Badge, Card } from "@/components/ui/primitives";
import { SchemaNoticeBanner } from "@/components/shared/SchemaNoticeBanner";

export interface ConversationPreview {
  id: string;
  title: string;
  isGroup: boolean;
  peerId: string | null;
  peerAvatarUrl: string | null;
  lastReadAt: string | null;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  content: string;
  isDeleted: boolean;
  attachmentUrl: string | null;
  attachmentName: string | null;
  createdAt: string;
}

interface MessagesClientProps {
  currentUserId: string;
  currentUserName: string;
  conversations: ConversationPreview[];
  activeConversationId: string | null;
  initialMessages: ChatMessage[];
  developersToChat: {
    id: string;
    fullName: string;
    username: string | null;
    avatarUrl: string | null;
  }[];
  schemaReady: boolean;
}

export function MessagesClient({
  currentUserId,
  currentUserName,
  conversations: initialConversations,
  activeConversationId,
  initialMessages,
  developersToChat,
  schemaReady,
}: MessagesClientProps) {
  const router = useRouter();
  const [conversations, setConversations] = useState(initialConversations);
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [search, setSearch] = useState("");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [typingUser, setTypingUser] = useState<string | null>(null);
  const [onlineIds, setOnlineIds] = useState<Set<string>>(new Set());
  const [newChatOpen, setNewChatOpen] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const activeConv = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) ?? null,
    [activeConversationId, conversations]
  );

  const filteredConversations = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((c) => c.title.toLowerCase().includes(q));
  }, [conversations, search]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  // Realtime messages + presence + typing indicator for active conversation
  useEffect(() => {
    if (!activeConversationId) return;
    const supabase = createClient();

    // Update read receipt timestamp
    void supabase
      .from("conversation_members")
      .update({ last_read_at: new Date().toISOString() })
      .eq("conversation_id", activeConversationId)
      .eq("user_id", currentUserId);

    const msgChannel = supabase
      .channel(`conv-messages-${activeConversationId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${activeConversationId}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT" && payload.new) {
            const m = payload.new as Record<string, unknown>;
            const nextMsg: ChatMessage = {
              id: String(m.id),
              conversationId: String(m.conversation_id),
              senderId: String(m.sender_id),
              senderName:
                String(m.sender_id) === currentUserId
                  ? currentUserName
                  : activeConv?.title ?? "Member",
              content: String(m.content),
              isDeleted: Boolean(m.is_deleted),
              attachmentUrl: null,
              attachmentName: null,
              createdAt: String(m.created_at),
            };
            setMessages((prev) =>
              prev.some((x) => x.id === nextMsg.id) ? prev : [...prev, nextMsg]
            );
          } else if (payload.eventType === "UPDATE" && payload.new) {
            const m = payload.new as Record<string, unknown>;
            setMessages((prev) =>
              prev.map((x) =>
                x.id === String(m.id)
                  ? { ...x, isDeleted: Boolean(m.is_deleted), content: String(m.content) }
                  : x
              )
            );
          }
        }
      )
      .on("broadcast", { event: "typing" }, ({ payload }) => {
        if (payload?.userId !== currentUserId) {
          setTypingUser(String(payload?.name || "Someone"));
          window.setTimeout(() => setTypingUser(null), 1800);
        }
      })
      .on("presence", { event: "sync" }, () => {
        const state = msgChannel.presenceState();
        const ids = new Set<string>();
        Object.values(state).forEach((entries) => {
          (entries as { userId?: string }[]).forEach((e) => {
            if (e.userId) ids.add(e.userId);
          });
        });
        setOnlineIds(ids);
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await msgChannel.track({ userId: currentUserId });
        }
      });

    return () => {
      void supabase.removeChannel(msgChannel);
    };
  }, [activeConversationId, activeConv?.title, currentUserId, currentUserName]);

  const broadcastTyping = () => {
    if (!activeConversationId) return;
    const supabase = createClient();
    const ch = supabase.channel(`conv-messages-${activeConversationId}`);
    void ch.send({
      type: "broadcast",
      event: "typing",
      payload: { userId: currentUserId, name: currentUserName },
    });
  };

  const handleSend = async (
    e: React.FormEvent,
    attachment?: { url: string; name: string }
  ) => {
    e.preventDefault();
    if (!activeConversationId) return;
    const body = text.trim() || (attachment ? `Shared ${attachment.name}` : "");
    if (!body) return;

    setSending(true);
    try {
      const supabase = createClient();
      const { data: msg, error } = await supabase
        .from("messages")
        .insert({
          conversation_id: activeConversationId,
          sender_id: currentUserId,
          content: body,
        })
        .select("*")
        .single();

      if (error || !msg) throw error;

      if (attachment) {
        await supabase.from("message_attachments").insert({
          message_id: msg.id,
          file_name: attachment.name,
          file_url: attachment.url,
        });
      }

      setMessages((prev) =>
        prev.some((x) => x.id === String(msg.id))
          ? prev
          : [
              ...prev,
              {
                id: String(msg.id),
                conversationId: activeConversationId,
                senderId: currentUserId,
                senderName: currentUserName,
                content: body,
                isDeleted: false,
                attachmentUrl: attachment?.url ?? null,
                attachmentName: attachment?.name ?? null,
                createdAt: String(msg.created_at),
              },
            ]
      );

      if (activeConv?.peerId) {
        await emitNotification({
          userId: activeConv.peerId,
          actorId: currentUserId,
          type: "message",
          title: `New message from ${currentUserName}`,
          body,
          link: `/messages/${activeConversationId}`,
        });
      }

      setText("");
    } finally {
      setSending(false);
    }
  };

  const handleAttachment = async (file?: File | null) => {
    if (!file || !activeConversationId) return;
    setUploading(true);
    const { url } = await uploadUserMedia(
      currentUserId,
      "attachments",
      file,
      true
    );
    setUploading(false);
    if (url) {
      await handleSend(
        { preventDefault: () => {} } as React.FormEvent,
        { url, name: file.name }
      );
    }
  };

  const handleDeleteMessage = async (msgId: string) => {
    const supabase = createClient();
    await supabase
      .from("messages")
      .update({ is_deleted: true, content: "Message deleted" })
      .eq("id", msgId)
      .eq("sender_id", currentUserId);
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId
          ? { ...m, isDeleted: true, content: "Message deleted" }
          : m
      )
    );
  };

  const startDirectConversation = async (peer: {
    id: string;
    fullName: string;
    avatarUrl: string | null;
  }) => {
    const existing = conversations.find(
      (c) => !c.isGroup && c.peerId === peer.id
    );
    if (existing) {
      setNewChatOpen(false);
      router.push(`/messages/${existing.id}`);
      return;
    }

    const supabase = createClient();
    const { data: conv } = await supabase
      .from("conversations")
      .insert({ is_group: false, created_by: currentUserId })
      .select("id, updated_at")
      .single();

    if (conv) {
      await supabase.from("conversation_members").insert([
        { conversation_id: conv.id, user_id: currentUserId },
        { conversation_id: conv.id, user_id: peer.id },
      ]);
      setConversations((prev) => [
        {
          id: String(conv.id),
          title: peer.fullName,
          isGroup: false,
          peerId: peer.id,
          peerAvatarUrl: peer.avatarUrl,
          lastReadAt: null,
          updatedAt: String(conv.updated_at),
        },
        ...prev,
      ]);
      setNewChatOpen(false);
      router.push(`/messages/${conv.id}`);
    }
  };

  return (
    <div className="space-y-4">
      <SchemaNoticeBanner visible={!schemaReady} />

      <div className="grid min-h-[68dvh] grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Conversation List */}
        <Card className="flex flex-col p-4">
          <div className="mb-3 flex items-center justify-between">
            <h1 className="font-display text-lg font-semibold text-[#FFF3DC]">
              Messages
            </h1>
            <button
              type="button"
              onClick={() => setNewChatOpen((p) => !p)}
              className="inline-flex items-center gap-1 rounded-xl bg-[#F5A623]/15 px-2.5 py-1.5 text-xs font-medium text-[#FFF3DC]"
            >
              <Plus className="h-3.5 w-3.5 text-[#F5A623]" />
              <span>New</span>
            </button>
          </div>

          <div className="relative mb-3">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search conversations..."
              className="h-9 w-full rounded-xl border border-white/10 bg-[#0B0B10] pl-8 pr-3 text-xs text-zinc-100"
            />
          </div>

          {newChatOpen && (
            <div className="mb-3 max-h-44 space-y-1 overflow-y-auto rounded-xl border border-[#D49B4B]/25 bg-[#0B0B10] p-2">
              <p className="px-2 py-1 text-[11px] font-medium text-[#D49B4B]">
                Start direct message
              </p>
              {developersToChat.map((dev) => (
                <button
                  key={dev.id}
                  type="button"
                  onClick={() => startDirectConversation(dev)}
                  className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-zinc-200 hover:bg-white/[0.06]"
                >
                  <Avatar name={dev.fullName} src={dev.avatarUrl} size="sm" />
                  <span className="truncate">{dev.fullName}</span>
                </button>
              ))}
            </div>
          )}

          <div className="flex-1 space-y-1.5 overflow-y-auto">
            {filteredConversations.length === 0 ? (
              <p className="py-6 text-center text-xs text-zinc-400">
                No conversations yet.
              </p>
            ) : (
              filteredConversations.map((c) => {
                const active = c.id === activeConversationId;
                const isOnline = c.peerId ? onlineIds.has(c.peerId) : false;
                return (
                  <Link
                    key={c.id}
                    href={`/messages/${c.id}`}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-xs transition-colors ${
                      active
                        ? "border-[#D49B4B]/35 bg-[#F5A623]/12 text-[#FFF3DC]"
                        : "border-transparent bg-white/[0.02] text-zinc-300 hover:bg-white/[0.05]"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Avatar
                        name={c.title}
                        src={c.peerAvatarUrl}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="truncate font-medium">{c.title}</p>
                        <p className="text-[10px] text-zinc-400">
                          {c.isGroup
                            ? "Project Group"
                            : isOnline
                            ? "Online"
                            : "Direct Message"}
                        </p>
                      </div>
                    </div>
                    {isOnline && (
                      <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    )}
                  </Link>
                );
              })
            )}
          </div>
        </Card>

        {/* Active Thread */}
        <Card className="flex flex-col justify-between p-4 lg:col-span-2">
          {!activeConv ? (
            <div className="flex flex-1 flex-col items-center justify-center py-16 text-center">
              <MessageSquare className="h-8 w-8 text-zinc-500" />
              <p className="mt-3 font-display text-base font-medium text-[#FFF3DC]">
                Select or start a conversation
              </p>
              <p className="mt-1 text-xs text-zinc-400">
                Messages deliver in real time across your team.
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between border-b border-white/8 pb-3">
                <div className="flex items-center gap-2.5">
                  <Avatar
                    name={activeConv.title}
                    src={activeConv.peerAvatarUrl}
                    size="sm"
                  />
                  <div>
                    <p className="text-sm font-semibold text-[#FFF3DC]">
                      {activeConv.title}
                    </p>
                    <p className="text-[11px] text-zinc-400">
                      {typingUser
                        ? `${typingUser} is typing...`
                        : activeConv.peerId && onlineIds.has(activeConv.peerId)
                        ? "Online now"
                        : "Realtime channel active"}
                    </p>
                  </div>
                </div>
                <Badge variant="amber">Realtime</Badge>
              </div>

              <div className="my-4 max-h-[48dvh] flex-1 space-y-2.5 overflow-y-auto pr-1">
                {messages.map((m) => {
                  const mine = m.senderId === currentUserId;
                  return (
                    <div
                      key={m.id}
                      className={`flex ${mine ? "justify-end" : "justify-start"}`}
                    >
                      <div
                        className={`group relative max-w-[78%] rounded-2xl px-3.5 py-2 text-xs ${
                          mine
                            ? "bg-gradient-to-r from-[#F5A623]/22 to-[#D49B4B]/18 text-[#FFF3DC]"
                            : "border border-white/8 bg-[#0B0B10] text-zinc-200"
                        }`}
                      >
                        <p className={m.isDeleted ? "italic text-zinc-500" : ""}>
                          {m.content}
                        </p>
                        {m.attachmentUrl && !m.isDeleted && (
                          <a
                            href={m.attachmentUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-1.5 block text-[11px] text-[#F5A623] underline"
                          >
                            {m.attachmentName || "View attachment"}
                          </a>
                        )}
                        <div className="mt-1 flex items-center justify-end gap-1.5 text-[10px] text-zinc-400">
                          <span>{m.createdAt.slice(11, 16)}</span>
                          {mine && <CheckCheck className="h-3 w-3 text-[#F5A623]" />}
                          {mine && !m.isDeleted && (
                            <button
                              type="button"
                              onClick={() => handleDeleteMessage(m.id)}
                              aria-label="Delete message"
                              className="opacity-0 transition-opacity group-hover:opacity-100 hover:text-red-400"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div ref={bottomRef} />
              </div>

              <form
                onSubmit={(e) => handleSend(e)}
                className="flex items-center gap-2 border-t border-white/8 pt-3"
              >
                <label className="cursor-pointer rounded-xl border border-white/10 bg-white/[0.04] p-2.5 text-zinc-300 hover:border-[#D49B4B]/40">
                  {uploading ? (
                    <Loader2 className="h-4 w-4 animate-spin text-[#F5A623]" />
                  ) : (
                    <Paperclip className="h-4 w-4" />
                  )}
                  <input
                    type="file"
                    className="hidden"
                    onChange={(e) => handleAttachment(e.target.files?.[0])}
                  />
                </label>
                <input
                  value={text}
                  onChange={(e) => {
                    setText(e.target.value);
                    broadcastTyping();
                  }}
                  placeholder="Write a message..."
                  className="h-10 flex-1 rounded-xl border border-white/10 bg-[#0B0B10] px-3.5 text-sm text-zinc-100 focus:border-[#F5A623]/60 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sending || !text.trim()}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#F5A623] to-[#D49B4B] px-4 text-xs font-semibold text-[#0B0A08] disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Send</span>
                </button>
              </form>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}

