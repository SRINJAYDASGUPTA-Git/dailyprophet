"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
    AlertCircle,
    Compass,
    Loader2,
    RefreshCw,
    Search,
    UserCheck,
    UserPlus,
    Users,
    X,
} from "lucide-react";

import axiosInstance from "@/utils/axiosInstance";
import { useUser } from "@/providers/UserContext";
import { DispatchPost } from "@/components/dispatch-post";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import type { PageResponse, PostResponse, UserLeanResponse } from "@/types";

// Multiple of 2 and 3 so 2-col mobile & 3-col desktop grid rows stay balanced
const PAGE_SIZE = 18;
const SEARCH_LIMIT = 10;
const SEARCH_DEBOUNCE_MS = 280;

function getInitials(name?: string): string {
    if (!name) return "DP";
    return name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase())
        .join("");
}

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

function GridTileSkeleton() {
    return (
        <div className="aspect-square w-full animate-pulse rounded-xs border border-border bg-card/80" />
    );
}

function SearchResultSkeleton() {
    return (
        <div className="flex animate-pulse items-center justify-between gap-3 px-4 py-3">
            <div className="flex items-center gap-3">
                <div className="size-10 shrink-0 rounded-full bg-muted" />
                <div className="space-y-1.5">
                    <div className="h-3.5 w-32 rounded-xs bg-muted" />
                    <div className="h-2.5 w-20 rounded-xs bg-muted" />
                </div>
            </div>
            <div className="h-7 w-20 rounded-sm bg-muted" />
        </div>
    );
}

