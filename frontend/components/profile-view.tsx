"use client";

import React, {useCallback, useEffect, useState} from "react";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {
    AlertCircle,
    Archive,
    Feather,
    Link2,
    Loader2,
    MessageSquareText,
    Newspaper,
    Settings,
    Shield,
    Sparkles,
    UserCheck,
    UserPlus,
    Wand2,
} from "lucide-react";

import axiosInstance from "@/utils/axiosInstance";
import {useUser} from "@/providers/UserContext";
import {DispatchPost} from "@/components/dispatch-post";
import {Button} from "@/components/ui/button";
import {toast} from "@/components/ui/toast";
import type {
    PageResponse,
    PostResponse,
    UserFullResponse,
    UserLeanResponse,
} from "@/types";
import {getHouseTheme} from "@/lib/house-theme";

interface ProfileViewProps {
    mode: "me" | "user";
    userId?: string;
}

type ProfileTab = "dispatches" | "archived";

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
                <div className="border-t border-gold/25"/>
            </div>
            <div className="p-6 sm:p-8">
                <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-4">
                        <div className="size-20 shrink-0 rounded-full bg-muted"/>
                        <div className="space-y-2.5">
                            <div className="h-5 w-44 rounded-xs bg-muted"/>
                            <div className="h-3.5 w-28 rounded-xs bg-muted"/>
                        </div>
                    </div>
                    <div className="h-9 w-32 rounded-sm bg-muted"/>
                </div>
                <div className="mt-6 grid gap-3 border-t border-border pt-5 sm:grid-cols-2">
                    <div className="h-24 rounded-sm bg-muted"/>
                    <div className="h-24 rounded-sm bg-muted"/>
                    <div className="h-44 rounded-sm bg-muted sm:col-span-2"/>
                </div>
            </div>
        </div>
    );
}

function PostSkeleton() {
    return (
        <div className="mx-auto w-full max-w-xl animate-pulse overflow-hidden rounded-sm border border-border bg-card">
            <div className="border-t-[3px] border-border pt-0.5">
                <div className="border-t border-gold/25"/>
            </div>
            <div className="flex items-center gap-3 px-5 pt-4 pb-3">
                <div className="size-10 rounded-full bg-muted"/>
                <div className="space-y-2">
                    <div className="h-3.5 w-32 rounded-xs bg-muted"/>
                    <div className="h-2.5 w-20 rounded-xs bg-muted"/>
                </div>
            </div>
            <div className="space-y-2 px-5 py-4">
                <div className="h-3.5 w-full rounded-xs bg-muted"/>
                <div className="h-3.5 w-4/5 rounded-xs bg-muted"/>
            </div>
        </div>
    );
}

// --- Main Component ---

