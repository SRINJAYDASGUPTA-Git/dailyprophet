import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { LegalFooter } from "@/components/legal-footer";

export default function LegalPagesLayout({
                                             children,
                                         }: {
    children: React.ReactNode;
}) {
    return (
        <div className="flex min-h-svh flex-col bg-background text-foreground">
            <header className="sticky top-0 z-20 border-b border-border bg-background/85 backdrop-blur">
                <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-4 sm:px-6">
                    <Link href="/" className="flex items-center gap-3">
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-sm border border-gold/60 bg-card p-1">
                            <Image
                                src="/logo.svg"
                                alt="The Daily Prophet"
                                width={22}
                                height={22}
                                className="size-full object-contain"
                                priority
                            />
                        </div>
                        <span className="font-display text-sm font-bold tracking-[0.16em] uppercase">
              The Daily Prophet
            </span>
                    </Link>

                    <div className="flex items-center gap-3">
                        <Link
                            href="/"
                            className="inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1.5 font-mono text-[11px] tracking-wider text-muted-foreground uppercase transition-colors hover:bg-accent hover:text-foreground"
                        >
                            <ArrowLeft className="size-3.5" />
                            Front Page
                        </Link>
                        <ThemeToggle />
                    </div>
                </div>
            </header>

            <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
                {children}
            </main>

            <LegalFooter />
        </div>
    );
}