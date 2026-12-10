"use client";

import * as React from "react";
import { Search, Sparkles } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { PatronusEmblem } from "@/components/patronus-emblem";
import {
    ALL_PATRONUS_NAMES,
    getPatronusIconKey,
    PATRONUS_CATEGORY_LABELS,
    PATRONUS_CATEGORY_MAP,
    PatronusIconKey,
} from "@/components/patronus-silhouettes";

const ALL_ICON_KEYS = Object.keys(PATRONUS_CATEGORY_LABELS) as PatronusIconKey[];

export default function PatronusTestPage() {
    const [query, setQuery] = React.useState("");
    const [selectedName, setSelectedName] = React.useState<string>("Stag");
    const [forceMedallion, setForceMedallion] = React.useState(false);

    const { countsByKey, svgCount, medallionCount } = React.useMemo(() => {
        const counts = {} as Record<PatronusIconKey, number>;
        for (const key of ALL_ICON_KEYS) counts[key] = 0;

        let mapped = 0;
        for (const name of ALL_PATRONUS_NAMES) {
            const key = getPatronusIconKey(name);
            if (key) {
                counts[key] = (counts[key] ?? 0) + 1;
                mapped++;
            }
        }

        return {
            countsByKey: counts,
            svgCount: mapped,
            medallionCount: ALL_PATRONUS_NAMES.length - mapped,
        };
    }, []);

    const selectedKey = getPatronusIconKey(selectedName);

    return (
        <div className="min-h-svh bg-background text-foreground">
            <header className="sticky top-0 z-20 border-b border-border bg-background/85 backdrop-blur">
                <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
                    <div>
                        <p className="font-display text-sm font-bold tracking-[0.16em] uppercase">
                            Patronus Emblem Sandbox
                        </p>
                        <p className="font-mono text-[10px] tracking-widest text-muted-foreground uppercase">
                            {ALL_ICON_KEYS.length} SVG Silhouettes · {medallionCount} Spirit
                            Medallions · {ALL_PATRONUS_NAMES.length} Total
                        </p>
                    </div>
                    <ThemeToggle />
                </div>
            </header>

            <main className="mx-auto max-w-6xl space-y-10 px-4 py-8 sm:px-6">
                {/* Live Spotlight Inspector */}
                <section className="rounded-sm border border-border bg-card p-6">
                    <div className="flex flex-col items-center justify-between gap-6 sm:flex-row">
                        <div className="flex items-center gap-6">
                            <PatronusEmblem
                                name={selectedName}
                                size="lg"
                                forceMedallion={forceMedallion}
                            />
                            <div className="space-y-1.5">
                <span className="inline-flex items-center gap-1.5 rounded-sm border border-sky-400/35 bg-sky-500/10 px-2.5 py-0.5 font-mono text-[10px] tracking-widest text-sky-300 uppercase light:border-blue-600/30 light:bg-blue-500/10 light:text-blue-700">
                  <Sparkles className="size-3" />
                    {selectedKey && !forceMedallion
                        ? `SVG: ${selectedKey}.svg`
                        : "Spirit Medallion Fallback"}
                </span>
                                <h1 className="font-display text-2xl font-semibold sm:text-3xl">
                                    {selectedName}
                                </h1>
                                <p className="font-serif text-sm text-muted-foreground">
                                    {selectedKey && !forceMedallion
                                        ? PATRONUS_CATEGORY_LABELS[selectedKey]
                                        : "Rare Arcane Apparition (Medallion Fallback)"}
                                </p>
                            </div>
                        </div>

                        <label className="inline-flex cursor-pointer items-center gap-2 rounded-sm border border-border bg-background/60 px-3.5 py-2 font-mono text-xs">
                            <input
                                type="checkbox"
                                checked={forceMedallion}
                                onChange={(e) => setForceMedallion(e.target.checked)}
                                className="accent-gold"
                            />
                            Force Medallion Fallback
                        </label>
                    </div>
                </section>

                {/* Section 1: Base Vector Silhouettes */}
                <section className="space-y-4">
                    <div className="flex items-baseline justify-between border-b border-border pb-2">
                        <h2 className="font-display text-lg font-semibold tracking-wide">
                            {ALL_ICON_KEYS.length} Base Vector Silhouettes
                        </h2>
                        <span className="font-mono text-xs text-muted-foreground">
              Covers {svgCount} / {ALL_PATRONUS_NAMES.length} Patronuses
            </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
                        {ALL_ICON_KEYS.map((key) => {
                            const sampleAnimal =
                                Object.entries(PATRONUS_CATEGORY_MAP).find(
                                    ([, k]) => k === key
                                )?.[0] ?? key;

                            return (
                                <button
                                    key={key}
                                    type="button"
                                    onClick={() => {
                                        setSelectedName(sampleAnimal);
                                        setForceMedallion(false);
                                    }}
                                    className="flex flex-col items-center rounded-sm border border-border bg-card p-3 text-center transition-colors hover:border-gold/60"
                                >
                                    <PatronusEmblem name={sampleAnimal} size="sm" />
                                    <span className="mt-2 font-mono text-[11px] font-semibold text-foreground">
                    {key}
                  </span>
                                    <span className="font-mono text-[10px] text-muted-foreground">
                    {countsByKey[key]}{" "}
                                        {countsByKey[key] === 1 ? "form" : "forms"}
                  </span>
                                </button>
                            );
                        })}
                    </div>
                </section>

                {/* Section 2: Full Patronus Directory */}
                <section className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
                        <h2 className="font-display text-lg font-semibold tracking-wide">
                            All {ALL_PATRONUS_NAMES.length} Patronus Forms
                        </h2>

                        <div className="flex flex-wrap items-center gap-2">
                            <div className="relative">
                                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                                <input
                                    type="text"
                                    value={query}
                                    onChange={(e) => setQuery(e.target.value)}
                                    placeholder="Search animal or category..."
                                    className="h-8 rounded-sm border border-border bg-card pr-3 pl-8 font-mono text-xs focus:border-gold focus:outline-none"
                                />
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6">
                        {ALL_PATRONUS_NAMES.map((name) => {
                            const isSelected = name === selectedName;
                            return (
                                <button
                                    key={name}
                                    type="button"
                                    onClick={() => setSelectedName(name)}
                                    className={`flex flex-col items-center rounded-sm border p-3.5 text-center transition-colors ${
                                        isSelected
                                            ? "border-gold bg-card ring-1 ring-gold/40"
                                            : "border-border bg-card/70 hover:border-gold/50"
                                    }`}
                                >
                                    <PatronusEmblem
                                        name={name}
                                        size="md"
                                        forceMedallion={forceMedallion}
                                        showLabel
                                    />
                                </button>
                            );
                        })}
                    </div>
                </section>
            </main>
        </div>
    );
}