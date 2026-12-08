"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
    Newspaper,
    Compass,
    Feather,
    MessageSquareText,
    Bookmark,
    User2,
    Settings,
    LogOut,
    Sparkles,
    ChevronsUpDown,
} from "lucide-react";

import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarGroupContent,
    SidebarGroupLabel,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuBadge,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarRail,
    useSidebar,
} from "@/components/ui/sidebar";

import { useOwlPost } from "@/providers/OwlPostContext";

const primaryNav = [
    { title: "Front Page", url: "/dashboard", icon: Newspaper },
    { title: "Explore", url: "/explore", icon: Compass },
    { title: "New Dispatch", url: "/create", icon: Feather },
    { title: "Owl Post", url: "/messages", icon: MessageSquareText, badge: "" },
    { title: "Clippings", url: "/saved", icon: Bookmark },
];

const accountNav = [
    { title: "Wizarding Profile", url: "/profile", icon: User2 },
    { title: "Settings", url: "/settings", icon: Settings },
];

function getNavItemClass(isActive: boolean) {
    return isActive
        ? "bg-gold/15 font-medium text-gold ring-1 ring-inset ring-gold/30 transition-colors hover:bg-gold/20 hover:text-gold data-active:bg-gold/15 data-active:text-gold data-[active=true]:bg-gold/15 data-[active=true]:text-gold [&>svg]:text-gold"
        : "text-sidebar-foreground/80 transition-colors hover:bg-gold/10 hover:text-gold [&>svg]:transition-colors hover:[&>svg]:text-gold";
}

interface AppSidebarProps {
    user?: {
        name?: string;
        username?: string;
        imageUrl?: string;
    } | null;
    onLogout?: () => void;
}

interface MenuPosition {
    left: number;
    bottom: number;
    width: number;
}

