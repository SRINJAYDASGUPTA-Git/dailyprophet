import { ProfileView } from "@/components/profile-view";

export default async function UserProfilePage({
                                                  params,
                                              }: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    return <ProfileView mode="user" userId={id} />;
}