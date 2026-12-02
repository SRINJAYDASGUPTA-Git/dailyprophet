"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
    AlertCircle,
    Archive,
    Feather,
    Link2,
    Loader2,
    MessageSquareText,
    Newspaper,
    Search,
    Settings,
    Shield,
    Sparkles,
    UserCheck,
    UserMinus,
    UserPlus,
    Users,
    Wand2,
    X,
} from "lucide-react";

import axiosInstance from "@/utils/axiosInstance";
import { useUser } from "@/providers/UserContext";
import { DispatchPost } from "@/components/dispatch-post";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import type {
    PageResponse,
    PostResponse,
    UserFullResponse,
    UserLeanResponse,
} from "@/types";
import { getHouseTheme } from "@/lib/house-theme";

interface ProfileViewProps {
    mode: "me" | "user";
    userId?: string;
}

type ProfileTab = "dispatches" | "archived";
type ConnectionsTab = "followers" | "following";

const PAGE_SIZE = 10;
const WAND_BG_URL =
    "https://www.harrypotter.com/_next/static/media/default-wand-bg.1i9wjs2640tml.webp";

// --- Helpers ---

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
    const seen = new Set<string>();
    for (const item of list) {
        if (typeof item === "string" && item.trim()) {
            seen.add(item);
        } else if (
            item &&
            typeof item === "object" &&
            "id" in item &&
            typeof (item as { id?: unknown }).id === "string"
        ) {
            seen.add((item as { id: string }).id);
        }
    }
    return Array.from(seen);
}

function getHouseAccent(houseName?: string): {
    badge: string;
    border: string;
} {
    switch (houseName?.toLowerCase()) {
        case "gryffindor":
            return {
                badge: "border-red-500/40 bg-red-500/10 text-red-400 light:text-red-700",
                border: "border-red-500/30",
            };
        case "slytherin":
            return {
                badge:
                    "border-emerald-500/40 bg-emerald-500/10 text-emerald-400 light:text-emerald-700",
                border: "border-emerald-500/30",
            };
        case "ravenclaw":
            return {
                badge: "border-sky-500/40 bg-sky-500/10 text-sky-400 light:text-sky-700",
                border: "border-sky-500/30",
            };
        case "hufflepuff":
            return {
                badge:
                    "border-amber-500/45 bg-amber-500/10 text-amber-400 light:text-amber-800",
                border: "border-amber-500/35",
            };
        default:
            return {
                badge: "border-gold/40 bg-background/60 text-gold",
                border: "border-gold/30",
            };
    }
}

function ArtifactImage({
                           src,
                           alt,
                           className,
                           fallback,
                       }: {
    src?: string;
    alt: string;
    className?: string;
    fallback: React.ReactNode;
}) {
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        setFailed(false);
    }, [src]);

    if (!src || failed) return <>{fallback}</>;

    return (
        <img
            src={src}
            alt={alt}
            loading="lazy"
            onError={() => setFailed(true)}
            className={className}
        />
    );
}

// --- Loading Skeletons ---

function ProfileHeaderSkeleton() {
    return (
        <div className="animate-pulse overflow-hidden rounded-sm border border-border bg-card">
            <div className="border-t-[3px] border-border pt-0.5">
                <div className="border-t border-gold/25" />
            </div>
            <div className="p-6 sm:p-8">
                <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-4">
                        <div className="size-20 shrink-0 rounded-full bg-muted" />
                        <div className="space-y-2.5">
                            <div className="h-5 w-44 rounded-xs bg-muted" />
                            <div className="h-3.5 w-28 rounded-xs bg-muted" />
                        </div>
                    </div>
                    <div className="h-9 w-32 rounded-sm bg-muted" />
                </div>
                <div className="mt-6 grid gap-3 border-t border-border pt-5 sm:grid-cols-2">
                    <div className="h-24 rounded-sm bg-muted" />
                    <div className="h-24 rounded-sm bg-muted" />
                    <div className="h-44 rounded-sm bg-muted sm:col-span-2" />
                </div>
            </div>
        </div>
    );
}

function PostSkeleton() {
    return (
        <div className="mx-auto w-full max-w-xl animate-pulse overflow-hidden rounded-sm border border-border bg-card">
            <div className="border-t-[3px] border-border pt-0.5">
                <div className="border-t border-gold/25" />
            </div>
            <div className="flex items-center gap-3 px-5 pt-4 pb-3">
                <div className="size-10 rounded-full bg-muted" />
                <div className="space-y-2">
                    <div className="h-3.5 w-32 rounded-xs bg-muted" />
                    <div className="h-2.5 w-20 rounded-xs bg-muted" />
                </div>
            </div>
            <div className="space-y-2 px-5 py-4">
                <div className="h-3.5 w-full rounded-xs bg-muted" />
                <div className="h-3.5 w-4/5 rounded-xs bg-muted" />
            </div>
        </div>
    );
}

