import React from "react";
import { AlertTriangle } from "lucide-react";
import { Card } from "@/components/ui/primitives";

export function SchemaNoticeBanner({ visible }: { visible: boolean }) {
  if (!visible) return null;

  return (
    <Card className="border-[#F5A623]/35 bg-[#1D160E]/85 p-4">
      <div className="flex items-start gap-3 text-xs">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#F5A623]" />
        <div className="space-y-1">
          <p className="font-semibold text-[#FFF3DC]">
            Supabase Database Tables Pending Setup
          </p>
          <p className="text-zinc-300">
            Run{" "}
            <code className="rounded bg-black/40 px-1.5 py-0.5 text-[#F5A623]">
              001_profiles.sql
            </code>
            ,{" "}
            <code className="rounded bg-black/40 px-1.5 py-0.5 text-[#F5A623]">
              002_phase2_core.sql
            </code>
            , and{" "}
            <code className="rounded bg-black/40 px-1.5 py-0.5 text-[#F5A623]">
              003_full_platform.sql
            </code>{" "}
            from{" "}
            <code className="rounded bg-black/40 px-1.5 py-0.5 text-zinc-200">
              supabase/migrations/
            </code>{" "}
            in your Supabase SQL Editor to enable full persistence.
          </p>
        </div>
      </div>
    </Card>
  );
}

