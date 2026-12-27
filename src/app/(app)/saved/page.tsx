import React, { Suspense } from "react";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedShellData } from "@/lib/supabase/dashboardQueries";
import { SavedItemsClient } from "@/components/community/SavedItemsClient";
import { Skeleton } from "@/components/ui/primitives";

async function SavedLoader() {
  await io();
  const { user, profile, schemaReady } = await getAuthenticatedShellData();
  if (!user || !profile) redirect("/");

  if (!schemaReady) {
    return (
      <SavedItemsClient
        userId={profile.id}
        initialPosts={[]}
        initialProjects={[]}
        schemaReady={false}
      />
    );
  }

  const supabase = await createClient();
  const [savedProjRes, savedPostRes] = await Promise.all([
    supabase
      .from("saved_projects")
      .select(
        "project_id, projects(id, title, short_description, technologies)"
      )
      .eq("user_id", profile.id),
    supabase
      .from("saved_posts")
      .select(
        "post_id, posts(id, content, created_at, profiles:author_id(full_name, username))"
      )
      .eq("user_id", profile.id),
  ]);

  const projects = (savedProjRes.data ?? [])
    .map((row) => {
      const p = Array.isArray(row.projects) ? row.projects[0] : row.projects;
      if (!p) return null;
      return {
        id: String(p.id),
        title: String(p.title),
        shortDescription: String(p.short_description),
        technologies: (p.technologies ?? []) as string[],
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  const posts = (savedPostRes.data ?? [])
    .map((row) => {
      const p = Array.isArray(row.posts) ? row.posts[0] : row.posts;
      if (!p) return null;
      const author = Array.isArray(p.profiles) ? p.profiles[0] : p.profiles;
      return {
        id: String(p.id),
        content: String(p.content),
        authorName: String(
          author?.full_name || author?.username || "Developer"
        ),
        createdAt: String(p.created_at),
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  return (
    <SavedItemsClient
      userId={profile.id}
      initialPosts={posts}
      initialProjects={projects}
      schemaReady
    />
  );
}

export default function SavedItemsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <SavedLoader />
    </Suspense>
  );
}
