package net.ibmer.dailyprophet.chat.models;

import com.fasterxml.jackson.annotation.JsonValue;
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

    @JsonValue
    public String getName() {
        return name;
    }
}
