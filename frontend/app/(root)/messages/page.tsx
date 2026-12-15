"use client";

import React, {
    Suspense,
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
    AlertCircle,
    ArrowLeft,
    Feather,
    Loader2,
    MessageSquareText,
    RefreshCw,
    Search,
    Send,
    Sparkles,
    Wifi,
    WifiOff,
    X,
} from "lucide-react";

import axiosInstance from "@/utils/axiosInstance";
import { useUser } from "@/providers/UserContext";
import { useOwlPost } from "@/providers/OwlPostContext";
import {
    Avatar,
    AvatarFallback,
    AvatarImage,
} from "@/components/ui/avatar";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { Button } from "@/components/ui/button";
import { Marker, MarkerContent } from "@/components/ui/marker";
import {
    Message,
    MessageAvatar,
    MessageContent,
    MessageFooter,
} from "@/components/ui/message";
import { toast } from "@/components/ui/toast";
import type { UserLeanResponse } from "@/types";
import type {
    ChatPeer,
    DirectMessage,
    MessageType,
    SocketStatus,
} from "@/types/chat";

type HouseVariant =
    | "gryffindor"
    | "slytherin"
    | "ravenclaw"
    | "hufflepuff"
    | "secondary";

const HOUSE_VARIANTS = new Set<HouseVariant>([
    "gryffindor",
    "slytherin",
    "ravenclaw",
    "hufflepuff",
]);

const UUID_RE =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const RECENT_PEERS_KEY_PREFIX = "dp_owl_post_peers_";
const SEARCH_DEBOUNCE_MS = 260;

const QUICK_STICKERS = ["🦉", "⚡", "✨", "🪄", "📜", "🏰", "🔥", "🥂"];

// --- Helpers ---

function resolveHouseVariant(
    entity: unknown,
    fallbackHouse?: string | null
): HouseVariant {
    const rawHouse =
        (entity as { house?: string | { name?: string | null } | null } | null)
            ?.house ?? fallbackHouse;

    const houseName =
        typeof rawHouse === "string"
            ? rawHouse
            : rawHouse && typeof rawHouse === "object"
                ? rawHouse.name
                : null;

    const normalized = houseName?.trim().toLowerCase() as
        | HouseVariant
        | undefined;

    if (normalized && HOUSE_VARIANTS.has(normalized)) {
        return normalized;
    }

    return "secondary";
}

function getInitials(name?: string): string {
    if (!name) return "DP";
    return name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase())
        .join("");
}

function toPeer(user: UserLeanResponse): ChatPeer | null {
    if (!user.username) return null;
    return { ...user, username: user.username };
}

function formatMessageTime(timestamp?: string): string {
    if (!timestamp) {
        return new Date().toLocaleTimeString("en-IN", {
            hour: "2-digit",
            minute: "2-digit",
        });
    }
    const d = new Date(timestamp);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
    });
}

function formatDayDivider(timestamp?: string): string {
    if (!timestamp) return "TODAY";
    const d = new Date(timestamp);
    if (Number.isNaN(d.getTime())) return "RECENT";

    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);

    if (d.toDateString() === today.toDateString()) return "TODAY";
    if (d.toDateString() === yesterday.toDateString()) return "YESTERDAY";

    return d
        .toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
        })
        .toUpperCase();
}

function messageDayKey(timestamp?: string): string {
    if (!timestamp) return new Date().toDateString();
    const d = new Date(timestamp);
    return Number.isNaN(d.getTime()) ? "unknown" : d.toDateString();
}

function toTimestampMs(timestamp?: string): number {
    if (!timestamp) return 0;
    const ms = new Date(timestamp).getTime();
    return Number.isNaN(ms) ? 0 : ms;
}

function formatLastMessageRow(
    msg: DirectMessage | undefined,
    myUsername: string | undefined,
    peer: ChatPeer
): { senderPrefix: string; body: string } | null {
    if (!msg) return null;

    const isMine =
        Boolean(myUsername) &&
        msg.senderUsername?.toLowerCase() === myUsername!.toLowerCase();

    const senderPrefix = isMine
        ? "You"
        : peer.name?.trim().split(/\s+/)[0] || msg.senderUsername;

    const body = msg.messageType === "GIF" ? "Sent a GIF" : msg.content;

    return { senderPrefix, body };
}

function extractIds(list: unknown): string[] {
    if (!Array.isArray(list)) return [];
    const ids: string[] = [];
    for (const item of list) {
        if (typeof item === "string" && item.trim()) ids.push(item);
        else if (
            item &&
            typeof item === "object" &&
            "id" in item &&
            typeof (item as { id?: unknown }).id === "string"
        ) {
            ids.push((item as { id: string }).id);
        }
    }
    return Array.from(new Set(ids));
}

function loadCachedPeers(myUsername: string): ChatPeer[] {
    if (typeof window === "undefined") return [];
    try {
        const raw = localStorage.getItem(
            `${RECENT_PEERS_KEY_PREFIX}${myUsername}`
        );
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed)
            ? parsed.filter((p): p is ChatPeer => Boolean(p?.username))
            : [];
    } catch {
        return [];
    }
}

function saveCachedPeers(myUsername: string, peers: ChatPeer[]) {
    if (typeof window === "undefined") return;
    try {
        localStorage.setItem(
            `${RECENT_PEERS_KEY_PREFIX}${myUsername}`,
            JSON.stringify(peers.slice(0, 40))
        );
    } catch {
        // Ignore storage quota errors
    }
}

