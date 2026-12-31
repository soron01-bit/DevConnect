"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Star, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { emitNotification } from "@/lib/utils/mediaAndNotify";
import { Avatar, Card } from "@/components/ui/primitives";
import { AuthNotification } from "@/components/authentication/AuthNotification";

export interface ProjectRatingItem {
  id: string;
  raterId: string;
  rating: number;
  review: string | null;
  raterName: string;
  raterUsername: string | null;
  raterAvatarUrl: string | null;
  updatedAt: string;
}

const RATING_LABELS: Record<number, string> = {
  1: "Needs Work",
  2: "Fair",
  3: "Good",
  4: "Great",
  5: "Outstanding",
};

export function StarRatingSummaryPill({
  average,
  count,
  compact = false,
}: {
  average: number;
  count: number;
  compact?: boolean;
}) {
  if (count === 0) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[11px] font-medium text-zinc-400">
        <Star className="h-3 w-3 text-zinc-500" />
        <span>{compact ? "0.0" : "No ratings"}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-[#D49B4B]/35 bg-[#F5A623]/12 px-2.5 py-0.5 text-[11px] font-semibold text-[#FFF3DC]">
      <Star className="h-3 w-3 fill-[#F5A623] text-[#F5A623]" />
      <span>{average.toFixed(1)}</span>
      <span className="font-normal text-zinc-400">({count})</span>
    </span>
  );
}

interface ProjectRatingsPanelProps {
  projectId: string;
  projectTitle: string;
  ownerId: string;
  currentUserId: string;
  currentUserName: string;
  isOwner: boolean;
  ratings: ProjectRatingItem[];
  onRatingsChange: (next: ProjectRatingItem[]) => void;
}