export function AppSidebar({ user, onLogout }: AppSidebarProps) {
    const pathname = usePathname();
    const { isMobile, state } = useSidebar();
    const isCollapsed = state === "collapsed";

    const { totalUnread } = useOwlPost();

    const [menuOpen, setMenuOpen] = useState(false);
    const [menuPos, setMenuPos] = useState<MenuPosition | null>(null);

    const triggerRef = useRef<HTMLButtonElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);

    const isAccountRouteActive =
        pathname === "/profile" ||
        pathname === "/settings" ||
        pathname.startsWith("/settings/");

    const updateMenuPosition = useCallback(() => {
        const el = triggerRef.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();

        if (isCollapsed) {
            setMenuPos({
                left: rect.right + 10,
                bottom: window.innerHeight - rect.bottom,
                width: 224,
            });
        } else {
            setMenuPos({
                left: rect.left,
                bottom: window.innerHeight - rect.top + 8,
                width: Math.max(rect.width, 224),
            });
        }
    }, [isCollapsed]);

    // Close menu whenever route changes
    useEffect(() => {
        setMenuOpen(false);
    }, [pathname]);

    // Position popup & handle outside clicks / Escape / resize
    useEffect(() => {
        if (!menuOpen) return;

        updateMenuPosition();

        const handleClickOutside = (e: MouseEvent) => {
            const target = e.target as Node;
            if (
                menuRef.current?.contains(target) ||
                triggerRef.current?.contains(target)
            ) {
                return;
            }
            setMenuOpen(false);
        };

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                setMenuOpen(false);
                triggerRef.current?.focus();
            }
        };

        document.addEventListener("mousedown", handleClickOutside);
        document.addEventListener("keydown", handleKeyDown);
        window.addEventListener("resize", updateMenuPosition);

        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
            document.removeEventListener("keydown", handleKeyDown);
            window.removeEventListener("resize", updateMenuPosition);
        };
    }, [menuOpen, updateMenuPosition]);

    const handleLogout = () => {
        setMenuOpen(false);
        localStorage.removeItem("access_token");
        localStorage.removeItem("refresh_token");
        onLogout?.();
        window.location.replace("/login");
    };

    // Keep mobile completely free for the bottom dock
    if (isMobile) return null;

    return (
        <>
            <Sidebar
                collapsible="icon"
                variant="sidebar"
                className="hidden border-r border-sidebar-border md:flex"
            >
                {/* Brand Masthead */}
                <SidebarHeader className="border-b border-sidebar-border py-3">
                    <SidebarMenu>
                        <SidebarMenuItem>
                            <SidebarMenuButton
                                size="lg"
                                render={<Link href="/dashboard" />}
                                className="transition-colors hover:bg-gold/10"
                            >
                                <div className="flex aspect-square size-8 shrink-0 items-center justify-center rounded-sm border border-gold/60 bg-sidebar-accent p-1">
                                    <Image
                                        src="/logo.svg"
                                        alt="The Daily Prophet"
                                        width={22}
                                        height={22}
                                        className="size-full object-contain"
                                    />
                                </div>
                                <div className="grid flex-1 text-left leading-tight">
                                    <span className="truncate font-display text-sm font-bold tracking-wider text-sidebar-foreground uppercase">
                                        Daily Prophet
                                    </span>
                                    <span className="truncate font-mono text-[10px] tracking-widest text-muted-foreground uppercase">
                                        Wizarding Dispatch
                                    </span>
                                </div>
                            </SidebarMenuButton>
                        </SidebarMenuItem>
                    </SidebarMenu>
                </SidebarHeader>

                {/* Scrollable Navigation */}
                <SidebarContent className="py-2">
                    <SidebarGroup>
                        <SidebarGroupLabel className="font-mono text-[10px] tracking-widest text-muted-foreground uppercase">
                            Editions
                        </SidebarGroupLabel>
                        <SidebarGroupContent>
                            <SidebarMenu>
                                {primaryNav.map((item) => {
                                    const isActive =
                                        pathname === item.url ||
                                        pathname.startsWith(`${item.url}/`);

                                    const badgeValue =
                                        item.url === "/messages" && totalUnread > 0
                                            ? totalUnread > 99
                                                ? "99+"
                                                : String(totalUnread)
                                            : item.badge;


                                    return (
                                        <SidebarMenuItem key={item.title}>
                                            <SidebarMenuButton
                                                render={<Link href={item.url} />}
                                                isActive={isActive}
                                                tooltip={item.title}
                                                className={getNavItemClass(isActive)}
                                            >
                                                <item.icon className="size-4" />
                                                <span>{item.title}</span>
                                            </SidebarMenuButton>
                                            {item.badge && (
                                                <SidebarMenuBadge className="bg-gold/15 font-mono text-[10px] text-gold">
                                                    {item.badge}
                                                </SidebarMenuBadge>
                                            )}
                                            {badgeValue && (
                                                <SidebarMenuBadge className="bg-gold/15 font-mono text-[10px] text-gold tabular-nums">
                                                    {badgeValue}
                                                </SidebarMenuBadge>
                                            )}
                                        </SidebarMenuItem>
                                    );
                                })}
                            </SidebarMenu>
                        </SidebarGroupContent>
                    </SidebarGroup>
                </SidebarContent>

                {/* Sticky User Footer with Account Popup Trigger */}
                <SidebarFooter className="border-t border-sidebar-border py-2.5">
                    <SidebarMenu>
                        <SidebarMenuItem>
                            <SidebarMenuButton
                                ref={triggerRef}
                                size="lg"
                                type="button"
                                onClick={() => setMenuOpen((prev) => !prev)}
                                aria-haspopup="menu"
                                aria-expanded={menuOpen}
                                tooltip={user?.name ?? "Correspondent"}
                                className={
                                    menuOpen || isAccountRouteActive
                                        ? "bg-gold/15 ring-1 ring-inset ring-gold/30 transition-colors hover:bg-gold/20"
                                        : "transition-colors hover:bg-gold/10"
                                }
                            >
                                <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-gold/70 bg-sidebar-accent font-serif text-xs font-semibold text-gold">
                                    {user?.imageUrl ? (
                                        <img
                                            src={user.imageUrl}
                                            alt={user.name ?? "Correspondent"}
                                            className="size-full object-cover"
                                        />
                                    ) : (
                                        <Sparkles className="size-3.5" />
                                    )}
                                </div>
                                <div className="grid flex-1 text-left leading-tight">
                                    <span className="truncate font-serif text-sm font-semibold text-sidebar-foreground">
                                        {user?.name ?? "Correspondent"}
                                    </span>
                                    <span className="truncate font-mono text-[11px] text-muted-foreground">
                                        @{user?.username ?? "wizard"}
                                    </span>
                                </div>
                                <ChevronsUpDown className="ml-auto size-4 shrink-0 text-muted-foreground group-data-[collapsible=icon]:hidden" />
                            </SidebarMenuButton>
                        </SidebarMenuItem>
                    </SidebarMenu>
                </SidebarFooter>

                <SidebarRail className="hover:after:bg-gold/50" />
            </Sidebar>

            {/* Portaled Correspondent Popup Menu */}
            {menuOpen &&
                menuPos &&
                typeof document !== "undefined" &&
                createPortal(
                    <div
                        ref={menuRef}
                        role="menu"
                        aria-label="Correspondent menu"
                        style={{
                            left: `${menuPos.left}px`,
                            bottom: `${menuPos.bottom}px`,
                            width: `${menuPos.width}px`,
                        }}
                        className="fixed z-50 overflow-hidden rounded-sm border border-border bg-popover text-popover-foreground shadow-xl"
                    >
                        {/* Double Broadsheet Top Rule */}
                        <div className="border-t-[3px] border-foreground/80 pt-0.5">
                            <div className="border-t border-gold/60" />
                        </div>

                        {/* Correspondent Mini Header */}
                        <div className="border-b border-border bg-background/40 px-3 py-2.5">
                            <p className="font-mono text-[9px] tracking-[0.22em] text-gold uppercase">
                                Correspondent
                            </p>
                            <p className="mt-0.5 truncate font-serif text-sm font-semibold text-popover-foreground">
                                {user?.name ?? "Correspondent"}
                            </p>
                            <p className="truncate font-mono text-[11px] text-muted-foreground">
                                @{user?.username ?? "wizard"}
                            </p>
                        </div>

                        {/* Profile & Settings Links */}
                        <div className="space-y-0.5 p-1.5">
                            {accountNav.map((item) => {
                                const isActive =
                                    item.url === "/profile"
                                        ? pathname === "/profile"
                                        : pathname === item.url ||
                                          pathname.startsWith(`${item.url}/`);
                                return (
                                    <Link
                                        key={item.title}
                                        href={item.url}
                                        role="menuitem"
                                        onClick={() => setMenuOpen(false)}
                                        className={`flex items-center gap-2.5 rounded-xs px-2.5 py-2 text-xs transition-colors ${
                                            isActive
                                                ? "bg-gold/15 font-medium text-gold ring-1 ring-inset ring-gold/30"
                                                : "text-popover-foreground/85 hover:bg-gold/10 hover:text-gold"
                                        }`}
                                    >
                                        <item.icon className="size-4 shrink-0" />
                                        <span>{item.title}</span>
                                    </Link>
                                );
                            })}
                        </div>

                        {/* Logout */}
                        <div className="border-t border-border p-1.5">
                            <button
                                type="button"
                                role="menuitem"
                                onClick={handleLogout}
                                className="flex w-full items-center gap-2.5 rounded-xs px-2.5 py-2 text-left text-xs text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                            >
                                <LogOut className="size-4 shrink-0" />
                                <span>Sign out</span>
                            </button>
                        </div>
                    </div>,
                    document.body
                )}
        </>
    );
}