function ConnectionRowSkeleton() {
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

// --- Connections Modal (Readers / Following) ---

interface ConnectionsModalProps {
    open: boolean;
    activeTab: ConnectionsTab;
    onTabChange: (tab: ConnectionsTab) => void;
    onClose: () => void;
    profileUsername?: string;
    isOwnProfile: boolean;
    currentUserId?: string;
    followerIds: string[];
    followingIds: string[];
    myFollowingIds: Set<string>;
    myFollowerIds: Set<string>;
    leanUsersById: Record<string, UserLeanResponse>;
    onHydrateUsers: (ids: string[]) => Promise<void>;
    onFollowUser: (targetId: string) => Promise<void>;
    onUnfollowUser: (targetId: string) => Promise<void>;
    onRemoveFollower: (targetId: string) => Promise<void>;
}

function ConnectionsModal({
                              open,
                              activeTab,
                              onTabChange,
                              onClose,
                              profileUsername,
                              isOwnProfile,
                              currentUserId,
                              followerIds,
                              followingIds,
                              myFollowingIds,
                              myFollowerIds,
                              leanUsersById,
                              onHydrateUsers,
                              onFollowUser,
                              onUnfollowUser,
                              onRemoveFollower,
                          }: ConnectionsModalProps) {
    const [search, setSearch] = useState("");
    const [loadingList, setLoadingList] = useState(false);
    const [busyAction, setBusyAction] = useState<
        Record<string, "follow" | "remove" | undefined>
    >({});
    // Keep a stable list snapshot per tab so accidental unfollows don't jump rows immediately
    const [displayedIds, setDisplayedIds] = useState<string[]>([]);

    // Snapshot displayed IDs whenever the modal opens or tab switches
    useEffect(() => {
        if (!open) return;
        setSearch("");
        setDisplayedIds(activeTab === "followers" ? followerIds : followingIds);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, activeTab]);

    // If a follower is removed, prune it from displayedIds right away
    useEffect(() => {
        if (!open || activeTab !== "followers") return;
        const currentSet = new Set(followerIds);
        setDisplayedIds((prev) => prev.filter((id) => currentSet.has(id)));
    }, [open, activeTab, followerIds]);

    // Hydrate displayed user IDs via GET /users/{userId}/lean
    useEffect(() => {
        if (!open || displayedIds.length === 0) return;

        const missing = displayedIds.filter((id) => !leanUsersById[id]);
        if (missing.length === 0) return;

        let cancelled = false;
        setLoadingList(true);
        void onHydrateUsers(missing).finally(() => {
            if (!cancelled) setLoadingList(false);
        });

        return () => {
            cancelled = true;
        };
    }, [open, displayedIds, leanUsersById, onHydrateUsers]);

    // Escape key & body scroll lock
    useEffect(() => {
        if (!open) return;

        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") onClose();
        };
        document.addEventListener("keydown", onKeyDown);

        return () => {
            document.body.style.overflow = prevOverflow;
            document.removeEventListener("keydown", onKeyDown);
        };
    }, [open, onClose]);

    const filteredIds = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return displayedIds;
        return displayedIds.filter((id) => {
            const u = leanUsersById[id];
            if (!u) return true;
            return (
                u.name?.toLowerCase().includes(q) ||
                u.username?.toLowerCase().includes(q)
            );
        });
    }, [displayedIds, leanUsersById, search]);

    if (!open) return null;

    const handleFollowToggle = async (targetId: string, currentlyFollowing: boolean) => {
        if (busyAction[targetId]) return;
        setBusyAction((prev) => ({ ...prev, [targetId]: "follow" }));
        try {
            if (currentlyFollowing) {
                await onUnfollowUser(targetId);
            } else {
                await onFollowUser(targetId);
            }
        } finally {
            setBusyAction((prev) => ({ ...prev, [targetId]: undefined }));
        }
    };

    const handleRemove = async (targetId: string) => {
        if (busyAction[targetId]) return;
        setBusyAction((prev) => ({ ...prev, [targetId]: "remove" }));
        try {
            await onRemoveFollower(targetId);
        } finally {
            setBusyAction((prev) => ({ ...prev, [targetId]: undefined }));
        }
    };

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-label="Correspondent connections"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
            onClick={(e) => {
                if (e.target === e.currentTarget) onClose();
            }}
        >
            <div className="flex max-h-[82vh] w-full max-w-md flex-col overflow-hidden rounded-sm border border-border bg-card text-card-foreground shadow-2xl">
                {/* Double Broadsheet Top Rule */}
                <div className="shrink-0 border-t-[3px] border-foreground/80 pt-0.5">
                    <div className="border-t border-gold/60" />
                </div>

                {/* Modal Header */}
                <div className="flex shrink-0 items-center justify-between border-b border-border px-5 py-3.5">
                    <div className="min-w-0">
                        <p className="font-mono text-[10px] tracking-[0.22em] text-gold uppercase">
                            Subscription Ledger
                        </p>
                        <p className="truncate font-serif text-sm font-semibold text-card-foreground">
                            @{profileUsername ?? "correspondent"}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close modal"
                        className="inline-flex size-8 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                    >
                        <X className="size-4" />
                    </button>
                </div>

                {/* Readers / Following Tabs */}
                <div
                    role="tablist"
                    className="grid shrink-0 grid-cols-2 border-b border-border bg-background/40"
                >
                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === "followers"}
                        onClick={() => onTabChange("followers")}
                        className={`flex items-center justify-center gap-2 border-b-2 py-2.5 font-mono text-[11px] font-medium tracking-widest uppercase transition-colors ${
                            activeTab === "followers"
                                ? "border-gold text-gold"
                                : "border-transparent text-muted-foreground hover:text-foreground"
                        }`}
                    >
                        <span>Readers</span>
                        <span className="rounded-xs bg-muted px-1.5 py-0.5 text-[10px] tabular-nums">
                            {followerIds.length}
                        </span>
                    </button>

                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === "following"}
                        onClick={() => onTabChange("following")}
                        className={`flex items-center justify-center gap-2 border-b-2 py-2.5 font-mono text-[11px] font-medium tracking-widest uppercase transition-colors ${
                            activeTab === "following"
                                ? "border-gold text-gold"
                                : "border-transparent text-muted-foreground hover:text-foreground"
                        }`}
                    >
                        <span>Following</span>
                        <span className="rounded-xs bg-muted px-1.5 py-0.5 text-[10px] tabular-nums">
                            {followingIds.length}
                        </span>
                    </button>
                </div>

                {/* Quick Filter */}
                {displayedIds.length > 0 && (
                    <div className="shrink-0 border-b border-border/70 px-4 py-2.5">
                        <div className="relative">
                            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Filter correspondents..."
                                className="h-8 w-full rounded-sm border border-border bg-background/60 pr-3 pl-8 font-mono text-xs text-foreground placeholder:text-muted-foreground/70 focus:border-gold focus:outline-none"
                            />
                        </div>
                    </div>
                )}

                {/* Scroll Area */}
                <div className="min-h-48 flex-1 overflow-y-auto overscroll-contain divide-y divide-border/60">
                    {loadingList && filteredIds.every((id) => !leanUsersById[id]) ? (
                        <>
                            <ConnectionRowSkeleton />
                            <ConnectionRowSkeleton />
                            <ConnectionRowSkeleton />
                        </>
                    ) : filteredIds.length === 0 ? (
                        <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                            <Users className="mb-2.5 size-7 text-muted-foreground/60" />
                            <p className="font-mono text-[10px] tracking-[0.2em] text-gold uppercase">
                                {search.trim()
                                    ? "No Matches"
                                    : activeTab === "followers"
                                        ? "No Readers Yet"
                                        : "Not Following Anyone"}
                            </p>
                            <p className="mt-1 max-w-xs font-serif text-xs text-muted-foreground">
                                {search.trim()
                                    ? "Try searching a different name or handle."
                                    : activeTab === "followers"
                                        ? isOwnProfile
                                            ? "Correspondents who follow your dispatches will appear here."
                                            : "This correspondent doesn't have any readers yet."
                                        : isOwnProfile
                                            ? "Follow correspondents from the Front Page to build your edition."
                                            : "This correspondent isn't following anyone yet."}
                            </p>
                        </div>
                    ) : (
                        filteredIds.map((id) => {
                            const user = leanUsersById[id];
                            const isSelf = Boolean(currentUserId && id === currentUserId);
                            const amFollowing = myFollowingIds.has(id);
                            const followsMe =
                                myFollowerIds.has(id) ||
                                (isOwnProfile && activeTab === "followers");
                            const rowBusy = busyAction[id];
                            const href = isSelf ? "/profile" : `/profile/${id}`;

                            if (!user) {
                                return <ConnectionRowSkeleton key={id} />;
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
                                            <ArtifactImage
                                                src={user.imageUrl}
                                                alt={user.name ?? "Correspondent"}
                                                className="size-full rounded-full object-cover"
                                                fallback={
                                                    <div className="flex size-full items-center justify-center rounded-full font-serif text-xs font-semibold text-gold">
                                                        {getInitials(user.name)}
                                                    </div>
                                                }
                                            />
                                        </div>

                                        <div className="min-w-0">
                                            <p className="truncate font-serif text-sm font-semibold text-card-foreground decoration-gold underline-offset-4 group-hover/item:underline">
                                                {user.name ?? "Correspondent"}
                                            </p>
                                            <p className="truncate font-mono text-[11px] text-muted-foreground">
                                                @{user.username ?? "correspondent"}
                                            </p>
                                        </div>
                                    </Link>

                                    {!isSelf && (
                                        <div className="flex shrink-0 items-center gap-1.5">
                                            {/* Follow / Follow back / Following */}
                                            <button
                                                type="button"
                                                disabled={Boolean(rowBusy)}
                                                onClick={() =>
                                                    void handleFollowToggle(id, amFollowing)
                                                }
                                                className={`inline-flex h-7 items-center gap-1.5 rounded-sm border px-2.5 font-mono text-[10px] font-semibold tracking-wider uppercase transition-colors disabled:opacity-50 ${
                                                    amFollowing
                                                        ? "border-border bg-background/60 text-muted-foreground hover:border-destructive/50 hover:text-destructive"
                                                        : "border-gold/50 bg-gold/15 text-gold hover:border-gold hover:bg-gold/25"
                                                }`}
                                            >
                                                {rowBusy === "follow" ? (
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

                                            {/* Remove Follower (own profile Readers tab only) */}
                                            {isOwnProfile && activeTab === "followers" && (
                                                <button
                                                    type="button"
                                                    disabled={Boolean(rowBusy)}
                                                    onClick={() => void handleRemove(id)}
                                                    title="Remove reader"
                                                    aria-label={`Remove ${user.name ?? "reader"}`}
                                                    className="inline-flex size-7 items-center justify-center rounded-sm border border-border bg-background/50 text-muted-foreground transition-colors hover:border-destructive/50 hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                                                >
                                                    {rowBusy === "remove" ? (
                                                        <Loader2 className="size-3 animate-spin" />
                                                    ) : (
                                                        <UserMinus className="size-3.5" />
                                                    )}
                                                </button>
                                            )}
                                        </div>
                                    )}
                                </div>
                            );
                        })
                    )}
                </div>
            </div>
        </div>
    );
}

