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
    const [filter, setFilter] = React.useState<"all" | "svg" | "medallion">("all");
    const [selectedName, setSelectedName] = React.useState<string>("Stag");
    const [forceMedallion, setForceMedallion] = React.useState(false);

    const countsByKey = React.useMemo(() => {
        const counts = {} as Record<PatronusIconKey, number>;
        for (const key of ALL_ICON_KEYS) counts[key] = 0;
        for (const key of Object.values(PATRONUS_CATEGORY_MAP)) {
            counts[key] = (counts[key] ?? 0) + 1;
        }
        return counts;
    }, []);

    const filteredPatronuses = React.useMemo(() => {
        const q = query.trim().toLowerCase();
        return ALL_PATRONUS_NAMES.filter((name) => {
            const iconKey = getPatronusIconKey(name);
            if (filter === "svg" && !iconKey) return false;
            if (filter === "medallion" && iconKey) return false;
            if (!q) return true;
            return (
                name.toLowerCase().includes(q) ||
                (iconKey && iconKey.toLowerCase().includes(q))
            );
        });
    }, [query, filter]);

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
                            16 SVG Silhouettes · 19 Spirit Medallions · 142 Total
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
                                    {selectedKey
                                        ? PATRONUS_CATEGORY_LABELS[selectedKey]
                                        : "Rare Arcane Apparition (No Silhouette Needed)"}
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

                {/* Section 1: All 16 Base SVG Silhouettes */}
                <section className="space-y-4">
                    <div className="flex items-baseline justify-between border-b border-border pb-2">
                        <h2 className="font-display text-lg font-semibold tracking-wide">
                            16 Base Vector Silhouettes
                        </h2>
                        <span className="font-mono text-xs text-muted-foreground">
              Covers 123 / 142 Patronuses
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
                    {countsByKey[key]} forms
                  </span>
                                </button>
                            );
                        })}
                    </div>
                </section>

                {/* Section 2: Full 142 Patronus Directory */}
                <section className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
                        <h2 className="font-display text-lg font-semibold tracking-wide">
                            All 142 Patronus Forms ({filteredPatronuses.length})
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

                            {(["all", "svg", "medallion"] as const).map((tab) => (
                                <button
                                    key={tab}
                                    type="button"
                                    onClick={() => setFilter(tab)}
                                    className={`h-8 rounded-sm border px-2.5 font-mono text-[11px] uppercase transition-colors ${
                                        filter === tab
                                            ? "border-gold bg-gold/15 text-gold"
                                            : "border-border bg-card text-muted-foreground hover:text-foreground"
                                    }`}
                                >
                                    {tab === "all"
                                        ? "All (142)"
                                        : tab === "svg"
                                            ? "Silhouettes (123)"
                                            : "Medallions (19)"}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6">
                        {filteredPatronuses.map((name) => {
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
                                    <PatronusEmblem name={name} size="md" showLabel />
                                </button>
                            );
                        })}
                    </div>
                </section>
            </main>
        </div>
    );
}