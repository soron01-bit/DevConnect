"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  Edit3,
  ExternalLink,
  FolderGit2,
  Github,
  Heart,
  ImagePlus,
  Loader2,
  MessageCircle,
  Send,
  Trash2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { emitNotification, uploadUserMedia } from "@/lib/utils/mediaAndNotify";
import { Avatar, Card } from "@/components/ui/primitives";
import { SchemaNoticeBanner } from "@/components/shared/SchemaNoticeBanner";
import { AuthNotification } from "@/components/authentication/AuthNotification";

export interface FeedComment {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername: string | null;
  parentId: string | null;
  content: string;
  createdAt: string;
}

export interface FeedPost {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername: string | null;
  authorAvatarUrl: string | null;
  content: string;
  imageUrl: string | null;
  githubRepoUrl: string | null;
  projectId: string | null;
  projectTitle: string | null;
  likeCount: number;
  isLiked: boolean;
  isSaved: boolean;
  isFollowingAuthor: boolean;
  comments: FeedComment[];
  createdAt: string;
}

interface CommunityFeedClientProps {
  currentUserId: string;
  currentUserName: string;
  initialPosts: FeedPost[];
  userProjects: { id: string; title: string }[];
  schemaReady: boolean;
}

export function CommunityFeedClient({
  currentUserId,
  currentUserName,
  initialPosts,
  userProjects,
  schemaReady,
}: CommunityFeedClientProps) {
  const [posts, setPosts] = useState<FeedPost[]>(initialPosts);
  const [feedTab, setFeedTab] = useState<"for_you" | "following" | "trending">(
    "for_you"
  );
  const [visibleLimit, setVisibleLimit] = useState(10);

  // Composer
  const [content, setContent] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [githubRepoUrl, setGithubRepoUrl] = useState("");
  const [projectId, setProjectId] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Inline comment & edit state
  const [openCommentsId, setOpenCommentsId] = useState<string | null>(null);
  const [commentInput, setCommentInput] = useState<Record<string, string>>({});
  const [replyTo, setReplyTo] = useState<Record<string, string | null>>({});
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [editingContent, setEditingContent] = useState("");

  const displayedPosts = useMemo(() => {
    let list = [...posts];
    if (feedTab === "following") {
      list = list.filter(
        (p) => p.isFollowingAuthor || p.authorId === currentUserId
      );
    } else if (feedTab === "trending") {
      list.sort(
        (a, b) =>
          b.likeCount +
          b.comments.length * 2 -
          (a.likeCount + a.comments.length * 2)
      );
    }
    return list.slice(0, visibleLimit);
  }, [currentUserId, feedTab, posts, visibleLimit]);

  const handleUploadImage = async (file?: File | null) => {
    if (!file) return;
    setUploadingImage(true);
    setError(null);
    const { url, error: err } = await uploadUserMedia(
      currentUserId,
      "posts",
      file
    );
    setUploadingImage(false);
    if (err || !url) {
      setError(err ?? "Image upload failed.");
      return;
    }
    setImageUrl(url);
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    setPosting(true);
    setError(null);
    try {
      const supabase = createClient();
      const { data, error: insErr } = await supabase
        .from("posts")
        .insert({
          author_id: currentUserId,
          content: content.trim(),
          image_url: imageUrl.trim() || null,
          github_repo_url: githubRepoUrl.trim() || null,
          project_id: projectId || null,
        })
        .select("id, created_at")
        .single();

      if (insErr || !data) throw insErr ?? new Error("Failed to publish post.");

      const linkedProject = userProjects.find((p) => p.id === projectId);

      setPosts((prev) => [
        {
          id: String(data.id),
          authorId: currentUserId,
          authorName: currentUserName,
          authorUsername: null,
          authorAvatarUrl: null,
          content: content.trim(),
          imageUrl: imageUrl.trim() || null,
          githubRepoUrl: githubRepoUrl.trim() || null,
          projectId: projectId || null,
          projectTitle: linkedProject?.title ?? null,
          likeCount: 0,
          isLiked: false,
          isSaved: false,
          isFollowingAuthor: false,
          comments: [],
          createdAt: String(data.created_at),
        },
        ...prev,
      ]);

      setContent("");
      setImageUrl("");
      setGithubRepoUrl("");
      setProjectId("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not publish post."
      );
    } finally {
      setPosting(false);
    }
  };

  const handleToggleLike = async (post: FeedPost) => {
    const next = !post.isLiked;
    setPosts((prev) =>
      prev.map((p) =>
        p.id === post.id
          ? {
              ...p,
              isLiked: next,
              likeCount: Math.max(0, p.likeCount + (next ? 1 : -1)),
            }
          : p
      )
    );
    try {
      const supabase = createClient();
      if (next) {
        await supabase
          .from("post_likes")
          .insert({ post_id: post.id, user_id: currentUserId });
        await emitNotification({
          userId: post.authorId,
          actorId: currentUserId,
          type: "post",
          title: `${currentUserName} liked your post`,
          link: "/community",
        });
      } else {
        await supabase
          .from("post_likes")
          .delete()
          .eq("post_id", post.id)
          .eq("user_id", currentUserId);
      }
    } catch {
      setPosts((prev) =>
        prev.map((p) =>
          p.id === post.id ? { ...p, isLiked: !next } : p
        )
      );
    }
  };

  const handleToggleSave = async (post: FeedPost) => {
    const next = !post.isSaved;
    setPosts((prev) =>
      prev.map((p) => (p.id === post.id ? { ...p, isSaved: next } : p))
    );
    const supabase = createClient();
    if (next) {
      await supabase
        .from("saved_posts")
        .insert({ user_id: currentUserId, post_id: post.id });
    } else {
      await supabase
        .from("saved_posts")
        .delete()
        .eq("user_id", currentUserId)
        .eq("post_id", post.id);
    }
  };

  const handleAddComment = async (post: FeedPost) => {
    const text = (commentInput[post.id] ?? "").trim();
    if (!text) return;

    const supabase = createClient();
    const { data, error: cErr } = await supabase
      .from("comments")
      .insert({
        post_id: post.id,
        author_id: currentUserId,
        parent_id: replyTo[post.id] ?? null,
        content: text,
      })
      .select("id, created_at")
      .single();

    if (!cErr && data) {
      setPosts((prev) =>
        prev.map((p) =>
          p.id === post.id
            ? {
                ...p,
                comments: [
                  ...p.comments,
                  {
                    id: String(data.id),
                    authorId: currentUserId,
                    authorName: currentUserName,
                    authorUsername: null,
                    parentId: replyTo[post.id] ?? null,
                    content: text,
                    createdAt: String(data.created_at),
                  },
                ],
              }
            : p
        )
      );
      setCommentInput((prev) => ({ ...prev, [post.id]: "" }));
      setReplyTo((prev) => ({ ...prev, [post.id]: null }));

      await emitNotification({
        userId: post.authorId,
        actorId: currentUserId,
        type: "comment",
        title: `${currentUserName} commented on your post`,
        body: text,
        link: "/community",
      });
    }
  };

  const handleSaveEdit = async (postId: string) => {
    if (!editingContent.trim()) return;
    const supabase = createClient();
    await supabase
      .from("posts")
      .update({ content: editingContent.trim() })
      .eq("id", postId)
      .eq("author_id", currentUserId);
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId ? { ...p, content: editingContent.trim() } : p
      )
    );
    setEditingPostId(null);
  };

  const handleDeletePost = async (postId: string) => {
    const supabase = createClient();
    await supabase
      .from("posts")
      .delete()
      .eq("id", postId)
      .eq("author_id", currentUserId);
    setPosts((prev) => prev.filter((p) => p.id !== postId));
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#FFF3DC] sm:text-3xl">
            Community Feed
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Share builds, GitHub milestones, and ideas with DevConnect.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-white/10 bg-[#0B0B10] p-1">
          {(
            [
              { id: "for_you", label: "For You" },
              { id: "following", label: "Following" },
              { id: "trending", label: "Trending" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFeedTab(t.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                feedTab === t.id
                  ? "bg-[#F5A623]/15 text-[#FFF3DC]"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <SchemaNoticeBanner visible={!schemaReady} />

      {error && (
        <AuthNotification
          tone="error"
          message={error}
          onDismiss={() => setError(null)}
        />
      )}

      {/* Composer */}
      <Card className="p-5">
        <form onSubmit={handleCreatePost} className="space-y-3">
          <textarea
            rows={3}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Share a project update, code insight, or collaboration call..."
            className="w-full rounded-xl border border-white/10 bg-[#0B0B10] p-3.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[#F5A623]/60 focus:outline-none"
          />

          <div className="grid gap-2.5 sm:grid-cols-2">
            <input
              type="url"
              value={githubRepoUrl}
              onChange={(e) => setGithubRepoUrl(e.target.value)}
              placeholder="Optional GitHub repo URL"
              className="h-9 rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-xs text-zinc-100"
            />
            <select
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="h-9 rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-xs text-zinc-200"
            >
              <option value="">Attach related project (optional)</option>
              {userProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>

          {imageUrl && (
            <div className="relative overflow-hidden rounded-xl border border-white/10">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imageUrl}
                alt="Attached post preview"
                className="max-h-48 w-full object-cover"
              />
              <button
                type="button"
                onClick={() => setImageUrl("")}
                className="absolute right-2 top-2 rounded-lg bg-black/70 px-2 py-1 text-[11px] text-zinc-200"
              >
                Remove
              </button>
            </div>
          )}

          <div className="flex items-center justify-between pt-1">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-zinc-300 hover:border-[#D49B4B]/40">
              {uploadingImage ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#F5A623]" />
              ) : (
                <ImagePlus className="h-3.5 w-3.5 text-[#F5A623]" />
              )}
              <span>Add Image</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleUploadImage(e.target.files?.[0])}
              />
            </label>

            <button
              type="submit"
              disabled={posting || !content.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#F5A623] to-[#D49B4B] px-4 py-2 text-xs font-semibold text-[#0B0A08] disabled:opacity-50"
            >
              {posting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              <span>Publish</span>
            </button>
          </div>
        </form>
      </Card>

      {/* Posts Feed */}
      {displayedPosts.length === 0 ? (
        <Card className="p-10 text-center">
          <p className="font-display text-base font-medium text-[#FFF3DC]">
            No posts in this feed yet
          </p>
          <p className="mt-1 text-xs text-zinc-400">
            Publish the first update or follow developers to populate your feed.
          </p>
        </Card>
      ) : (
        <div className="space-y-4">
          {displayedPosts.map((post) => {
            const isOwner = post.authorId === currentUserId;
            return (
              <Card key={post.id} className="space-y-3.5 p-5">
                <div className="flex items-start justify-between gap-3">
                  <Link
                    href={
                      post.authorUsername
                        ? `/developers/${post.authorUsername}`
                        : "/developers"
                    }
                    className="flex items-center gap-3"
                  >
                    <Avatar
                      name={post.authorName}
                      src={post.authorAvatarUrl}
                      size="sm"
                    />
                    <div className="text-xs">
                      <p className="font-semibold text-[#FFF3DC] hover:text-[#F5A623]">
                        {post.authorName}
                      </p>
                      <p className="text-[11px] text-zinc-500">
                        {post.authorUsername ? `@${post.authorUsername} · ` : ""}
                        {post.createdAt.slice(0, 10)}
                      </p>
                    </div>
                  </Link>

                  {isOwner && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingPostId(post.id);
                          setEditingContent(post.content);
                        }}
                        aria-label="Edit post"
                        className="text-zinc-500 hover:text-zinc-200"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePost(post.id)}
                        aria-label="Delete post"
                        className="text-zinc-500 hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {editingPostId === post.id ? (
                  <div className="space-y-2">
                    <textarea
                      rows={3}
                      value={editingContent}
                      onChange={(e) => setEditingContent(e.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-[#0B0B10] p-3 text-sm text-zinc-100"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleSaveEdit(post.id)}
                        className="rounded-lg bg-[#F5A623] px-3 py-1 text-xs font-semibold text-[#0B0A08]"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingPostId(null)}
                        className="rounded-lg border border-white/10 px-3 py-1 text-xs text-zinc-300"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="whitespace-pre-line text-sm leading-relaxed text-zinc-200">
                    {post.content}
                  </p>
                )}

                {post.imageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={post.imageUrl}
                    alt="Post attachment"
                    className="max-h-72 w-full rounded-xl border border-white/10 object-cover"
                  />
                )}

                {(post.githubRepoUrl || post.projectTitle) && (
                  <div className="flex flex-wrap gap-2">
                    {post.projectId && post.projectTitle && (
                      <Link
                        href={`/projects/${post.projectId}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#D49B4B]/30 bg-[#F5A623]/10 px-2.5 py-1 text-xs text-[#FFF3DC]"
                      >
                        <FolderGit2 className="h-3.5 w-3.5 text-[#F5A623]" />
                        <span>{post.projectTitle}</span>
                      </Link>
                    )}
                    {post.githubRepoUrl && (
                      <a
                        href={post.githubRepoUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-xs text-zinc-200"
                      >
                        <Github className="h-3.5 w-3.5 text-[#F5A623]" />
                        <span>Repository</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between border-t border-white/8 pt-3 text-xs text-zinc-400">
                  <div className="flex items-center gap-4">
                    <button
                      type="button"
                      onClick={() => handleToggleLike(post)}
                      className={`inline-flex items-center gap-1.5 transition-colors ${
                        post.isLiked
                          ? "text-[#F5A623]"
                          : "hover:text-zinc-200"
                      }`}
                    >
                      <Heart
                        className={`h-4 w-4 ${
                          post.isLiked ? "fill-[#F5A623]" : ""
                        }`}
                      />
                      <span>{post.likeCount}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setOpenCommentsId((id) =>
                          id === post.id ? null : post.id
                        )
                      }
                      className="inline-flex items-center gap-1.5 hover:text-zinc-200"
                    >
                      <MessageCircle className="h-4 w-4" />
                      <span>{post.comments.length}</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleToggleSave(post)}
                    aria-label={post.isSaved ? "Unsave post" : "Save post"}
                    className={`inline-flex items-center gap-1 ${
                      post.isSaved ? "text-[#F5A623]" : "hover:text-zinc-200"
                    }`}
                  >
                    <Bookmark
                      className={`h-4 w-4 ${
                        post.isSaved ? "fill-[#F5A623]" : ""
                      }`}
                    />
                  </button>
                </div>

                {openCommentsId === post.id && (
                  <div className="space-y-2.5 border-t border-white/8 pt-3">
                    {post.comments.map((c) => (
                      <div
                        key={c.id}
                        className={`rounded-xl border border-white/8 bg-[#0B0B10] px-3 py-2 text-xs ${
                          c.parentId ? "ml-6" : ""
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-[#FFF3DC]">
                            {c.authorName}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setReplyTo((prev) => ({
                                ...prev,
                                [post.id]: c.id,
                              }))
                            }
                            className="text-[11px] text-[#D49B4B] hover:underline"
                          >
                            Reply
                          </button>
                        </div>
                        <p className="mt-1 text-zinc-300">{c.content}</p>
                      </div>
                    ))}

                    <div className="flex gap-2">
                      <input
                        value={commentInput[post.id] ?? ""}
                        onChange={(e) =>
                          setCommentInput((prev) => ({
                            ...prev,
                            [post.id]: e.target.value,
                          }))
                        }
                        placeholder={
                          replyTo[post.id]
                            ? "Write a reply..."
                            : "Write a comment..."
                        }
                        className="h-9 flex-1 rounded-xl border border-white/10 bg-[#0B0B10] px-3 text-xs text-zinc-100"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddComment(post)}
                        className="rounded-xl bg-[#F5A623] px-3.5 text-xs font-semibold text-[#0B0A08]"
                      >
                        Send
                      </button>
                    </div>
                  </div>
                )}
              </Card>
            );
          })}

          {posts.length > visibleLimit && (
            <button
              type="button"
              onClick={() => setVisibleLimit((n) => n + 10)}
              className="w-full rounded-xl border border-white/10 bg-white/[0.03] py-2.5 text-xs font-medium text-zinc-300 hover:border-[#D49B4B]/40"
            >
              Load More Posts
            </button>
          )}
        </div>
      )}
    </div>
  );
}

