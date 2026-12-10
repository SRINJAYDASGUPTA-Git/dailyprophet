import { ProfileView } from "@/components/profile-view";
import {Metadata} from "next";
export const metadata: Metadata = {
    title: "Profile",
    description:
        "View your profile page",
};
export default function MyProfilePage() {
    return <ProfileView mode="me" />;
}