// --- Main Component ---

export function ProfileView({ mode, userId }: ProfileViewProps) {
    const router = useRouter();
    const { user: currentUser } = useUser();

    const isOwnProfile =
        mode === "me" || Boolean(currentUser?.id && userId === currentUser.id);

    const [profile, setProfile] = useState<UserFullResponse | null>(null);
    const [profileLoading, setProfileLoading] = useState(true);
    const [profileError, setProfileError] = useState<string | null>(null);

    const [activeTab, setActiveTab] = useState<ProfileTab>("dispatches");
    const [posts, setPosts] = useState<PostResponse[]>([]);
    const [totalDispatches, setTotalDispatches] = useState<number | null>(null);
    const [page, setPage] = useState(0);
    const [hasMore, setHasMore] = useState(false);
    const [postsLoading, setPostsLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [postsError, setPostsError] = useState<string | null>(null);

    // Viewed profile's connection IDs
    const [profileFollowerIds, setProfileFollowerIds] = useState<string[]>([]);
    const [profileFollowingIds, setProfileFollowingIds] = useState<string[]>([]);

    // Logged-in user's own follow sets (for "Follow back" / "Following" states inside modal)
    const [myFollowingIds, setMyFollowingIds] = useState<Set<string>>(
        () => new Set(extractIds((currentUser as any)?.following))
    );
    const [myFollowerIds, setMyFollowerIds] = useState<Set<string>>(
        () => new Set(extractIds((currentUser as any)?.followers))
    );

    const [isFollowing, setIsFollowing] = useState(false);
    const [followBusy, setFollowBusy] = useState(false);

    // Modal & /users/{userId}/lean cache
    const [connectionsModalOpen, setConnectionsModalOpen] = useState(false);
    const [connectionsModalTab, setConnectionsModalTab] =
        useState<ConnectionsTab>("followers");
    const [leanUsersById, setLeanUsersById] = useState<
        Record<string, UserLeanResponse>
    >({});
    const inFlightLeanIdsRef = useRef<Set<string>>(new Set());

    const [openCommentsPostId, setOpenCommentsPostId] = useState<string | null>(
        null
    );

    // Keep logged-in user's follow sets synced with UserContext
    useEffect(() => {
        if (!currentUser) return;
        const ctxFollowing = extractIds((currentUser as any)?.following);
        const ctxFollowers = extractIds((currentUser as any)?.followers);
        if (ctxFollowing.length > 0) {
            setMyFollowingIds(new Set(ctxFollowing));
        }
        if (ctxFollowers.length > 0) {
            setMyFollowerIds(new Set(ctxFollowers));
        }
        if (currentUser.id) {
            setLeanUsersById((prev) => ({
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

    // Redirect /profile/[own-id] -> /profile
    useEffect(() => {
        if (mode === "user" && currentUser?.id && userId === currentUser.id) {
            router.replace("/profile");
        }
    }, [mode, currentUser?.id, userId, router]);

    // Hydrate user details using GET /users/{userId}/lean
    const hydrateLeanUsers = useCallback(async (ids: string[]) => {
        const toFetch = Array.from(new Set(ids)).filter(
            (id) => Boolean(id) && !inFlightLeanIdsRef.current.has(id)
        );
        if (toFetch.length === 0) return;

        toFetch.forEach((id) => inFlightLeanIdsRef.current.add(id));

        const results = await Promise.allSettled(
            toFetch.map(async (id) => {
                const res = await axiosInstance.get(`/users/${id}/lean`);
                const lean: UserLeanResponse = res.data?.data ?? res.data;
                return [id, lean] as const;
            })
        );

        const resolved: Record<string, UserLeanResponse> = {};
        results.forEach((result, idx) => {
            const id = toFetch[idx];
            inFlightLeanIdsRef.current.delete(id);
            if (result.status === "fulfilled" && result.value[1]) {
                resolved[result.value[0]] = result.value[1];
            }
        });

        if (Object.keys(resolved).length > 0) {
            setLeanUsersById((prev) => ({ ...prev, ...resolved }));
        }
    }, []);

    // Fetch profile dossier
    const fetchProfile = useCallback(async () => {
        if (mode === "user" && !userId) return;

        setProfileLoading(true);
        setProfileError(null);

        try {
            const endpoint = mode === "me" ? "/users/me" : `/users/${userId}`;
            const res = await axiosInstance.get(endpoint);
            const data: UserFullResponse = res.data?.data ?? res.data;

            setProfile(data);

            const fIds = extractIds(data.followers);
            const flgIds = extractIds(data.following);

            setProfileFollowerIds(fIds);
            setProfileFollowingIds(flgIds);

            if (mode === "me" || (currentUser?.id && data.id === currentUser.id)) {
                setMyFollowerIds(new Set(fIds));
                setMyFollowingIds(new Set(flgIds));
            }

            setIsFollowing(Boolean(currentUser?.id && fIds.includes(currentUser.id)));
        } catch (err: any) {
            const status = err?.response?.status;
            setProfileError(
                status === 404
                    ? "This correspondent could not be found in the Daily Prophet registry."
                    : err?.response?.data?.message ||
                    "Could not load correspondent profile."
            );
        } finally {
            setProfileLoading(false);
        }
    }, [mode, userId, currentUser?.id]);

    useEffect(() => {
        void fetchProfile();
    }, [fetchProfile]);

    // Fetch posts for active tab
    const fetchPosts = useCallback(
        async (targetPage: number, append: boolean) => {
            if (mode === "user" && !userId) return;

            setPostsError(null);
            if (append) {
                setLoadingMore(true);
            } else {
                setPostsLoading(true);
            }

            try {
                const endpoint = isOwnProfile
                    ? activeTab === "archived"
                        ? "/posts/archived"
                        : "/posts/me"
                    : `/posts/user/${userId}`;

                const res = await axiosInstance.get(endpoint, {
                    params: { page: targetPage, size: PAGE_SIZE },
                });

                const payload: PageResponse<PostResponse> = res.data?.data ?? res.data;
                const incoming = Array.isArray(payload?.content) ? payload.content : [];

                setPosts((prev) => {
                    if (!append) return incoming;
                    const seen = new Set(prev.map((p) => p.id));
                    return [...prev, ...incoming.filter((p) => !seen.has(p.id))];
                });

                if (
                    activeTab === "dispatches" &&
                    typeof payload?.totalElements === "number"
                ) {
                    setTotalDispatches(payload.totalElements);
                }

                setPage(targetPage);

                if (typeof payload?.last === "boolean") {
                    setHasMore(!payload.last);
                } else if (typeof payload?.totalPages === "number") {
                    setHasMore(targetPage + 1 < payload.totalPages);
                } else {
                    setHasMore(incoming.length === PAGE_SIZE);
                }
            } catch (err: any) {
                setPostsError(
                    err?.response?.data?.message || "Could not load dispatches."
                );
            } finally {
                setPostsLoading(false);
                setLoadingMore(false);
            }
        },
        [mode, userId, isOwnProfile, activeTab]
    );

    useEffect(() => {
        void fetchPosts(0, false);
    }, [fetchPosts]);

    // Follow any user via POST /users/follow/{userId}
    const followUserById = useCallback(
        async (targetId: string) => {
            setMyFollowingIds((prev) => new Set(prev).add(targetId));
            if (isOwnProfile) {
                setProfileFollowingIds((prev) =>
                    prev.includes(targetId) ? prev : [targetId, ...prev]
                );
            }
            if (profile?.id === targetId && currentUser?.id) {
                setIsFollowing(true);
                setProfileFollowerIds((prev) =>
                    prev.includes(currentUser.id!)
                        ? prev
                        : [currentUser.id!, ...prev]
                );
            }

            try {
                await axiosInstance.post(`/users/follow/${targetId}`);
            } catch {
                setMyFollowingIds((prev) => {
                    const next = new Set(prev);
                    next.delete(targetId);
                    return next;
                });
                if (isOwnProfile) {
                    setProfileFollowingIds((prev) =>
                        prev.filter((id) => id !== targetId)
                    );
                }
                if (profile?.id === targetId && currentUser?.id) {
                    setIsFollowing(false);
                    setProfileFollowerIds((prev) =>
                        prev.filter((id) => id !== currentUser.id)
                    );
                }
                toast.add({
                    title: "Could not follow correspondent",
                    description: "Please try again in a moment.",
                    type: "error",
                });
            }
        },
        [isOwnProfile, profile?.id, currentUser?.id]
    );

    // Unfollow any user via DELETE /users/unfollow/{userId}
    const unfollowUserById = useCallback(
        async (targetId: string) => {
            setMyFollowingIds((prev) => {
                const next = new Set(prev);
                next.delete(targetId);
                return next;
            });
            if (isOwnProfile) {
                setProfileFollowingIds((prev) => prev.filter((id) => id !== targetId));
            }
            if (profile?.id === targetId && currentUser?.id) {
                setIsFollowing(false);
                setProfileFollowerIds((prev) =>
                    prev.filter((id) => id !== currentUser.id)
                );
            }

            try {
                await axiosInstance.delete(`/users/unfollow/${targetId}`);
            } catch {
                setMyFollowingIds((prev) => new Set(prev).add(targetId));
                if (isOwnProfile) {
                    setProfileFollowingIds((prev) =>
                        prev.includes(targetId) ? prev : [targetId, ...prev]
                    );
                }
                if (profile?.id === targetId && currentUser?.id) {
                    setIsFollowing(true);
                    setProfileFollowerIds((prev) =>
                        prev.includes(currentUser.id!)
                            ? prev
                            : [currentUser.id!, ...prev]
                    );
                }
                toast.add({
                    title: "Could not unfollow correspondent",
                    description: "Please try again in a moment.",
                    type: "error",
                });
            }
        },
        [isOwnProfile, profile?.id, currentUser?.id]
    );

    // Remove a follower via DELETE /users/follower/{userId}
    const removeFollowerById = useCallback(async (targetId: string) => {
        setProfileFollowerIds((prev) => prev.filter((id) => id !== targetId));
        setMyFollowerIds((prev) => {
            const next = new Set(prev);
            next.delete(targetId);
            return next;
        });

        try {
            await axiosInstance.delete(`/users/follower/${targetId}`);
            toast.add({
                title: "Reader removed",
                description: "They are no longer following your dispatches.",
                type: "info",
            });
        } catch {
            setProfileFollowerIds((prev) =>
                prev.includes(targetId) ? prev : [targetId, ...prev]
            );
            setMyFollowerIds((prev) => new Set(prev).add(targetId));
            toast.add({
                title: "Could not remove reader",
                description: "Please try again in a moment.",
                type: "error",
            });
        }
    }, []);

    // Profile header Follow / Unfollow button
    const handleToggleFollow = async () => {
        if (!profile?.id || followBusy) return;
        setFollowBusy(true);
        try {
            if (isFollowing) {
                await unfollowUserById(profile.id);
            } else {
                await followUserById(profile.id);
            }
        } finally {
            setFollowBusy(false);
        }
    };

    const openConnectionsModal = (tab: ConnectionsTab) => {
        setConnectionsModalTab(tab);
        setConnectionsModalOpen(true);
    };

    const house = profile?.house;
    const patronus = profile?.patronus;
    const wand = profile?.wand;
    const hasWizardingIdentity = Boolean(house || patronus || wand);
    const houseAccent = getHouseAccent(house?.name);

    const profileHouseTheme = getHouseTheme(house?.name);

    const followersCount = profileFollowerIds.length;
    const followingCount = profileFollowingIds.length;

    const wandSpecs = [
        { label: "Wood", value: wand?.wood },
        { label: "Core", value: wand?.core },
        {
            label: "Length",
            value:
                wand?.length !== undefined && wand?.length !== null
                    ? `${wand.length}"`
                    : undefined,
        },
        { label: "Flexibility", value: wand?.flexibility },
    ].filter((spec) => Boolean(spec.value));

    const authorLean: UserLeanResponse | undefined = profile
        ? {
            id: profile.id,
            name: profile.name,
            username: profile.username,
            imageUrl: profile.imageUrl,
        }
        : undefined;

    return (
        <div className="mx-auto w-full max-w-2xl space-y-6">
            {/* Correspondent Dossier Card */}
            {profileLoading ? (
                <ProfileHeaderSkeleton />
            ) : profileError || !profile ? (
                <div className="overflow-hidden rounded-sm border border-border bg-card text-center">
                    <div className="border-t-[3px] border-foreground/80 pt-0.5">
                        <div className="border-t border-gold/60" />
                    </div>
                    <div className="p-8">
                        <AlertCircle className="mx-auto mb-3 size-8 text-destructive" />
                        <h1 className="font-display text-xl font-semibold">
                            Correspondent Unavailable
                        </h1>
                        <p className="mt-1.5 font-serif text-sm text-muted-foreground">
                            {profileError ?? "Profile could not be found."}
                        </p>
                        <div className="mt-5 flex justify-center gap-3">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => void fetchProfile()}
                                className="rounded-sm font-mono text-xs uppercase"
                            >
                                Retry
                            </Button>
                            <Link
                                href="/dashboard"
                                className="inline-flex h-8 items-center rounded-sm bg-primary px-4 font-mono text-xs font-semibold text-primary-foreground uppercase"
                            >
                                Front Page
                            </Link>
                        </div>
                    </div>
                </div>
            ) : (
                <section className="overflow-hidden rounded-sm border border-border bg-card text-card-foreground shadow-sm">
                    {/* Double Broadsheet Top Rule */}
                    <div className="border-t-[3px] border-foreground/80 pt-0.5">
                        <div className="border-t border-gold/60" />
                    </div>

                    <div className="relative">
                        {profileHouseTheme && (
                            <div
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-x-0 top-0 h-52 overflow-hidden sm:h-56"
                            >
                                <div
                                    className="size-full bg-cover bg-center opacity-85 light:opacity-75"
                                    style={{
                                        backgroundImage: profileHouseTheme.heroBgUrl
                                            ? `url("${profileHouseTheme.heroBgUrl}")`
                                            : profileHouseTheme.fallbackGradient,
                                    }}
                                />
                                {/* Smooth editorial fade into card surface */}
                                <div className="absolute inset-0 bg-linear-to-b from-black/25 via-card/55 to-card light:from-black/15 light:via-card/70 light:to-card" />
                            </div>
                        )}

                        <div className="relative z-10 p-6 sm:p-8">
                            {/* Eyebrow & House Crest Pill */}
                            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                                <span className="font-mono text-[10px] tracking-[0.22em] text-gold uppercase">
                                    {isOwnProfile
                                        ? "Your Press Dossier"
                                        : "Correspondent Dossier"}
                                </span>
                                {house?.name && (
                                    <span
                                        className={`inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1 font-mono text-[10px] font-medium tracking-widest uppercase ${houseAccent.badge}`}
                                    >
                                        <ArtifactImage
                                            src={house.imageUrl}
                                            alt={house.name}
                                            className="size-3.5 object-contain"
                                            fallback={<Shield className="size-3" />}
                                        />
                                        {house.name}
                                    </span>
                                )}
                            </div>

                            {/* Avatar, Name & Primary Controls */}
                            <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
                                <div className="flex min-w-0 items-center gap-4">
                                    <div className="relative size-20 shrink-0 overflow-hidden rounded-full border-2 border-gold/75 bg-background p-0.75">
                                        <ArtifactImage
                                            src={profile.imageUrl}
                                            alt={profile.name ?? "Correspondent"}
                                            className="size-full rounded-full object-cover"
                                            fallback={
                                                <div className="flex size-full items-center justify-center rounded-full font-display text-xl font-semibold text-gold">
                                                    {getInitials(profile.name)}
                                                </div>
                                            }
                                        />
                                    </div>

                                    <div className="min-w-0">
                                        <h1 className="font-display text-xl leading-snug font-semibold tracking-wide text-card-foreground sm:text-2xl">
                                            {profile.name ?? "Unnamed Correspondent"}
                                        </h1>
                                        <p className="mt-0.5 font-mono text-xs tracking-wide text-muted-foreground">
                                            @{profile.username ?? "correspondent"}
                                        </p>
                                        {isOwnProfile && profile.email && (
                                            <p className="mt-1 truncate font-mono text-[11px] text-muted-foreground/80">
                                                {profile.email}
                                            </p>
                                        )}
                                    </div>
                                </div>

                                {/* Action Controls (kept side-by-side) */}
                                <div className="flex shrink-0 items-center gap-2">
                                    {isOwnProfile ? (
                                        <>
                                            <Link
                                                href="/create"
                                                className="inline-flex h-9 items-center gap-1.5 rounded-sm bg-primary px-3.5 font-mono text-[11px] font-semibold tracking-wider text-primary-foreground uppercase transition-opacity hover:opacity-90"
                                            >
                                                <Feather className="size-3.5" />
                                                New Dispatch
                                            </Link>
                                            <Link
                                                href="/settings"
                                                className="inline-flex h-9 items-center gap-1.5 rounded-sm border border-border bg-background/60 px-3 font-mono text-[11px] font-medium tracking-wider text-foreground uppercase transition-colors hover:border-gold/60 hover:text-gold"
                                            >
                                                <Settings className="size-3.5" />
                                                Settings
                                            </Link>
                                        </>
                                    ) : (
                                        <>
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant={isFollowing ? "outline" : "default"}
                                                disabled={followBusy}
                                                onClick={handleToggleFollow}
                                                className="h-9 gap-1.5 rounded-sm px-4 font-mono text-[11px] font-semibold tracking-wider uppercase"
                                            >
                                                {isFollowing ? (
                                                    <>
                                                        <UserCheck className="size-3.5 text-gold" />
                                                        Following
                                                    </>
                                                ) : (
                                                    <>
                                                        <UserPlus className="size-3.5" />
                                                        Follow
                                                    </>
                                                )}
                                            </Button>
                                            <Link
                                                href={`/messages?to=${profile.id}`}
                                                className="inline-flex h-9 items-center gap-1.5 rounded-sm border border-border bg-background/60 px-3 font-mono text-[11px] font-medium tracking-wider text-foreground uppercase transition-colors hover:border-gold/60 hover:text-gold"
                                            >
                                                <MessageSquareText className="size-3.5" />
                                                Owl Post
                                            </Link>
                                        </>
                                    )}
                                </div>
                            </div>

                            {/* Bio */}
                            {/* {profile.bio && (
                              <p className="mt-5 border-l-2 border-gold/70 pl-3.5 font-serif text-[15px] leading-relaxed text-card-foreground/90">
                                {profile.bio}
                              </p>
                            )} */}

                            {/* Wizarding World Registry Plates (with Artwork) */}
                            {hasWizardingIdentity ? (
                                <div className="mt-6 space-y-3 border-t border-border pt-5">
                                    <div className="flex items-center justify-between">
                                        <p className="font-mono text-[10px] tracking-[0.22em] text-muted-foreground uppercase">
                                            Ministry Identity Registry
                                        </p>
                                        {isOwnProfile && (
                                            <Link
                                                href="/link-ww-account"
                                                className="font-mono text-[10px] tracking-wider text-gold uppercase underline-offset-4 hover:underline"
                                            >
                                                Re-sync
                                            </Link>
                                        )}
                                    </div>

                                    {/* Row 1: House Crest + Patronus Medallion */}
                                    <div className="grid gap-3 sm:grid-cols-2">
                                        {/* House Plate */}
                                        <div
                                            className={`flex items-center gap-4 rounded-sm border bg-background/50 p-4 ${houseAccent.border}`}
                                        >
                                            <div className="flex size-16 shrink-0 items-center justify-center rounded-sm border border-border bg-card p-2 shadow-xs">
                                                <ArtifactImage
                                                    src={house?.imageUrl}
                                                    alt={house?.name ?? "Hogwarts House"}
                                                    className="size-full object-contain drop-shadow-sm"
                                                    fallback={
                                                        <Shield className="size-7 text-gold/70" />
                                                    }
                                                />
                                            </div>
                                            <div className="min-w-0">
                                                <p className="font-mono text-[10px] tracking-widest text-muted-foreground uppercase">
                                                    Hogwarts House
                                                </p>
                                                <p className="mt-0.5 truncate font-display text-lg font-semibold tracking-wide text-foreground">
                                                    {house?.name ?? "Unsorted"}
                                                </p>
                                                <p className="font-serif text-xs text-muted-foreground italic">
                                                    Official Sorting Record
                                                </p>
                                            </div>
                                        </div>

                                        {/* Patronus Plate */}
                                        <div className="flex items-center gap-4 rounded-sm border border-border bg-background/50 p-4">
                                            <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-gold/45 bg-zinc-950 p-1 shadow-inner">
                                                <ArtifactImage
                                                    src={patronus?.imageUrl}
                                                    alt={patronus?.name ?? "Patronus"}
                                                    className="size-full rounded-full object-cover"
                                                    fallback={
                                                        <Sparkles className="size-6 text-gold/80" />
                                                    }
                                                />
                                            </div>
                                            <div className="min-w-0">
                                                <p className="font-mono text-[10px] tracking-widest text-muted-foreground uppercase">
                                                    Corporeal Patronus
                                                </p>
                                                <p className="mt-0.5 truncate font-display text-lg font-semibold tracking-wide text-foreground">
                                                    {patronus?.name ?? "Undiscovered"}
                                                </p>
                                                <p className="font-serif text-xs text-muted-foreground italic">
                                                    Guardian Conjuration
                                                </p>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Row 2: Full-Width Ollivanders Wand Specimen Plate */}
                                    {wand && (
                                        <div className="overflow-hidden rounded-sm border border-border bg-background/50">
                                            <div className="flex items-center justify-between border-b border-border/70 px-4 py-2">
                                                <span className="flex items-center gap-1.5 font-mono text-[10px] tracking-widest text-muted-foreground uppercase">
                                                    <Wand2 className="size-3 text-gold" />
                                                    Registered Wand
                                                </span>
                                                <span className="font-mono text-[10px] tracking-widest text-gold uppercase">
                                                    Ollivanders Spec.
                                                </span>
                                            </div>

                                            <div className="grid sm:grid-cols-[220px_1fr]">
                                                {/* Stacked Ollivanders Shelf Display */}
                                                <div className="group/wand relative flex h-48 items-center justify-center overflow-hidden border-b border-border/70 sm:h-auto sm:min-h-48 sm:border-r sm:border-b-0">
                                                    {/* Two-tone warm walnut shelf backdrop */}
                                                    <div
                                                        aria-hidden="true"
                                                        className="pointer-events-none absolute inset-0 flex flex-col"
                                                    >
                                                        <div className="h-[52%] w-full bg-linear-to-b from-[#5e4535] to-[#4b3629]" />
                                                        <div className="h-[48%] w-full border-t border-black/35 bg-linear-to-b from-[#36271e] to-[#241913]" />
                                                    </div>

                                                    {/* Soft studio vignette */}
                                                    <div
                                                        aria-hidden="true"
                                                        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_38%,rgba(10,8,7,0.58)_100%)]"
                                                    />

                                                    {/* Centered Layered Composition */}
                                                    <div className="relative z-10 flex size-40 items-center justify-center">
                                                        <img
                                                            src={WAND_BG_URL}
                                                            alt=""
                                                            aria-hidden="true"
                                                            loading="lazy"
                                                            className="pointer-events-none absolute inset-0 size-full scale-95 object-contain drop-shadow-[0_10px_16px_rgba(0,0,0,0.55)]"
                                                        />

                                                        <ArtifactImage
                                                            src={wand.imageUrl}
                                                            alt={`${wand.wood ?? ""} wand with ${wand.core ?? ""} core`.trim()}
                                                            className="relative z-10 size-full scale-105 object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.75)] transition-transform duration-300 group-hover/wand:scale-110"
                                                            fallback={
                                                                <Wand2 className="relative z-10 size-10 text-gold/80" />
                                                            }
                                                        />
                                                    </div>
                                                </div>

                                                {/* 2x2 Ollivanders Ledger Specs */}
                                                {wandSpecs.length > 0 && (
                                                    <dl className="grid grid-cols-2 divide-x divide-y divide-border/70">
                                                        {wandSpecs.map(({ label, value }) => (
                                                            <div
                                                                key={label}
                                                                className="flex flex-col justify-center px-4 py-3.5 sm:px-5"
                                                            >
                                                                <dt className="font-mono text-[9px] tracking-[0.2em] text-muted-foreground uppercase">
                                                                    {label}
                                                                </dt>
                                                                <dd className="mt-1 font-serif text-[15px] font-semibold text-foreground">
                                                                    {value}
                                                                </dd>
                                                            </div>
                                                        ))}
                                                    </dl>
                                                )}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            ) : isOwnProfile ? (
                                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-sm border border-dashed border-gold/40 bg-background/40 px-4 py-3">
                                    <div>
                                        <p className="font-mono text-[10px] tracking-widest text-gold uppercase">
                                            Wizarding Registry Unlinked
                                        </p>
                                        <p className="mt-0.5 font-serif text-xs text-muted-foreground">
                                            Connect your harrypotter.com profile to display your House,
                                            Wand, and Patronus.
                                        </p>
                                    </div>
                                    <Link
                                        href="/link-ww-account"
                                        className="inline-flex h-8 items-center gap-1.5 rounded-sm border border-gold/50 bg-card px-3 font-mono text-[11px] font-medium tracking-wider text-gold uppercase transition-colors hover:bg-gold/10"
                                    >
                                        <Link2 className="size-3.5" />
                                        Link Profile
                                    </Link>
                                </div>
                            ) : null}

                            {/* Ledger Stats Strip (Readers & Following open modal) */}
                            <div className="mt-6 flex flex-wrap items-center gap-6 border-t border-border pt-4 font-mono text-xs">
                                <div>
                                    <span className="font-semibold text-foreground tabular-nums">
                                        {totalDispatches ?? profile.posts?.length ?? posts.length}
                                    </span>{" "}
                                    <span className="text-[11px] tracking-wider text-muted-foreground uppercase">
                                        Dispatches
                                    </span>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => openConnectionsModal("followers")}
                                    className="group cursor-pointer rounded-xs focus:outline-none focus-visible:ring-1 focus-visible:ring-gold"
                                >
                                    <span className="font-semibold text-foreground tabular-nums transition-colors group-hover:text-gold">
                                        {followersCount}
                                    </span>{" "}
                                    <span className="text-[11px] tracking-wider text-muted-foreground uppercase decoration-gold underline-offset-4 transition-colors group-hover:text-gold group-hover:underline">
                                        Readers
                                    </span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => openConnectionsModal("following")}
                                    className="group cursor-pointer rounded-xs focus:outline-none focus-visible:ring-1 focus-visible:ring-gold"
                                >
                                    <span className="font-semibold text-foreground tabular-nums transition-colors group-hover:text-gold">
                                        {followingCount}
                                    </span>{" "}
                                    <span className="text-[11px] tracking-wider text-muted-foreground uppercase decoration-gold underline-offset-4 transition-colors group-hover:text-gold group-hover:underline">
                                        Following
                                    </span>
                                </button>
                            </div>
                        </div>
                    </div>
                </section>
            )}

            {/* Broadsheet Section Tabs */}
            <div className="mx-auto flex w-full max-w-xl items-center justify-between border-b border-border">
                <div className="flex items-center gap-1" role="tablist">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === "dispatches"}
                        onClick={() => setActiveTab("dispatches")}
                        className={`inline-flex items-center gap-2 border-b-2 px-3 py-2.5 font-mono text-[11px] font-medium tracking-widest uppercase transition-colors ${
                            activeTab === "dispatches"
                                ? "border-gold text-gold"
                                : "border-transparent text-muted-foreground hover:text-foreground"
                        }`}
                    >
                        <Newspaper className="size-3.5" />
                        Dispatches
                    </button>

                    {isOwnProfile && (
                        <button
                            type="button"
                            role="tab"
                            aria-selected={activeTab === "archived"}
                            onClick={() => setActiveTab("archived")}
                            className={`inline-flex items-center gap-2 border-b-2 px-3 py-2.5 font-mono text-[11px] font-medium tracking-widest uppercase transition-colors ${
                                activeTab === "archived"
                                    ? "border-gold text-gold"
                                    : "border-transparent text-muted-foreground hover:text-foreground"
                            }`}
                        >
                            <Archive className="size-3.5" />
                            Archived
                        </button>
                    )}
                </div>
            </div>

            {/* Posts Error */}
            {postsError && (
                <div
                    role="alert"
                    className="mx-auto flex w-full max-w-xl items-center justify-between gap-3 rounded-sm border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs text-destructive"
                >
                    <span>{postsError}</span>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => void fetchPosts(0, false)}
                        className="h-7 rounded-sm font-mono text-[10px] uppercase"
                    >
                        Retry
                    </Button>
                </div>
            )}

            {/* Correspondent's Feed */}
            {postsLoading ? (
                <div className="space-y-6">
                    <PostSkeleton />
                    <PostSkeleton />
                </div>
            ) : posts.length === 0 && !postsError ? (
                <div className="mx-auto w-full max-w-xl overflow-hidden rounded-sm border border-border bg-card text-center">
                    <div className="border-t-[3px] border-foreground/80 pt-0.5">
                        <div className="border-t border-gold/60" />
                    </div>
                    <div className="px-6 py-12">
                        <p className="font-mono text-[10px] tracking-[0.22em] text-gold uppercase">
                            {activeTab === "archived" ? "Vault Empty" : "No Columns Yet"}
                        </p>
                        <h2 className="mt-1 font-display text-lg font-semibold">
                            {activeTab === "archived"
                                ? "No Archived Dispatches"
                                : isOwnProfile
                                    ? "You haven't published yet"
                                    : "No Dispatches Published"}
                        </h2>
                        <p className="mx-auto mt-1.5 max-w-sm font-serif text-sm text-muted-foreground">
                            {activeTab === "archived"
                                ? "Dispatches you archive will appear privately in this vault."
                                : isOwnProfile
                                    ? "Draft your first dispatch to put your byline on the front page."
                                    : "Check back later for new columns from this correspondent."}
                        </p>
                        {isOwnProfile && activeTab === "dispatches" && (
                            <Link
                                href="/create"
                                className="mt-5 inline-flex h-9 items-center gap-2 rounded-sm bg-primary px-4 font-mono text-xs font-semibold tracking-wider text-primary-foreground uppercase"
                            >
                                <Feather className="size-3.5" />
                                Write Dispatch
                            </Link>
                        )}
                    </div>
                </div>
            ) : (
                <div className="space-y-6">
                    {posts.map((post) => (
                        <DispatchPost
                            key={post.id}
                            post={post}
                            author={authorLean}
                            initialFollowing={
                                Boolean(profile?.id) &&
                                (isFollowing || myFollowingIds.has(profile!.id!))
                            }
                            onFollow={followUserById}
                            commentsOpen={openCommentsPostId === post.id}
                            onCommentClick={(id) =>
                                setOpenCommentsPostId((prev) => (prev === id ? null : id))
                            }
                        />
                    ))}

                    {hasMore ? (
                        <div className="flex justify-center pt-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => void fetchPosts(page + 1, true)}
                                disabled={loadingMore}
                                className="rounded-sm border-border font-mono text-xs tracking-widest uppercase hover:border-gold/60 hover:text-gold"
                            >
                                {loadingMore ? (
                                    <>
                                        <Loader2 className="mr-2 size-3.5 animate-spin" />
                                        Loading Archives...
                                    </>
                                ) : (
                                    "Load Earlier Dispatches"
                                )}
                            </Button>
                        </div>
                    ) : (
                        <p className="py-4 text-center font-mono text-[10px] tracking-[0.22em] text-muted-foreground uppercase">
                            — End of Correspondent Archive —
                        </p>
                    )}
                </div>
            )}

            {/* Readers & Following Modal */}
            <ConnectionsModal
                open={connectionsModalOpen}
                activeTab={connectionsModalTab}
                onTabChange={setConnectionsModalTab}
                onClose={() => setConnectionsModalOpen(false)}
                profileUsername={profile?.username}
                isOwnProfile={isOwnProfile}
                currentUserId={currentUser?.id}
                followerIds={profileFollowerIds}
                followingIds={profileFollowingIds}
                myFollowingIds={myFollowingIds}
                myFollowerIds={myFollowerIds}
                leanUsersById={leanUsersById}
                onHydrateUsers={hydrateLeanUsers}
                onFollowUser={followUserById}
                onUnfollowUser={unfollowUserById}
                onRemoveFollower={removeFollowerById}
            />
        </div>
    );
}