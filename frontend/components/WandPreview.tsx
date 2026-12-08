'use client';

import React from 'react';
import { getWoodStyle, normalizeHandleType } from '@/lib/wand-woods';

interface WandPreviewProps {
    wood?: string | null;
    handle?: string | null;
    className?: string;
}

const R2_WAND_BASE_URL = 'https://dailyprophet-posts.srinjaydg.in/wands';

export function WandPreview({ wood, handle, className = '' }: WandPreviewProps) {
    const handleType = normalizeHandleType(handle);
    const woodStyle = getWoodStyle(wood);
    console.log(R2_WAND_BASE_URL);
    const baseSrc = `${R2_WAND_BASE_URL}/${handleType}.png`;
    const maskSrc = `${R2_WAND_BASE_URL}/${handleType}-mask.png`;

    return (
        <div
            className={`wand-canvas relative select-none ${className}`}
    style={
    {
        '--wand-base': `url("${baseSrc}")`,
        '--wand-mask': `url("${maskSrc}")`,
        '--wand-tint': woodStyle.tint,
        '--wand-blend': woodStyle.blendMode,
        '--wand-opacity': woodStyle.opacity ?? 1,
        '--wand-brightness': woodStyle.baseBrightness ?? 1,
    } as React.CSSProperties
}
    role="img"
    aria-label={`${wood ?? 'Unknown'} wood wand with ${handleType} handle`}
    />
);
}