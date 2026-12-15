import type { UserLeanResponse } from "@/types/index";

export type MessageType = "TEXT" | "GIF" | "STICKER" | "IMAGE";

export type MessageStatus = "Sending" | "Sent" | "Delivered" | "Seen";

export interface DirectMessage {
    id?: string;
    conversationId?: string;
    senderUsername: string;
    recipientUsername: string;
    messageType: MessageType;
    content: string;
    status?: MessageStatus;
    timestamp?: string;
    /** Client-only optimistic tracking (echoed over STOMP, not persisted in MongoDB) */
    clientId?: string;
    pending?: boolean;
    me?: boolean;
}

export interface MessageStatusEvent {
    messageId?: string;
    clientId?: string;
    conversationId?: string;
    senderUsername: string;
    recipientUsername: string;
    status: MessageStatus;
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

export interface ChatNotification {
    id: string;
    recipientUsername: string;
    senderUsername: string;
    conversationId?: string;
    lastMessageId?: string;
    messageType?: MessageType;
    content: string;
    unreadCount: number;
    read: boolean;
    notified: boolean;
    timestamp: string;
}

export interface ConversationDocument {
    id: string;
    conversationKey: string;
    participants: string[];
    lastMessageId?: string;
    lastMessageContent?: string;
    lastMessageSender?: string;
    lastMessageType?: MessageType;
    lastMessageStatus?: MessageStatus;
    lastMessageAt?: string;
}
