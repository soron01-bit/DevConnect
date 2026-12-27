"use client";

import React, { useState } from "react";
import { Check, ShieldAlert, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Badge, Card } from "@/components/ui/primitives";

interface AdminDashboardClientProps {
  role: string;
  stats: {
    usersCount: number;
    projectsCount: number;
    postsCount: number;
    openReportsCount: number;
  };
  initialReports: {
    id: string;
    targetType: string;
    targetId: string;
    reason: string;
    status: "open" | "resolved" | "dismissed";
    createdAt: string;
  }[];
}

export function AdminDashboardClient({
  role,
  stats,
  initialReports,
}: AdminDashboardClientProps) {
  const [reports, setReports] = useState(initialReports);

  const updateReport = async (
    id: string,
    status: "resolved" | "dismissed"
  ) => {
    const supabase = createClient();
    const { error } = await supabase
      .from("reports")
      .update({ status })
      .eq("id", id);
    if (!error) {
      setReports((prev) =>
        prev.map((r) => (r.id === id ? { ...r, status } : r))
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Badge variant="amber" className="uppercase">
            Admin · {role}
          </Badge>
          <h1 className="mt-2 font-display text-2xl font-semibold text-[#FFF3DC] sm:text-3xl">
            Platform Administration
          </h1>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs text-zinc-400">Registered Users</p>
          <p className="mt-2 font-display text-2xl font-semibold text-[#FFF3DC]">
            {stats.usersCount}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-zinc-400">Total Projects</p>
          <p className="mt-2 font-display text-2xl font-semibold text-[#FFF3DC]">
            {stats.projectsCount}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-zinc-400">Community Posts</p>
          <p className="mt-2 font-display text-2xl font-semibold text-[#FFF3DC]">
            {stats.postsCount}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-zinc-400">Open Reports</p>
          <p className="mt-2 font-display text-2xl font-semibold text-[#F5A623]">
            {stats.openReportsCount}
          </p>
        </Card>
      </div>

      <Card className="space-y-4 p-6">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-[#F5A623]" />
          <h2 className="font-display text-lg font-semibold text-[#FFF3DC]">
            Content Moderation Queue
          </h2>
        </div>

        {reports.length === 0 ? (
          <p className="text-xs text-zinc-400">No reports in queue.</p>
        ) : (
          <div className="space-y-2.5">
            {reports.map((rep) => (
              <div
                key={rep.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0B0B10] p-4 text-xs"
              >
                <div>
                  <Badge variant="muted" className="capitalize">
                    {rep.targetType}
                  </Badge>
                  <p className="mt-1 font-medium text-[#FFF3DC]">
                    {rep.reason}
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    Target: {rep.targetId}
                  </p>
                </div>

                {rep.status === "open" ? (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => updateReport(rep.id, "resolved")}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-3 py-1.5 text-emerald-300"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Resolve</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => updateReport(rep.id, "dismissed")}
                      className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-3 py-1.5 text-zinc-300"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>Dismiss</span>
                    </button>
                  </div>
                ) : (
                  <Badge variant="default" className="capitalize">
                    {rep.status}
                  </Badge>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

