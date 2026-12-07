"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Client, type IMessage } from "@stomp/stompjs";
import SockJS from "sockjs-client";

import type { DirectMessage, MessageType, SocketStatus } from "@/types/chat";

const DEFAULT_WS_URL =
    process.env.NEXT_PUBLIC_WS_URL ?? "http://localhost:8081/api/v1/ws-chat";

interface UseOwlPostSocketOptions {
    accessToken: string | null;
    currentUsername?: string;
    onMessageReceived: (msg: DirectMessage) => void;
    wsUrl?: string;
}

interface SendMessagePayload {
    recipientUsername: string;
    content: string;
    messageType?: MessageType;
}

export function useOwlPostSocket({
                                     accessToken,
                                     currentUsername,
                                     onMessageReceived,
                                     wsUrl = DEFAULT_WS_URL,
                                 }: UseOwlPostSocketOptions) {
    const [status, setStatus] = useState<SocketStatus>("disconnected");
    const [lastError, setLastError] = useState<string | null>(null);

    const clientRef = useRef<Client | null>(null);
    const onMessageRef = useRef(onMessageReceived);

    // Keep latest message callback without tearing down the socket
    useEffect(() => {
        onMessageRef.current = onMessageReceived;
    }, [onMessageReceived]);

    const connect = useCallback(() => {
        if (!accessToken || !currentUsername) {
            setStatus("disconnected");
            return;
        }

        // Tear down any stale client before creating a new one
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
                if (process.env.NODE_ENV === "development" && /ERROR/i.test(str)) {
                    console.warn("[OwlPost STOMP]", str);
                }
            },
            onConnect: () => {
                setStatus("connected");
                setLastError(null);

                client.subscribe("/user/queue/messages", (frame: IMessage) => {
                    try {
                        const incoming = JSON.parse(frame.body) as DirectMessage;
                        // E2EE HOOK (later): decrypt `incoming.content` here before dispatching
                        onMessageRef.current(incoming);
                    } catch (err) {
                        console.error("[OwlPost] Failed to parse incoming message:", err);
                    }
                });
            },
            onStompError: (frame) => {
                setStatus("error");
                setLastError(
                    frame.headers["message"] || "STOMP broker rejected the session."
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

            // Omit `timestamp` in the wire payload so Spring/Mongo uses server time
            // E2EE HOOK (later): encrypt `trimmed` here before publishing
            const wirePayload = {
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
                clientId:
                    typeof crypto !== "undefined" && crypto.randomUUID
                        ? crypto.randomUUID()
                        : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
                timestamp: new Date().toISOString(),
                pending: false,
            };
        },
        [currentUsername]
    );

    return {
        status,
        isConnected: status === "connected",
        lastError,
        sendMessage,
        reconnect: connect,
    };
}