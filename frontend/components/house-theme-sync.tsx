"use client";

import { useEffect } from "react";
import { useUser } from "@/providers/UserContext";
import { normalizeHouseSlug } from "@/lib/house-theme";

const STORAGE_KEY = "dp-house";

export function HouseThemeSync() {
    const { user, loading } = useUser();

    useEffect(() => {
        if (loading) return;

        const root = document.documentElement;
        const rawHouse =
            typeof user?.house === "string" ? user.house : user?.house?.name;
        const slug = normalizeHouseSlug(rawHouse);

        if (slug) {
            root.dataset.house = slug;
            localStorage.setItem(STORAGE_KEY, slug);
        } else if (!user) {
            // Logged out -> reset back to default antique gold
            delete root.dataset.house;
            localStorage.removeItem(STORAGE_KEY);
        }
    }, [user, loading]);

    return null;
}