'use client';

import React, { useState } from 'react';
import { WandPreview } from '@/components/WandPreview';
import {
    OfficialWandColorGroup,
    WAND_WOOD_STYLES,
    WandHandleType,
} from '@/lib/wand-woods';

const HANDLES: { id: WandHandleType; label: string }[] = [
    { id: 'ball', label: 'Ball' },
    { id: 'carved', label: 'Carved' },
    { id: 'rope', label: 'Rope' },
];

const GROUP_LABELS: Record<OfficialWandColorGroup, string> = {
    white: 'White',
    yellow: 'Yellow',
    light_brown: 'Light Brown',
    red_brown: 'Red Brown',
    dark_brown: 'Dark Brown',
    black: 'Black',
};

const GROUP_ORDER: OfficialWandColorGroup[] = [
    'white',
    'yellow',
    'light_brown',
    'red_brown',
    'dark_brown',
    'black',
];

function formatWoodName(key: string): string {
    return key
        .split('_')
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');
}

const Test = () => {
    const [selectedHandle, setSelectedHandle] = useState<WandHandleType>('rope');
    const [selectedWood, setSelectedWood] = useState<string>('holly');
    const [hoveredWood, setHoveredWood] = useState<string | null>(null);

    const activeWoodKey = hoveredWood ?? selectedWood;
    const activeStyle = WAND_WOOD_STYLES[activeWoodKey];

    const woodEntries = Object.entries(WAND_WOOD_STYLES).filter(
        ([key]) => key !== 'oak'
    );

    return (
        <div className="min-h-screen bg-[#f5f5f7] dark:bg-[#000000] text-[#1d1d1f] dark:text-[#f5f5f7] flex flex-col justify-between px-6 py-12 selection:bg-blue-500/20">
            {/* Top Product Header */}
            <header className="max-w-3xl mx-auto text-center space-y-2">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#86868b]">
                    Ollivanders Studio
                </p>
                <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight">
                    {formatWoodName(activeWoodKey)}
                </h1>
                <p className="text-sm sm:text-base text-[#6e6e73] dark:text-[#86868b]">
                    {GROUP_LABELS[activeStyle.group]} Finish &middot;{' '}
                    <span className="capitalize">{selectedHandle}</span> Handle
                </p>
            </header>

            {/* Center Stage Preview */}
            <main className="my-auto py-8 flex flex-col items-center justify-center">
                <div className="relative w-72 h-72 sm:w-96 sm:h-96 flex items-center justify-center">
                    {/* Subtle ambient radial glow behind wand */}
                    <div
                        className="absolute inset-8 rounded-full blur-3xl opacity-20 transition-colors duration-500 pointer-events-none"
                        style={{ backgroundColor: activeStyle.tint }}
                    />
                    <WandPreview
                        wood={activeWoodKey}
                        handle={selectedHandle}
                        className="w-full h-full drop-shadow-2xl transition-transform duration-500 ease-out"
                    />
                </div>
            </main>

            {/* Apple-Style Bottom Control Dock */}
            <footer className="max-w-4xl w-full mx-auto space-y-6">
                {/* Glassmorphic Swatch & Handle Bar */}
                <div className="bg-white/80 dark:bg-[#1c1c1e]/80 backdrop-blur-xl border border-black/5 dark:border-white/10 rounded-3xl p-5 sm:p-6 shadow-[0_8px_30px_rgb(0,0,0,0.06)] dark:shadow-[0_8px_30px_rgb(0,0,0,0.4)] space-y-5">
                    {/* Segmented Handle Pill */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-black/5 dark:border-white/10">
                        <div className="text-xs font-medium text-[#6e6e73] dark:text-[#86868b]">
                            Finish —{' '}
                            <span className="text-[#1d1d1f] dark:text-[#f5f5f7] font-semibold">
                {formatWoodName(activeWoodKey)}
              </span>
                            <span className="ml-2 font-mono text-[11px] opacity-60">
                ({activeStyle.tint} · {activeStyle.blendMode})
              </span>
                        </div>

                        <div className="inline-flex p-1 rounded-full bg-[#e8e8ed] dark:bg-[#2c2c2e] self-start sm:self-auto">
                            {HANDLES.map((handle) => {
                                const isActive = selectedHandle === handle.id;
                                return (
                                    <button
                                        key={handle.id}
                                        type="button"
                                        onClick={() => setSelectedHandle(handle.id)}
                                        className={`px-4 py-1.5 rounded-full text-xs font-medium transition-all duration-200 ${
                                            isActive
                                                ? 'bg-white dark:bg-[#1c1c1e] text-[#1d1d1f] dark:text-white shadow-sm'
                                                : 'text-[#6e6e73] dark:text-[#98989d] hover:text-[#1d1d1f] dark:hover:text-white'
                                        }`}
                                    >
                                        {handle.label}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Grouped Apple Color Swatch Dots */}
                    <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-4">
                        {GROUP_ORDER.map((group) => {
                            const woodsInGroup = woodEntries.filter(
                                ([, style]) => style.group === group
                            );

                            return (
                                <div
                                    key={group}
                                    className="flex flex-col items-center gap-2"
                                >
                                    <div className="flex items-center gap-2.5">
                                        {woodsInGroup.map(([woodKey, style]) => {
                                            const isSelected = selectedWood === woodKey;
                                            return (
                                                <button
                                                    key={woodKey}
                                                    type="button"
                                                    onClick={() => setSelectedWood(woodKey)}
                                                    onMouseEnter={() => setHoveredWood(woodKey)}
                                                    onMouseLeave={() => setHoveredWood(null)}
                                                    aria-label={formatWoodName(woodKey)}
                                                    title={`${formatWoodName(woodKey)} (${GROUP_LABELS[group]})`}
                                                    className={`relative w-7 h-7 rounded-full transition-transform duration-200 focus:outline-none ${
                                                        isSelected
                                                            ? 'scale-110 ring-2 ring-[#0071e3] ring-offset-2 ring-offset-white dark:ring-offset-[#1c1c1e]'
                                                            : 'hover:scale-110'
                                                    }`}
                                                >
                                                    {/* Apple-style recessed metallic/wood sphere gradient + inner shadow */}
                                                    <span
                                                        className="block w-full h-full rounded-full shadow-inner border border-black/15 dark:border-white/15"
                                                        style={{
                                                            background: `radial-gradient(circle at 30% 30%, color-mix(in srgb, ${style.tint} 75%, white), ${style.tint} 65%, color-mix(in srgb, ${style.tint} 75%, black))`,
                                                        }}
                                                    />
                                                </button>
                                            );
                                        })}
                                    </div>
                                    <span className="text-[10px] font-medium tracking-wide text-[#86868b]">
                    {GROUP_LABELS[group]}
                  </span>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </footer>
        </div>
    );
};

export default Test;