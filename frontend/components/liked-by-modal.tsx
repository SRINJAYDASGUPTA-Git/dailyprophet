"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
    Loader2,
    Search,
    Sparkles,
    UserCheck,
    UserPlus,
    X,
} from "lucide-react";

import axiosInstance from "@/utils/axiosInstance";
import { useUser } from "@/providers/UserContext";
import { toast } from "@/components/ui/toast";
import type { UserLeanResponse } from "@/types";

interface LikedByModalProps {
    open: boolean;
    onClose: () => void;
    userIds: string[];
    /** Pure UI sync callback after a follow/unfollow API call succeeds */
    onFollowStateChange?: (targetId: string, isFollowing: boolean) => void;
}

// Module-level cache shared across all DispatchPost cards in the session
const leanUserCache = new Map<string, UserLeanResponse>();
const inFlightRequests = new Map<string, Promise<UserLeanResponse | null>>();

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

async function fetchLeanUserCached(
    userId: string
): Promise<UserLeanResponse | null> {
    const cached = leanUserCache.get(userId);
    if (cached) return cached;

    const existing = inFlightRequests.get(userId);
    if (existing) return existing;

    const req = axiosInstance
        .get(`/users/${userId}/lean`)
        .then((res) => {
            const lean: UserLeanResponse = res.data?.data ?? res.data;
            if (lean) leanUserCache.set(userId, lean);
            return lean ?? null;
        })
        .catch(() => null)
        .finally(() => {
            inFlightRequests.delete(userId);
        });

    inFlightRequests.set(userId, req);
    return req;
}

