"use client";

import React, {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import { useRouter } from "next/navigation";
import { MessageSquareText, X } from "lucide-react";

import axiosInstance from "@/utils/axiosInstance";
import { useUser } from "@/providers/UserContext";
import { useOwlPostSocket } from "@/hooks/use-owl-post-socket";
import type { UserLeanResponse } from "@/types";
import type {
    ChatNotification,
    ChatPeer,
    DirectMessage,
    MessageStatus,
    MessageStatusEvent,
    MessageType,
    SocketStatus,
} from "@/types/chat";

interface ConversationSummary {
    id?: string;
    conversationKey?: string;
    participants?: string[];
    lastMessageId?: string;
    lastMessageContent?: string;
    lastMessageSender?: string;
    lastMessageType?: MessageType | string;
    lastMessageStatus?: MessageStatus;
    lastMessageAt?: string;
}

interface TopNotification {
    peerUsername: string;
    displayName: string;
    imageUrl?: string;
    preview: string;
    unreadCount: number;
    otherThreadsCount?: number;
}

type IncomingListener = (msg: DirectMessage) => void;
type StatusListener = (event: MessageStatusEvent) => void;

interface OwlPostContextValue {
    status: SocketStatus;
    isConnected: boolean;
    lastError: string | null;
    reconnect: () => void;
    sendMessage: (payload: {
        recipientUsername: string;
        content: string;
        messageType?: MessageType;
    }) => DirectMessage | null;
    lastMessageByPeer: Record<string, DirectMessage>;
    unreadByPeer: Record<string, number>;
    totalUnread: number;
    peersByKey: Record<string, ChatPeer>;
    registerPeer: (peer: ChatPeer) => void;
    setActivePeerUsername: (username: string | null) => void;
    markPeerRead: (username: string) => void;
    markConversationSeen: (peerUsername: string) => void;
    syncLastMessage: (peerUsername: string, msg: DirectMessage) => void;
    subscribeIncoming: (listener: IncomingListener) => () => void;
    subscribeStatus: (listener: StatusListener) => () => void;
    refreshConversations: () => Promise<void>;
}

const OwlPostContext = createContext<OwlPostContextValue | null>(null);

function getFirstName(name?: string, fallback?: string): string {
    const trimmed = name?.trim();
    if (trimmed) return trimmed.split(/\s+/)[0];
    return fallback ?? "Correspondent";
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

function formatSnippet(messageType?: string, content?: string): string {
    if (messageType === "GIF") return "Sent a GIF";
    if (messageType === "IMAGE") return "Sent an image";
    return content?.trim() || "";
}

export function OwlPostProvider({ children }: { children: React.ReactNode }) {
    const router = useRouter();
    const userCtx = useUser() as ReturnType<typeof useUser> & {
        accessToken?: string | null;
        token?: string | null;
    };
    const { user: currentUser } = userCtx;

    const accessToken =
        userCtx.accessToken ??
        userCtx.token ??
        (typeof window !== "undefined"
            ? localStorage.getItem("access_token")
            : null);

    const myUsername = currentUser?.username;

    const [lastMessageByPeer, setLastMessageByPeer] = useState<
        Record<string, DirectMessage>
    >({});
    const [unreadByPeer, setUnreadByPeer] = useState<Record<string, number>>({});
    const [peersByKey, setPeersByKey] = useState<Record<string, ChatPeer>>({});
    const [banner, setBanner] = useState<TopNotification | null>(null);

    const activePeerRawRef = useRef<string | null>(null);
    const activePeerKeyRef = useRef<string | null>(null);
    const peersByKeyRef = useRef<Record<string, ChatPeer>>({});
    const unreadByPeerRef = useRef<Record<string, number>>({});
    const listenersRef = useRef<Set<IncomingListener>>(new Set());
    const statusListenersRef = useRef<Set<StatusListener>>(new Set());
    const bannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        peersByKeyRef.current = peersByKey;
    }, [peersByKey]);

    useEffect(() => {
        unreadByPeerRef.current = unreadByPeer;
    }, [unreadByPeer]);

    const registerPeer = useCallback((peer: ChatPeer) => {
        const key = peer.username.toLowerCase();
        setPeersByKey((prev) => {
            const existing = prev[key];
            const merged: ChatPeer = existing
                ? { ...existing, ...peer, house: peer.house ?? existing.house }
                : peer;

            if (
                existing &&
                existing.id === merged.id &&
                existing.username === merged.username &&
                existing.name === merged.name &&
                existing.imageUrl === merged.imageUrl &&
                existing.house === merged.house
            ) {
                return prev;
            }

            return {
                ...prev,
                [key]: merged,
            };
        });
    }, []);

    const hydratePeerByUsername = useCallback(
        async (username: string): Promise<ChatPeer | null> => {
            const key = username.toLowerCase();
            if (peersByKeyRef.current[key]?.id) {
                return peersByKeyRef.current[key];
            }

            try {
                const res = await axiosInstance.get("/users/search", {
                    params: { q: username, limit: 5 },
                });
                const list: UserLeanResponse[] = res.data?.data ?? res.data ?? [];
                const match = list.find(
                    (u) => u.username?.toLowerCase() === key
                );
                if (match?.username) {
                    const peer: ChatPeer = { ...match, username: match.username };
                    registerPeer(peer);
                    return peer;
                }
            } catch {
                // Fallback to raw username
            }
            return null;
        },
        [registerPeer]
    );

    const showTopBanner = useCallback((next: TopNotification) => {
        setBanner(next);
        if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
        bannerTimerRef.current = setTimeout(() => {
            setBanner(null);
        }, 6500);
    }, []);

    const dismissBanner = useCallback(() => {
        if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
        setBanner(null);
    }, []);

    // Load conversation summaries + persisted offline unread notifications on mount/login
    const refreshConversations = useCallback(async () => {
        if (!myUsername) return;

        const [convResult, notifResult] = await Promise.allSettled([
            axiosInstance.get(
                `/messages/conversations/${encodeURIComponent(myUsername)}`
            ),
            // [NOTIF API #1] Fetch persisted unread notifications (sorted newest first)
            axiosInstance.get(
                `/notifications/unread/${encodeURIComponent(myUsername)}`
            ),
        ]);

        const myLower = myUsername.toLowerCase();
        const map: Record<string, DirectMessage> = {};
        const peerUsernames = new Set<string>();

        if (convResult.status === "fulfilled") {
            const list: ConversationSummary[] =
                convResult.value.data?.data ?? convResult.value.data ?? [];

            if (Array.isArray(list)) {
                for (const conv of list) {
                    const participants = conv.participants ?? [];
                    const peerUsername = participants.find(
                        (p) => p && p.toLowerCase() !== myLower
                    );
                    if (!peerUsername) continue;

                    const sender = conv.lastMessageSender ?? peerUsername;
                    const recipient =
                        sender.toLowerCase() === myLower
                            ? peerUsername
                            : myUsername;

                    map[peerUsername.toLowerCase()] = {
                        id:
                            conv.lastMessageId ??
                            (conv.id ? `conv-${conv.id}` : undefined),
                        conversationId: conv.id,
                        senderUsername: sender,
                        recipientUsername: recipient,
                        content: conv.lastMessageContent ?? "",
                        messageType:
                            (conv.lastMessageType as MessageType) ?? "TEXT",
                        status: conv.lastMessageStatus ?? "SENT",
                        timestamp: conv.lastMessageAt,
                    };
                    peerUsernames.add(peerUsername);
                }
            }
        }

        let pendingOfflinePopups: ChatNotification[] = [];

        if (notifResult.status === "fulfilled") {
            const notifications: ChatNotification[] =
                notifResult.value.data?.data ?? notifResult.value.data ?? [];

            if (Array.isArray(notifications) && notifications.length > 0) {
                const nextUnread: Record<string, number> = {};

                for (const n of notifications) {
                    if (!n.senderUsername) continue;
                    const key = n.senderUsername.toLowerCase();
                    if (activePeerKeyRef.current === key) continue;

                    nextUnread[key] = Math.max(1, n.unreadCount ?? 1);
                    peerUsernames.add(n.senderUsername);

                    if (!map[key]) {
                        map[key] = {
                            id: n.lastMessageId,
                            conversationId: n.conversationId,
                            senderUsername: n.senderUsername,
                            recipientUsername: myUsername,
                            content: n.content ?? "",
                            messageType: n.messageType ?? "TEXT",
                            status: "DELIVERED",
                            timestamp: n.timestamp,
                        };
                    }
                }

                setUnreadByPeer((prev) => ({ ...prev, ...nextUnread }));

                pendingOfflinePopups = notifications.filter(
                    (n) =>
                        !n.notified &&
                        n.senderUsername &&
                        n.senderUsername.toLowerCase() !==
                        activePeerKeyRef.current
                );
            }
        }

        if (Object.keys(map).length > 0) {
            setLastMessageByPeer((prev) => ({ ...prev, ...map }));
        }

        const hydratedEntries = await Promise.all(
            Array.from(peerUsernames).map(async (uname) => {
                const resolved = await hydratePeerByUsername(uname);
                return [uname.toLowerCase(), resolved] as const;
            })
        );
        const resolvedByKey = new Map(hydratedEntries);

        if (pendingOfflinePopups.length > 0) {
            const newest = pendingOfflinePopups[0];
            const key = newest.senderUsername.toLowerCase();
            const peer = resolvedByKey.get(key) ?? peersByKeyRef.current[key];

            showTopBanner({
                peerUsername: newest.senderUsername,
                displayName: getFirstName(peer?.name, newest.senderUsername),
                imageUrl: peer?.imageUrl,
                preview: formatSnippet(newest.messageType, newest.content),
                unreadCount: Math.max(1, newest.unreadCount ?? 1),
                otherThreadsCount: pendingOfflinePopups.length - 1,
            });

            // [NOTIF API #2] Mark offline popups as shown so reloads don't re-pop them
            void axiosInstance
                .patch(
                    `/notifications/${encodeURIComponent(myUsername)}/notified`
                )
                .catch(() => {});
        }
    }, [myUsername, hydratePeerByUsername, showTopBanner]);

    useEffect(() => {
        void refreshConversations();
    }, [refreshConversations]);

    const handleStatusEvent = useCallback((event: MessageStatusEvent) => {
        statusListenersRef.current.forEach((fn) => fn(event));

        const peerKey = event.recipientUsername?.toLowerCase();
        if (!peerKey) return;

        setLastMessageByPeer((prev) => {
            const last = prev[peerKey];
            if (!last) return prev;
            if (
                !event.messageId ||
                last.id === event.messageId ||
                (event.clientId && last.clientId === event.clientId)
            ) {
                return {
                    ...prev,
                    [peerKey]: { ...last, status: event.status },
                };
            }
            return prev;
        });
    }, []);

    const ackDeliveredRef = useRef<
        (payload: {
            messageId?: string;
            clientId?: string;
            senderUsername: string;
        }) => void
    >(() => {});
    const ackSeenRef = useRef<(senderUsername: string) => void>(() => {});

    const handleIncomingMessage = useCallback(
        (msg: DirectMessage) => {
            if (!myUsername) return;

            const myLower = myUsername.toLowerCase();
            const isMine = msg.senderUsername?.toLowerCase() === myLower;
            const peerUsername = isMine
                ? msg.recipientUsername
                : msg.senderUsername;
            if (!peerUsername) return;

            const peerKey = peerUsername.toLowerCase();

            setLastMessageByPeer((prev) => ({ ...prev, [peerKey]: msg }));
            listenersRef.current.forEach((fn) => fn(msg));

            if (!isMine) {
                const isViewingNow =
                    activePeerKeyRef.current === peerKey &&
                    typeof document !== "undefined" &&
                    document.visibilityState === "visible";

                if (isViewingNow) {
                    markConversationSeen(peerUsername, { force: true });
                    return;
                }

                if (msg.id) {
                    ackDeliveredRef.current({
                        messageId: msg.id,
                        clientId: msg.clientId,
                        senderUsername: peerUsername,
                    });
                }

                const nextUnread = (unreadByPeerRef.current[peerKey] ?? 0) + 1;
                setUnreadByPeer((prev) => ({ ...prev, [peerKey]: nextUnread }));

                const cachedPeer = peersByKeyRef.current[peerKey];
                const preview = formatSnippet(msg.messageType, msg.content);

                showTopBanner({
                    peerUsername,
                    displayName: getFirstName(cachedPeer?.name, peerUsername),
                    imageUrl: cachedPeer?.imageUrl,
                    preview,
                    unreadCount: nextUnread,
                });

                if (!cachedPeer?.id) {
                    void hydratePeerByUsername(peerUsername).then((resolved) => {
                        if (!resolved) return;
                        setBanner((curr) =>
                            curr && curr.peerUsername.toLowerCase() === peerKey
                                ? {
                                    ...curr,
                                    displayName: getFirstName(
                                        resolved.name,
                                        peerUsername
                                    ),
                                    imageUrl: resolved.imageUrl,
                                }
                                : curr
                        );
                    });
                }
            }
        },
        [myUsername, showTopBanner, hydratePeerByUsername]
    );

    const {
        status,
        isConnected,
        lastError,
        sendMessage: rawSendMessage,
        ackDelivered,
        ackSeen,
        reconnect,
    } = useOwlPostSocket({
        accessToken,
        currentUsername: myUsername,
        onMessageReceived: handleIncomingMessage,
        onStatusReceived: handleStatusEvent,
    });

    useEffect(() => {
        ackDeliveredRef.current = ackDelivered;
        ackSeenRef.current = ackSeen;
    }, [ackDelivered, ackSeen]);

    const sendMessage = useCallback(
        (payload: {
            recipientUsername: string;
            content: string;
            messageType?: MessageType;
        }) => {
            const optimistic = rawSendMessage(payload);
            if (optimistic) {
                const key = payload.recipientUsername.toLowerCase();
                setLastMessageByPeer((prev) => ({ ...prev, [key]: optimistic }));
            }
            return optimistic;
        },
        [rawSendMessage]
    );

    const markPeerRead = useCallback((username: string) => {
        const key = username.toLowerCase();
        setUnreadByPeer((prev) => {
            if (!prev[key]) return prev;
            const next = { ...prev };
            delete next[key];
            return next;
        });
        setBanner((curr) =>
            curr && curr.peerUsername.toLowerCase() === key ? null : curr
        );
    }, []);

    const markConversationSeen = useCallback(
        (peerUsername: string, options?: { force?: boolean }) => {
            if (
                typeof document !== "undefined" &&
                document.visibilityState !== "visible"
            ) {
                return;
            }

            const key = peerUsername.toLowerCase();
            const hasUnread = (unreadByPeerRef.current[key] ?? 0) > 0;

            // Clicking an already-read thread should not emit seen or call the read PATCH API
            if (!hasUnread && !options?.force) {
                return;
            }

            ackSeenRef.current(peerUsername);
            markPeerRead(peerUsername);

            if (myUsername) {
                // [NOTIF API #3b] Clear persisted notification when opening with unread or receiving live while open
                void axiosInstance
                    .patch(
                        `/notifications/${encodeURIComponent(myUsername)}/read/${encodeURIComponent(peerUsername)}`
                    )
                    .catch(() => {});
            }
        },
        [markPeerRead, myUsername]
    );

    const setActivePeerUsername = useCallback(
        (username: string | null) => {
            activePeerRawRef.current = username;
            activePeerKeyRef.current = username ? username.toLowerCase() : null;
            if (username) {
                markConversationSeen(username);
            }
        },
        [markConversationSeen]
    );

    useEffect(() => {
        const onVisible = () => {
            if (
                document.visibilityState === "visible" &&
                activePeerRawRef.current
            ) {
                markConversationSeen(activePeerRawRef.current);
            }
        };
        document.addEventListener("visibilitychange", onVisible);
        window.addEventListener("focus", onVisible);
        return () => {
            document.removeEventListener("visibilitychange", onVisible);
            window.removeEventListener("focus", onVisible);
        };
    }, [markConversationSeen]);

    const syncLastMessage = useCallback(
        (peerUsername: string, msg: DirectMessage) => {
            const key = peerUsername.toLowerCase();
            setLastMessageByPeer((prev) => ({ ...prev, [key]: msg }));
        },
        []
    );

    const subscribeIncoming = useCallback((listener: IncomingListener) => {
        listenersRef.current.add(listener);
        return () => {
            listenersRef.current.delete(listener);
        };
    }, []);

    const subscribeStatus = useCallback((listener: StatusListener) => {
        statusListenersRef.current.add(listener);
        return () => {
            statusListenersRef.current.delete(listener);
        };
    }, []);

    const totalUnread = useMemo(
        () => Object.values(unreadByPeer).reduce((sum, n) => sum + n, 0),
        [unreadByPeer]
    );

    const value = useMemo<OwlPostContextValue>(
        () => ({
            status,
            isConnected,
            lastError,
            reconnect,
            sendMessage,
            lastMessageByPeer,
            unreadByPeer,
            totalUnread,
            peersByKey,
            registerPeer,
            setActivePeerUsername,
            markPeerRead,
            markConversationSeen,
            syncLastMessage,
            subscribeIncoming,
            subscribeStatus,
            refreshConversations,
        }),
        [
            status,
            isConnected,
            lastError,
            reconnect,
            sendMessage,
            lastMessageByPeer,
            unreadByPeer,
            totalUnread,
            peersByKey,
            registerPeer,
            setActivePeerUsername,
            markPeerRead,
            markConversationSeen,
            syncLastMessage,
            subscribeIncoming,
            subscribeStatus,
            refreshConversations,
        ]
    );

    return (
        <OwlPostContext.Provider value={value}>
            {children}

            {banner && (
                <div
                    role="status"
                    aria-live="polite"
                    className="fixed top-4 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 animate-in fade-in slide-in-from-top-3 duration-200"
                >
                    <div className="overflow-hidden rounded-sm border border-gold/60 bg-card/95 text-card-foreground shadow-2xl backdrop-blur-md">
                        <div className="border-t-2 border-gold" />

                        <div className="flex items-center gap-3 px-3.5 py-2.5">
                            <button
                                type="button"
                                onClick={() => {
                                    const target = banner.peerUsername;
                                    dismissBanner();
                                    router.push(
                                        `/messages?to=${encodeURIComponent(target)}`
                                    );
                                }}
                                className="flex min-w-0 flex-1 items-center gap-3 text-left focus:outline-none"
                            >
                                <div className="relative size-9 shrink-0 overflow-hidden rounded-full border border-gold/70 bg-background p-0.5">
                                    {banner.imageUrl ? (
                                        <img
                                            src={banner.imageUrl}
                                            alt={banner.displayName}
                                            className="size-full rounded-full object-cover"
                                        />
                                    ) : (
                                        <div className="flex size-full items-center justify-center rounded-full font-serif text-xs font-semibold text-gold">
                                            {getInitials(banner.displayName)}
                                        </div>
                                    )}
                                </div>

                                <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5">
                                        <MessageSquareText className="size-3 text-gold" />
                                        <span className="font-mono text-[9px] tracking-[0.2em] text-gold uppercase">
                                            New Owl Post
                                        </span>
                                        {banner.otherThreadsCount &&
                                        banner.otherThreadsCount > 0 ? (
                                            <span className="font-mono text-[9px] text-muted-foreground">
                                                · +{banner.otherThreadsCount}{" "}
                                                more{" "}
                                                {banner.otherThreadsCount === 1
                                                    ? "chat"
                                                    : "chats"}
                                            </span>
                                        ) : null}
                                    </div>

                                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                                        <span className="font-serif font-semibold text-foreground">
                                            {banner.displayName}:
                                        </span>{" "}
                                        <span>{banner.preview}</span>
                                    </p>
                                </div>

                                <span className="shrink-0 rounded-sm border border-gold/50 bg-gold/15 px-1.5 py-0.5 font-mono text-[11px] font-bold text-gold tabular-nums">
                                    ({banner.unreadCount})
                                </span>
                            </button>

                            <button
                                type="button"
                                onClick={dismissBanner}
                                aria-label="Dismiss notification"
                                className="inline-flex size-7 shrink-0 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                            >
                                <X className="size-3.5" />
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </OwlPostContext.Provider>
    );
}

export function useOwlPost() {
    const ctx = useContext(OwlPostContext);
    if (!ctx) {
        throw new Error("useOwlPost must be used within an OwlPostProvider");
    }
    return ctx;
}
