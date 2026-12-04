"use client";

import React, {useEffect, useRef, useState} from "react";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {
    Archive,
    Bookmark,
    Check,
    ChevronLeft,
    ChevronRight,
    Film,
    Layers,
    MessageSquare,
    MoreHorizontal,
    Pencil,
    Play,
    Send,
    Sparkles,
    Trash2,
    UserPlus,
} from "lucide-react";

import axiosInstance from "@/utils/axiosInstance";
import {toast} from "@/components/ui/toast";
import {useUser} from "@/providers/UserContext";
import {LikedByModal} from "@/components/liked-by-modal";
import type {PostResponse, UserLeanResponse} from "@/types";

interface DispatchPostProps {
    post: PostResponse,
    author?: UserLeanResponse,
    /** "feed" = full broadsheet card (default), "grid" = compact square tile for /explore */
    variant?: "feed" | "grid",
    initialLiked?: boolean,
    initialSaved?: boolean,
    initialFollowing?: boolean,
    /** Optional expandable comments section rendered directly inside the card */
    commentsOpen?: boolean,
    commentsSlot?: React.ReactNode,
    /** Triggered when clicking a grid tile in variant="grid" */
    onTileClick?: (post: PostResponse) => void,
    /** Override built-in API calls if you manage state at the feed level */
    onLike?: (postId: string, nextLiked: boolean) => Promise<void> | void,
    onSave?: (postId: string, nextSaved: boolean) => Promise<void> | void,
    onDelete?: (postId: string) => Promise<void> | void,
    onFollow?: (authorId: string) => Promise<void> | void,
    onEditClick?: (post: PostResponse) => void,
    onCommentClick?: (postId: string) => void,
    onShare?: (postId: string) => Promise<void> | void,
    className?: string | undefined
}

type IdCollection = string[] | Set<string>;
type UserRefCollection = Array<string | { id?: string }> | Set<string>;

const VIDEO_EXT_RE = /\.(mp4|webm|mov|m4v)(\?.*)?$/i;

function isVideoUrl(url: string): boolean {
    return VIDEO_EXT_RE.test(url);
}

function getCollectionSize(collection?: IdCollection): number {
    if (!collection) return 0;
    return Array.isArray(collection) ? collection.length : collection.size;
}

function toIdArray(collection?: IdCollection): string[] {
    if (!collection) return [];
    return Array.isArray(collection)
        ? collection.filter(Boolean)
        : Array.from(collection).filter(Boolean);
}

function hasUserId(collection?: IdCollection, userId?: string): boolean {
    if (!collection || !userId) return false;
    return Array.isArray(collection)
        ? collection.includes(userId)
        : collection.has(userId);
}

function isFollowingAuthor(
    following?: UserRefCollection,
    authorId?: string
): boolean {
    if (!following || !authorId) return false;
    if (following instanceof Set) return following.has(authorId);
    return following.some((entry) =>
        typeof entry === "string" ? entry === authorId : entry?.id === authorId
    );
}

function formatStaticDate(timestamp?: string): string {
    if (!timestamp) return "RECENT EDITION";
    const date = new Date(timestamp);
    if (Number.isNaN(date.getTime())) return timestamp;

    return date
        .toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
        })
        .toUpperCase();
}

