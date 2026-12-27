import React, { Suspense } from "react";
import { loadMessagingWorkspace } from "@/app/(app)/messages/page";
import { Skeleton } from "@/components/ui/primitives";

export default async function ConversationPage({
  params,
}: {
  params: Promise<{ conversationId: string }>;
}) {
  const { conversationId } = await params;
  return (
    <Suspense fallback={<Skeleton className="h-[520px] w-full" />}>
      {loadMessagingWorkspace(conversationId)}
    </Suspense>
  );
}

