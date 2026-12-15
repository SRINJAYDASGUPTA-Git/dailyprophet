package net.ibmer.dailyprophet.chat.models;

import lombok.Getter;

@Getter
public enum MessageStatus {
    SENDING ("Sending"),
    SENT ("Sent"),
    DELIVERED ("Delivered"),
    SEEN ("Seen")
    ;

    private final String name;

    MessageStatus(String name) { this.name = name; }
}