export function ProfileView({mode, userId}: ProfileViewProps) {
    const router = useRouter();
    const {user: currentUser} = useUser();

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

    const [isFollowing, setIsFollowing] = useState(false);
    const [followersCount, setFollowersCount] = useState<number>(0);
    const [followBusy, setFollowBusy] = useState(false);

    const [openCommentsPostId, setOpenCommentsPostId] = useState<string | null>(
        null
    );

    // Redirect /profile/[own-id] -> /profile
    useEffect(() => {
        if (mode === "user" && currentUser?.id && userId === currentUser.id) {
            router.replace("/profile");
        }
    }, [mode, currentUser?.id, userId, router]);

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

            const resolvedFollowersCount = Array.isArray(data.followers)
                ? data.followers.length
                : 0;
            setFollowersCount(resolvedFollowersCount);

            setIsFollowing(
                Boolean(
                    currentUser?.id &&
                    Array.isArray(data.followers) &&
                    data.followers.some((d) => d.id === currentUser.id)
                )
            );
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
                    params: {page: targetPage, size: PAGE_SIZE},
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

    // Follow / Unfollow handler
    const handleToggleFollow = async () => {
        if (!profile?.id || followBusy) return;

        const nextFollowing = !isFollowing;
        setFollowBusy(true);
        setIsFollowing(nextFollowing);
        setFollowersCount((c) => Math.max(0, c + (nextFollowing ? 1 : -1)));

        try {
            if (nextFollowing) {
                await axiosInstance.post(`/users/${profile.id}/follow`);
            } else {
                await axiosInstance.delete(`/users/${profile.id}/unfollow`);
            }
        } catch {
            setIsFollowing(!nextFollowing);
            setFollowersCount((c) => Math.max(0, c + (nextFollowing ? -1 : 1)));
            toast.add({
                title: "Could not update subscription",
                description: "Please try again in a moment.",
                type: "error",
            });
        } finally {
            setFollowBusy(false);
        }
    };

    const house = profile?.house;
    const patronus = profile?.patronus;
    const wand = profile?.wand;
    const hasWizardingIdentity = Boolean(house || patronus || wand);
    const houseAccent = getHouseAccent(house?.name);

    const profileHouseTheme = getHouseTheme(house?.name);

    const followingCount = profile?.following?.length ?? 0;

    const wandSpecs = [
        {label: "Wood", value: wand?.wood},
        {label: "Core", value: wand?.core},
        {
            label: "Length",
            value:
                wand?.length !== undefined && wand?.length !== null
                    ? `${wand.length}"`
                    : undefined,
        },
        {label: "Flexibility", value: wand?.flexibility},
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
                <ProfileHeaderSkeleton/>
            ) : profileError || !profile ? (
                <div className="overflow-hidden rounded-sm border border-border bg-card text-center">
                    <div className="border-t-[3px] border-foreground/80 pt-0.5">
                        <div className="border-t border-gold/60"/>
                    </div>
                    <div className="p-8">
                        <AlertCircle className="mx-auto mb-3 size-8 text-destructive"/>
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
                <section
                    className="overflow-hidden rounded-sm border border-border bg-card text-card-foreground shadow-sm">
                    {/* Double Broadsheet Top Rule */}
                    <div className="border-t-[3px] border-foreground/80 pt-0.5">
                        <div className="border-t border-gold/60"/>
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
                                <div
                                    className="absolute inset-0 bg-linear-to-b from-black/25 via-card/55 to-card light:from-black/15 light:via-card/70 light:to-card"/>
                            </div>
                        )}

                        <div className="relative z-10 p-6 sm:p-8">
                            {/* Eyebrow & House Crest Pill */}
                            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[10px] tracking-[0.22em] text-gold uppercase">
                {isOwnProfile ? "Your Press Dossier" : "Correspondent Dossier"}
              </span>
                                {house?.name && (
                                    <span
                                        className={`inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1 font-mono text-[10px] font-medium tracking-widest uppercase ${houseAccent.badge}`}
                                    >
                  <ArtifactImage
                      src={house.imageUrl}
                      alt={house.name}
                      className="size-3.5 object-contain"
                      fallback={<Shield className="size-3"/>}
                  />
                                        {house.name}
                </span>
                                )}
                            </div>

                            {/* Avatar, Name & Primary Controls */}
                            <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
                                <div className="flex min-w-0 items-center gap-4">
                                    <div
                                        className="relative size-20 shrink-0 overflow-hidden rounded-full border-2 border-gold/75 bg-background p-0.75">
                                        <ArtifactImage
                                            src={profile.imageUrl}
                                            alt={profile.name ?? "Correspondent"}
                                            className="size-full rounded-full object-cover"
                                            fallback={
                                                <div
                                                    className="flex size-full items-center justify-center rounded-full font-display text-xl font-semibold text-gold">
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
                                                <Feather className="size-3.5"/>
                                                New Dispatch
                                            </Link>
                                            <Link
                                                href="/settings"
                                                className="inline-flex h-9 items-center gap-1.5 rounded-sm border border-border bg-background/60 px-3 font-mono text-[11px] font-medium tracking-wider text-foreground uppercase transition-colors hover:border-gold/60 hover:text-gold"
                                            >
                                                <Settings className="size-3.5"/>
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
                                                        <UserCheck className="size-3.5 text-gold"/>
                                                        Following
                                                    </>
                                                ) : (
                                                    <>
                                                        <UserPlus className="size-3.5"/>
                                                        Follow
                                                    </>
                                                )}
                                            </Button>
                                            <Link
                                                href={`/messages?to=${profile.id}`}
                                                className="inline-flex h-9 items-center gap-1.5 rounded-sm border border-border bg-background/60 px-3 font-mono text-[11px] font-medium tracking-wider text-foreground uppercase transition-colors hover:border-gold/60 hover:text-gold"
                                            >
                                                <MessageSquareText className="size-3.5"/>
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
                                            <div
                                                className="flex size-16 shrink-0 items-center justify-center rounded-sm border border-border bg-card p-2 shadow-xs">
                                                <ArtifactImage
                                                    src={house?.imageUrl}
                                                    alt={house?.name ?? "Hogwarts House"}
                                                    className="size-full object-contain drop-shadow-sm"
                                                    fallback={<Shield className="size-7 text-gold/70"/>}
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
                                        <div
                                            className="flex items-center gap-4 rounded-sm border border-border bg-background/50 p-4">
                                            <div
                                                className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-gold/45 bg-zinc-950 p-1 shadow-inner">
                                                <ArtifactImage
                                                    src={patronus?.imageUrl}
                                                    alt={patronus?.name ?? "Patronus"}
                                                    className="size-full rounded-full object-cover"
                                                    fallback={<Sparkles className="size-6 text-gold/80"/>}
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
                                        <div
                                            className="overflow-hidden rounded-sm border border-border bg-background/50">
                                            <div
                                                className="flex items-center justify-between border-b border-border/70 px-4 py-2">
      <span className="flex items-center gap-1.5 font-mono text-[10px] tracking-widest text-muted-foreground uppercase">
        <Wand2 className="size-3 text-gold"/>
        Registered Wand
      </span>
                                                <span
                                                    className="font-mono text-[10px] tracking-widest text-gold uppercase">
        Ollivanders Spec.
      </span>
                                            </div>

                                            <div className="grid sm:grid-cols-[220px_1fr]">
                                                {/* Stacked Ollivanders Shelf Display */}
                                                <div
                                                    className="group/wand relative flex h-48 items-center justify-center overflow-hidden border-b border-border/70 sm:h-auto sm:min-h-48 sm:border-r sm:border-b-0">
                                                    {/* Two-tone warm walnut shelf backdrop (upper wall + lower desk) */}
                                                    <div
                                                        aria-hidden="true"
                                                        className="pointer-events-none absolute inset-0 flex flex-col"
                                                    >
                                                        <div
                                                            className="h-[52%] w-full bg-linear-to-b from-[#5e4535] to-[#4b3629]"/>
                                                        <div
                                                            className="h-[48%] w-full border-t border-black/35 bg-linear-to-b from-[#36271e] to-[#241913]"/>
                                                    </div>

                                                    {/* Soft studio vignette so it blends cleanly with Midnight & Parchment cards */}
                                                    <div
                                                        aria-hidden="true"
                                                        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_38%,rgba(10,8,7,0.58)_100%)]"
                                                    />

                                                    {/* Centered Layered Composition: Box + Purple Medallion beneath Wand */}
                                                    <div
                                                        className="relative z-10 flex size-40 items-center justify-center">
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
                                                            fallback={<Wand2
                                                                className="relative z-10 size-10 text-gold/80"/>}
                                                        />
                                                    </div>
                                                </div>

                                                {/* 2x2 Ollivanders Ledger Specs */}
                                                {wandSpecs.length > 0 && (
                                                    <dl className="grid grid-cols-2 divide-x divide-y divide-border/70">
                                                        {wandSpecs.map(({label, value}) => (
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
                                <div
                                    className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-sm border border-dashed border-gold/40 bg-background/40 px-4 py-3">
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
                                        <Link2 className="size-3.5"/>
                                        Link Profile
                                    </Link>
                                </div>
                            ) : null}

                            {/* Ledger Stats Strip */}
                            <div
                                className="mt-6 flex flex-wrap items-center gap-6 border-t border-border pt-4 font-mono text-xs">
                                <div>
                <span className="font-semibold text-foreground tabular-nums">
                  {totalDispatches ?? profile.posts?.length ?? posts.length}
                </span>{" "}
                                    <span className="text-[11px] tracking-wider text-muted-foreground uppercase">
                  Dispatches
                </span>
                                </div>

                                <div>
                <span className="font-semibold text-foreground tabular-nums">
                  {followersCount}
                </span>{" "}
                                    <span className="text-[11px] tracking-wider text-muted-foreground uppercase">
                  Readers
                </span>
                                </div>

                                <div>
                <span className="font-semibold text-foreground tabular-nums">
                  {followingCount}
                </span>{" "}
                                    <span className="text-[11px] tracking-wider text-muted-foreground uppercase">
                  Following
                </span>
                                </div>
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
                        <Newspaper className="size-3.5"/>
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
                            <Archive className="size-3.5"/>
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
                    <PostSkeleton/>
                    <PostSkeleton/>
                </div>
            ) : posts.length === 0 && !postsError ? (
                <div
                    className="mx-auto w-full max-w-xl overflow-hidden rounded-sm border border-border bg-card text-center">
                    <div className="border-t-[3px] border-foreground/80 pt-0.5">
                        <div className="border-t border-gold/60"/>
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
                                <Feather className="size-3.5"/>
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
                                        <Loader2 className="mr-2 size-3.5 animate-spin"/>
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
        </div>
    );
}