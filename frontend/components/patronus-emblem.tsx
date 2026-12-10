"use client";

import * as React from "react";
import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import {
    getPatronusIconKey,
    PATRONUS_CATEGORY_LABELS,
    PatronusSilhouette,
} from "@/components/patronus-silhouettes";

interface PatronusEmblemProps {
    name?: string | null;
    size?: "sm" | "md" | "lg";
    forceMedallion?: boolean;
    showLabel?: boolean;
    className?: string;
}

const SIZE_STYLES = {
    sm: {
        box: "size-12",
        svg: "size-8",
        sparkle: "size-4",
    },
    md: {
        box: "size-20",
        svg: "size-14",
        sparkle: "size-6",
    },
    lg: {
        box: "size-28",
        svg: "size-20",
        sparkle: "size-8",
    },
} as const;

export function PatronusEmblem({
                                   name,
                                   size = "md",
                                   forceMedallion = false,
                                   showLabel = false,
                                   className,
                               }: PatronusEmblemProps) {
    const iconKey = forceMedallion ? null : getPatronusIconKey(name);
    const dims = SIZE_STYLES[size];
    const subtitle = iconKey
        ? PATRONUS_CATEGORY_LABELS[iconKey]
        : "Rare Arcane Apparition";

    return (
        <div className={cn("inline-flex flex-col items-center text-center", className)}>
            <div
                className={cn(
                    "patronus-mist relative flex shrink-0 items-center justify-center rounded-full border border-sky-400/35 bg-slate-950/65 light:border-blue-600/30 light:bg-sky-50/80",
                    dims.box
                )}
            >
                {/* Subtle inner astral ring */}
                <div className="pointer-events-none absolute inset-1.5 rounded-full border border-dashed border-sky-300/20 light:border-blue-500/20" />

                {iconKey ? (
                    <PatronusSilhouette
                        iconKey={iconKey}
                        className={cn("patronus-spirit relative z-10", dims.svg)}
                    />
                ) : (
                    <div className="patronus-spirit relative z-10 flex flex-col items-center justify-center">
                        <Sparkles className={dims.sparkle} />
                    </div>
                )}
            </div>

            {showLabel && name && (
                <div className="mt-2.5 space-y-0.5">
                    <p className="font-serif text-sm font-semibold text-foreground">
                        {name}
                    </p>
                    <p className="font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
                        {subtitle}
                    </p>
                </div>
            )}
        </div>
    );
}