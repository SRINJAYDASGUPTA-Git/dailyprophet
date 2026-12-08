"use client";

import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const HIDDEN_ROUTES = ["/messages"];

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
            <div className="mx-auto flex max-w-6xl flex-col gap-1.5 px-4 sm:px-6">
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] tracking-[0.16em] uppercase">
                    <span>The Daily Prophet · Unofficial Fan Project</span>
                    <span>Non-Commercial Educational Build</span>
                </div>
                <p className="font-sans text-[11px] leading-relaxed text-muted-foreground/80">
                    Not affiliated with, endorsed by, or connected to Warner Bros.
                    Entertainment Inc., J.K. Rowling, or Wizarding World.{" "}
                    <em>Harry Potter</em>, <em>The Daily Prophet</em>, and all related
                    names, characters, and indicia are © &amp; ™ Warner Bros.
                    Entertainment Inc. Publishing Rights © J.K. Rowling.
                </p>
            </div>
        </footer>
    );
}