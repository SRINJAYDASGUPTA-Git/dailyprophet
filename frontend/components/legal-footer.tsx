"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const HIDDEN_ROUTES = ["/messages"];

const LEGAL_LINKS = [
    { href: "/privacy", label: "Privacy Policy" },
    { href: "/terms", label: "Terms & Conditions" },
    { href: "/legal", label: "Legal & IP Notices" },
] as const;

interface LegalFooterProps {
    className?: string;
}

export function LegalFooter({ className }: LegalFooterProps) {
    const pathname = usePathname();

    if (HIDDEN_ROUTES.some((route) => pathname?.startsWith(route))) {
        return null;
    }

    return (
        <footer
            className={cn(
                "relative z-10 mt-auto w-full border-t border-border bg-background/85 py-4 text-muted-foreground backdrop-blur-sm",
                className
            )}
        >
            <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 sm:px-6">
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] tracking-[0.16em] uppercase">
                    <span>The Daily Prophet · Unofficial Fan Project</span>

                    <nav
                        aria-label="Legal and policy links"
                        className="flex flex-wrap items-center gap-x-4 gap-y-1"
                    >
                        {LEGAL_LINKS.map(({ href, label }) => {
                            const active = pathname === href;
                            return (
                                <Link
                                    key={href}
                                    href={href}
                                    className={cn(
                                        "underline-offset-4 transition-colors hover:text-gold hover:underline",
                                        active && "text-gold underline"
                                    )}
                                >
                                    {label}
                                </Link>
                            );
                        })}
                    </nav>
                </div>

                <p className="font-sans text-[11px] leading-relaxed text-muted-foreground/80">
                    Non-commercial educational build. Not affiliated with, endorsed by, or
                    connected to Warner Bros. Entertainment Inc., J.K. Rowling, or
                    Wizarding World. <em>Harry Potter</em>, <em>The Daily Prophet</em>,
                    and all related names, characters, and indicia are © &amp; ™ Warner
                    Bros. Entertainment Inc. Publishing Rights © J.K. Rowling.
                </p>
            </div>
        </footer>
    );
}