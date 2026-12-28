"use client";

import React, { useState } from "react";
import { Globe, Loader2, Lock } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Badge } from "@/components/ui/primitives";

export type ProjectVisibility = "public" | "private";

export function ProjectVisibilityBadge({
  visibility,
}: {
  visibility: string;
}) {
  const isPrivate = visibility === "private";
  return (
    <Badge variant={isPrivate ? "muted" : "success"}>
      {isPrivate ? (
        <Lock className="h-3 w-3 text-amber-300" />
      ) : (
        <Globe className="h-3 w-3 text-emerald-300" />
      )}
      <span>{isPrivate ? "Private" : "Public"}</span>
    </Badge>
  );
}

interface ProjectVisibilityControlProps {
  value: ProjectVisibility;
  onChange: (next: ProjectVisibility) => void;
  /** When provided, changing visibility immediately persists to Supabase `projects` + logs activity. */
  projectId?: string;
  actorId?: string;
  onSaved?: (
    next: ProjectVisibility,
    status: { tone: "success" | "error"; text: string }
  ) => void;
  disabled?: boolean;
}

const OPTIONS: {
  id: ProjectVisibility;
  title: string;
  summary: string;
  enforcement: string;
}[] = [
  {
    id: "public",
    title: "Public",
    summary: "Visible across DevConnect discovery",
    enforcement:
      "Listed in Explore Projects, global search, Dashboard recommendations, and your public developer profile.",
  },
  {
    id: "private",
    title: "Private",
    summary: "Restricted to owner & team members",
    enforcement:
      "Hidden from Explore Projects, global search, recommendations, and visitor profiles. Enforced by Supabase RLS.",
  },
];

/**
 * Reusable Public / Private selector for projects with clear RLS & discovery justification.
 */
export function ProjectVisibilityControl({
  value,
  onChange,
  projectId,
  actorId,
  onSaved,
  disabled = false,
}: ProjectVisibilityControlProps) {
  const [saving, setSaving] = useState(false);

  const handleSelect = async (next: ProjectVisibility) => {
    if (disabled || saving || next === value) return;

    if (!projectId) {
      onChange(next);
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("projects")
        .update({ visibility: next })
        .eq("id", projectId);

      if (error) {
        onSaved?.(value, { tone: "error", text: error.message });
        return;
      }

      if (actorId) {
        await supabase.from("project_activity").insert({
          project_id: projectId,
          actor_id: actorId,
          action: "visibility_changed",
          details: `Changed project visibility to ${next}`,
        });
      }

      onChange(next);
      onSaved?.(next, {
        tone: "success",
        text:
          next === "private"
            ? "Project is now Private. Hidden from Explore, Search, and non-members."
            : "Project is now Public. Visible in Explore, Search, and recommendations.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-zinc-300">
          Project Visibility
        </span>
        {saving && (
          <span className="inline-flex items-center gap-1 text-[11px] text-[#F5A623]">
            <Loader2 className="h-3 w-3 animate-spin" />
            <span>Updating...</span>
          </span>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {OPTIONS.map((opt) => {
          const active = value === opt.id;
          const Icon = opt.id === "public" ? Globe : Lock;
          return (
            <button
              key={opt.id}
              type="button"
              disabled={disabled || saving}
              onClick={() => void handleSelect(opt.id)}
              className={`flex flex-col items-start gap-1.5 rounded-2xl border p-3.5 text-left transition-all disabled:opacity-60 ${
                active
                  ? "border-[#F5A623]/60 bg-[#F5A623]/12 text-[#FFF3DC] shadow-[0_0_24px_rgba(245,166,35,0.08)]"
                  : "border-white/10 bg-[#0B0B10] text-zinc-300 hover:border-white/25"
              }`}
            >
              <div className="flex w-full items-center justify-between">
                <span className="inline-flex items-center gap-2 font-display text-sm font-semibold">
                  <Icon
                    className={`h-4 w-4 ${
                      active
                        ? "text-[#F5A623]"
                        : opt.id === "public"
                        ? "text-emerald-400"
                        : "text-zinc-400"
                    }`}
                  />
                  {opt.title}
                </span>
                {active && (
                  <span className="rounded-full bg-[#F5A623]/20 px-2 py-0.5 text-[10px] font-semibold text-[#F5A623]">
                    Active
                  </span>
                )}
              </div>
              <p className="text-xs font-medium text-zinc-200">{opt.summary}</p>
              <p className="text-[11px] leading-relaxed text-zinc-400">
                {opt.enforcement}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
}