function formatRelativeDate(timestamp?: string): string {
    if (!timestamp) return "RECENT EDITION";
    const date = new Date(timestamp);
    if (Number.isNaN(date.getTime())) return timestamp;

    const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
    if (diffSec < 60) return "JUST NOW";
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}M AGO`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}H AGO`;
    if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}D AGO`;

    return formatStaticDate(timestamp);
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

function MediaPlate({
                        url,
                        alt,
                        className,
                        interactive = false,
                    }: {
    url: string;
    alt: string;
    className?: string;
    interactive?: boolean;
}) {
    if (isVideoUrl(url)) {
        return interactive ? (
            <video
                src={url}
                controls
                playsInline
                preload="metadata"
                className={className}
            />
        ) : (
            <div className="relative size-full bg-zinc-950">
                <video
                    src={url}
                    muted
                    playsInline
                    preload="metadata"
                    className={className}
                />
                <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/25">
                    <span
                        className="flex size-10 items-center justify-center rounded-full border border-gold/60 bg-card/85 text-gold backdrop-blur">
                        <Play className="size-4 fill-current pl-0.5"/>
                    </span>
                </span>
            </div>
        );
    }

    return <img src={url} alt={alt} loading="lazy" className={className}/>;
}

export function DispatchPost({
                                 post,
                                 author,
                                 variant = "feed",
                                 initialLiked,
                                 initialSaved,
                                 initialFollowing,
                                 commentsOpen = false,
                                 commentsSlot,
                                 onTileClick,
                                 onLike,
                                 onSave,
                                 onDelete,
                                 onFollow,
                                 onEditClick,
                                 onCommentClick,
                                 onShare,
                                 className
                             }: DispatchPostProps) {
    const {user: currentUser, loading: currentUserLoading} = useUser();
    const router = useRouter();

    const [liked, setLiked] = useState(
        () => initialLiked ?? hasUserId(post.likedBy, currentUser?.id)
    );
    const [likedByIds, setLikedByIds] = useState<string[]>(() =>
        toIdArray(post.likedBy)
    );
    const [likedByOpen, setLikedByOpen] = useState(false);

    const [saved, setSaved] = useState(
        () => initialSaved ?? hasUserId(post.savedBy, currentUser?.id)
    );
    const [shared, setShared] = useState(() =>
        hasUserId(post.sharedBy, currentUser?.id)
    );

    const [likesCount, setLikesCount] = useState(() =>
        getCollectionSize(post.likedBy)
    );
    const [savesCount, setSavesCount] = useState(() =>
        getCollectionSize(post.savedBy)
    );
    const [sharesCount, setSharesCount] = useState(() =>
        getCollectionSize(post.sharedBy)
    );

    const [isLiking, setIsLiking] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [isFollowingBusy, setIsFollowingBusy] = useState(false);
    const [followedLocally, setFollowedLocally] = useState(false);
    const [deletedLocally, setDeletedLocally] = useState(false);

    const [expandedCaption, setExpandedCaption] = useState(false);
    const [activeMediaIdx, setActiveMediaIdx] = useState<number | null>(null);
    const [justShared, setJustShared] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);

    // Compute relative time client-side to avoid Next.js prerender/hydration warnings
    const [displayDate, setDisplayDate] = useState(() =>
        formatStaticDate(post.timestamp)
    );

    const menuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!currentUser && !currentUserLoading) {
            router.push("/login");
        }
    }, [currentUser, currentUserLoading, router]);

    useEffect(() => {
        setDisplayDate(formatRelativeDate(post.timestamp));
    }, [post.timestamp]);

    useEffect(() => {
        setLiked(initialLiked ?? hasUserId(post.likedBy, currentUser?.id));
    }, [initialLiked, post.likedBy, currentUser?.id]);

    useEffect(() => {
        setSaved(initialSaved ?? hasUserId(post.savedBy, currentUser?.id));
    }, [initialSaved, post.savedBy, currentUser?.id]);

    useEffect(() => {
        setShared(hasUserId(post.sharedBy, currentUser?.id));
    }, [post.sharedBy, currentUser?.id]);

    useEffect(() => {
        setLikesCount(getCollectionSize(post.likedBy));
        setLikedByIds(toIdArray(post.likedBy));
        setSavesCount(getCollectionSize(post.savedBy));
        setSharesCount(getCollectionSize(post.sharedBy));
    }, [post.likedBy, post.savedBy, post.sharedBy]);

    // Close owner menu on outside click
    useEffect(() => {
        if (!menuOpen) return;
        const handleClickOutside = (e: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
                setMenuOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, [menuOpen]);

    if (currentUserLoading || !currentUser) return null;

    if (post.isDeleted || deletedLocally) {
        if (variant === "grid") return null;
        return (
            <article
                className="mx-auto w-full max-w-xl rounded-sm border border-border bg-card/60 px-5 py-4 font-mono text-[11px] tracking-widest text-muted-foreground uppercase">
                [ This dispatch has been redacted from the archives ]
            </article>
        );
    }

    const authorId = author?.id ?? post.ownerId;
    const isOwner = Boolean(
        currentUser.id && authorId && currentUser.id === authorId
    );
    const followingAuthor =
        Boolean(initialFollowing) ||
        followedLocally ||
        isFollowingAuthor((currentUser as any).following, authorId);
    const showFollowButton = !isOwner && Boolean(authorId) && !followingAuthor;

    const media = post.mediaUrls?.filter(Boolean) ?? [];
    const hasMedia = media.length > 0;
    const caption = post.caption?.trim() ?? "";
    const isLongCaption = caption.length > 260;
    const profileHref = authorId ? `/profile/${authorId}` : "#";

    // =========================================================
    // EXPLORE GRID TILE VARIANT (First image only, no caption)
    // =========================================================
    if (variant === "grid") {
        const firstMedia = media[0];
        const hasMultipleMedia = media.length > 1;
        const firstIsVideo = Boolean(firstMedia && isVideoUrl(firstMedia));

        const handleOpenTile = () => {
            if (onTileClick) {
                onTileClick(post);
            } else if (post.id) {
                router.push(`/post/${post.id}`);
            }
        };

        return (
            <button
                type="button"
                onClick={handleOpenTile}
                aria-label={`Open dispatch by ${author?.name ?? "correspondent"}`}
                className="group relative aspect-square w-full overflow-hidden rounded-xs border border-border bg-card text-left transition-colors hover:border-gold/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold"
            >
                {firstMedia ? (
                    firstIsVideo ? (
                        <video
                            src={firstMedia}
                            muted
                            playsInline
                            preload="metadata"
                            className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                    ) : (
                        <img
                            src={firstMedia}
                            alt={`Dispatch by ${author?.name ?? "correspondent"}`}
                            loading="lazy"
                            className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                    )
                ) : (
                    /* Fallback for text-only dispatches in the grid */
                    <div className="flex size-full flex-col justify-between bg-card p-3.5 sm:p-4">
                        <div className="border-t-2 border-foreground/70 pt-0.5">
                            <div className="border-t border-gold/50"/>
                        </div>
                        <p className="line-clamp-4 border-l-2 border-gold/75 pl-2.5 font-serif text-xs leading-relaxed text-card-foreground/90 sm:text-sm">
                            {caption || "Untitled dispatch"}
                        </p>
                        <p className="truncate font-mono text-[10px] tracking-wider text-muted-foreground">
                            @{author?.username ?? "correspondent"}
                        </p>
                    </div>
                )}

                {/* Top-right indicators: multi-image & video icons */}
                {(hasMultipleMedia || firstIsVideo) && (
                    <div className="pointer-events-none absolute top-2 right-2 z-10 flex items-center gap-1">
                        {firstIsVideo && (
                            <span
                                title="Moving plate"
                                className="inline-flex size-6 items-center justify-center rounded-xs border border-white/15 bg-zinc-950/75 text-white shadow-sm backdrop-blur-xs"
                            >
                                <Film className="size-3.5"/>
                            </span>
                        )}
                        {hasMultipleMedia && (
                            <span
                                title={`${media.length} plates`}
                                className="inline-flex size-6 items-center justify-center rounded-xs border border-gold/40 bg-zinc-950/75 text-gold shadow-sm backdrop-blur-xs"
                            >
                                <Layers className="size-3.5"/>
                            </span>
                        )}
                    </div>
                )}

                {/* Hover Stats Overlay */}
                <div
                    className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-zinc-950/60 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100">
                    <div className="flex items-center gap-4 font-mono text-xs font-semibold text-white tabular-nums">
                        <span className="inline-flex items-center gap-1.5">
                            <Sparkles
                                className={`size-4 ${liked ? "text-gold" : "text-white"}`}
                            />
                            {likesCount}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                            <MessageSquare className="size-4"/>
                            {post.commentsCount ?? 0}
                        </span>
                    </div>

                    {author?.username && (
                        <span
                            className="absolute right-2.5 bottom-2 left-2.5 truncate font-mono text-[10px] tracking-wide text-zinc-200/90">
                            @{author.username}
                        </span>
                    )}
                </div>
            </button>
        );
    }

    // =========================================================
    // FULL BROADSHEET FEED CARD VARIANT
    // =========================================================

    const handleFollow = async () => {
        if (!authorId || isFollowingBusy || followingAuthor) return;

        setIsFollowingBusy(true);
        setFollowedLocally(true);

        try {
            if (onFollow) {
                await onFollow(authorId);
            } else {
                await axiosInstance.post(`/users/follow/${authorId}`);
            }
            toast.add({
                title: `Following ${author?.name ?? "correspondent"}`,
                description: "Their columns will appear in your editions.",
                type: "success",
            });
        } catch {
            setFollowedLocally(false);
            toast.add({
                title: "Could not follow correspondent",
                description: "Please try again in a moment.",
                type: "error",
            });
        } finally {
            setIsFollowingBusy(false);
        }
    };

    const handleLike = async () => {
        if (!post.id || isLiking) return;

        const nextLiked = !liked;
        const prevLikedByIds = likedByIds;
        const uid = currentUser.id;

        setIsLiking(true);
        setLiked(nextLiked);

        if (uid) {
            setLikedByIds((prev) =>
                nextLiked
                    ? prev.includes(uid)
                        ? prev
                        : [uid, ...prev]
                    : prev.filter((id) => id !== uid)
            );
        }

        try {
            if (onLike) {
                await onLike(post.id, nextLiked);
            } else if (nextLiked) {
                await axiosInstance.post(`/posts/${post.id}/like`);
            } else {
                await axiosInstance.delete(`/posts/${post.id}/unlike`);
            }
        } catch {
            setLiked(!nextLiked);
            setLikedByIds(prevLikedByIds);
            toast.add({
                title: "Could not update endorsement",
                description: "Please try again in a moment.",
                type: "error",
            });
        } finally {
            setIsLiking(false);
        }
    };

    const handleSave = async () => {
        if (!post.id || isSaving) return;

        const nextSaved = !saved;
        setIsSaving(true);
        setSaved(nextSaved);
        setSavesCount((c) => Math.max(0, c + (nextSaved ? 1 : -1)));

        try {
            if (onSave) {
                await onSave(post.id, nextSaved);
            } else if (nextSaved) {
                await axiosInstance.post(`/posts/${post.id}/save`);
            } else {
                await axiosInstance.delete(`/posts/${post.id}/unsave`);
            }
        } catch {
            setSaved(!nextSaved);
            setSavesCount((c) => Math.max(0, c + (nextSaved ? -1 : 1)));
            toast.add({
                title: "Could not update clippings",
                description: "Please try again in a moment.",
                type: "error",
            });
        } finally {
            setIsSaving(false);
        }
    };

    const handleShare = async () => {
        if (!post.id) return;
        const shareUrl = `${window.location.origin}/post/${post.id}`;

        try {
            if (navigator.share) {
                await navigator.share({
                    title: `${author?.name ?? "Correspondent"} on The Daily Prophet`,
                    text: caption.slice(0, 140),
                    url: shareUrl,
                });
            } else {
                await navigator.clipboard.writeText(shareUrl);
                toast.add({
                    title: "Dispatch link copied",
                    description: "Ready to paste into Owl Post.",
                    type: "info",
                });
            }

            setJustShared(true);
            setTimeout(() => setJustShared(false), 1800);

            if (onShare) {
                await onShare(post.id);
                if (!shared) {
                    setShared(true);
                    setSharesCount((c) => c + 1);
                }
            }
        } catch (err: unknown) {
            if (!(err instanceof Error && err.name === "AbortError")) {
                toast.add({
                    title: "Could not share link",
                    description: "Copy the URL manually from your browser.",
                    type: "error",
                });
            }
        }
    };

    const handleDelete = async () => {
        if (!post.id || isDeleting) return;
        setMenuOpen(false);
        setIsDeleting(true);

        try {
            if (onDelete) {
                await onDelete(post.id);
            } else {
                await axiosInstance.delete(`/posts/${post.id}`);
            }
            setDeletedLocally(true);
            toast.add({
                title: "Dispatch redacted",
                description: "Your post has been removed.",
                type: "success",
            });
        } catch {
            toast.add({
                title: "Could not delete dispatch",
                description: "Please try again.",
                type: "error",
            });
        } finally {
            setIsDeleting(false);
        }
    };

    const cycleMedia = (dir: -1 | 1) => {
        if (activeMediaIdx === null) return;
        setActiveMediaIdx((activeMediaIdx + dir + media.length) % media.length);
    };

    return (
        <article
            className="mx-auto w-full max-w-xl overflow-hidden rounded-sm border border-border bg-card text-card-foreground shadow-sm transition-colors hover:border-gold/30">
            {/* Double Broadsheet Top Rule */}
            <div className="border-t-[3px] border-foreground/80 pt-0.5">
                <div className="border-t border-gold/60"/>
            </div>

            {/* Header / Byline */}
            <header className="flex items-center justify-between gap-3 px-5 pt-4 pb-3">
                <Link
                    href={profileHref}
                    className="group/author flex min-w-0 items-center gap-3 focus:outline-none"
                >
                    <div
                        className="relative size-10 shrink-0 overflow-hidden rounded-full border border-gold/70 bg-background p-0.5">
                        {author?.imageUrl ? (
                            <img
                                src={author.imageUrl}
                                alt={author.name ?? "Correspondent"}
                                className="size-full rounded-full object-cover"
                            />
                        ) : (
                            <div
                                className="flex size-full items-center justify-center rounded-full font-serif text-xs font-semibold text-gold">
                                {getInitials(author?.name)}
                            </div>
                        )}
                    </div>

                    <div className="min-w-0">
                        <p className="truncate font-serif text-[15px] font-semibold tracking-tight text-card-foreground decoration-gold underline-offset-4 group-hover/author:underline">
                            {author?.name ?? "Anonymous Correspondent"}
                        </p>
                        <div
                            className="flex items-center gap-1.5 font-mono text-[11px] tracking-wide text-muted-foreground">
                            <span className="truncate">
                                @{author?.username ?? "correspondent"}
                            </span>
                            <span aria-hidden="true">·</span>
                            <time dateTime={post.timestamp} className="shrink-0">
                                {displayDate}
                            </time>
                        </div>
                    </div>
                </Link>

                {/* Right Status, Follow & Owner Actions */}
                <div className="flex shrink-0 items-center gap-2">
                    {post.isArchived && (
                        <span
                            className="inline-flex items-center gap-1 rounded-sm border border-gold/40 bg-background/60 px-2 py-0.5 font-mono text-[10px] font-medium tracking-widest text-gold uppercase">
                            <Archive className="size-3"/>
                            Archived
                        </span>
                    )}

                    {showFollowButton && (
                        <button
                            type="button"
                            onClick={handleFollow}
                            disabled={isFollowingBusy}
                            aria-label={`Follow ${author?.name ?? "correspondent"}`}
                            className="inline-flex h-7 items-center gap-1.5 rounded-sm border border-gold/45 bg-gold/10 px-2.5 font-mono text-[10px] font-semibold tracking-widest text-gold uppercase transition-colors hover:border-gold hover:bg-gold/20 disabled:opacity-50"
                        >
                            <UserPlus className="size-3"/>
                            <span>Follow</span>
                        </button>
                    )}

                    {isOwner && (
                        <div ref={menuRef} className="relative">
                            <button
                                type="button"
                                onClick={() => setMenuOpen((prev) => !prev)}
                                aria-label="Dispatch actions"
                                aria-expanded={menuOpen}
                                className="inline-flex size-8 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                            >
                                <MoreHorizontal className="size-4"/>
                            </button>

                            {menuOpen && (
                                <div
                                    className="absolute top-9 right-0 z-20 w-40 overflow-hidden rounded-sm border border-border bg-popover p-1 text-popover-foreground shadow-md">
                                    {onEditClick && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setMenuOpen(false);
                                                onEditClick(post);
                                            }}
                                            className="flex w-full items-center gap-2 rounded-xs px-2.5 py-1.5 text-left text-xs transition-colors hover:bg-accent"
                                        >
                                            <Pencil className="size-3.5 text-muted-foreground"/>
                                            Edit dispatch
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        onClick={handleDelete}
                                        disabled={isDeleting}
                                        className="flex w-full items-center gap-2 rounded-xs px-2.5 py-1.5 text-left text-xs text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-50"
                                    >
                                        <Trash2 className="size-3.5"/>
                                        {isDeleting ? "Redacting..." : "Delete dispatch"}
                                    </button>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </header>

            {/* Editorial Body */}
            {caption && (
                <div className={`px-5 ${hasMedia ? "pb-3.5" : "py-4"}`}>
                    <p
                        className={
                            hasMedia
                                ? "whitespace-pre-line text-[15px] leading-relaxed text-card-foreground/90"
                                : "whitespace-pre-line border-l-2 border-gold pl-4 font-serif text-[18px] leading-relaxed text-card-foreground"
                        }
                    >
                        {isLongCaption && !expandedCaption
                            ? `${caption.slice(0, 260).trimEnd()}…`
                            : caption}
                    </p>

                    {isLongCaption && (
                        <button
                            type="button"
                            onClick={() => setExpandedCaption((prev) => !prev)}
                            className="mt-2 font-mono text-[11px] font-medium tracking-widest text-gold uppercase underline-offset-4 hover:underline"
                        >
                            {expandedCaption ? "Fold column" : "Continue reading"}
                        </button>
                    )}
                </div>
            )}

            {/* Matted Media Plates */}
            {hasMedia && (
                <div className="px-5 pb-4">
                    <div className="overflow-hidden rounded-xs border border-border bg-background/60 p-1.5">
                        {activeMediaIdx !== null ? (
                            /* Interactive Plate Viewer */
                            <div className="relative aspect-4/3 w-full overflow-hidden bg-background">
                                <MediaPlate
                                    url={media[activeMediaIdx]}
                                    alt={`Plate ${activeMediaIdx + 1}`}
                                    interactive
                                    className="size-full object-contain"
                                />
                                {media.length > 1 && (
                                    <>
                                        <button
                                            type="button"
                                            onClick={() => cycleMedia(-1)}
                                            aria-label="Previous plate"
                                            className="absolute top-1/2 left-2 -translate-y-1/2 rounded-full border border-border bg-card/85 p-1.5 text-foreground backdrop-blur transition-colors hover:border-gold hover:text-gold"
                                        >
                                            <ChevronLeft className="size-4"/>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => cycleMedia(1)}
                                            aria-label="Next plate"
                                            className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full border border-border bg-card/85 p-1.5 text-foreground backdrop-blur transition-colors hover:border-gold hover:text-gold"
                                        >
                                            <ChevronRight className="size-4"/>
                                        </button>
                                    </>
                                )}
                                <button
                                    type="button"
                                    onClick={() => setActiveMediaIdx(null)}
                                    className="absolute top-2 right-2 rounded-xs border border-gold/40 bg-card/90 px-2 py-0.5 font-mono text-[10px] tracking-widest text-gold uppercase backdrop-blur"
                                >
                                    {media.length > 1 ? "Grid" : "Close"} ·{" "}
                                    {activeMediaIdx + 1}/{media.length}
                                </button>
                            </div>
                        ) : media.length === 1 ? (
                            /* Single Plate */
                            isVideoUrl(media[0]) ? (
                                <MediaPlate
                                    url={media[0]}
                                    alt="Dispatch plate"
                                    interactive
                                    className="max-h-110 w-full bg-zinc-950 object-contain"
                                />
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => setActiveMediaIdx(0)}
                                    className="block w-full overflow-hidden focus:outline-none"
                                >
                                    <MediaPlate
                                        url={media[0]}
                                        alt="Dispatch plate"
                                        className="max-h-110 w-full object-cover transition-transform duration-500 hover:scale-[1.015]"
                                    />
                                </button>
                            )
                        ) : media.length === 2 ? (
                            /* Diptych */
                            <div className="grid grid-cols-2 gap-1.5">
                                {media.map((url, idx) => (
                                    <button
                                        key={`${url}-${idx}`}
                                        type="button"
                                        onClick={() => setActiveMediaIdx(idx)}
                                        className="aspect-4/5 overflow-hidden focus:outline-none"
                                    >
                                        <MediaPlate
                                            url={url}
                                            alt={`Plate ${idx + 1}`}
                                            className="size-full object-cover transition-transform duration-500 hover:scale-[1.02]"
                                        />
                                    </button>
                                ))}
                            </div>
                        ) : (
                            /* Asymmetric Broadsheet Spread (3+ plates) */
                            <div className="grid h-72 grid-cols-3 gap-1.5">
                                <button
                                    type="button"
                                    onClick={() => setActiveMediaIdx(0)}
                                    className="col-span-2 h-full overflow-hidden focus:outline-none"
                                >
                                    <MediaPlate
                                        url={media[0]}
                                        alt="Primary plate"
                                        className="size-full object-cover transition-transform duration-500 hover:scale-[1.02]"
                                    />
                                </button>
                                <div className="grid grid-rows-2 gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => setActiveMediaIdx(1)}
                                        className="h-full overflow-hidden focus:outline-none"
                                    >
                                        <MediaPlate
                                            url={media[1]}
                                            alt="Secondary plate"
                                            className="size-full object-cover transition-transform duration-500 hover:scale-[1.02]"
                                        />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setActiveMediaIdx(2)}
                                        className="relative h-full overflow-hidden focus:outline-none"
                                    >
                                        <MediaPlate
                                            url={media[2]}
                                            alt="Third plate"
                                            className="size-full object-cover"
                                        />
                                        {media.length > 3 && (
                                            <div
                                                className="absolute inset-0 flex items-center justify-center bg-background/75 font-mono text-xs font-semibold tracking-widest text-gold backdrop-blur-[1px]">
                                                +{media.length - 3} PLATES
                                            </div>
                                        )}
                                    </button>
                                </div>
                            </div>
                        )}

                        <div
                            className="mt-1.5 flex items-center justify-between px-1 font-mono text-[10px] tracking-widest text-muted-foreground uppercase">
                            <span>
                                Fig.{" "}
                                {media.length === 1
                                    ? "01"
                                    : `01–${String(media.length).padStart(2, "0")}`}
                            </span>
                            <span>The Daily Prophet</span>
                        </div>
                    </div>
                </div>
            )}

            {/* Ledger Action Footer */}
            <footer className="flex items-center justify-between border-t border-border bg-background/40 px-3 py-2">
                <div className="flex items-center gap-1">
                    {/* Like (Endorse) + Clickable Liked-By Count */}
                    {likesCount === 0 ? (
                        <button
                            type="button"
                            onClick={handleLike}
                            disabled={isLiking}
                            aria-pressed={liked}
                            title="Endorse"
                            className="inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1.5 font-mono text-xs tabular-nums text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                        >
                            <Sparkles className="size-3.5"/>
                            <span>0</span>
                        </button>
                    ) : (
                        <div
                            className={`inline-flex items-center overflow-hidden rounded-sm transition-colors ${
                                liked
                                    ? "bg-primary text-primary-foreground"
                                    : "text-muted-foreground hover:bg-accent/60"
                            }`}
                        >
                            <button
                                type="button"
                                onClick={handleLike}
                                disabled={isLiking}
                                aria-pressed={liked}
                                title={liked ? "Remove endorsement" : "Endorse"}
                                className={`inline-flex items-center py-1.5 pr-1.5 pl-2.5 transition-colors ${
                                    liked
                                        ? "hover:opacity-85"
                                        : "hover:bg-accent hover:text-foreground"
                                }`}
                            >
                                <Sparkles className={`size-3.5 ${liked ? "text-gold" : ""}`}/>
                            </button>

                            <span
                                aria-hidden="true"
                                className={`h-3.5 w-px ${
                                    liked ? "bg-primary-foreground/20" : "bg-border"
                                }`}
                            />

                            <button
                                type="button"
                                onClick={() => setLikedByOpen(true)}
                                title="View endorsements"
                                aria-label={`View ${likesCount} endorsement${likesCount === 1 ? "" : "s"}`}
                                className={`py-1.5 pr-2.5 pl-1.5 font-mono text-xs tabular-nums transition-colors ${
                                    liked
                                        ? "hover:text-gold"
                                        : "hover:bg-accent hover:text-gold"
                                }`}
                            >
                                {likesCount}
                            </button>
                        </div>
                    )}

                    {/* Comment */}
                    <button
                        type="button"
                        onClick={() => post.id && onCommentClick?.(post.id)}
                        aria-expanded={commentsOpen}
                        title="Correspondence"
                        className={`inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1.5 font-mono text-xs tabular-nums transition-colors ${
                            commentsOpen
                                ? "bg-accent text-gold"
                                : "text-muted-foreground hover:bg-accent hover:text-foreground"
                        }`}
                    >
                        <MessageSquare className="size-3.5"/>
                        <span>{post.commentsCount ?? 0}</span>
                    </button>

                    {/* Share */}
                    <button
                        type="button"
                        onClick={handleShare}
                        title="Dispatch link"
                        className="inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1.5 font-mono text-xs tabular-nums text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                    >
                        {justShared ? (
                            <>
                                <Check className="size-3.5 text-gold"/>
                                <span className="text-[11px] text-gold">Dispatched</span>
                            </>
                        ) : (
                            <>
                                <Send className="size-3.5"/>
                                <span>{sharesCount}</span>
                            </>
                        )}
                    </button>
                </div>

                {/* Save (Clip to Archive) */}
                <button
                    type="button"
                    onClick={handleSave}
                    disabled={isSaving}
                    aria-pressed={saved}
                    title={saved ? "Remove clipping" : "Save clipping"}
                    className={`inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1.5 font-mono text-xs tabular-nums transition-colors ${
                        saved
                            ? "font-semibold text-gold"
                            : "text-muted-foreground hover:bg-accent hover:text-foreground"
                    }`}
                >
                    <Bookmark className={`size-3.5 ${saved ? "fill-current" : ""}`}/>
                    <span>{savesCount}</span>
                </button>
            </footer>

            {/* Expandable Inline Comments Slot */}
            {commentsOpen && commentsSlot && (
                <div className="border-t border-border bg-background/50">
                    {commentsSlot}
                </div>
            )}

            <LikedByModal
                open={likedByOpen}
                onClose={() => setLikedByOpen(false)}
                userIds={likedByIds}
                onFollowStateChange={(targetId, nowFollowing) => {
                    if (targetId === authorId) {
                        setFollowedLocally(nowFollowing);
                    }
                }}
            />

        </article>
    );
}