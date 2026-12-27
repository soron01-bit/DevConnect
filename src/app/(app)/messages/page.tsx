import React, { Suspense } from "react";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedShellData } from "@/lib/supabase/dashboardQueries";
import {
  MessagesClient,
  type ChatMessage,
  type ConversationPreview,
} from "@/components/messages/MessagesClient";
import { Skeleton } from "@/components/ui/primitives";

export async function loadMessagingWorkspace(
  activeConversationId: string | null
) {
  await io();
  const { user, profile, schemaReady } = await getAuthenticatedShellData();
  if (!user || !profile) redirect("/");

  if (!schemaReady) {
    return (
      <MessagesClient
        currentUserId={profile.id}
        currentUserName={profile.fullName}
        conversations={[]}
        activeConversationId={null}
        initialMessages={[]}
        developersToChat={[]}
        schemaReady={false}
      />
    );
  }

  const supabase = await createClient();
  const [{ data: myMemberships }, { data: devsRows }] = await Promise.all([
    supabase
      .from("conversation_members")
      .select(
        "conversation_id, last_read_at, conversations(id, title, is_group, updated_at)"
      )
      .eq("user_id", profile.id),
    supabase
      .from("profiles")
      .select("id, full_name, username, avatar_url")
      .neq("id", profile.id)
      .limit(25),
  ]);

  const convIds = (myMemberships ?? []).map((m) => String(m.conversation_id));
  const peerByConv = new Map<
    string,
    { id: string; fullName: string; avatarUrl: string | null }
  >();

  if (convIds.length > 0) {
    const { data: otherMembers } = await supabase
      .from("conversation_members")
      .select("conversation_id, user_id, profiles(full_name, username, avatar_url)")
      .in("conversation_id", convIds)
      .neq("user_id", profile.id);

    for (const om of otherMembers ?? []) {
      const p = Array.isArray(om.profiles) ? om.profiles[0] : om.profiles;
      peerByConv.set(String(om.conversation_id), {
        id: String(om.user_id),
        fullName: String(p?.full_name || p?.username || "Developer"),
        avatarUrl: p?.avatar_url ? String(p.avatar_url) : null,
      });
    }
  }

  const conversations: ConversationPreview[] = (myMemberships ?? []).map(
    (m) => {
      const cid = String(m.conversation_id);
      const conv = Array.isArray(m.conversations)
        ? m.conversations[0]
        : m.conversations;
      const peer = peerByConv.get(cid);
      const isGroup = Boolean(conv?.is_group);
      return {
        id: cid,
        title: isGroup
          ? String(conv?.title || "Group Chat")
          : peer?.fullName ?? "Direct Message",
        isGroup,
        peerId: peer?.id ?? null,
        peerAvatarUrl: peer?.avatarUrl ?? null,
        lastReadAt: m.last_read_at ? String(m.last_read_at) : null,
        updatedAt: String(conv?.updated_at || ""),
      };
    }
  );

  let initialMessages: ChatMessage[] = [];
  if (activeConversationId && convIds.includes(activeConversationId)) {
    const { data: msgRows } = await supabase
      .from("messages")
      .select(
        "id, conversation_id, sender_id, content, is_deleted, created_at, profiles:sender_id(full_name, username), message_attachments(file_url, file_name)"
      )
      .eq("conversation_id", activeConversationId)
      .order("created_at", { ascending: true })
      .limit(100);

    initialMessages = (msgRows ?? []).map((m) => {
      const sender = Array.isArray(m.profiles) ? m.profiles[0] : m.profiles;
      const att = Array.isArray(m.message_attachments)
        ? m.message_attachments[0]
        : m.message_attachments;
      return {
        id: String(m.id),
        conversationId: String(m.conversation_id),
        senderId: String(m.sender_id),
        senderName: String(
          sender?.full_name || sender?.username || "Developer"
        ),
        content: String(m.content),
        isDeleted: Boolean(m.is_deleted),
        attachmentUrl: att?.file_url ? String(att.file_url) : null,
        attachmentName: att?.file_name ? String(att.file_name) : null,
        createdAt: String(m.created_at),
      };
    });
  }

  return (
    <MessagesClient
      currentUserId={profile.id}
      currentUserName={profile.fullName}
      conversations={conversations}
      activeConversationId={activeConversationId}
      initialMessages={initialMessages}
      developersToChat={(devsRows ?? []).map((d) => ({
        id: String(d.id),
        fullName: String(d.full_name || d.username || "Developer"),
        username: d.username ? String(d.username) : null,
        avatarUrl: d.avatar_url ? String(d.avatar_url) : null,
      }))}
      schemaReady
    />
  );
}

export default function MessagesPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[520px] w-full" />}>
      {loadMessagingWorkspace(null)}
    </Suspense>
  );
}
