"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Bookmark, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Badge, Card } from "@/components/ui/primitives";
import { SchemaNoticeBanner } from "@/components/shared/SchemaNoticeBanner";

interface SavedItemsClientProps {
  userId: string;
  initialPosts: {
    id: string;
    content: string;
    authorName: string;
    createdAt: string;
  }[];
  initialProjects: {
    id: string;
    title: string;
    shortDescription: string;
    technologies: string[];
  }[];
  schemaReady: boolean;
}

export function SavedItemsClient({
  userId,
  initialPosts,
  initialProjects,
  schemaReady,
}: SavedItemsClientProps) {
  const [tab, setTab] = useState<"projects" | "posts">("projects");
  const [posts, setPosts] = useState(initialPosts);
  const [projects, setProjects] = useState(initialProjects);

  const removeSavedProject = async (projectId: string) => {
    setProjects((prev) => prev.filter((p) => p.id !== projectId));
    const supabase = createClient();
    await supabase
      .from("saved_projects")
      .delete()
      .eq("user_id", userId)
      .eq("project_id", projectId);
  };

  const removeSavedPost = async (postId: string) => {
    setPosts((prev) => prev.filter((p) => p.id !== postId));
    const supabase = createClient();
    await supabase
      .from("saved_posts")
      .delete()
      .eq("user_id", userId)
      .eq("post_id", postId);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#FFF3DC] sm:text-3xl">
            Saved Items
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Bookmarked projects and community posts.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-white/10 bg-[#0B0B10] p-1">
          <button
            type="button"
            onClick={() => setTab("projects")}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-medium ${
              tab === "projects"
                ? "bg-[#F5A623]/15 text-[#FFF3DC]"
                : "text-zinc-400"
            }`}
          >
            Projects ({projects.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("posts")}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-medium ${
              tab === "posts"
                ? "bg-[#F5A623]/15 text-[#FFF3DC]"
                : "text-zinc-400"
            }`}
          >
            Posts ({posts.length})
          </button>
        </div>
      </div>

      <SchemaNoticeBanner visible={!schemaReady} />

      {tab === "projects" ? (
        projects.length === 0 ? (
          <Card className="p-10 text-center">
            <Bookmark className="mx-auto h-7 w-7 text-zinc-500" />
            <p className="mt-3 text-sm font-medium text-[#FFF3DC]">
              No saved projects yet
            </p>
            <Link
              href="/projects"
              className="mt-3 inline-block text-xs text-[#F5A623] hover:underline"
            >
              Explore Projects
            </Link>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {projects.map((p) => (
              <Card key={p.id} className="flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-display text-base font-semibold text-[#FFF3DC]">
                      {p.title}
                    </h2>
                    <button
                      type="button"
                      onClick={() => removeSavedProject(p.id)}
                      aria-label="Remove saved project"
                      className="text-zinc-500 hover:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="mt-1 text-xs text-zinc-400">
                    {p.shortDescription}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {p.technologies.slice(0, 4).map((t) => (
                      <Badge key={t} variant="muted">
                        {t}
                      </Badge>
                    ))}
                  </div>
                </div>
                <Link
                  href={`/projects/${p.id}`}
                  className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-[#F5A623] hover:underline"
                >
                  <span>View Project</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </Card>
            ))}
          </div>
        )
      ) : posts.length === 0 ? (
        <Card className="p-10 text-center">
          <Bookmark className="mx-auto h-7 w-7 text-zinc-500" />
          <p className="mt-3 text-sm font-medium text-[#FFF3DC]">
            No saved posts yet
          </p>
          <Link
            href="/community"
            className="mt-3 inline-block text-xs text-[#F5A623] hover:underline"
          >
            Browse Community Feed
          </Link>
        </Card>
      ) : (
        <div className="space-y-3">
          {posts.map((post) => (
            <Card key={post.id} className="p-5">
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-semibold text-[#FFF3DC]">
                  {post.authorName}
                </p>
                <button
                  type="button"
                  onClick={() => removeSavedPost(post.id)}
                  aria-label="Remove saved post"
                  className="text-zinc-500 hover:text-red-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-2 text-sm text-zinc-300">{post.content}</p>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