function StatusBadge({
                         status,
                         onReconnect,
                     }: {
    status: SocketStatus;
    onReconnect: () => void;
}) {
    const styles: Record<SocketStatus, { dot: string; label: string }> = {
        connected: { dot: "bg-emerald-400", label: "Live" },
        connecting: { dot: "bg-amber-400 animate-pulse", label: "Connecting" },
        reconnecting: {
            dot: "bg-amber-400 animate-pulse",
            label: "Reconnecting",
        },
        error: { dot: "bg-destructive", label: "Error" },
        disconnected: { dot: "bg-muted-foreground", label: "Offline" },
    };
    const cfg = styles[status];

    return (
        <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-sm border border-border bg-background/70 px-2 py-1 font-mono text-[10px] tracking-widest text-muted-foreground uppercase">
                <span className={`size-1.5 rounded-full ${cfg.dot}`} />
                {cfg.label}
            </span>
            {(status === "error" || status === "disconnected") && (
                <button
                    type="button"
                    onClick={onReconnect}
                    title="Reconnect Owl Post"
                    className="inline-flex h-6 items-center gap-1 rounded-sm border border-gold/45 bg-gold/10 px-2 font-mono text-[10px] tracking-wider text-gold uppercase transition-colors hover:bg-gold/20"
                >
                    <RefreshCw className="size-3" />
                    Retry
                </button>
            )}
        </div>
    );
}

// --- Main Interactive Content ---

function OwlPostContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const toParam = searchParams.get("to");

    const { user: currentUser, loading: userLoading } = useUser();
    const {
        status,
        isConnected,
        lastError,
        reconnect,
        sendMessage,
        lastMessageByPeer,
        unreadByPeer,
        peersByKey,
        registerPeer,
        setActivePeerUsername,
        syncLastMessage,
        subscribeIncoming,
    } = useOwlPost();

    const myUsername = currentUser?.username;

    // --- Roster & Active Conversation ---
    const [peers, setPeers] = useState<ChatPeer[]>([]);
    const [rosterLoading, setRosterLoading] = useState(true);
    const [activeUsername, setActiveUsername] = useState<string | null>(null);

    // Messages keyed by peerUsername (lowercase for safe lookup)
    const [messagesByPeer, setMessagesByPeer] = useState<
        Record<string, DirectMessage[]>
    >({});
    const loadedHistoryPeersRef = useRef<Set<string>>(new Set());
    const [historyLoading, setHistoryLoading] = useState(false);
    const [historyError, setHistoryError] = useState<string | null>(null);

    // --- Search inside Roster ---
    const [searchQuery, setSearchQuery] = useState("");
    const [searchResults, setSearchResults] = useState<ChatPeer[]>([]);
    const [searching, setSearching] = useState(false);

    // --- Composer ---
    const [draft, setDraft] = useState("");
    const [stickerTrayOpen, setStickerTrayOpen] = useState(false);

    const messagesEndRef = useRef<HTMLDivElement>(null);
    const composerInputRef = useRef<HTMLTextAreaElement>(null);

    // Refs to read latest context maps inside callbacks/effects without re-triggering loops
    const peersByKeyRef = useRef(peersByKey);
    useEffect(() => {
        peersByKeyRef.current = peersByKey;
    }, [peersByKey]);

    const lastMessageByPeerRef = useRef(lastMessageByPeer);
    useEffect(() => {
        lastMessageByPeerRef.current = lastMessageByPeer;
    }, [lastMessageByPeer]);

    // Redirect unauthenticated visitors
    useEffect(() => {
        if (!userLoading && !currentUser) {
            router.push("/login");
        }
    }, [currentUser, userLoading, router]);

    // Tell OwlPostProvider which thread is currently open (clears unread + suppresses banner)
    useEffect(() => {
        setActivePeerUsername(activeUsername);
        return () => setActivePeerUsername(null);
    }, [activeUsername, setActivePeerUsername]);



    // Helper to upsert a peer into the roster (idempotent to prevent re-render loops)
    const upsertPeer = useCallback(
        (peer: ChatPeer, moveToTop = false, syncToContext = true) => {
            if (
                !myUsername ||
                peer.username.toLowerCase() === myUsername.toLowerCase()
            ) {
                return;
            }

            if (syncToContext) {
                registerPeer(peer);
            }

            setPeers((prev) => {
                const key = peer.username.toLowerCase();
                const existingIdx = prev.findIndex(
                    (p) => p.username.toLowerCase() === key
                );

                if (existingIdx !== -1) {
                    const existing = prev[existingIdx];
                    const merged: ChatPeer = {
                        ...existing,
                        ...peer,
                        house: peer.house ?? existing.house,
                    };
                    const unchanged =
                        existing.id === merged.id &&
                        existing.username === merged.username &&
                        existing.name === merged.name &&
                        existing.imageUrl === merged.imageUrl &&
                        existing.house === merged.house;

                    if (unchanged && (!moveToTop || existingIdx === 0)) {
                        return prev;
                    }

                    const next = moveToTop
                        ? [
                            merged,
                            ...prev.filter((_, idx) => idx !== existingIdx),
                        ]
                        : prev.map((p, idx) =>
                            idx === existingIdx ? merged : p
                        );

                    saveCachedPeers(myUsername, next);
                    return next;
                }

                const next = [peer, ...prev];
                saveCachedPeers(myUsername, next);
                return next;
            });
        },
        [myUsername, registerPeer]
    );

    // Subscribe to live incoming STOMP messages from OwlPostProvider
    const inFlightHistoryRef = useRef<Set<string>>(new Set());

    useEffect(() => {
        if (!myUsername) return;
        const myLower = myUsername.toLowerCase();

        return subscribeIncoming((msg) => {
            const isMine = msg.senderUsername?.toLowerCase() === myLower;
            const peerUsername = isMine
                ? msg.recipientUsername
                : msg.senderUsername;
            if (!peerUsername) return;

            const peerKey = peerUsername.toLowerCase();
            setMessagesByPeer((prev) => {
                const current = prev[peerKey] ?? [];

                if (msg.id && current.some((m) => m.id === msg.id)) {
                    return prev;
                }

                let replaced = false;
                const updated = current.map((m) => {
                    if (replaced || m.id) return m;
                    const matchByClientId =
                        Boolean(msg.clientId) && m.clientId === msg.clientId;
                    const matchByFallback =
                        !msg.clientId &&
                        isMine &&
                        Boolean(msg.id) &&
                        m.senderUsername?.toLowerCase() === myLower &&
                        m.content === msg.content;

                    if (matchByClientId || matchByFallback) {
                        replaced = true;
                        return msg;
                    }
                    return m;
                });

                const nextList = replaced ? updated : [...updated, msg];
                if (!msg.id) {
                    return { ...prev, [peerKey]: nextList };
                }

                const seenIds = new Set<string>();
                const deduped = nextList.filter((m) => {
                    if (!m.id) return true;
                    if (seenIds.has(m.id)) return false;
                    seenIds.add(m.id);
                    return true;
                });

                return { ...prev, [peerKey]: deduped };
            });
        });
    }, [myUsername, subscribeIncoming]);

    // Keep roster synced with MongoDB conversations hydrated by OwlPostProvider
    useEffect(() => {
        if (!myUsername) return;
        const myLower = myUsername.toLowerCase();

        Object.entries(lastMessageByPeer).forEach(([key, msg]) => {
            const peer = peersByKey[key];
            const uname =
                msg.senderUsername?.toLowerCase() === myLower
                    ? msg.recipientUsername
                    : msg.senderUsername;
            if (!uname) return;
            // syncToContext = false prevents bouncing back into registerPeer
            upsertPeer(peer ?? { username: uname, name: uname }, false, false);
        });
    }, [lastMessageByPeer, peersByKey, myUsername, upsertPeer]);

    // Seed roster from local cache + following list
    useEffect(() => {
        if (!myUsername) return;

        let cancelled = false;
        setRosterLoading(true);

        const bootstrap = async () => {
            const cached = loadCachedPeers(myUsername);
            if (cached.length > 0 && !cancelled) {
                setPeers(cached);
                cached.forEach((p) => registerPeer(p));
            }

            const followingIds = extractIds(
                (currentUser as any)?.following
            ).slice(0, 25);

            if (followingIds.length > 0) {
                const results = await Promise.allSettled(
                    followingIds.map(async (id) => {
                        const res = await axiosInstance.get(`/users/${id}/lean`);
                        return (res.data?.data ?? res.data) as UserLeanResponse;
                    })
                );

                if (!cancelled) {
                    results.forEach((r) => {
                        if (r.status === "fulfilled" && r.value) {
                            const peer = toPeer(r.value);
                            if (peer) upsertPeer(peer, false, true);
                        }
                    });
                }
            }

            if (!cancelled) setRosterLoading(false);
        };

        void bootstrap();

        return () => {
            cancelled = true;
        };
    }, [myUsername, currentUser, registerPeer, upsertPeer]);

    // Resolve deep-link /messages?to=<userId or username> (also handles clicking top banner)
    useEffect(() => {
        if (!myUsername || !toParam) return;

        let cancelled = false;

        const openTarget = async () => {
            try {
                if (UUID_RE.test(toParam)) {
                    const res = await axiosInstance.get(
                        `/users/${toParam}/lean`
                    );
                    const lean = (res.data?.data ??
                        res.data) as UserLeanResponse;
                    const peer = toPeer(lean);
                    if (peer && !cancelled) {
                        upsertPeer(peer, true, true);
                        setActiveUsername(peer.username);
                    }
                } else {
                    const cleaned = toParam.replace(/^@+/, "");
                    const cached = peersByKeyRef.current[cleaned.toLowerCase()];
                    if (cached) {
                        upsertPeer(cached, true, false);
                        setActiveUsername(cached.username);
                        return;
                    }

                    const res = await axiosInstance.get("/users/search", {
                        params: { q: cleaned, limit: 5 },
                    });
                    const list: UserLeanResponse[] =
                        res.data?.data ?? res.data ?? [];
                    const exact = list.find(
                        (u) =>
                            u.username?.toLowerCase() === cleaned.toLowerCase()
                    );
                    const peer = exact
                        ? toPeer(exact)
                        : { username: cleaned, name: cleaned };
                    if (peer && !cancelled) {
                        upsertPeer(peer, true, true);
                        setActiveUsername(peer.username);
                    }
                }
            } catch {
                toast.add({
                    title: "Correspondent not found",
                    description: "Could not open that Owl Post thread.",
                    type: "error",
                });
            }
        };

        void openTarget();

        return () => {
            cancelled = true;
        };
    }, [myUsername, toParam, upsertPeer]);

    // --- Debounced Correspondent Search inside Sidebar ---
    useEffect(() => {
        const trimmed = searchQuery.trim().replace(/^@+/, "");
        if (!trimmed) {
            setSearchResults([]);
            setSearching(false);
            return;
        }

        const controller = new AbortController();
        setSearching(true);

        const timer = setTimeout(async () => {
            try {
                const res = await axiosInstance.get("/users/search", {
                    params: { q: trimmed, limit: 10 },
                    signal: controller.signal,
                });
                const list: UserLeanResponse[] =
                    res.data?.data ?? res.data ?? [];
                const filtered = list
                    .map(toPeer)
                    .filter(
                        (p): p is ChatPeer =>
                            p !== null &&
                            p.username.toLowerCase() !==
                            myUsername?.toLowerCase()
                    );
                setSearchResults(filtered);
            } catch (err: any) {
                if (
                    err?.name !== "CanceledError" &&
                    err?.code !== "ERR_CANCELED"
                ) {
                    setSearchResults([]);
                }
            } finally {
                if (!controller.signal.aborted) setSearching(false);
            }
        }, SEARCH_DEBOUNCE_MS);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [searchQuery, myUsername]);

    // --- Load Two-Way History when Switching Active Peer ---
    const loadHistory = useCallback(
        async (peerUsername: string, force = false) => {
            if (!myUsername) return;
            const peerKey = peerUsername.toLowerCase();
            if (!force && loadedHistoryPeersRef.current.has(peerKey)) return;
            if (inFlightHistoryRef.current.has(peerKey)) return;

            inFlightHistoryRef.current.add(peerKey);
            setHistoryLoading(true);
            setHistoryError(null);

            try {
                const [outRes, inRes] = await Promise.all([
                    axiosInstance.get(
                        `/messages/${encodeURIComponent(myUsername)}/${encodeURIComponent(peerUsername)}`
                    ),
                    axiosInstance.get(
                        `/messages/${encodeURIComponent(peerUsername)}/${encodeURIComponent(myUsername)}`
                    ),
                ]);

                const outgoing: DirectMessage[] =
                    outRes.data?.data ?? outRes.data ?? [];
                const incoming: DirectMessage[] =
                    inRes.data?.data ?? inRes.data ?? [];

                // E2EE HOOK (later): decrypt message bodies here before storing in state
                const merged = [...outgoing, ...incoming].sort(
                    (a, b) =>
                        toTimestampMs(a.timestamp) - toTimestampMs(b.timestamp)
                );

                setMessagesByPeer((prev) => {
                    const existing = prev[peerKey] ?? [];
                    const seenIds = new Set(
                        merged.map((m) => m.id).filter(Boolean) as string[]
                    );
                    const extraLive = existing.filter(
                        (m) => (!m.id || !seenIds.has(m.id)) && !m.clientId
                    );
                    const combined = [...merged, ...extraLive].sort(
                        (a, b) =>
                            toTimestampMs(a.timestamp) -
                            toTimestampMs(b.timestamp)
                    );
                    return { ...prev, [peerKey]: combined };
                });

                const newest = merged[merged.length - 1];
                if (newest) {
                    const currentLatest =
                        lastMessageByPeerRef.current[peerKey];
                    if (
                        !currentLatest ||
                        toTimestampMs(newest.timestamp) >=
                        toTimestampMs(currentLatest.timestamp)
                    ) {
                        syncLastMessage(peerUsername, newest);
                    }
                }

                loadedHistoryPeersRef.current.add(peerKey);
            } catch (err: any) {
                setHistoryError(
                    err?.response?.data?.message ||
                    "Could not load earlier correspondence. Live messaging still works."
                );
            } finally {
                inFlightHistoryRef.current.delete(peerKey);
                setHistoryLoading(false);
            }
        },
        [myUsername, syncLastMessage]
    );

    useEffect(() => {
        if (!activeUsername) return;
        void loadHistory(activeUsername);
        setTimeout(() => composerInputRef.current?.focus(), 0);
    }, [activeUsername, loadHistory]);

    const sortedPeers = useMemo(() => {
        return [...peers].sort((a, b) => {
            const aKey = a.username.toLowerCase();
            const bKey = b.username.toLowerCase();
            const aLast =
                lastMessageByPeer[aKey] ??
                messagesByPeer[aKey]?.[messagesByPeer[aKey].length - 1];
            const bLast =
                lastMessageByPeer[bKey] ??
                messagesByPeer[bKey]?.[messagesByPeer[bKey].length - 1];
            return (
                toTimestampMs(bLast?.timestamp) -
                toTimestampMs(aLast?.timestamp)
            );
        });
    }, [peers, lastMessageByPeer, messagesByPeer]);

    const activePeerKey = activeUsername?.toLowerCase() ?? null;
    const activeMessages = useMemo(
        () => (activePeerKey ? (messagesByPeer[activePeerKey] ?? []) : []),
        [activePeerKey, messagesByPeer]
    );

    const activePeer = useMemo(
        () =>
            peers.find((p) => p.username.toLowerCase() === activePeerKey) ??
            (activePeerKey ? peersByKey[activePeerKey] : undefined) ??
            (activeUsername
                ? { username: activeUsername, name: activeUsername }
                : null),
        [peers, peersByKey, activePeerKey, activeUsername]
    );

    const myHouseVariant = useMemo(() => {
        const storedHouse =
            typeof window !== "undefined"
                ? localStorage.getItem("dp-house")
                : null;
        return resolveHouseVariant(currentUser, storedHouse);
    }, [currentUser]);

    const peerHouseVariant = useMemo(
        () => resolveHouseVariant(activePeer),
        [activePeer]
    );

    // Auto-scroll to newest message
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [activeMessages.length, activePeerKey]);


    useEffect(() => {
        if (!activePeer?.id || activePeer.house) return;
        let cancelled = false;

        axiosInstance
            .get(`/users/${activePeer.id}/lean`)
            .then((res) => {
                const lean = (res.data?.data ?? res.data) as UserLeanResponse;
                const updated = toPeer(lean);
                if (updated && !cancelled) {
                    upsertPeer(updated, false, true);
                }
            })
            .catch(() => {});

        return () => {
            cancelled = true;
        };
    }, [activePeer?.id, activePeer?.house, upsertPeer]);

    const handleSelectPeer = (peer: ChatPeer) => {
        upsertPeer(peer, false, true);
        setActiveUsername(peer.username);
        setSearchQuery("");
        setStickerTrayOpen(false);
    };

    const dispatchMessage = (
        content: string,
        messageType: MessageType = "TEXT"
    ) => {
        if (!activeUsername || !activePeerKey) return;

        if (!isConnected) {
            toast.add({
                title: "Owl Post offline",
                description:
                    "Waiting for connection before dispatching your note.",
                type: "error",
            });
            return;
        }

        const optimistic = sendMessage({
            recipientUsername: activeUsername,
            content,
            messageType,
        });

        if (!optimistic) return;

        setMessagesByPeer((prev) => ({
            ...prev,
            [activePeerKey]: [...(prev[activePeerKey] ?? []), optimistic],
        }));

        if (activePeer) {
            upsertPeer(activePeer, true, false);
        }
    };

    const handleSubmit = (e?: React.FormEvent<HTMLFormElement>) => {
        e?.preventDefault();
        const text = draft.trim();
        if (!text) return;

        dispatchMessage(text, "TEXT");
        setDraft("");
        setStickerTrayOpen(false);
        composerInputRef.current?.focus();
    };

    if (userLoading || !currentUser) {
        return (
            <div className="flex h-[70vh] items-center justify-center">
                <Loader2 className="size-6 animate-spin text-gold" />
            </div>
        );
    }

    const isSearching = searchQuery.trim().length > 0;
    const displayedRoster = isSearching ? searchResults : sortedPeers;
    console.log(myHouseVariant, peerHouseVariant);

    return (
        <div className="mx-auto flex h-[calc(100dvh-7.5rem)] min-h-135 w-full max-w-5xl flex-col overflow-hidden rounded-sm border border-border bg-card text-card-foreground shadow-sm">
            {/* Double Broadsheet Top Rule */}
            <div className="shrink-0 border-t-[3px] border-foreground/80 pt-0.5">
                <div className="border-t border-gold/60" />
            </div>

            {/* Main Two-Pane Shell */}
            <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[310px_minmax(0,1fr)]">
                {/* LEFT PANE: Correspondent Roster */}
                <aside
                    className={`min-h-0 flex-col border-border bg-background/30 md:flex md:border-r ${
                        activeUsername ? "hidden" : "flex"
                    }`}
                >
                    {/* Roster Masthead */}
                    <div className="shrink-0 space-y-3 border-b border-border p-4">
                        <div className="flex items-center justify-between gap-2">
                            <div>
                                <p className="font-mono text-[9px] tracking-[0.22em] text-gold uppercase">
                                    Direct Dispatch
                                </p>
                                <h1 className="flex items-center gap-2 font-display text-lg font-semibold tracking-wide text-foreground">
                                    <MessageSquareText className="size-4 text-gold" />
                                    Owl Post
                                </h1>
                            </div>

                            <StatusBadge
                                status={status}
                                onReconnect={reconnect}
                            />
                        </div>

                        {/* Find Correspondent Search */}
                        <div className="relative">
                            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Find correspondent to message..."
                                aria-label="Search correspondents"
                                className="h-9 w-full rounded-sm border border-border bg-card pr-8 pl-8 font-mono text-xs text-foreground placeholder:text-muted-foreground/75 focus:border-gold focus:outline-none"
                            />
                            {searching ? (
                                <Loader2 className="absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 animate-spin text-gold" />
                            ) : isSearching ? (
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery("")}
                                    aria-label="Clear search"
                                    className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                                >
                                    <X className="size-3.5" />
                                </button>
                            ) : null}
                        </div>
                    </div>

                    {/* Roster List */}
                    <div className="min-h-0 flex-1 divide-y divide-border/50 overflow-y-auto overscroll-contain">
                        {isSearching && (
                            <div className="bg-background/50 px-4 py-1.5 font-mono text-[9px] tracking-[0.2em] text-gold uppercase">
                                Directory Matches
                            </div>
                        )}

                        {rosterLoading && displayedRoster.length === 0 ? (
                            <div className="space-y-3 p-4">
                                {[0, 1, 2, 3].map((i) => (
                                    <div
                                        key={i}
                                        className="flex animate-pulse items-center gap-3"
                                    >
                                        <div className="size-10 rounded-full bg-muted" />
                                        <div className="flex-1 space-y-1.5">
                                            <div className="h-3.5 w-28 rounded-xs bg-muted" />
                                            <div className="h-2.5 w-20 rounded-xs bg-muted" />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : displayedRoster.length === 0 ? (
                            <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                                <Feather className="mb-2.5 size-6 text-gold/60" />
                                <p className="font-mono text-[10px] tracking-[0.2em] text-gold uppercase">
                                    {isSearching
                                        ? "No Match Found"
                                        : "No Threads Yet"}
                                </p>
                                <p className="mt-1 font-serif text-xs text-muted-foreground">
                                    {isSearching
                                        ? `No correspondents matched "${searchQuery.trim()}".`
                                        : "Search any correspondent above to send your first owl."}
                                </p>
                            </div>
                        ) : (
                            displayedRoster.map((peer) => {
                                const key = peer.username.toLowerCase();
                                const isActive = activePeerKey === key;
                                const threadMsgs = messagesByPeer[key] ?? [];
                                const lastMsg =
                                    lastMessageByPeer[key] ??
                                    threadMsgs[threadMsgs.length - 1];
                                const lastPreview = formatLastMessageRow(
                                    lastMsg,
                                    myUsername,
                                    peer
                                );
                                const unread = unreadByPeer[key] ?? 0;

                                return (
                                    <button
                                        key={key}
                                        type="button"
                                        onClick={() => handleSelectPeer(peer)}
                                        className={`flex w-full items-center gap-3 px-4 py-3 text-left transition-colors ${
                                            isActive
                                                ? "border-l-2 border-l-gold bg-gold/10"
                                                : "hover:bg-card/80"
                                        }`}
                                    >
                                        <div className="relative size-10 shrink-0 overflow-hidden rounded-full border border-gold/65 bg-background p-0.5">
                                            {peer.imageUrl ? (
                                                <img
                                                    src={peer.imageUrl}
                                                    alt={
                                                        peer.name ??
                                                        peer.username
                                                    }
                                                    className="size-full rounded-full object-cover"
                                                />
                                            ) : (
                                                <div className="flex size-full items-center justify-center rounded-full font-serif text-xs font-semibold text-gold">
                                                    {getInitials(
                                                        peer.name ??
                                                        peer.username
                                                    )}
                                                </div>
                                            )}
                                        </div>

                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-baseline justify-between gap-2">
                                                <p className="truncate font-serif text-sm font-semibold text-card-foreground">
                                                    {peer.name ?? peer.username}
                                                </p>
                                                {lastMsg?.timestamp && (
                                                    <span className="shrink-0 font-mono text-[10px] text-muted-foreground tabular-nums">
                                                        {formatMessageTime(
                                                            lastMsg.timestamp
                                                        )}
                                                    </span>
                                                )}
                                            </div>

                                            <div className="mt-0.5 flex items-center justify-between gap-2">
                                                <p
                                                    className={`truncate font-mono text-[11px] ${
                                                        unread > 0
                                                            ? "font-medium text-foreground"
                                                            : "text-muted-foreground"
                                                    }`}
                                                >
                                                    {lastPreview ? (
                                                        <>
                                                            <span className="font-semibold text-foreground/90">
                                                                {
                                                                    lastPreview.senderPrefix
                                                                }
                                                                :
                                                            </span>{" "}
                                                            {lastPreview.body}
                                                        </>
                                                    ) : (
                                                        `@${peer.username}`
                                                    )}
                                                </p>
                                                {unread > 0 && (
                                                    <span className="shrink-0 rounded-sm border border-gold/50 bg-gold/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-gold tabular-nums">
                                                        ({unread})
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </button>
                                );
                            })
                        )}
                    </div>
                </aside>

                {/* RIGHT PANE: Active Conversation */}
                <section
                    className={`min-h-0 flex-col bg-card ${
                        activeUsername ? "flex" : "hidden md:flex"
                    }`}
                >
                    {!activePeer ? (
                        <div className="m-auto flex max-w-sm flex-col items-center px-6 py-12 text-center">
                            <div className="flex size-14 items-center justify-center rounded-full border border-gold/40 bg-gold/10 text-gold">
                                <MessageSquareText className="size-6" />
                            </div>
                            <p className="mt-4 font-mono text-[10px] tracking-[0.22em] text-gold uppercase">
                                The Owlery Is Open
                            </p>
                            <h2 className="mt-1 font-display text-xl font-semibold text-foreground">
                                Select a Correspondent
                            </h2>
                            <p className="mt-1.5 font-serif text-sm text-muted-foreground">
                                Choose a thread from the ledger or search any
                                handle to send a real-time dispatch.
                            </p>
                        </div>
                    ) : (
                        <>
                            {/* Conversation Header */}
                            <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border bg-background/40 px-4 py-3">
                                <div className="flex min-w-0 items-center gap-3">
                                    <button
                                        type="button"
                                        onClick={() => setActiveUsername(null)}
                                        aria-label="Back to conversations"
                                        className="inline-flex size-8 shrink-0 items-center justify-center rounded-sm border border-border text-muted-foreground hover:border-gold/50 hover:text-gold md:hidden"
                                    >
                                        <ArrowLeft className="size-4" />
                                    </button>

                                    <Link
                                        href={
                                            activePeer.id
                                                ? `/profile/${activePeer.id}`
                                                : "#"
                                        }
                                        className="group/peer flex min-w-0 items-center gap-3"
                                    >
                                        <div className="relative size-9 shrink-0 overflow-hidden rounded-full border border-gold/70 bg-background p-0.5">
                                            {activePeer.imageUrl ? (
                                                <img
                                                    src={activePeer.imageUrl}
                                                    alt={
                                                        activePeer.name ??
                                                        activePeer.username
                                                    }
                                                    className="size-full rounded-full object-cover"
                                                />
                                            ) : (
                                                <div className="flex size-full items-center justify-center rounded-full font-serif text-xs font-semibold text-gold">
                                                    {getInitials(
                                                        activePeer.name ??
                                                        activePeer.username
                                                    )}
                                                </div>
                                            )}
                                        </div>

                                        <div className="min-w-0">
                                            <p className="truncate font-serif text-sm font-semibold text-foreground decoration-gold underline-offset-4 group-hover/peer:underline">
                                                {activePeer.name ??
                                                    activePeer.username}
                                            </p>
                                            <p className="truncate font-mono text-[11px] text-muted-foreground">
                                                @{activePeer.username}
                                            </p>
                                        </div>
                                    </Link>
                                </div>

                                <div className="flex shrink-0 items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            void loadHistory(
                                                activePeer.username,
                                                true
                                            )
                                        }
                                        disabled={historyLoading}
                                        title="Reload conversation history"
                                        className="inline-flex size-8 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-accent hover:text-gold disabled:opacity-50"
                                    >
                                        <RefreshCw
                                            className={`size-3.5 ${historyLoading ? "animate-spin text-gold" : ""}`}
                                        />
                                    </button>
                                    <span
                                        title={
                                            isConnected
                                                ? "Connected"
                                                : "Offline"
                                        }
                                        className="hidden items-center gap-1 font-mono text-[10px] tracking-wider text-muted-foreground uppercase sm:inline-flex"
                                    >
                                        {isConnected ? (
                                            <Wifi className="size-3.5 text-emerald-400" />
                                        ) : (
                                            <WifiOff className="size-3.5 text-destructive" />
                                        )}
                                    </span>
                                </div>
                            </header>

                            {/* Socket / History Error Banner */}
                            {(lastError || historyError) && (
                                <div className="flex shrink-0 items-center justify-between gap-2 border-b border-destructive/30 bg-destructive/10 px-4 py-2 font-mono text-[11px] text-destructive">
                                    <span className="flex items-center gap-1.5 truncate">
                                        <AlertCircle className="size-3.5 shrink-0" />
                                        {lastError ?? historyError}
                                    </span>
                                    {lastError && (
                                        <button
                                            type="button"
                                            onClick={reconnect}
                                            className="shrink-0 underline"
                                        >
                                            Reconnect
                                        </button>
                                    )}
                                </div>
                            )}

                            {/* Scrollable Message Stream */}
                            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6">
                                {historyLoading &&
                                activeMessages.length === 0 ? (
                                    <div className="flex h-full items-center justify-center gap-2 font-mono text-xs text-muted-foreground">
                                        <Loader2 className="size-4 animate-spin text-gold" />
                                        <span>Retrieving past owl post...</span>
                                    </div>
                                ) : activeMessages.length === 0 ? (
                                    <div className="flex h-full flex-col items-center justify-center text-center">
                                        <p className="font-mono text-[10px] tracking-[0.22em] text-gold uppercase">
                                            Fresh Parchment
                                        </p>
                                        <p className="mt-1 max-w-xs font-serif text-sm text-muted-foreground">
                                            No messages with @
                                            {activePeer.username} yet. Send the
                                            first dispatch below.
                                        </p>
                                    </div>
                                ) : (
                                    <div className="flex flex-col">
                                        {activeMessages.map((msg, idx) => {
                                            const mine =
                                                msg.senderUsername?.toLowerCase() ===
                                                myUsername?.toLowerCase();
                                            const prev =
                                                activeMessages[idx - 1];
                                            const next =
                                                activeMessages[idx + 1];

                                            const currentDay = messageDayKey(
                                                msg.timestamp
                                            );
                                            const showDay =
                                                !prev ||
                                                messageDayKey(
                                                    prev.timestamp
                                                ) !== currentDay;

                                            const isFirstInGroup =
                                                showDay ||
                                                prev?.senderUsername?.toLowerCase() !==
                                                msg.senderUsername?.toLowerCase();

                                            const isLastInGroup =
                                                !next ||
                                                messageDayKey(
                                                    next.timestamp
                                                ) !== currentDay ||
                                                next.senderUsername?.toLowerCase() !==
                                                msg.senderUsername?.toLowerCase();

                                            const houseVariant = mine
                                                ? myHouseVariant
                                                : peerHouseVariant;

                                            const avatarSrc = mine
                                                ? currentUser.imageUrl
                                                : activePeer.imageUrl;
                                            const avatarName = mine
                                                ? currentUser.name ??
                                                currentUser.username
                                                : activePeer.name ??
                                                activePeer.username;

                                            const key =
                                                msg.id ??
                                                msg.clientId ??
                                                `${msg.senderUsername}-${msg.timestamp}-${idx}`;

                                            return (
                                                <React.Fragment key={key}>
                                                    {showDay && (
                                                        <Marker className="flex flex-col items-center justify-center my-3 w-full">
                                                            <MarkerContent className="font-mono text-[9px] tracking-[0.22em] uppercase mx-auto">
                                                                {formatDayDivider(
                                                                    msg.timestamp
                                                                )}
                                                            </MarkerContent>
                                                            <div className="w-[80%] border-b-2"/>

                                                        </Marker>
                                                    )}

                                                    <Message
                                                        align={mine ? "end" : undefined}
                                                        className={
                                                            idx === 0 || showDay
                                                                ? ""
                                                                : isFirstInGroup
                                                                    ? "mt-5"
                                                                    : "mt-2.5"
                                                        }
                                                    >
                                                        <MessageAvatar
                                                            className={isLastInGroup ? "self-end -mb-1" : "invisible"}
                                                        >
                                                            <Avatar>
                                                                <AvatarImage
                                                                    src={avatarSrc ?? undefined}
                                                                    alt={`@${msg.senderUsername}`}
                                                                />
                                                                <AvatarFallback>
                                                                    {getInitials(avatarName)}
                                                                </AvatarFallback>
                                                            </Avatar>
                                                        </MessageAvatar>

                                                        <MessageContent className={mine ? "items-end" : undefined}>
                                                            {msg.messageType === "STICKER" ? (
                                                                <div
                                                                    className={`inline-flex w-fit items-center justify-center px-1 py-1 text-4xl leading-tight select-none ${
                                                                        mine ? "ml-auto self-end justify-self-end" : ""
                                                                    }`}
                                                                >
                                                                    {msg.content}
                                                                </div>
                                                            ) : msg.messageType === "GIF" ? (
                                                                <Bubble
                                                                    variant={houseVariant}
                                                                    className="overflow-hidden p-1"
                                                                >
                                                                    <BubbleContent>
                                                                        <img
                                                                            src={msg.content}
                                                                            alt="Shared GIF"
                                                                            loading="lazy"
                                                                            className="max-h-60 rounded-xs object-contain"
                                                                        />
                                                                    </BubbleContent>
                                                                </Bubble>
                                                            ) : (
                                                                <Bubble variant={houseVariant}>
                                                                    <BubbleContent className="whitespace-pre-wrap wrap-break-word">
                                                                        {msg.content}
                                                                    </BubbleContent>
                                                                </Bubble>
                                                            )}

                                                            <MessageFooter
                                                                className={
                                                                    isLastInGroup
                                                                        ? "flex items-center gap-1.5 tabular-nums"
                                                                        : "hidden"
                                                                }
                                                            >
                                                                <span>{formatMessageTime(msg.timestamp)}</span>
                                                                {mine && (
                                                                    <>
                                                                        <span>·</span>
                                                                        <span>
                        {msg.id ? "Delivered" : "Sending..."}
                    </span>
                                                                    </>
                                                                )}
                                                            </MessageFooter>
                                                        </MessageContent>
                                                    </Message>
                                                </React.Fragment>
                                            );
                                        })}
                                        <div ref={messagesEndRef} />
                                    </div>
                                )}
                            </div>

                            {/* Quick Sticker Bar (optional toggle) */}
                            {stickerTrayOpen && (
                                <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-t border-border bg-background/60 px-4 py-2">
                                    <span className="mr-1 font-mono text-[9px] tracking-widest text-muted-foreground uppercase">
                                        Wax Seals
                                    </span>
                                    {QUICK_STICKERS.map((sticker) => (
                                        <button
                                            key={sticker}
                                            type="button"
                                            disabled={!isConnected}
                                            onClick={() => {
                                                dispatchMessage(
                                                    sticker,
                                                    "STICKER"
                                                );
                                                setStickerTrayOpen(false);
                                            }}
                                            className="inline-flex size-8 items-center justify-center rounded-sm border border-transparent text-lg transition-colors hover:border-gold/40 hover:bg-gold/10 disabled:opacity-40"
                                        >
                                            {sticker}
                                        </button>
                                    ))}
                                </div>
                            )}

                            {/* Message Composer */}
                            <form
                                onSubmit={handleSubmit}
                                className="shrink-0 border-t border-border bg-background/50 p-3 sm:p-4"
                            >
                                <div className="flex items-end gap-2">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setStickerTrayOpen((prev) => !prev)
                                        }
                                        aria-label="Toggle quick stickers"
                                        title="Quick stickers"
                                        className={`inline-flex size-10 shrink-0 items-center justify-center rounded-sm border transition-colors ${
                                            stickerTrayOpen
                                                ? "border-gold bg-gold/15 text-gold"
                                                : "border-border bg-card text-muted-foreground hover:border-gold/50 hover:text-gold"
                                        }`}
                                    >
                                        <Sparkles className="size-4" />
                                    </button>

                                    <textarea
                                        ref={composerInputRef}
                                        rows={1}
                                        value={draft}
                                        disabled={!isConnected}
                                        onChange={(e) =>
                                            setDraft(e.target.value)
                                        }
                                        onKeyDown={(e) => {
                                            if (
                                                e.key === "Enter" &&
                                                !e.shiftKey
                                            ) {
                                                e.preventDefault();
                                                handleSubmit();
                                            }
                                        }}
                                        placeholder={
                                            isConnected
                                                ? `Write to @${activePeer.username}...`
                                                : "Connecting to Owl Post..."
                                        }
                                        className="max-h-28 min-h-10 flex-1 resize-none rounded-sm border border-border bg-card px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-gold focus:outline-none disabled:opacity-60"
                                    />

                                    <Button
                                        type="submit"
                                        disabled={!isConnected || !draft.trim()}
                                        className="h-10 shrink-0 gap-1.5 rounded-sm px-4 font-mono text-xs font-semibold tracking-wider uppercase"
                                    >
                                        <Send className="size-3.5" />
                                        <span className="hidden sm:inline">
                                            Send
                                        </span>
                                    </Button>
                                </div>

                                <p className="mt-1.5 font-mono text-[10px] text-muted-foreground">
                                    Enter to send · Shift + Enter for new line
                                </p>
                            </form>
                        </>
                    )}
                </section>
            </div>
        </div>
    );
}

export default function MessagesPage() {
    return (
        <Suspense
            fallback={
                <div className="flex h-[70vh] items-center justify-center">
                    <Loader2 className="size-6 animate-spin text-gold" />
                </div>
            }
        >
            <OwlPostContent />
        </Suspense>
    );
}