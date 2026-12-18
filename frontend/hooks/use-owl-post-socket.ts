"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Client, type IMessage } from "@stomp/stompjs";
import SockJS from "sockjs-client";

import type {
    DirectMessage,
    MessageStatusEvent,
    MessageType,
    SocketStatus,
} from "@/types/chat";

const DEFAULT_WS_URL =
    process.env.NEXT_PUBLIC_WS_URL ?? "http://localhost:8081/api/v1/ws-chat";

interface UseOwlPostSocketOptions {
    accessToken: string | null;
    currentUsername?: string;
    onMessageReceived: (msg: DirectMessage) => void;
    onStatusReceived?: (event: MessageStatusEvent) => void;
    wsUrl?: string;
}

interface SendMessagePayload {
    recipientUsername: string;
    content: string;
    messageType?: MessageType;
}

interface AckDeliveredPayload {
    messageId?: string;
    clientId?: string;
    senderUsername: string;
}

export function useOwlPostSocket({
                                     accessToken,
                                     currentUsername,
                                     onMessageReceived,
                                     onStatusReceived,
                                     wsUrl = DEFAULT_WS_URL,
                                 }: UseOwlPostSocketOptions) {
    const [status, setStatus] = useState<SocketStatus>("disconnected");
    const [lastError, setLastError] = useState<string | null>(null);

    const clientRef = useRef<Client | null>(null);
    const onMessageRef = useRef(onMessageReceived);
    const onStatusRef = useRef(onStatusReceived);

    useEffect(() => {
        onMessageRef.current = onMessageReceived;
    }, [onMessageReceived]);

    useEffect(() => {
        onStatusRef.current = onStatusReceived;
    }, [onStatusReceived]);

    const connect = useCallback(() => {
        if (!accessToken || !currentUsername) {
            setStatus("disconnected");
            return;
        }

        if (clientRef.current) {
            void clientRef.current.deactivate();
            clientRef.current = null;
        }

        setStatus("connecting");
        setLastError(null);

        const client = new Client({
            webSocketFactory: () => new SockJS(wsUrl),
            connectHeaders: {
                Authorization: `Bearer ${accessToken}`,
            },
            reconnectDelay: 4000,
            heartbeatIncoming: 10000,
            heartbeatOutgoing: 10000,
            debug: (str) => {
                if (
                    process.env.NODE_ENV === "development" &&
                    /ERROR/i.test(str)
                ) {
                    console.warn("[OwlPost STOMP]", str);
                }
            },
            onConnect: () => {
                setStatus("connected");
                setLastError(null);

                client.subscribe("/user/queue/messages", (frame: IMessage) => {
                    try {
                        const incoming = JSON.parse(frame.body) as DirectMessage;
                        onMessageRef.current(incoming);
                    } catch (err) {
                        console.error(
                            "[OwlPost] Failed to parse incoming message:",
                            err
                        );
                    }
                });

                client.subscribe("/user/queue/status", (frame: IMessage) => {
                    try {
                        const event = JSON.parse(
                            frame.body
                        ) as MessageStatusEvent;
                        onStatusRef.current?.(event);
                    } catch (err) {
                        console.error(
                            "[OwlPost] Failed to parse status event:",
                            err
                        );
                    }
                });

                // Upgrade any messages sent while offline to DELIVERED
                client.publish({
                    destination: "/app/chat.deliver-pending",
                    headers: { "content-type": "application/json" },
                    body: JSON.stringify({
                        recipientUsername: currentUsername,
                    }),
                });
            },
            onStompError: (frame) => {
                setStatus("error");
                setLastError(
                    frame.headers["message"] ||
                    "STOMP broker rejected the session."
                );
            },
            onWebSocketClose: () => {
                setStatus((prev) =>
                    prev === "disconnected" ? "disconnected" : "reconnecting"
                );
            },
            onWebSocketError: () => {
                setStatus("error");
                setLastError("Could not reach the Owl Post socket server.");
            },
        });

        clientRef.current = client;
        client.activate();
    }, [accessToken, currentUsername, wsUrl]);

    useEffect(() => {
        connect();
        return () => {
            const active = clientRef.current;
            clientRef.current = null;
            if (active) {
                void active.deactivate();
            }
            setStatus("disconnected");
        };
    }, [connect]);

    const sendMessage = useCallback(
        ({
             recipientUsername,
             content,
             messageType = "TEXT",
         }: SendMessagePayload): DirectMessage | null => {
            const client = clientRef.current;
            if (!client || !client.connected || !currentUsername) {
                return null;
            }

            const trimmed = content.trim();
            if (!trimmed) return null;

            const clientId =
                typeof crypto !== "undefined" && crypto.randomUUID
                    ? crypto.randomUUID()
                    : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

            const wirePayload = {
                clientId,
                senderUsername: currentUsername,
                recipientUsername,
                messageType,
                content: trimmed,
            };

            client.publish({
                destination: "/app/chat.send",
                headers: { "content-type": "application/json" },
                body: JSON.stringify(wirePayload),
            });

            return {
                ...wirePayload,
                status: "Sending",
                timestamp: new Date().toISOString(),
            };
        },
        [currentUsername]
    );

    const ackDelivered = useCallback(
        ({ messageId, clientId, senderUsername }: AckDeliveredPayload) => {
            const client = clientRef.current;
            if (!client?.connected || !currentUsername || !messageId) return;

            client.publish({
                destination: "/app/chat.delivered",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({
                    messageId,
                    clientId,
                    senderUsername,
                    recipientUsername: currentUsername,
                    status: "Delivered",
                }),
            });
        },
        [currentUsername]
    );

    const ackSeen = useCallback(
        (senderUsername: string) => {
            const client = clientRef.current;
            if (!client?.connected || !currentUsername || !senderUsername) {
                return;
            }

            client.publish({
                destination: "/app/chat.seen",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({
                    senderUsername,
                    recipientUsername: currentUsername,
                    status: "Seen",
                }),
            });
        },
        [currentUsername]
    );

    return {
        status,
        isConnected: status === "connected",
        lastError,
        sendMessage,
        ackDelivered,
        ackSeen,
        reconnect: connect,
    };
}
