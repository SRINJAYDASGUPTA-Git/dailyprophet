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
    ChatPeer,
    DirectMessage,
    MessageType,
    SocketStatus,
} from "@/types/chat";

interface ConversationSummary {
    id?: string;
    conversationKey?: string;
    participants?: string[];
    lastMessageContent?: string;
    lastMessageSender?: string;
    lastMessageType?: MessageType | string;
    lastMessageAt?: string;
}

interface TopNotification {
    peerUsername: string;
    displayName: string;
    imageUrl?: string;
    preview: string;
    unreadCount: number;
}

type IncomingListener = (msg: DirectMessage) => void;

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
    syncLastMessage: (peerUsername: string, msg: DirectMessage) => void;
    subscribeIncoming: (listener: IncomingListener) => () => void;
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

function formatSnippet(msg: DirectMessage): string {
    if (msg.messageType === "GIF") return "Sent a GIF";
    return msg.content?.trim() || "";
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

    const activePeerKeyRef = useRef<string | null>(null);
    const peersByKeyRef = useRef<Record<string, ChatPeer>>({});
    const unreadByPeerRef = useRef<Record<string, number>>({});
    const listenersRef = useRef<Set<IncomingListener>>(new Set());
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
            const merged: ChatPeer = existing ? { ...existing, ...peer } : peer;

            if (
                existing &&
                existing.id === merged.id &&
                existing.username === merged.username &&
                existing.name === merged.name &&
                existing.imageUrl === merged.imageUrl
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
        }, 5500);
    }, []);

    const dismissBanner = useCallback(() => {
        if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
        setBanner(null);
    }, []);

    // Load conversation summaries from MongoDB on login/mount
    const refreshConversations = useCallback(async () => {
        if (!myUsername) return;
        try {
            const res = await axiosInstance.get(
                `/messages/conversations/${encodeURIComponent(myUsername)}`
            );
            const list: ConversationSummary[] = res.data?.data ?? res.data ?? [];
            if (!Array.isArray(list)) return;

            const myLower = myUsername.toLowerCase();
            const map: Record<string, DirectMessage> = {};
            const peerUsernames: string[] = [];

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

                const previewMsg: DirectMessage = {
                    id: conv.id ? `conv-${conv.id}` : undefined,
                    conversationId: conv.id,
                    senderUsername: sender,
                    recipientUsername: recipient,
                    content: conv.lastMessageContent ?? "",
                    messageType: (conv.lastMessageType as MessageType) ?? "TEXT",
                    timestamp: conv.lastMessageAt,
                };

                const key = peerUsername.toLowerCase();
                map[key] = previewMsg;
                peerUsernames.push(peerUsername);
            }

            setLastMessageByPeer((prev) => ({ ...prev, ...map }));

            await Promise.allSettled(
                peerUsernames.map((uname) => hydratePeerByUsername(uname))
            );
        } catch {
            // Non-fatal if user has no chats yet
        }
    }, [myUsername, hydratePeerByUsername]);

    useEffect(() => {
        void refreshConversations();
    }, [refreshConversations]);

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

            if (!isMine && activePeerKeyRef.current !== peerKey) {
                const nextUnread = (unreadByPeerRef.current[peerKey] ?? 0) + 1;
                setUnreadByPeer((prev) => ({ ...prev, [peerKey]: nextUnread }));

                const cachedPeer = peersByKeyRef.current[peerKey];
                const preview = formatSnippet(msg);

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
        reconnect,
    } = useOwlPostSocket({
        accessToken,
        currentUsername: myUsername,
        onMessageReceived: handleIncomingMessage,
    });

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

    const setActivePeerUsername = useCallback(
        (username: string | null) => {
            activePeerKeyRef.current = username ? username.toLowerCase() : null;
            if (username) {
                markPeerRead(username);
            }
        },
        [markPeerRead]
    );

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
            syncLastMessage,
            subscribeIncoming,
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
            syncLastMessage,
            subscribeIncoming,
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