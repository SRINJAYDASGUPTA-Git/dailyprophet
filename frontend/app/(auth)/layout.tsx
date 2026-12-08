import { ThemeToggle } from "@/components/theme-toggle";
import { LegalFooter } from "@/components/legal-footer";

export default function AuthLayout({ children }: LayoutProps<"/">) {
    return (
        <div className="relative flex min-h-svh w-full flex-col bg-background text-foreground">
            <div className="fixed right-4 top-4 z-30">
                <ThemeToggle />
            </div>
            <div className="flex w-full flex-1 items-center justify-center">
                {children}
            </div>
            <LegalFooter />
        </div>
    );
}