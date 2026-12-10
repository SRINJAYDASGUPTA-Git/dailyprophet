import { ProfileView } from "@/components/profile-view";
import {Metadata} from "next";
export const metadata: Metadata = {
    title: "Profile",
    description:
        "View a profile page",
};
export default async function UserProfilePage({
                                                  params,
                                              }: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    return <ProfileView mode="user" userId={id} />;
}