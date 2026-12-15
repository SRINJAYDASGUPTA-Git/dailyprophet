import type { UserLeanResponse } from "@/types";

export type MessageType = "TEXT" | "GIF" | "STICKER";

export interface DirectMessage {
    id?: string;
    senderUsername: string;
    recipientUsername: string;
    messageType: MessageType;
    content: string;
    timestamp?: string;
    /** Client-only optimistic tracking (not sent to backend) */
    clientId?: string;
    pending?: boolean;
    me?: boolean;
    conversationId?: string;
}

export type SocketStatus =
    | "disconnected"
    | "connecting"
    | "connected"
    | "reconnecting"
    | "error";

export interface ChatPeer extends UserLeanResponse {
    username: string;
}

export interface ConversationMeta {
    peer: ChatPeer;
    lastMessage?: DirectMessage;
    unreadCount: number;
}