export function ProjectRatingsPanel({
  projectId,
  projectTitle,
  ownerId,
  currentUserId,
  currentUserName,
  isOwner,
  ratings,
  onRatingsChange,
}: ProjectRatingsPanelProps) {
  const router = useRouter();
  const existingMine = useMemo(
    () => ratings.find((r) => r.raterId === currentUserId) ?? null,
    [ratings, currentUserId]
  );

  const [selectedStars, setSelectedStars] = useState<number>(
    existingMine?.rating ?? 0
  );
  const [hoverStars, setHoverStars] = useState<number>(0);
  const [reviewText, setReviewText] = useState<string>(
    existingMine?.review ?? ""
  );
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  const stats = useMemo(() => {
    const count = ratings.length;
    if (count === 0) {
      return {
        count: 0,
        average: 0,
        breakdown: [5, 4, 3, 2, 1].map((s) => ({ stars: s, qty: 0, pct: 0 })),
      };
    }
    const sum = ratings.reduce((acc, r) => acc + r.rating, 0);
    const counts = new Map<number, number>();
    ratings.forEach((r) => counts.set(r.rating, (counts.get(r.rating) ?? 0) + 1));
    return {
      count,
      average: sum / count,
      breakdown: [5, 4, 3, 2, 1].map((s) => {
        const qty = counts.get(s) ?? 0;
        return { stars: s, qty, pct: Math.round((qty / count) * 100) };
      }),
    };
  }, [ratings]);

  const activeStars = hoverStars || selectedStars;

  const handleSaveRating = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isOwner) return;
    if (selectedStars < 1 || selectedStars > 5) {
      setNotice({
        tone: "error",
        text: "Select 1 to 5 stars before submitting your rating.",
      });
      return;
    }

    setSubmitting(true);
    setNotice(null);
    try {
      const supabase = createClient();
      const trimmedReview = reviewText.trim() || null;
      const wasNew = !existingMine;

      const { data, error } = await supabase
        .from("project_ratings")
        .upsert(
          {
            project_id: projectId,
            rater_id: currentUserId,
            rating: selectedStars,
            review: trimmedReview,
          },
          { onConflict: "project_id,rater_id" }
        )
        .select("id, updated_at")
        .single();

      if (error || !data) {
        if (error?.message.includes("project_ratings")) {
          throw new Error(
            "Ratings table is not created yet. Run supabase/migrations/004_project_ratings.sql in Supabase SQL Editor."
          );
        }
        throw error ?? new Error("Could not save rating.");
      }

      const nextItem: ProjectRatingItem = {
        id: String(data.id),
        raterId: currentUserId,
        rating: selectedStars,
        review: trimmedReview,
        raterName: currentUserName,
        raterUsername: existingMine?.raterUsername ?? null,
        raterAvatarUrl: existingMine?.raterAvatarUrl ?? null,
        updatedAt: String(data.updated_at || new Date().toISOString()),
      };

      const merged = [
        nextItem,
        ...ratings.filter((r) => r.raterId !== currentUserId),
      ];
      onRatingsChange(merged);

      if (wasNew) {
        await emitNotification({
          userId: ownerId,
          actorId: currentUserId,
          type: "project_rated",
          title: `${currentUserName} rated ${projectTitle} ${selectedStars}/5 stars`,
          body: trimmedReview ?? undefined,
          link: `/projects/${projectId}`,
        });
      }

      setNotice({
        tone: "success",
        text: wasNew
          ? `Rated ${selectedStars} star${selectedStars > 1 ? "s" : ""}. Thank you for reviewing!`
          : `Updated your rating to ${selectedStars} star${selectedStars > 1 ? "s" : ""}.`,
      });
      router.refresh();
    } catch (err) {
      setNotice({
        tone: "error",
        text:
          err instanceof Error ? err.message : "Could not submit your rating.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemoveRating = async () => {
    if (!existingMine || deleting) return;
    setDeleting(true);
    setNotice(null);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("project_ratings")
        .delete()
        .eq("project_id", projectId)
        .eq("rater_id", currentUserId);
      if (error) throw error;

      onRatingsChange(ratings.filter((r) => r.raterId !== currentUserId));
      setSelectedStars(0);
      setReviewText("");
      setNotice({ tone: "success", text: "Your rating was removed." });
      router.refresh();
    } catch (err) {
      setNotice({
        tone: "error",
        text:
          err instanceof Error ? err.message : "Could not remove your rating.",
      });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Card className="space-y-5 p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#FFF3DC]">
            Ratings & Community Reviews
          </h2>
          <p className="text-xs text-zinc-400">
            Community score from 1 to 5 stars by fellow developers.
          </p>
        </div>
        <StarRatingSummaryPill average={stats.average} count={stats.count} />
      </div>

      {/* Aggregate Score + 5-to-1 Breakdown */}
      <div className="grid gap-5 rounded-2xl border border-white/10 bg-[#0B0B10] p-4 sm:grid-cols-5 sm:items-center">
        <div className="flex flex-col items-center justify-center border-b border-white/8 pb-4 sm:col-span-2 sm:border-b-0 sm:border-r sm:pb-0 sm:pr-4">
          <span className="font-display text-4xl font-bold text-[#FFF3DC]">
            {stats.count > 0 ? stats.average.toFixed(1) : "—"}
          </span>
          <div className="mt-1.5 flex items-center gap-1" aria-hidden="true">
            {[1, 2, 3, 4, 5].map((star) => (
              <Star
                key={star}
                className={`h-4 w-4 ${
                  star <= Math.round(stats.average)
                    ? "fill-[#F5A623] text-[#F5A623]"
                    : "text-zinc-600"
                }`}
              />
            ))}
          </div>
          <span className="mt-1 text-xs text-zinc-400">
            {stats.count} {stats.count === 1 ? "rating" : "ratings"}
          </span>
        </div>

        <div className="space-y-1.5 sm:col-span-3">
          {stats.breakdown.map((row) => (
            <div key={row.stars} className="flex items-center gap-2 text-xs">
              <span className="w-7 text-right font-medium text-zinc-300">
                {row.stars}★
              </span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#F5A623] to-[#D49B4B] transition-all"
                  style={{ width: `${row.pct}%` }}
                />
              </div>
              <span className="w-8 text-right text-[11px] text-zinc-400">
                {row.qty}
              </span>
            </div>
          ))}
        </div>
      </div>

      {notice && (
        <AuthNotification
          tone={notice.tone}
          message={notice.text}
          onDismiss={() => setNotice(null)}
        />
      )}

      {/* Rating Form for Non-Owners */}
      {isOwner ? (
        <div className="rounded-xl border border-white/8 bg-[#0B0B10] px-4 py-3 text-xs text-zinc-400">
          As the project owner, you can read feedback here while other developers rate this project (1–5 stars).
        </div>
      ) : (
        <form
          onSubmit={handleSaveRating}
          className="space-y-3 rounded-2xl border border-[#D49B4B]/25 bg-[#F5A623]/[0.04] p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#FFF3DC]">
              {existingMine ? "Your Rating" : "Rate This Project"}
            </span>
            {activeStars > 0 && (
              <span className="text-xs font-medium text-[#F5A623]">
                {activeStars}/5 · {RATING_LABELS[activeStars]}
              </span>
            )}
          </div>

          <div
            role="radiogroup"
            aria-label="Rate project from 1 to 5 stars"
            className="flex items-center gap-1.5"
          >
            {[1, 2, 3, 4, 5].map((star) => {
              const filled = star <= activeStars;
              return (
                <button
                  key={star}
                  type="button"
                  role="radio"
                  aria-checked={selectedStars === star}
                  aria-label={`${star} star${star > 1 ? "s" : ""} - ${RATING_LABELS[star]}`}
                  onMouseEnter={() => setHoverStars(star)}
                  onMouseLeave={() => setHoverStars(0)}
                  onClick={() => setSelectedStars(star)}
                  className="rounded-lg p-1 transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-[#F5A623]"
                >
                  <Star
                    className={`h-7 w-7 transition-colors ${
                      filled
                        ? "fill-[#F5A623] text-[#F5A623]"
                        : "text-zinc-600 hover:text-zinc-400"
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <div className="space-y-1">
            <textarea
              rows={2}
              maxLength={500}
              value={reviewText}
              onChange={(e) => setReviewText(e.target.value)}
              placeholder="Optional short review (what stood out, code quality, UX, ideas...)"
              className="w-full rounded-xl border border-white/10 bg-[#0B0B10] p-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-[#F5A623]/60 focus:outline-none"
            />
            <p className="text-right text-[10px] text-zinc-500">
              {reviewText.length}/500
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            {existingMine ? (
              <button
                type="button"
                disabled={deleting || submitting}
                onClick={() => void handleRemoveRating()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 px-3 py-2 text-xs text-zinc-400 hover:border-red-400/30 hover:text-red-300 disabled:opacity-50"
              >
                {deleting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" />
                )}
                <span>Remove Rating</span>
              </button>
            ) : (
              <span />
            )}

            <button
              type="submit"
              disabled={submitting || selectedStars === 0}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#F5A623] to-[#D49B4B] px-4 py-2 text-xs font-semibold text-[#0B0A08] disabled:opacity-50"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{existingMine ? "Update Rating" : "Submit Rating"}</span>
            </button>
          </div>
        </form>
      )}

      {/* Community Review List */}
      {ratings.length > 0 && (
        <div className="space-y-3 border-t border-white/8 pt-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Developer Feedback
          </h3>
          <div className="space-y-2.5">
            {ratings.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-white/8 bg-[#0B0B10] p-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link
                    href={
                      item.raterUsername
                        ? `/developers/${item.raterUsername}`
                        : "/developers"
                    }
                    className="flex items-center gap-2.5 hover:opacity-90"
                  >
                    <Avatar
                      name={item.raterName}
                      src={item.raterAvatarUrl}
                      size="sm"
                      className="h-7 w-7 text-[10px]"
                    />
                    <div className="text-xs">
                      <span className="font-semibold text-[#FFF3DC]">
                        {item.raterName}
                      </span>
                      {item.raterUsername && (
                        <span className="ml-1.5 text-zinc-400">
                          @{item.raterUsername}
                        </span>
                      )}
                    </div>
                  </Link>

                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`h-3.5 w-3.5 ${
                            s <= item.rating
                              ? "fill-[#F5A623] text-[#F5A623]"
                              : "text-zinc-700"
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-[11px] text-zinc-500">
                      {item.updatedAt.slice(0, 10)}
                    </span>
                  </div>
                </div>

                {item.review && (
                  <p className="mt-2 text-xs leading-relaxed text-zinc-300">
                    {item.review}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}

