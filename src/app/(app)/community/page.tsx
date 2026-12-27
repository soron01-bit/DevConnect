import React, { Suspense } from "react";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedShellData } from "@/lib/supabase/dashboardQueries";
import {
  CommunityFeedClient,
  type FeedComment,
  type FeedPost,
} from "@/components/community/CommunityFeedClient";
import { Skeleton } from "@/components/ui/primitives";

async function CommunityLoader() {
  await io();
  const { user, profile, schemaReady } = await getAuthenticatedShellData();
  if (!user || !profile) redirect("/");

  if (!schemaReady) {
    return (
      <CommunityFeedClient
        currentUserId={profile.id}
        currentUserName={profile.fullName}
        initialPosts={[]}
        userProjects={[]}
        schemaReady={false}
      />
    );
  }

  const supabase = await createClient();
  const [postsRes, likesRes, savedRes, commentsRes, followsRes, myProjectsRes] =
    await Promise.all([
      supabase
        .from("posts")
        .select(
          "id, author_id, content, image_url, github_repo_url, project_id, created_at, profiles:author_id(full_name, username, avatar_url), projects(title)"
        )
        .order("created_at", { ascending: false })
        .limit(35),
      supabase.from("post_likes").select("post_id, user_id"),
      supabase
        .from("saved_posts")
        .select("post_id")
        .eq("user_id", profile.id),
      supabase
        .from("comments")
        .select(
          "id, post_id, author_id, parent_id, content, created_at, profiles:author_id(full_name, username)"
        )
        .order("created_at", { ascending: true }),
      supabase
        .from("follows")
        .select("following_id")
        .eq("follower_id", profile.id),
      supabase
        .from("projects")
        .select("id, title")
        .eq("owner_id", profile.id)
        .limit(15),
    ]);

  const likeCountMap = new Map<string, number>();
  const myLikes = new Set<string>();
  for (const l of likesRes.data ?? []) {
    const pid = String(l.post_id);
    likeCountMap.set(pid, (likeCountMap.get(pid) ?? 0) + 1);
    if (String(l.user_id) === profile.id) myLikes.add(pid);
  }

  const savedSet = new Set((savedRes.data ?? []).map((s) => String(s.post_id)));
  const followingSet = new Set(
    (followsRes.data ?? []).map((f) => String(f.following_id))
  );

  const commentsByPost = new Map<string, FeedComment[]>();
  for (const c of commentsRes.data ?? []) {
    const pid = String(c.post_id);
    const author = Array.isArray(c.profiles) ? c.profiles[0] : c.profiles;
    const list = commentsByPost.get(pid) ?? [];
    list.push({
      id: String(c.id),
      authorId: String(c.author_id),
      authorName: String(author?.full_name || author?.username || "Developer"),
      authorUsername: author?.username ? String(author.username) : null,
      parentId: c.parent_id ? String(c.parent_id) : null,
      content: String(c.content),
      createdAt: String(c.created_at),
    });
    commentsByPost.set(pid, list);
  }

  const posts: FeedPost[] = (postsRes.data ?? []).map((p) => {
    const pid = String(p.id);
    const author = Array.isArray(p.profiles) ? p.profiles[0] : p.profiles;
    const proj = Array.isArray(p.projects) ? p.projects[0] : p.projects;
    return {
      id: pid,
      authorId: String(p.author_id),
      authorName: String(author?.full_name || author?.username || "Developer"),
      authorUsername: author?.username ? String(author.username) : null,
      authorAvatarUrl: author?.avatar_url ? String(author.avatar_url) : null,
      content: String(p.content),
      imageUrl: p.image_url ? String(p.image_url) : null,
      githubRepoUrl: p.github_repo_url ? String(p.github_repo_url) : null,
      projectId: p.project_id ? String(p.project_id) : null,
      projectTitle: proj?.title ? String(proj.title) : null,
      likeCount: likeCountMap.get(pid) ?? 0,
      isLiked: myLikes.has(pid),
      isSaved: savedSet.has(pid),
      isFollowingAuthor: followingSet.has(String(p.author_id)),
      comments: commentsByPost.get(pid) ?? [],
      createdAt: String(p.created_at),
    };
  });

  return (
    <CommunityFeedClient
      currentUserId={profile.id}
      currentUserName={profile.fullName}
      initialPosts={posts}
      userProjects={(myProjectsRes.data ?? []).map((p) => ({
        id: String(p.id),
        title: String(p.title),
      }))}
      schemaReady
    />
  );
}

export default function CommunityPage() {
  return (
    <Suspense fallback={<Skeleton className="mx-auto h-96 max-w-3xl" />}>
      <CommunityLoader />
    </Suspense>
  );
}
