"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
    AlertCircle,
    Check,
    ChevronDown,
    ChevronUp,
    CornerDownRight,
    Loader2,
    MessageSquare,
    Pencil,
    Send,
    Sparkles,
    Trash2,
    X,
} from "lucide-react";

import axiosInstance from "@/utils/axiosInstance";
import { toast } from "@/components/ui/toast";
import { useUser } from "@/providers/UserContext";
import type {
    CommentRequest,
    CommentResponse,
    PageResponse,
    UserLeanResponse,
} from "@/types";

const COMMENTS_PAGE_SIZE = 10;
const REPLIES_PAGE_SIZE = 10;
const MAX_VISUAL_INDENT_DEPTH = 3;

interface CommentsPanelProps {
    postId: string;
    initialCount?: number;
    onClose: () => void;
    onCommentsCountChange?: (delta: number) => void;
    className?: string;
}

interface ReplyThreadState {
    items: CommentResponse[];
    page: number;
    hasMore: boolean;
    loading: boolean;
    loaded: boolean;
    expanded: boolean;
    error: string | null;
}

interface ReplyTarget {
    parentCommentId: string;
    mentionLabel: string;
}

function getInitials(name?: string): string {
    if (!name) return "DP";
    return name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase())
        .join("");
}

function formatRelativeDate(timestamp?: string): string {
    if (!timestamp) return "JUST NOW";
    const date = new Date(timestamp);
    if (Number.isNaN(date.getTime())) return timestamp;

    const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
    if (diffSec < 60) return "JUST NOW";
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}M`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}H`;
    if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}D`;

    return date
        .toLocaleDateString("en-IN", { day: "2-digit", month: "short" })
        .toUpperCase();
}

function hasMorePages<T>(
    payload: PageResponse<T>,
    targetPage: number,
    pageSize: number,
    incomingLength: number
): boolean {
    if (typeof payload?.last === "boolean") return !payload.last;
    if (typeof payload?.totalPages === "number") {
        return targetPage + 1 < payload.totalPages;
    }
    return incomingLength === pageSize;
}

function toLikedByArray(likedBy?: string[] | Set<string>): string[] {
    if (!likedBy) return [];
    const raw = Array.isArray(likedBy) ? likedBy : Array.from(likedBy);
    return Array.from(new Set(raw.filter(Boolean)));
}

function getLikesCount(comment: CommentResponse): number {
    if (comment.likedBy !== undefined) {
        return toLikedByArray(comment.likedBy).length;
    }
    return 0;
}

function isLikedByCurrentUser(
    comment: CommentResponse,
    currentUserId: string | undefined,
    fallbackLikedIds: Set<string>
): boolean {
    if (comment.likedBy !== undefined && currentUserId) {
        return toLikedByArray(comment.likedBy).includes(currentUserId);
    }
    return Boolean(comment.id && fallbackLikedIds.has(comment.id));
}

function CommentSkeletonRow() {
    return (
        <div className="flex animate-pulse gap-2.5 px-4 py-3">
            <div className="size-8 shrink-0 rounded-full bg-muted" />
            <div className="flex-1 space-y-2">
                <div className="h-3 w-28 rounded-xs bg-muted" />
                <div className="h-3 w-full rounded-xs bg-muted" />
                <div className="h-2.5 w-20 rounded-xs bg-muted" />
            </div>
        </div>
    );
}

export function CommentsPanel({
    postId,
    initialCount = 0,
    onClose,
    onCommentsCountChange,
    className = "",
}: CommentsPanelProps) {
    const { user: currentUser } = useUser();

    // Top-level comments
    const [comments, setComments] = useState<CommentResponse[]>([]);
    const [page, setPage] = useState(0);
    const [hasMore, setHasMore] = useState(false);
    const [loading, setLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [totalCount, setTotalCount] = useState(initialCount);

    // Nested replies keyed by ANY comment's id (supports arbitrary depth)
    const [repliesMap, setRepliesMap] = useState<Record<string, ReplyThreadState>>({});

    // Composer state
    const [draft, setDraft] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [replyTarget, setReplyTarget] = useState<ReplyTarget | null>(null);

    // Inline edit state
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editDraft, setEditDraft] = useState("");
    const [savingEdit, setSavingEdit] = useState(false);

    // Fallback like tracking if a response ever omits likedBy
    const [fallbackLikedIds, setFallbackLikedIds] = useState<Set<string>>(
        () => new Set()
    );
    const [likingIds, setLikingIds] = useState<Set<string>>(() => new Set());
    const [deletingIds, setDeletingIds] = useState<Set<string>>(() => new Set());

    const inputRef = useRef<HTMLTextAreaElement>(null);

    const currentAuthorFallback: UserLeanResponse | undefined = currentUser
        ? {
              id: currentUser.id,
              name: currentUser.name,
              username: currentUser.username,
              imageUrl: currentUser.imageUrl,
          }
        : undefined;

    useEffect(() => {
        setTotalCount(initialCount);
    }, [initialCount]);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key !== "Escape") return;
            if (editingId) {
                setEditingId(null);
                setEditDraft("");
            } else if (replyTarget) {
                setReplyTarget(null);
            } else {
                onClose();
            }
        };
        document.addEventListener("keydown", handleKeyDown);
        return () => document.removeEventListener("keydown", handleKeyDown);
    }, [editingId, replyTarget, onClose]);

    // Updates a comment regardless of whether it is top-level or nested at any depth
    const updateCommentEverywhere = useCallback(
        (targetId: string, updater: (c: CommentResponse) => CommentResponse) => {
            setComments((prev) =>
                prev.some((c) => c.id === targetId)
                    ? prev.map((c) => (c.id === targetId ? updater(c) : c))
                    : prev
            );

            setRepliesMap((prev) => {
                let changed = false;
                const next: Record<string, ReplyThreadState> = { ...prev };

                for (const key of Object.keys(prev)) {
                    const entry = prev[key];
                    if (entry.items.some((r) => r.id === targetId)) {
                        next[key] = {
                            ...entry,
                            items: entry.items.map((r) =>
                                r.id === targetId ? updater(r) : r
                            ),
                        };
                        changed = true;
                    }
                }

                return changed ? next : prev;
            });
        },
        []
    );

    const fetchComments = useCallback(
        async (targetPage: number, mode: "initial" | "more") => {
            setError(null);
            if (mode === "initial") setLoading(true);
            else setLoadingMore(true);

            try {
                const res = await axiosInstance.get(`/comments/post/${postId}`, {
                    params: { page: targetPage, size: COMMENTS_PAGE_SIZE },
                });

                const payload: PageResponse<CommentResponse> =
                    res.data?.data ?? res.data;
                const incoming = Array.isArray(payload?.content)
                    ? payload.content
                    : [];

                setComments((prev) => {
                    if (targetPage === 0) return incoming;
                    const seen = new Set(prev.map((c) => c.id));
                    return [...prev, ...incoming.filter((c) => !seen.has(c.id))];
                });

                setPage(targetPage);
                setHasMore(
                    hasMorePages(
                        payload,
                        targetPage,
                        COMMENTS_PAGE_SIZE,
                        incoming.length
                    )
                );

                if (typeof payload?.totalElements === "number") {
                    setTotalCount(payload.totalElements);
                }
            } catch (err: unknown) {
                const message =
                    (err as { response?: { data?: { message?: string } } })
                        ?.response?.data?.message ||
                    "Could not load correspondence.";
                setError(message);
            } finally {
                setLoading(false);
                setLoadingMore(false);
            }
        },
        [postId]
    );

    useEffect(() => {
        void fetchComments(0, "initial");
    }, [fetchComments]);

    const fetchReplies = useCallback(
        async (parentCommentId: string, targetPage: number) => {
            setRepliesMap((prev) => {
                const existing = prev[parentCommentId];
                return {
                    ...prev,
                    [parentCommentId]: {
                        items: existing?.items ?? [],
                        page: existing?.page ?? 0,
                        hasMore: existing?.hasMore ?? false,
                        loaded: existing?.loaded ?? false,
                        expanded: true,
                        loading: true,
                        error: null,
                    },
                };
            });

            try {
                const res = await axiosInstance.get(
                    `/comments/${parentCommentId}/replies`,
                    { params: { page: targetPage, size: REPLIES_PAGE_SIZE } }
                );

                const payload: PageResponse<CommentResponse> =
                    res.data?.data ?? res.data;
                const incoming = Array.isArray(payload?.content)
                    ? payload.content
                    : [];

                setRepliesMap((prev) => {
                    const existing = prev[parentCommentId]?.items ?? [];
                    const merged =
                        targetPage === 0
                            ? incoming
                            : [
                                  ...existing,
                                  ...incoming.filter(
                                      (r) => !existing.some((e) => e.id === r.id)
                                  ),
                              ];

                    return {
                        ...prev,
                        [parentCommentId]: {
                            items: merged,
                            page: targetPage,
                            hasMore: hasMorePages(
                                payload,
                                targetPage,
                                REPLIES_PAGE_SIZE,
                                incoming.length
                            ),
                            loading: false,
                            loaded: true,
                            expanded: true,
                            error: null,
                        },
                    };
                });
            } catch {
                setRepliesMap((prev) => ({
                    ...prev,
                    [parentCommentId]: {
                        ...(prev[parentCommentId] ?? {
                            items: [],
                            page: 0,
                            hasMore: false,
                            loaded: false,
                        }),
                        expanded: true,
                        loading: false,
                        error: "Could not load replies.",
                    },
                }));
            }
        },
        []
    );

    const toggleReplies = (commentId: string) => {
        const state = repliesMap[commentId];
        if (!state || !state.loaded) {
            void fetchReplies(commentId, 0);
            return;
        }
        setRepliesMap((prev) => ({
            ...prev,
            [commentId]: {
                ...prev[commentId],
                expanded: !prev[commentId].expanded,
            },
        }));
    };

    const startReply = (targetCommentId: string, author?: UserLeanResponse) => {
        const handle = author?.username
            ? `@${author.username}`
            : author?.name ?? "Correspondent";

        setReplyTarget({ parentCommentId: targetCommentId, mentionLabel: handle });
        setTimeout(() => inputRef.current?.focus(), 0);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const text = draft.trim();
        if (!text || submitting) return;

        setSubmitting(true);
        try {
            if (replyTarget) {
                const parentId = replyTarget.parentCommentId;
                const existingThread = repliesMap[parentId];

                // Controller expects `@RequestBody String body`; text/plain avoids JSON quotes
                const res = await axiosInstance.post(
                    `/comments/${parentId}/replies`,
                    text,
                    { headers: { "Content-Type": "text/plain" } }
                );
                const rawCreated: CommentResponse = res.data?.data ?? res.data;
                const created: CommentResponse = {
                    ...rawCreated,
                    author: rawCreated.author ?? currentAuthorFallback,
                    likedBy: rawCreated.likedBy ?? [],
                    replyCount: rawCreated.replyCount ?? 0,
                };

                // Increment parent's replyCount whether it's top-level or nested
                updateCommentEverywhere(parentId, (c) => ({
                    ...c,
                    replyCount: (c.replyCount ?? 0) + 1,
                }));

                if (existingThread?.loaded) {
                    setRepliesMap((prev) => {
                        const entry = prev[parentId];
                        const alreadyExists = entry.items.some(
                            (item) => item.id === created.id
                        );
                        return {
                            ...prev,
                            [parentId]: {
                                ...entry,
                                items: alreadyExists
                                    ? entry.items
                                    : [...entry.items, created],
                                expanded: true,
                                error: null,
                            },
                        };
                    });
                } else {
                    // Load page 0 so any prior replies on the server aren't hidden
                    setRepliesMap((prev) => ({
                        ...prev,
                        [parentId]: {
                            items: [created],
                            page: 0,
                            hasMore: false,
                            loading: false,
                            loaded: true,
                            expanded: true,
                            error: null,
                        },
                    }));
                    void fetchReplies(parentId, 0);
                }

                onCommentsCountChange?.(1);
                setReplyTarget(null);
            } else {
                const payload: CommentRequest = { postId, body: text };
                const res = await axiosInstance.post("/comments", payload);
                const rawCreated: CommentResponse = res.data?.data ?? res.data;
                const created: CommentResponse = {
                    ...rawCreated,
                    author: rawCreated.author ?? currentAuthorFallback,
                    likedBy: rawCreated.likedBy ?? [],
                    replyCount: rawCreated.replyCount ?? 0,
                };

                setComments((prev) => [created, ...prev]);
                setTotalCount((c) => c + 1);
                onCommentsCountChange?.(1);
            }

            setDraft("");
        } catch {
            toast.add({
                title: replyTarget
                    ? "Could not post reply"
                    : "Could not post comment",
                description: "Please try again in a moment.",
                type: "error",
            });
        } finally {
            setSubmitting(false);
        }
    };

    const handleLikeToggle = async (comment: CommentResponse) => {
        const commentId = comment.id;
        if (!commentId || likingIds.has(commentId)) return;

        const uid = currentUser?.id;
        const currentlyLiked = isLikedByCurrentUser(
            comment,
            uid,
            fallbackLikedIds
        );
        const nextLiked = !currentlyLiked;

        const applyOptimisticLike = (likeState: boolean) => {
            setFallbackLikedIds((prev) => {
                const next = new Set(prev);
                if (likeState) next.add(commentId);
                else next.delete(commentId);
                return next;
            });

            updateCommentEverywhere(commentId, (c) => {
                if (c.likedBy !== undefined && uid) {
                    const currentArr = toLikedByArray(c.likedBy);
                    const nextArr = likeState
                        ? currentArr.includes(uid)
                            ? currentArr
                            : [...currentArr, uid]
                        : currentArr.filter((id) => id !== uid);
                    return { ...c, likedBy: nextArr, likes: nextArr.length };
                }
                return {
                    ...c,
                    likes: Math.max(0, (c.likedBy?.length ?? 0) + (likeState ? 1 : -1)),
                };
            });
        };

        setLikingIds((prev) => new Set(prev).add(commentId));
        applyOptimisticLike(nextLiked);

        try {
            if (nextLiked) {
                await axiosInstance.post(`/comments/${commentId}/like`);
            } else {
                await axiosInstance.delete(`/comments/${commentId}/unlike`);
            }
        } catch {
            applyOptimisticLike(currentlyLiked);
            toast.add({
                title: "Could not update endorsement",
                description: "Please try again.",
                type: "error",
            });
        } finally {
            setLikingIds((prev) => {
                const next = new Set(prev);
                next.delete(commentId);
                return next;
            });
        }
    };

    const startEdit = (comment: CommentResponse) => {
        if (!comment.id) return;
        setEditingId(comment.id);
        setEditDraft(comment.body ?? "");
    };

    const handleSaveEdit = async (comment: CommentResponse) => {
        const commentId = comment.id;
        const text = editDraft.trim();
        if (!commentId || !text || savingEdit) return;

        setSavingEdit(true);
        try {
            const payload: CommentRequest = {
                commentId,
                postId,
                body: text,
            };
            const res = await axiosInstance.put("/comments", payload);
            const updated: CommentResponse = res.data?.data ?? res.data;

            updateCommentEverywhere(commentId, (c) => ({
                ...c,
                ...updated,
                author: updated.author ?? c.author,
                body: updated.body ?? text,
                edited: true,
            }));

            setEditingId(null);
            setEditDraft("");
        } catch {
            toast.add({
                title: "Could not edit comment",
                description: "Please try again.",
                type: "error",
            });
        } finally {
            setSavingEdit(false);
        }
    };

    const handleDelete = async (
        commentId: string,
        parentCommentId: string | null
    ) => {
        if (deletingIds.has(commentId)) return;

        setDeletingIds((prev) => new Set(prev).add(commentId));
        try {
            await axiosInstance.delete(`/comments/${commentId}`);

            if (!parentCommentId) {
                setComments((prev) => prev.filter((c) => c.id !== commentId));
                setTotalCount((c) => Math.max(0, c - 1));
            } else {
                setRepliesMap((prev) => {
                    const entry = prev[parentCommentId];
                    if (!entry) return prev;
                    const next = {
                        ...prev,
                        [parentCommentId]: {
                            ...entry,
                            items: entry.items.filter((r) => r.id !== commentId),
                        },
                    };
                    delete next[commentId];
                    return next;
                });

                updateCommentEverywhere(parentCommentId, (c) => ({
                    ...c,
                    replyCount: Math.max(0, (c.replyCount ?? 1) - 1),
                }));
            }

            if (replyTarget?.parentCommentId === commentId) {
                setReplyTarget(null);
            }

            onCommentsCountChange?.(-1);

            toast.add({
                title: "Comment redacted",
                description: "Your correspondence has been removed.",
                type: "success",
            });
        } catch {
            toast.add({
                title: "Could not delete comment",
                description: "Please try again.",
                type: "error",
            });
        } finally {
            setDeletingIds((prev) => {
                const next = new Set(prev);
                next.delete(commentId);
                return next;
            });
        }
    };

    const renderCommentItem = (
        comment: CommentResponse,
        parentCommentId: string | null,
        depth = 0
    ): React.ReactNode => {
        const commentId = comment.id;
        if (!commentId) return null;

        const author = comment.author;
        const isOwner = Boolean(
            currentUser?.id && author?.id && currentUser.id === author.id
        );
        const isLiked = isLikedByCurrentUser(
            comment,
            currentUser?.id,
            fallbackLikedIds
        );
        const likesCount = getLikesCount(comment);
        const isEditing = editingId === commentId;
        const isDeleting = deletingIds.has(commentId);
        const isReply = depth > 0;
        const profileHref = author?.id ? `/profile/${author.id}` : "#";
        const replyState = repliesMap[commentId];
        const replyCount = comment.replyCount ?? replyState?.items.length ?? 0;
        const canToggleReplies =
            replyCount > 0 || Boolean(replyState?.loaded && replyState.items.length > 0);

        const itemSpacing =
            depth === 0
                ? "px-4 py-3"
                : depth <= MAX_VISUAL_INDENT_DEPTH
                  ? "pl-3.5 pt-2.5"
                  : "pl-2 pt-2.5";

        const branchSpacing =
            depth === 0
                ? "ml-4 mt-1.5"
                : depth < MAX_VISUAL_INDENT_DEPTH
                  ? "ml-3 mt-1.5"
                  : "ml-1.5 mt-1.5";

        return (
            <div key={commentId} className={itemSpacing}>
                <div className="flex items-start gap-2.5">
                    {/* Avatar */}
                    <Link
                        href={profileHref}
                        className={`relative shrink-0 overflow-hidden rounded-full border border-gold/50 bg-background p-0.5 ${
                            isReply ? "size-6" : "size-8"
                        }`}
                    >
                        {author?.imageUrl ? (
                            <img
                                src={author.imageUrl}
                                alt={author.name ?? "Correspondent"}
                                className="size-full rounded-full object-cover"
                            />
                        ) : (
                            <div className="flex size-full items-center justify-center rounded-full font-serif text-[10px] font-semibold text-gold">
                                {getInitials(author?.name)}
                            </div>
                        )}
                    </Link>

                    {/* Body */}
                    <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-1.5">
                                <Link
                                    href={profileHref}
                                    className="truncate font-serif text-xs font-semibold text-card-foreground decoration-gold underline-offset-2 hover:underline"
                                >
                                    {author?.name ?? "Correspondent"}
                                </Link>
                                <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                                    · {formatRelativeDate(comment.timestamp)}
                                </span>
                                {comment.edited && (
                                    <span className="shrink-0 font-mono text-[9px] tracking-wider text-muted-foreground/80 uppercase">
                                        (edited)
                                    </span>
                                )}
                            </div>

                            {/* Like */}
                            <button
                                type="button"
                                onClick={() => void handleLikeToggle(comment)}
                                disabled={likingIds.has(commentId)}
                                aria-pressed={isLiked}
                                title={
                                    isLiked ? "Remove endorsement" : "Endorse"
                                }
                                className={`inline-flex shrink-0 items-center gap-1 rounded-xs px-1.5 py-0.5 font-mono text-[10px] tabular-nums transition-colors ${
                                    isLiked
                                        ? "text-gold"
                                        : "text-muted-foreground hover:text-foreground"
                                }`}
                            >
                                <Sparkles
                                    className={`size-3 ${isLiked ? "fill-current" : ""}`}
                                />
                                {likesCount > 0 && <span>{likesCount}</span>}
                            </button>
                        </div>

                        {isEditing ? (
                            <div className="mt-1.5 space-y-1.5">
                                <textarea
                                    value={editDraft}
                                    onChange={(e) => setEditDraft(e.target.value)}
                                    rows={2}
                                    autoFocus
                                    className="w-full resize-none rounded-xs border border-gold/50 bg-background px-2.5 py-1.5 text-xs text-foreground focus:border-gold focus:outline-none"
                                />
                                <div className="flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => void handleSaveEdit(comment)}
                                        disabled={savingEdit || !editDraft.trim()}
                                        className="inline-flex items-center gap-1 rounded-xs bg-primary px-2 py-1 font-mono text-[10px] font-semibold tracking-wider text-primary-foreground uppercase disabled:opacity-50"
                                    >
                                        {savingEdit ? (
                                            <Loader2 className="size-3 animate-spin" />
                                        ) : (
                                            <Check className="size-3" />
                                        )}
                                        Save
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setEditingId(null);
                                            setEditDraft("");
                                        }}
                                        className="rounded-xs px-2 py-1 font-mono text-[10px] tracking-wider text-muted-foreground uppercase hover:text-foreground"
                                    >
                                        Cancel
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <p className="mt-0.5 whitespace-pre-wrap wrap-break-word text-[13px] leading-relaxed text-card-foreground/90">
                                {comment.body}
                            </p>
                        )}

                        {/* Actions */}
                        {!isEditing && (
                            <div className="mt-1.5 flex items-center gap-3 font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
                                <button
                                    type="button"
                                    onClick={() => startReply(commentId, author)}
                                    className="inline-flex items-center gap-1 transition-colors hover:text-gold"
                                >
                                    <CornerDownRight className="size-3" />
                                    Reply
                                </button>

                                {isOwner && (
                                    <>
                                        <button
                                            type="button"
                                            onClick={() => startEdit(comment)}
                                            className="inline-flex items-center gap-1 transition-colors hover:text-foreground"
                                        >
                                            <Pencil className="size-2.5" />
                                            Edit
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                void handleDelete(
                                                    commentId,
                                                    parentCommentId
                                                )
                                            }
                                            disabled={isDeleting}
                                            className="inline-flex items-center gap-1 transition-colors hover:text-destructive disabled:opacity-50"
                                        >
                                            <Trash2 className="size-2.5" />
                                            {isDeleting ? "..." : "Delete"}
                                        </button>
                                    </>
                                )}
                            </div>
                        )}

                        {/* Replies Toggle (available at every nesting depth) */}
                        {canToggleReplies && (
                            <div className="mt-2">
                                <button
                                    type="button"
                                    onClick={() => toggleReplies(commentId)}
                                    className="inline-flex items-center gap-1 font-mono text-[10px] font-medium tracking-wider text-gold uppercase hover:underline"
                                >
                                    <span className="inline-block h-px w-4 bg-gold/50" />
                                    {replyState?.expanded ? (
                                        <>
                                            <ChevronUp className="size-3" />
                                            Hide replies
                                        </>
                                    ) : (
                                        <>
                                            <ChevronDown className="size-3" />
                                            View replies
                                            {replyCount > 0
                                                ? ` (${replyCount})`
                                                : ""}
                                        </>
                                    )}
                                </button>
                            </div>
                        )}
                    </div>
                </div>

                {/* Recursive Nested Replies */}
                {replyState?.expanded && (
                    <div className={`${branchSpacing} border-l border-border/80`}>
                        {replyState.loading && replyState.items.length === 0 ? (
                            <div className="flex items-center gap-2 py-2 pl-4 font-mono text-[10px] text-muted-foreground">
                                <Loader2 className="size-3 animate-spin text-gold" />
                                Loading replies...
                            </div>
                        ) : replyState.error ? (
                            <div className="flex items-center gap-2 py-2 pl-4 font-mono text-[10px] text-destructive">
                                <span>{replyState.error}</span>
                                <button
                                    type="button"
                                    onClick={() => void fetchReplies(commentId, 0)}
                                    className="underline"
                                >
                                    Retry
                                </button>
                            </div>
                        ) : (
                            <>
                                {replyState.items.map((reply) =>
                                    renderCommentItem(reply, commentId, depth + 1)
                                )}

                                {replyState.hasMore && (
                                    <button
                                        type="button"
                                        onClick={() =>
                                            void fetchReplies(
                                                commentId,
                                                replyState.page + 1
                                            )
                                        }
                                        disabled={replyState.loading}
                                        className="ml-4 mt-2 inline-flex items-center gap-1.5 font-mono text-[10px] tracking-wider text-gold uppercase hover:underline disabled:opacity-50"
                                    >
                                        {replyState.loading && (
                                            <Loader2 className="size-3 animate-spin" />
                                        )}
                                        Load more replies
                                    </button>
                                )}
                            </>
                        )}
                    </div>
                )}
            </div>
        );
    };

    return (
        <aside
            aria-label="Correspondence"
            className={`flex flex-col overflow-hidden rounded-sm border border-border bg-card text-card-foreground shadow-sm ${className}`}
        >
            {/* Matching Double Broadsheet Top Rule on Desktop */}
            <div className="hidden border-t-[3px] border-foreground/80 pt-0.5 lg:block">
                <div className="border-t border-gold/60" />
            </div>

            {/* Header */}
            <header className="flex shrink-0 items-center justify-between border-b border-border bg-background/40 px-4 py-3">
                <div className="flex items-center gap-2">
                    <MessageSquare className="size-3.5 text-gold" />
                    <h3 className="font-mono text-[11px] font-semibold tracking-[0.18em] text-foreground uppercase">
                        Correspondence
                    </h3>
                    <span className="rounded-xs border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-muted-foreground">
                        {totalCount}
                    </span>
                </div>

                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close correspondence"
                    className="inline-flex size-7 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                >
                    <X className="size-4" />
                </button>
            </header>

            {/* Scrollable Thread */}
            <div className="min-h-50 flex-1 divide-y divide-border/60 overflow-y-auto">
                {loading ? (
                    <div>
                        <CommentSkeletonRow />
                        <CommentSkeletonRow />
                        <CommentSkeletonRow />
                    </div>
                ) : error ? (
                    <div className="flex flex-col items-center justify-center gap-2 px-4 py-10 text-center">
                        <AlertCircle className="size-5 text-destructive" />
                        <p className="text-xs text-destructive">{error}</p>
                        <button
                            type="button"
                            onClick={() => void fetchComments(0, "initial")}
                            className="rounded-sm border border-border px-3 py-1 font-mono text-[10px] tracking-wider uppercase hover:border-gold/60 hover:text-gold"
                        >
                            Retry
                        </button>
                    </div>
                ) : comments.length === 0 ? (
                    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                        <p className="font-mono text-[10px] tracking-[0.2em] text-gold uppercase">
                            Columns Open
                        </p>
                        <p className="mt-1 font-serif text-sm text-muted-foreground">
                            No correspondence yet. Add the first note below.
                        </p>
                    </div>
                ) : (
                    <>
                        {comments.map((comment) =>
                            renderCommentItem(comment, null, 0)
                        )}

                        {hasMore && (
                            <div className="flex justify-center py-3">
                                <button
                                    type="button"
                                    onClick={() =>
                                        void fetchComments(page + 1, "more")
                                    }
                                    disabled={loadingMore}
                                    className="inline-flex items-center gap-1.5 rounded-sm border border-border px-3 py-1.5 font-mono text-[10px] tracking-widest text-muted-foreground uppercase transition-colors hover:border-gold/60 hover:text-gold disabled:opacity-50"
                                >
                                    {loadingMore && (
                                        <Loader2 className="size-3 animate-spin" />
                                    )}
                                    Load earlier notes
                                </button>
                            </div>
                        )}
                    </>
                )}
            </div>

            {/* Sticky Composer */}
            <form
                onSubmit={(e) => void handleSubmit(e)}
                className="shrink-0 border-t border-border bg-background/60 p-3"
            >
                {replyTarget && (
                    <div className="mb-2 flex items-center justify-between rounded-xs border border-gold/30 bg-card px-2.5 py-1 font-mono text-[10px] text-muted-foreground">
                        <span className="truncate">
                            Replying to{" "}
                            <strong className="text-gold">
                                {replyTarget.mentionLabel}
                            </strong>
                        </span>
                        <button
                            type="button"
                            onClick={() => setReplyTarget(null)}
                            aria-label="Cancel reply"
                            className="ml-2 text-muted-foreground hover:text-foreground"
                        >
                            <X className="size-3" />
                        </button>
                    </div>
                )}

                <div className="flex items-end gap-2">
                    <textarea
                        ref={inputRef}
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === "Enter" && !e.shiftKey) {
                                e.preventDefault();
                                void handleSubmit(e);
                            }
                        }}
                        rows={1}
                        placeholder={
                            replyTarget
                                ? `Reply to ${replyTarget.mentionLabel}...`
                                : "Add a note to the ledger..."
                        }
                        className="max-h-24 min-h-9 flex-1 resize-none rounded-sm border border-border bg-card px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:border-gold/70 focus:outline-none"
                    />

                    <button
                        type="submit"
                        disabled={submitting || !draft.trim()}
                        aria-label="Send comment"
                        className="inline-flex h-9 shrink-0 items-center justify-center rounded-sm bg-primary px-3 font-mono text-[11px] font-semibold tracking-wider text-primary-foreground uppercase transition-opacity hover:opacity-90 disabled:opacity-40"
                    >
                        {submitting ? (
                            <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                            <Send className="size-3.5" />
                        )}
                    </button>
                </div>
            </form>
        </aside>
    );
}