function RowSkeleton() {
    return (
        <div className="flex animate-pulse items-center justify-between gap-3 px-5 py-3">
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

export function LikedByModal({
                                 open,
                                 onClose,
                                 userIds,
                                 onFollowStateChange,
                             }: LikedByModalProps) {
    const { user: currentUser } = useUser();

    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(false);
    const [usersById, setUsersById] = useState<
        Record<string, UserLeanResponse>
    >({});
    const [myFollowingIds, setMyFollowingIds] = useState<Set<string>>(
        () => new Set(extractIds((currentUser as any)?.following))
    );
    const [myFollowerIds, setMyFollowerIds] = useState<Set<string>>(
        () => new Set(extractIds((currentUser as any)?.followers))
    );
    const [busyIds, setBusyIds] = useState<Record<string, boolean>>({});

    // Deduplicated IDs in stable display order
    const uniqueIds = useMemo(
        () => Array.from(new Set(userIds.filter(Boolean))),
        [userIds]
    );

    // Sync follow/follower sets and warm cache with currentUser
    useEffect(() => {
        if (!currentUser) return;
        const following = extractIds((currentUser as any)?.following);
        const followers = extractIds((currentUser as any)?.followers);
        if (following.length > 0) setMyFollowingIds(new Set(following));
        if (followers.length > 0) setMyFollowerIds(new Set(followers));
        if (currentUser.id) {
            leanUserCache.set(currentUser.id, {
                id: currentUser.id,
                name: currentUser.name,
                username: currentUser.username,
                imageUrl: currentUser.imageUrl,
            });
        }
    }, [currentUser]);

    // Reset filter and hydrate missing users when modal opens
    useEffect(() => {
        if (!open) return;
        setSearch("");

        const cachedSnapshot: Record<string, UserLeanResponse> = {};
        const missing: string[] = [];

        for (const id of uniqueIds) {
            const hit = leanUserCache.get(id);
            if (hit) {
                cachedSnapshot[id] = hit;
            } else {
                missing.push(id);
            }
        }

        setUsersById(cachedSnapshot);
        if (missing.length === 0) {
            setLoading(false);
            return;
        }

        let cancelled = false;
        setLoading(true);

        void Promise.all(
            missing.map(async (id) => [id, await fetchLeanUserCached(id)] as const)
        ).then((entries) => {
            if (cancelled) return;
            setUsersById((prev) => {
                const next = { ...prev };
                for (const [id, lean] of entries) {
                    if (lean) next[id] = lean;
                }
                return next;
            });
            setLoading(false);
        });

        return () => {
            cancelled = true;
        };
    }, [open, uniqueIds]);

    // Escape key (capture phase so it doesn't also dismiss an underlying Explore modal) + scroll lock
    useEffect(() => {
        if (!open) return;

        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                e.stopImmediatePropagation();
                onClose();
            }
        };
        document.addEventListener("keydown", onKeyDown, true);

        return () => {
            document.body.style.overflow = prevOverflow;
            document.removeEventListener("keydown", onKeyDown, true);
        };
    }, [open, onClose]);

    const filteredIds = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return uniqueIds;
        return uniqueIds.filter((id) => {
            const u = usersById[id];
            if (!u) return true;
            return (
                u.name?.toLowerCase().includes(q) ||
                u.username?.toLowerCase().includes(q)
            );
        });
    }, [uniqueIds, usersById, search]);

    if (!open || typeof document === "undefined") return null;

    const handleToggleFollow = async (
        targetId: string,
        currentlyFollowing: boolean
    ) => {
        if (busyIds[targetId]) return;
        const nextFollowing = !currentlyFollowing;

        setBusyIds((prev) => ({ ...prev, [targetId]: true }));
        setMyFollowingIds((prev) => {
            const next = new Set(prev);
            if (nextFollowing) next.add(targetId);
            else next.delete(targetId);
            return next;
        });

        try {
            if (nextFollowing) {
                await axiosInstance.post(`/users/follow/${targetId}`);
            } else {
                await axiosInstance.delete(`/users/unfollow/${targetId}`);
            }
            onFollowStateChange?.(targetId, nextFollowing);
        } catch {
            setMyFollowingIds((prev) => {
                const next = new Set(prev);
                if (currentlyFollowing) next.add(targetId);
                else next.delete(targetId);
                return next;
            });
            toast.add({
                title: nextFollowing
                    ? "Could not follow correspondent"
                    : "Could not unfollow correspondent",
                description: "Please try again in a moment.",
                type: "error",
            });
        } finally {
            setBusyIds((prev) => ({ ...prev, [targetId]: false }));
        }
    };

    return createPortal(
        <div
            role="dialog"
            aria-modal="true"
            aria-label="Dispatch endorsements"
            className="fixed inset-0 z-60 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
            onClick={(e) => {
                e.stopPropagation();
                if (e.target === e.currentTarget) onClose();
            }}
        >
            <div className="flex max-h-[80vh] w-full max-w-md flex-col overflow-hidden rounded-sm border border-border bg-card text-card-foreground shadow-2xl">
                {/* Double Broadsheet Top Rule */}
                <div className="shrink-0 border-t-[3px] border-foreground/80 pt-0.5">
                    <div className="border-t border-gold/60" />
                </div>

                {/* Header */}
                <div className="flex shrink-0 items-center justify-between border-b border-border px-5 py-3.5">
                    <div className="min-w-0">
                        <p className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.22em] text-gold uppercase">
                            <Sparkles className="size-3" />
                            Endorsements
                        </p>
                        <p className="mt-0.5 font-serif text-sm font-semibold text-card-foreground">
                            {uniqueIds.length}{" "}
                            {uniqueIds.length === 1
                                ? "Correspondent"
                                : "Correspondents"}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close endorsements"
                        className="inline-flex size-8 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                    >
                        <X className="size-4" />
                    </button>
                </div>

                {/* Quick Filter (shown when list has 5+ entries) */}
                {uniqueIds.length >= 5 && (
                    <div className="shrink-0 border-b border-border/70 px-4 py-2.5">
                        <div className="relative">
                            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Filter endorsements..."
                                className="h-8 w-full rounded-sm border border-border bg-background/60 pr-3 pl-8 font-mono text-xs text-foreground placeholder:text-muted-foreground/70 focus:border-gold focus:outline-none"
                            />
                        </div>
                    </div>
                )}

                {/* Scrollable Correspondent List */}
                <div className="min-h-40 flex-1 divide-y divide-border/60 overflow-y-auto overscroll-contain">
                    {loading && filteredIds.every((id) => !usersById[id]) ? (
                        <>
                            <RowSkeleton />
                            <RowSkeleton />
                            <RowSkeleton />
                        </>
                    ) : filteredIds.length === 0 ? (
                        <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                            <Sparkles className="mb-2.5 size-7 text-muted-foreground/60" />
                            <p className="font-mono text-[10px] tracking-[0.2em] text-gold uppercase">
                                {search.trim()
                                    ? "No Matches"
                                    : "No Endorsements Yet"}
                            </p>
                            <p className="mt-1 max-w-xs font-serif text-xs text-muted-foreground">
                                {search.trim()
                                    ? "Try searching a different name or handle."
                                    : "Be the first correspondent to endorse this dispatch."}
                            </p>
                        </div>
                    ) : (
                        filteredIds.map((id) => {
                            const user = usersById[id];
                            const isSelf = Boolean(
                                currentUser?.id && id === currentUser.id
                            );
                            const amFollowing = myFollowingIds.has(id);
                            const followsMe = myFollowerIds.has(id);
                            const busy = Boolean(busyIds[id]);
                            const href = isSelf ? "/profile" : `/profile/${id}`;

                            if (!user) {
                                return <RowSkeleton key={id} />;
                            }

                            return (
                                <div
                                    key={id}
                                    className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-background/40"
                                >
                                    <Link
                                        href={href}
                                        onClick={onClose}
                                        className="group/item flex min-w-0 items-center gap-3 focus:outline-none"
                                    >
                                        <div className="relative size-10 shrink-0 overflow-hidden rounded-full border border-gold/60 bg-background p-0.5">
                                            {user.imageUrl ? (
                                                <img
                                                    src={user.imageUrl}
                                                    alt={
                                                        user.name ??
                                                        "Correspondent"
                                                    }
                                                    className="size-full rounded-full object-cover"
                                                />
                                            ) : (
                                                <div className="flex size-full items-center justify-center rounded-full font-serif text-xs font-semibold text-gold">
                                                    {getInitials(user.name)}
                                                </div>
                                            )}
                                        </div>

                                        <div className="min-w-0">
                                            <p className="truncate font-serif text-sm font-semibold text-card-foreground decoration-gold underline-offset-4 group-hover/item:underline">
                                                {user.name ?? "Correspondent"}
                                            </p>
                                            <p className="truncate font-mono text-[11px] text-muted-foreground">
                                                @{user.username ?? "wizard"}
                                            </p>
                                        </div>
                                    </Link>

                                    {isSelf ? (
                                        <span className="rounded-sm border border-gold/35 bg-gold/10 px-2 py-0.5 font-mono text-[10px] tracking-widest text-gold uppercase">
                                            You
                                        </span>
                                    ) : (
                                        <button
                                            type="button"
                                            disabled={busy}
                                            onClick={() =>
                                                void handleToggleFollow(
                                                    id,
                                                    amFollowing
                                                )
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
                                                    <span>
                                                        {followsMe
                                                            ? "Follow back"
                                                            : "Follow"}
                                                    </span>
                                                </>
                                            )}
                                        </button>
                                    )}
                                </div>
                            );
                        })
                    )}
                </div>
            </div>
        </div>,
        document.body
    );
}