"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
    AlertCircle,
    Bookmark,
    Compass,
    Loader2,
    RefreshCw,
    X,
} from "lucide-react";

import axiosInstance from "@/utils/axiosInstance";
import { useUser } from "@/providers/UserContext";
import { DispatchPost } from "@/components/dispatch-post";
import { CommentsPanel } from "@/components/comments-panel";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import type { PageResponse, PostResponse, UserLeanResponse } from "@/types";

// Multiple of 2 and 3 so 2-col mobile & 3-col desktop grid rows stay balanced
const PAGE_SIZE = 18;

function extractIds(list: unknown): string[] {
    if (!Array.isArray(list)) return [];
    const ids: string[] = [];
    for (const item of list) {
        if (typeof item === "string" && item.trim()) {
            ids.push(item);
        } else if (
            item &&
            typeof item === "object" &&
            "id" in item &&
            typeof (item as { id?: unknown }).id === "string"
        ) {
            ids.push((item as { id: string }).id);
        }
    }
    return ids;
}

function updateIdArray(
    existing: string[] | Set<string> | undefined,
    userId: string,
    add: boolean
): string[] {
    const arr = Array.isArray(existing)
        ? [...existing]
        : existing instanceof Set
          ? Array.from(existing)
          : [];
    const filtered = arr.filter((id) => id !== userId);
    return add ? [...filtered, userId] : filtered;
}

function toTimestampMs(timestamp?: string): number {
    if (!timestamp) return 0;
    const ms = new Date(timestamp).getTime();
    return Number.isNaN(ms) ? 0 : ms;
}

function sortMostRecentFirst(list: PostResponse[]): PostResponse[] {
    return [...list].sort(
        (a, b) => toTimestampMs(b.timestamp) - toTimestampMs(a.timestamp)
    );
}

function GridTileSkeleton() {
    return (
        <div className="aspect-square w-full animate-pulse rounded-xs border border-border bg-card/80" />
    );
}

