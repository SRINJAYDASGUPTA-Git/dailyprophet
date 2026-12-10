"use client";

import React, {useEffect} from "react";
import {
    SidebarInset,
    SidebarProvider,
    SidebarTrigger,
} from "@/components/ui/sidebar";
import {AppSidebar} from "@/components/app-sidebar";
import {ThemeToggle} from "@/components/theme-toggle";
import {LegalFooter} from "@/components/legal-footer";
import {useUser} from "@/providers/UserContext";
import {useRouter} from "next/navigation";
import {getHouseTheme} from "@/lib/house-theme";
import {OwlPostProvider} from "@/providers/OwlPostContext";

export default function RootAppLayout({
                                          children,
                                      }: {
    children: React.ReactNode;
}) {
    const router = useRouter();
    const {user, loading} = useUser();

    const rawHouse =
        typeof user?.house === "string" ? user.house : user?.house?.name;
    const houseTheme = getHouseTheme(rawHouse);

    useEffect(() => {
        if (!loading && !user) {
            router.replace("/login");
        }
    }, [loading, user, router]);

    if (loading || !user) return null;

    return (
        <OwlPostProvider>
            <SidebarProvider
                style={
                    {
                        "--sidebar-width": "15.5rem",
                    } as React.CSSProperties
                }
            >
                <AppSidebar user={user}/>

                <SidebarInset className="relative isolate min-h-svh bg-background text-foreground">
                    {/* Full-viewport fixed House texture */}
                    {houseTheme && (
                        <div
                            aria-hidden="true"
                            className="pointer-events-none fixed inset-0 z-0"
                        >
                            <div
                                className="size-full bg-cover bg-center bg-no-repeat opacity-40 light:opacity-15"
                                style={{
                                    backgroundImage: houseTheme.heroBgUrl
                                        ? `url("${houseTheme.heroBgUrl}")`
                                        : houseTheme.fallbackGradient,
                                }}
                            />
                            {/* Gentle edge vignette so feed cards stay crisp against the stardust */}
                            <div
                                className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,transparent_25%,var(--background)_100%)] opacity-60"/>
                        </div>
                    )}

                    <header
                        className="sticky top-0 z-20 flex h-12 items-center justify-between border-b border-border bg-background/65 px-4 backdrop-blur-md">
                        <div className="flex items-center gap-3">
                            <SidebarTrigger className="hidden text-foreground hover:bg-accent md:inline-flex"/>
                            <div className="hidden h-4 w-px bg-border md:block"/>
                            <span className="font-mono text-[11px] tracking-widest text-muted-foreground uppercase">
                                Daily Prophet · Edition
                            </span>
                        </div>

                        <ThemeToggle/>
                    </header>

                    <main className="relative z-10 flex-1 px-4 pt-4 pb-8 md:px-6 md:py-6">
                        {children}
                    </main>
                    <LegalFooter className="bg-background/65 pb-20 md:pb-4"/>
                </SidebarInset>
            </SidebarProvider>
        </OwlPostProvider>
    );
}