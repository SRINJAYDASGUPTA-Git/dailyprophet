"use client"

import {Avatar, AvatarFallback, AvatarImage,} from "@/components/ui/avatar"
import {Bubble, BubbleContent,} from "@/components/ui/bubble"
import {Message, MessageAvatar, MessageContent, MessageFooter,} from "@/components/ui/message"
import {useUser} from "@/providers/UserContext";
import {useEffect, useState} from "react";
import axiosInstance from "@/utils/axiosInstance";
import {DirectMessage} from "@/types/chat";

const MessageTest = () => {
    const {user} = useUser();
    const [loadingConvo, setLoadingConvo] = useState(false);

    const [myTextsToRN, setMyTextsToRN] = useState<DirectMessage[]>([]);

    const [RNTextsToMe, setRNTextsToMe] = useState<DirectMessage[]>([]);

    useEffect(() => {
        const loadConvo = async () => {
            setLoadingConvo(true);
            const getMyTextsToRN = await axiosInstance.get(`/messages/${encodeURIComponent(user?.username!)}/${encodeURIComponent("the.night._.fury")}`)
            console.log(getMyTextsToRN.data);

            const getRNTextsToMe = await axiosInstance.get(`/messages/${encodeURIComponent("the.night._.fury")}/${encodeURIComponent(user?.username!)}`)
            console.log(getRNTextsToMe.data);

            setMyTextsToRN(getMyTextsToRN.data);
            setRNTextsToMe(getRNTextsToMe.data);

            setLoadingConvo(false);
        }

        loadConvo();

    }, [user]);

    const mergedMsgs = [...myTextsToRN, ...RNTextsToMe].sort(
        (a, b) => new Date(a.timestamp) - new Date(b.timestamp)
    );

    mergedMsgs.forEach((msg) => {
        msg.me = msg.senderUsername === user?.username
    })
    console.log(mergedMsgs)
    type HouseVariant = "gryffindor" | "slytherin" | "ravenclaw" | "hufflepuff" | "secondary";

    const USER_HOUSES: Record<string, HouseVariant> = {
        srinjay2004: "gryffindor",
        "the.night._.fury": "secondary",
    };
    return (
        <div className="flex w-full max-w-sm flex-col gap-6 py-12">
            {mergedMsgs.map((msg, i) => {
                const isMe = msg.senderUsername === "srinjay2004";
                const nextMsg = mergedMsgs[i + 1];
                const isLastInGroup = !nextMsg || nextMsg.senderUsername !== msg.senderUsername;
                const houseVariant = USER_HOUSES[msg.senderUsername] ?? "secondary";

                return (
                    <Message key={msg.id} align={isMe ? "end" : undefined}>
                        <MessageAvatar className={isLastInGroup ? "" : "invisible"}>
                            <Avatar>
                                <AvatarImage
                                    src={isMe ? "/avatars/10.png" : "/avatars/02.png"}
                                    alt={isMe ? "@me" : "@rabbit"}
                                />
                                <AvatarFallback>{isMe ? "ME" : "RN"}</AvatarFallback>
                            </Avatar>
                        </MessageAvatar>
                        <MessageContent>
                            <Bubble variant={houseVariant}>
                                <BubbleContent>{msg.content}</BubbleContent>
                            </Bubble>
                            <MessageFooter className={isLastInGroup && isMe? "block": "hidden"}>Delivered</MessageFooter>
                        </MessageContent>
                    </Message>
                );
            })}
        </div>
    );
}

export default MessageTest