export default function ExplorePage() {
    const { user: currentUser } = useUser();

    // --- Correspondent Quick Search State ---
    const [query, setQuery] = useState("");
    const [searchResults, setSearchResults] = useState<UserLeanResponse[]>([]);
    const [searching, setSearching] = useState(false);
    const [searchError, setSearchError] = useState<string | null>(null);
    const [hasSearched, setHasSearched] = useState(false);
    const searchInputRef = useRef<HTMLInputElement>(null);

    // --- Infinite Grid State ---
    const [posts, setPosts] = useState<PostResponse[]>([]);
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

    // Full-dispatch modal when clicking a grid tile
    const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
    const [modalCommentsOpen, setModalCommentsOpen] = useState(false);

    // Refs to keep IntersectionObserver fresh and prevent duplicate page calls
    const nextPageRef = useRef(0);
    const isFetchingPageRef = useRef(false);
    const hasMoreRef = useRef(false);
    const sentinelRef = useRef<HTMLDivElement>(null);

    // --- Shared Follow State ---
    const [followingIds, setFollowingIds] = useState<Set<string>>(
        () => new Set(extractIds((currentUser as any)?.following))
    );
    const [followBusyIds, setFollowBusyIds] = useState<Record<string, boolean>>(
        {}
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

    // Press "/" outside inputs to focus search
    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
            const tag = (e.target as HTMLElement | null)?.tagName;
            if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
            e.preventDefault();
            searchInputRef.current?.focus();
        };
        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, []);

    // Modal Escape key + body scroll lock
    useEffect(() => {
        if (!selectedPostId) return;
        setModalCommentsOpen(false);

        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") setSelectedPostId(null);
        };
        document.addEventListener("keydown", onKeyDown);

        return () => {
            document.body.style.overflow = prevOverflow;
            document.removeEventListener("keydown", onKeyDown);
        };
    }, [selectedPostId]);

    // --- Debounced Quick Search (GET /users/search) ---
    useEffect(() => {
        const trimmed = query.trim().replace(/^@+/, "");

        if (!trimmed) {
            setSearchResults([]);
            setSearchError(null);
            setSearching(false);
            setHasSearched(false);
            return;
        }

        const controller = new AbortController();
        setSearching(true);
        setSearchError(null);

        const timer = setTimeout(async () => {
            try {
                const res = await axiosInstance.get("/users/search", {
                    params: { q: trimmed, limit: SEARCH_LIMIT },
                    signal: controller.signal,
                });

                const raw = res.data?.data ?? res.data;
                const list: UserLeanResponse[] = Array.isArray(raw) ? raw : [];

                setSearchResults(list);
                setHasSearched(true);

                if (list.length > 0) {
                    setAuthorsById((prev) => {
                        const next = { ...prev };
                        for (const u of list) {
                            if (u.id) {
                                fetchedAuthorIdsRef.current.add(u.id);
                                next[u.id] = u;
                            }
                        }
                        return next;
                    });
                }
            } catch (err: any) {
                if (err?.name === "CanceledError" || err?.code === "ERR_CANCELED") {
                    return;
                }
                setSearchError(
                    err?.response?.data?.message ||
                    "Could not search correspondents right now."
                );
                setHasSearched(true);
            } finally {
                if (!controller.signal.aborted) {
                    setSearching(false);
                }
            }
        }, SEARCH_DEBOUNCE_MS);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [query]);

    // --- Author Hydration via GET /users/{userId}/lean ---
    const hydrateAuthors = useCallback(async (incomingPosts: PostResponse[]) => {
        const missingIds = Array.from(
            new Set(
                incomingPosts
                    .map((p) => p.ownerId)
                    .filter(
                        (id): id is string =>
                            Boolean(id) && !fetchedAuthorIdsRef.current.has(id)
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

    // --- Paginated Feed Fetcher ---
    const fetchPostsPage = useCallback(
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
                const res = await axiosInstance.get("/posts", {
                    params: { page: targetPage, size: PAGE_SIZE },
                });

                const payload: PageResponse<PostResponse> =
                    res.data?.data ?? res.data;
                const incoming = Array.isArray(payload?.content)
                    ? payload.content
                    : [];

                setPosts((prev) => {
                    if (targetPage === 0) return incoming;
                    const seen = new Set(prev.map((p) => p.id));
                    return [...prev, ...incoming.filter((p) => !seen.has(p.id))];
                });

                nextPageRef.current = targetPage + 1;

                let more = false;
                if (typeof payload?.last === "boolean") {
                    more = !payload.last;
                } else if (typeof payload?.totalPages === "number") {
                    more = targetPage + 1 < payload.totalPages;
                } else {
                    more = incoming.length === PAGE_SIZE;
                }

                hasMoreRef.current = more;
                setHasMore(more);

                void hydrateAuthors(incoming);
            } catch (err: any) {
                const message =
                    err?.response?.data?.message ||
                    "Could not load dispatches right now.";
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
        void fetchPostsPage(0, "initial");
    }, [fetchPostsPage]);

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
                    void fetchPostsPage(nextPageRef.current, "more");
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
    }, [hasMore, initialLoading, fetchPostsPage]);

    // --- Synced Interaction Handlers (Modal <-> Grid Tiles) ---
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
        } else {
            await axiosInstance.delete(`/posts/${postId}/unsave`);
        }
        if (currentUser?.id) {
            setPosts((prev) =>
                prev.map((p) =>
                    p.id === postId
                        ? {
                            ...p,
                            savedBy: updateIdArray(
                                p.savedBy,
                                currentUser.id!,
                                nextSaved
                            ),
                        }
                        : p
                )
            );
        }
    };

    const handleDeletePost = async (postId: string) => {
        await axiosInstance.delete(`/posts/${postId}`);
        setPosts((prev) => prev.filter((p) => p.id !== postId));
        setSelectedPostId(null);
    };

    const handleFollowUser = useCallback(async (targetId: string) => {
        setFollowBusyIds((prev) => ({ ...prev, [targetId]: true }));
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
        } finally {
            setFollowBusyIds((prev) => ({ ...prev, [targetId]: false }));
        }
    }, []);

    const handleToggleFollowInSearch = async (targetId: string) => {
        if (followBusyIds[targetId]) return;
        const currentlyFollowing = followingIds.has(targetId);

        if (!currentlyFollowing) {
            try {
                await handleFollowUser(targetId);
            } catch {
                // Toast already shown
            }
            return;
        }

        setFollowBusyIds((prev) => ({ ...prev, [targetId]: true }));
        setFollowingIds((prev) => {
            const next = new Set(prev);
            next.delete(targetId);
            return next;
        });

        try {
            await axiosInstance.delete(`/users/unfollow/${targetId}`);
        } catch {
            setFollowingIds((prev) => new Set(prev).add(targetId));
            toast.add({
                title: "Could not unfollow correspondent",
                description: "Please try again in a moment.",
                type: "error",
            });
        } finally {
            setFollowBusyIds((prev) => ({ ...prev, [targetId]: false }));
        }
    };

    const isSearchActive = query.trim().length > 0;

    return (
        <div className="mx-auto w-full max-w-4xl space-y-6">
            {/* Masthead */}
            <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
                <div>
                    <p className="font-mono text-[10px] tracking-[0.22em] text-gold uppercase">
                        Wizarding Directory
                    </p>
                    <h1 className="mt-0.5 flex items-center gap-2 font-display text-2xl font-semibold tracking-wide text-foreground">
                        <Compass className="size-5 text-gold" />
                        Explore
                    </h1>
                </div>

                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => void fetchPostsPage(0, "refresh")}
                    disabled={refreshing || initialLoading}
                    className="gap-1.5 rounded-sm font-mono text-[11px] tracking-wider text-muted-foreground uppercase hover:text-foreground"
                >
                    <RefreshCw
                        className={`size-3.5 ${refreshing ? "animate-spin text-gold" : ""}`}
                    />
                    Refresh
                </Button>
            </header>

            {/* Correspondent Quick Search Box */}
            <section className="overflow-hidden rounded-sm border border-border bg-card shadow-sm">
                <div className="border-t-[3px] border-foreground/80 pt-0.5">
                    <div className="border-t border-gold/60" />
                </div>

                <div className="p-3.5 sm:p-4">
                    <div className="relative flex items-center">
                        <Search className="pointer-events-none absolute left-3 size-4 text-muted-foreground" />
                        <input
                            ref={searchInputRef}
                            type="text"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Search correspondents by name or @handle..."
                            aria-label="Search correspondents"
                            className="h-10 w-full rounded-sm border border-border bg-background/60 pr-16 pl-9 font-mono text-xs text-foreground placeholder:text-muted-foreground/75 focus:border-gold focus:outline-none"
                        />

                        <div className="absolute right-2.5 flex items-center gap-1.5">
                            {searching && (
                                <Loader2 className="size-3.5 animate-spin text-gold" />
                            )}
                            {isSearchActive ? (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setQuery("");
                                        searchInputRef.current?.focus();
                                    }}
                                    aria-label="Clear search"
                                    className="inline-flex size-6 items-center justify-center rounded-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                                >
                                    <X className="size-3.5" />
                                </button>
                            ) : (
                                <kbd className="hidden rounded-xs border border-border bg-card px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:inline-block">
                                    /
                                </kbd>
                            )}
                        </div>
                    </div>
                </div>

                {/* Live Search Results Panel */}
                {isSearchActive && (
                    <div className="border-t border-border bg-background/40">
                        <div className="flex items-center justify-between border-b border-border/60 px-4 py-2 font-mono text-[10px] tracking-[0.2em] text-muted-foreground uppercase">
                            <span>Correspondent Matches</span>
                            {hasSearched && !searching && !searchError && (
                                <span className="text-gold tabular-nums">
                                    {searchResults.length}{" "}
                                    {searchResults.length === 1 ? "result" : "results"}
                                </span>
                            )}
                        </div>

                        {searchError ? (
                            <div className="flex items-center gap-2 px-4 py-4 text-xs text-destructive">
                                <AlertCircle className="size-4 shrink-0" />
                                <span>{searchError}</span>
                            </div>
                        ) : searching && searchResults.length === 0 ? (
                            <div className="divide-y divide-border/60">
                                <SearchResultSkeleton />
                                <SearchResultSkeleton />
                                <SearchResultSkeleton />
                            </div>
                        ) : hasSearched && searchResults.length === 0 ? (
                            <div className="flex flex-col items-center justify-center px-6 py-8 text-center">
                                <Users className="mb-2 size-6 text-muted-foreground/60" />
                                <p className="font-mono text-[10px] tracking-[0.2em] text-gold uppercase">
                                    No Registry Entry
                                </p>
                                <p className="mt-1 font-serif text-xs text-muted-foreground">
                                    No correspondents matched &ldquo;{query.trim()}&rdquo;.
                                </p>
                            </div>
                        ) : (
                            <div className="max-h-80 divide-y divide-border/60 overflow-y-auto overscroll-contain">
                                {searchResults.map((correspondent) => {
                                    const id = correspondent.id;
                                    const isSelf = Boolean(
                                        currentUser?.id && id === currentUser.id
                                    );
                                    const amFollowing = Boolean(
                                        id && followingIds.has(id)
                                    );
                                    const busy = Boolean(id && followBusyIds[id]);
                                    const href = isSelf ? "/profile" : `/profile/${id}`;

                                    return (
                                        <div
                                            key={id ?? correspondent.username}
                                            className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-card/70"
                                        >
                                            <Link
                                                href={href}
                                                className="group/row flex min-w-0 items-center gap-3 focus:outline-none"
                                            >
                                                <div className="relative size-10 shrink-0 overflow-hidden rounded-full border border-gold/65 bg-background p-0.5">
                                                    {correspondent.imageUrl ? (
                                                        <img
                                                            src={correspondent.imageUrl}
                                                            alt={
                                                                correspondent.name ??
                                                                "Correspondent"
                                                            }
                                                            className="size-full rounded-full object-cover"
                                                        />
                                                    ) : (
                                                        <div className="flex size-full items-center justify-center rounded-full font-serif text-xs font-semibold text-gold">
                                                            {getInitials(correspondent.name)}
                                                        </div>
                                                    )}
                                                </div>

                                                <div className="min-w-0">
                                                    <p className="truncate font-serif text-sm font-semibold text-card-foreground decoration-gold underline-offset-4 group-hover/row:underline">
                                                        {correspondent.name ?? "Correspondent"}
                                                    </p>
                                                    <p className="truncate font-mono text-[11px] text-muted-foreground">
                                                        @{correspondent.username ?? "wizard"}
                                                    </p>
                                                </div>
                                            </Link>

                                            {isSelf ? (
                                                <span className="rounded-sm border border-gold/35 bg-gold/10 px-2 py-0.5 font-mono text-[10px] tracking-widest text-gold uppercase">
                                                    You
                                                </span>
                                            ) : id ? (
                                                <button
                                                    type="button"
                                                    disabled={busy}
                                                    onClick={() =>
                                                        void handleToggleFollowInSearch(id)
                                                    }
                                                    className={`inline-flex h-7 shrink-0 items-center gap-1.5 rounded-sm border px-2.5 font-mono text-[10px] font-semibold tracking-wider uppercase transition-colors disabled:opacity-50 ${
                                                        amFollowing
                                                            ? "border-border bg-background/60 text-muted-foreground hover:border-destructive/50 hover:text-destructive"
                                                            : "border-gold/50 bg-gold/15 text-gold hover:border-gold hover:bg-gold/25"
                                                    }`}
                                                >
                                                    {busy ? (
                                                        <Loader2 className="size-3 animate-spin" />
                                                    ) : amFollowing ? (
                                                        <>
                                                            <UserCheck className="size-3 text-gold" />
                                                            <span>Following</span>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <UserPlus className="size-3" />
                                                            <span>Follow</span>
                                                        </>
                                                    )}
                                                </button>
                                            ) : null}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                )}
            </section>

            {/* Section Divider */}
            <div className="flex items-center gap-3">
                <span className="font-mono text-[10px] tracking-[0.22em] text-muted-foreground uppercase">
                    Photographic &amp; Press Plates
                </span>
                <div className="h-px flex-1 bg-border" />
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
                        onClick={() => void fetchPostsPage(0, "initial")}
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
                        <p className="font-mono text-[10px] tracking-[0.22em] text-gold uppercase">
                            Wire Silent
                        </p>
                        <h2 className="mt-1 font-display text-xl font-semibold text-card-foreground">
                            No Dispatches to Explore
                        </h2>
                        <p className="mx-auto mt-2 max-w-sm font-serif text-sm text-muted-foreground">
                            Nothing has hit the wire yet. Check back shortly for fresh
                            plates from other correspondents.
                        </p>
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
                                <span>Fetching earlier editions...</span>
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
                                        void fetchPostsPage(nextPageRef.current, "more")
                                    }
                                    className="rounded-sm font-mono text-[10px] tracking-widest uppercase"
                                >
                                    Retry Page
                                </Button>
                            </div>
                        ) : !hasMore ? (
                            <p className="text-center font-mono text-[10px] tracking-[0.22em] text-muted-foreground uppercase">
                                — You&apos;ve Reached the End of the Archives —
                            </p>
                        ) : null}
                    </div>
                </>
            )}

            {/* Full Dispatch Modal (opens when clicking any grid tile) */}
            {selectedPost && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label="Dispatch details"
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
                        />
                    </div>
                </div>
            )}
        </div>
    );
}