export default function SavedPostsPage() {
    const { user: currentUser } = useUser();

    // --- Saved Grid State ---
    const [posts, setPosts] = useState<PostResponse[]>([]);
    const [totalSaved, setTotalSaved] = useState<number | null>(null);
    const [authorsById, setAuthorsById] = useState<
        Record<string, UserLeanResponse>
    >({});
    const fetchedAuthorIdsRef = useRef<Set<string>>(new Set());

    const [initialLoading, setInitialLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [hasMore, setHasMore] = useState(false);
    const [feedError, setFeedError] = useState<string | null>(null);
    const [loadMoreError, setLoadMoreError] = useState<string | null>(null);

    // Lightbox modal state
    const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
    const [modalCommentsOpen, setModalCommentsOpen] = useState(false);

    // Refs for IntersectionObserver auto-pagination
    const nextPageRef = useRef(0);
    const isFetchingPageRef = useRef(false);
    const hasMoreRef = useRef(false);
    const sentinelRef = useRef<HTMLDivElement>(null);

    // Follow state synced across modal interactions
    const [followingIds, setFollowingIds] = useState<Set<string>>(
        () => new Set(extractIds((currentUser as any)?.following))
    );

    const selectedPost = useMemo(
        () => posts.find((p) => p.id === selectedPostId) ?? null,
        [posts, selectedPostId]
    );

    useEffect(() => {
        if (!currentUser) return;
        const ctxFollowing = extractIds((currentUser as any)?.following);
        if (ctxFollowing.length > 0) {
            setFollowingIds(new Set(ctxFollowing));
        }
        if (currentUser.id) {
            fetchedAuthorIdsRef.current.add(currentUser.id);
            setAuthorsById((prev) => ({
                ...prev,
                [currentUser.id!]: {
                    id: currentUser.id,
                    name: currentUser.name,
                    username: currentUser.username,
                    imageUrl: currentUser.imageUrl,
                },
            }));
        }
    }, [currentUser]);

    // Modal Escape key + body scroll lock (let CommentsPanel handle Escape first if open)
    useEffect(() => {
        if (!selectedPostId) return;

        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape" && !modalCommentsOpen) {
                setSelectedPostId(null);
            }
        };
        document.addEventListener("keydown", onKeyDown);

        return () => {
            document.body.style.overflow = prevOverflow;
            document.removeEventListener("keydown", onKeyDown);
        };
    }, [selectedPostId, modalCommentsOpen]);

    // Reset comments panel whenever a different tile is opened
    useEffect(() => {
        setModalCommentsOpen(false);
    }, [selectedPostId]);

    // --- Author Hydration via GET /users/{userId}/lean ---
    const hydrateAuthors = useCallback(async (incomingPosts: PostResponse[]) => {
        const missingIds = Array.from(
            new Set(
                incomingPosts
                    .map((p) => p.ownerId)
                    .filter(
                        (id): id is string =>
                            Boolean(id) && !fetchedAuthorIdsRef.current.has(id!)
                    )
            )
        );

        if (missingIds.length === 0) return;
        missingIds.forEach((id) => fetchedAuthorIdsRef.current.add(id));

        const results = await Promise.allSettled(
            missingIds.map(async (ownerId) => {
                const res = await axiosInstance.get(`/users/${ownerId}/lean`);
                const author: UserLeanResponse = res.data?.data ?? res.data;
                return [ownerId, author] as const;
            })
        );

        const resolved: Record<string, UserLeanResponse> = {};
        results.forEach((result, idx) => {
            if (result.status === "fulfilled" && result.value[1]) {
                resolved[result.value[0]] = result.value[1];
            } else {
                fetchedAuthorIdsRef.current.delete(missingIds[idx]);
            }
        });

        if (Object.keys(resolved).length > 0) {
            setAuthorsById((prev) => ({ ...prev, ...resolved }));
        }
    }, []);

    // --- Paginated Saved Posts Fetcher (GET /posts/saved) ---
    const fetchSavedPage = useCallback(
        async (targetPage: number, mode: "initial" | "more" | "refresh") => {
            if (isFetchingPageRef.current && mode === "more") return;
            isFetchingPageRef.current = true;

            if (mode === "initial") {
                setFeedError(null);
                setLoadMoreError(null);
                setInitialLoading(true);
            } else if (mode === "refresh") {
                setFeedError(null);
                setLoadMoreError(null);
                setRefreshing(true);
            } else {
                setLoadMoreError(null);
                setLoadingMore(true);
            }

            try {
                const res = await axiosInstance.get("/posts/saved", {
                    params: { page: targetPage, size: PAGE_SIZE },
                });

                const raw = res.data?.data ?? res.data;
                const isArrayPayload = Array.isArray(raw);
                const payload = raw as PageResponse<PostResponse>;
                const incoming: PostResponse[] = isArrayPayload
                    ? raw
                    : Array.isArray(payload?.content)
                      ? payload.content
                      : [];

                setPosts((prev) => {
                    const merged =
                        targetPage === 0
                            ? incoming
                            : [
                                  ...prev,
                                  ...incoming.filter(
                                      (p) => !prev.some((e) => e.id === p.id)
                                  ),
                              ];
                    return sortMostRecentFirst(merged);
                });

                if (isArrayPayload) {
                    setTotalSaved(incoming.length);
                } else if (typeof payload?.totalElements === "number") {
                    setTotalSaved(payload.totalElements);
                }

                nextPageRef.current = targetPage + 1;

                let more = false;
                if (!isArrayPayload) {
                    if (typeof payload?.last === "boolean") {
                        more = !payload.last;
                    } else if (typeof payload?.totalPages === "number") {
                        more = targetPage + 1 < payload.totalPages;
                    } else {
                        more = incoming.length === PAGE_SIZE;
                    }
                }

                hasMoreRef.current = more;
                setHasMore(more);

                void hydrateAuthors(incoming);
            } catch (err: any) {
                const message =
                    err?.response?.data?.message ||
                    "Could not load your saved clippings right now.";
                if (mode === "more") {
                    setLoadMoreError(message);
                } else {
                    setFeedError(message);
                }
            } finally {
                isFetchingPageRef.current = false;
                setInitialLoading(false);
                setLoadingMore(false);
                setRefreshing(false);
            }
        },
        [hydrateAuthors]
    );

    useEffect(() => {
        void fetchSavedPage(0, "initial");
    }, [fetchSavedPage]);

    // Auto-pagination observer
    useEffect(() => {
        const node = sentinelRef.current;
        if (!node || !hasMore || initialLoading) return;

        const observer = new IntersectionObserver(
            (entries) => {
                if (
                    entries[0]?.isIntersecting &&
                    hasMoreRef.current &&
                    !isFetchingPageRef.current
                ) {
                    void fetchSavedPage(nextPageRef.current, "more");
                }
            },
            {
                root: null,
                rootMargin: "320px 0px",
                threshold: 0,
            }
        );

        observer.observe(node);
        return () => observer.disconnect();
    }, [hasMore, initialLoading, fetchSavedPage]);

    // --- Synced Interaction Handlers (Modal <-> Saved Grid) ---
    const handleLikePost = async (postId: string, nextLiked: boolean) => {
        if (nextLiked) {
            await axiosInstance.post(`/posts/${postId}/like`);
        } else {
            await axiosInstance.delete(`/posts/${postId}/unlike`);
        }
        if (currentUser?.id) {
            setPosts((prev) =>
                prev.map((p) =>
                    p.id === postId
                        ? {
                              ...p,
                              likedBy: updateIdArray(
                                  p.likedBy,
                                  currentUser.id!,
                                  nextLiked
                              ),
                          }
                        : p
                )
            );
        }
    };

    const handleSavePost = async (postId: string, nextSaved: boolean) => {
        if (nextSaved) {
            await axiosInstance.post(`/posts/${postId}/save`);
            if (currentUser?.id) {
                setPosts((prev) =>
                    prev.map((p) =>
                        p.id === postId
                            ? {
                                  ...p,
                                  savedBy: updateIdArray(
                                      p.savedBy,
                                      currentUser.id!,
                                      true
                                  ),
                              }
                            : p
                    )
                );
            }
        } else {
            await axiosInstance.delete(`/posts/${postId}/unsave`);
            setPosts((prev) => prev.filter((p) => p.id !== postId));
            setTotalSaved((c) => (c !== null ? Math.max(0, c - 1) : null));
            setSelectedPostId((curr) => (curr === postId ? null : curr));
            toast.add({
                title: "Removed from clippings",
                description: "This dispatch is no longer in your saved archive.",
                type: "info",
            });
        }
    };

    const handleDeletePost = async (postId: string) => {
        await axiosInstance.delete(`/posts/${postId}`);
        setPosts((prev) => prev.filter((p) => p.id !== postId));
        setTotalSaved((c) => (c !== null ? Math.max(0, c - 1) : null));
        setSelectedPostId(null);
    };

    const handleFollowUser = useCallback(async (targetId: string) => {
        setFollowingIds((prev) => new Set(prev).add(targetId));
        try {
            await axiosInstance.post(`/users/follow/${targetId}`);
        } catch {
            setFollowingIds((prev) => {
                const next = new Set(prev);
                next.delete(targetId);
                return next;
            });
            toast.add({
                title: "Could not follow correspondent",
                description: "Please try again in a moment.",
                type: "error",
            });
            throw new Error("Follow failed");
        }
    }, []);

    const handleCommentsCountChange = (postId: string, delta: number) => {
        setPosts((prev) =>
            prev.map((p) =>
                p.id === postId
                    ? {
                          ...p,
                          commentsCount: Math.max(
                              0,
                              (p.commentsCount ?? 0) + delta
                          ),
                      }
                    : p
            )
        );
    };

    const displayCount = totalSaved ?? posts.length;

    return (
        <div className="mx-auto w-full max-w-4xl space-y-6">
            {/* Masthead */}
            <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
                <div>
                    <p className="font-mono text-[10px] tracking-[0.22em] text-gold uppercase">
                        Personal Archive
                    </p>
                    <h1 className="mt-0.5 flex items-center gap-2 font-display text-2xl font-semibold tracking-wide text-foreground">
                        <Bookmark className="size-5 text-gold" />
                        Clippings
                    </h1>
                </div>

                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => void fetchSavedPage(0, "refresh")}
                    disabled={refreshing || initialLoading}
                    className="gap-1.5 rounded-sm font-mono text-[11px] tracking-wider text-muted-foreground uppercase hover:text-foreground"
                >
                    <RefreshCw
                        className={`size-3.5 ${refreshing ? "animate-spin text-gold" : ""}`}
                    />
                    Refresh
                </Button>
            </header>

            {/* Section Divider + Sort Indicator */}
            <div className="flex items-center gap-3">
                <span className="font-mono text-[10px] tracking-[0.22em] text-muted-foreground uppercase">
                    Saved Plates · Most Recent First
                </span>
                <div className="h-px flex-1 bg-border" />
                {!initialLoading && (
                    <span className="font-mono text-[10px] tracking-widest text-gold uppercase tabular-nums">
                        {displayCount}{" "}
                        {displayCount === 1 ? "Clipping" : "Clippings"}
                    </span>
                )}
            </div>

            {/* Feed Error */}
            {feedError && (
                <div
                    role="alert"
                    className="flex items-center justify-between gap-3 rounded-sm border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs text-destructive"
                >
                    <div className="flex items-center gap-2">
                        <AlertCircle className="size-4 shrink-0" />
                        <span>{feedError}</span>
                    </div>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => void fetchSavedPage(0, "initial")}
                        className="h-7 rounded-sm font-mono text-[10px] uppercase"
                    >
                        Retry
                    </Button>
                </div>
            )}

            {/* Infinite Grid Stream */}
            {initialLoading ? (
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 sm:gap-2.5">
                    {Array.from({ length: 9 }).map((_, idx) => (
                        <GridTileSkeleton key={idx} />
                    ))}
                </div>
            ) : posts.length === 0 && !feedError ? (
                <div className="overflow-hidden rounded-sm border border-border bg-card text-center">
                    <div className="border-t-[3px] border-foreground/80 pt-0.5">
                        <div className="border-t border-gold/60" />
                    </div>
                    <div className="px-6 py-12">
                        <Bookmark className="mx-auto mb-3 size-7 text-gold/70" />
                        <p className="font-mono text-[10px] tracking-[0.22em] text-gold uppercase">
                            Archive Empty
                        </p>
                        <h2 className="mt-1 font-display text-xl font-semibold text-card-foreground">
                            No Saved Clippings Yet
                        </h2>
                        <p className="mx-auto mt-2 max-w-sm font-serif text-sm text-muted-foreground">
                            Tap the bookmark icon on any dispatch to clip it here for
                            quick reference.
                        </p>
                        <Link
                            href="/explore"
                            className="mt-5 inline-flex h-9 items-center gap-2 rounded-sm bg-primary px-4 font-mono text-xs font-semibold tracking-wider text-primary-foreground uppercase"
                        >
                            <Compass className="size-3.5" />
                            Explore Dispatches
                        </Link>
                    </div>
                </div>
            ) : (
                <>
                    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 sm:gap-2.5">
                        {posts.map((post) => (
                            <DispatchPost
                                key={post.id}
                                post={post}
                                variant="grid"
                                showDateOverlay
                                initialSaved
                                author={
                                    post.ownerId
                                        ? authorsById[post.ownerId]
                                        : undefined
                                }
                                onTileClick={(clicked) =>
                                    clicked.id && setSelectedPostId(clicked.id)
                                }
                            />
                        ))}
                    </div>

                    {/* Auto-pagination sentinel */}
                    <div ref={sentinelRef} className="py-5">
                        {loadingMore ? (
                            <div className="flex items-center justify-center gap-2 font-mono text-[11px] tracking-widest text-gold uppercase">
                                <Loader2 className="size-4 animate-spin" />
                                <span>Fetching earlier clippings...</span>
                            </div>
                        ) : loadMoreError ? (
                            <div className="flex flex-col items-center gap-2 text-center">
                                <p className="font-mono text-[11px] text-destructive">
                                    {loadMoreError}
                                </p>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() =>
                                        void fetchSavedPage(
                                            nextPageRef.current,
                                            "more"
                                        )
                                    }
                                    className="rounded-sm font-mono text-[10px] tracking-widest uppercase"
                                >
                                    Retry Page
                                </Button>
                            </div>
                        ) : !hasMore ? (
                            <p className="text-center font-mono text-[10px] tracking-[0.22em] text-muted-foreground uppercase">
                                — End of Saved Clippings —
                            </p>
                        ) : null}
                    </div>
                </>
            )}

            {/* Full Dispatch Modal (opens when clicking any saved tile) */}
            {selectedPost && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label="Saved dispatch details"
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
                    onClick={(e) => {
                        if (e.target === e.currentTarget) setSelectedPostId(null);
                    }}
                >
                    <div className="relative max-h-[90vh] w-full max-w-xl overflow-y-auto overscroll-contain">
                        <div className="mb-2 flex justify-end">
                            <button
                                type="button"
                                onClick={() => setSelectedPostId(null)}
                                aria-label="Close dispatch"
                                className="inline-flex size-8 items-center justify-center rounded-sm border border-border bg-card text-muted-foreground shadow-sm transition-colors hover:border-gold hover:text-gold"
                            >
                                <X className="size-4" />
                            </button>
                        </div>

                        <DispatchPost
                            post={selectedPost}
                            variant="feed"
                            initialSaved
                            author={
                                selectedPost.ownerId
                                    ? authorsById[selectedPost.ownerId]
                                    : undefined
                            }
                            initialFollowing={
                                selectedPost.ownerId
                                    ? followingIds.has(selectedPost.ownerId)
                                    : false
                            }
                            onLike={handleLikePost}
                            onSave={handleSavePost}
                            onDelete={handleDeletePost}
                            onFollow={handleFollowUser}
                            commentsOpen={modalCommentsOpen}
                            onCommentClick={() =>
                                setModalCommentsOpen((prev) => !prev)
                            }
                            commentsSlot={
                                selectedPost.id ? (
                                    <CommentsPanel
                                        postId={selectedPost.id}
                                        initialCount={
                                            selectedPost.commentsCount ?? 0
                                        }
                                        onClose={() =>
                                            setModalCommentsOpen(false)
                                        }
                                        onCommentsCountChange={(delta) =>
                                            handleCommentsCountChange(
                                                selectedPost.id!,
                                                delta
                                            )
                                        }
                                        className="max-h-96 rounded-none border-0 shadow-none"
                                    />
                                ) : null
                            }
                        />
                    </div>
                </div>
            )}
        </div>
    );
}