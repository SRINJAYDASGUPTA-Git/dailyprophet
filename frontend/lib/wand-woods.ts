export type WandHandleType = 'ball' | 'carved' | 'rope';

export type OfficialWandColorGroup =
    | 'light_brown'
    | 'dark_brown'
    | 'yellow'
    | 'red_brown'
    | 'white'
    | 'black';

export interface WoodStyle {
    group: OfficialWandColorGroup;
    tint: string;
    blendMode: 'color' | 'multiply' | 'screen' | 'overlay' | 'hard-light';
    opacity?: number;
    baseBrightness?: number;
}

export const WAND_WOOD_STYLES: Record<string, WoodStyle> = {
    // --- WHITE GROUP (Aspen, Sycamore) ---
    aspen:        { group: 'white', tint: '#e6dcc8', blendMode: 'screen', opacity: 0.26, baseBrightness: .95 },
    sycamore:     { group: 'white', tint: '#ded2ba', blendMode: 'screen', opacity: 0.22, baseBrightness: .93 },

    // --- YELLOW GROUP (Fir, Pine, Larch, Maple, Poplar, Spruce, Willow, Hawthorn, Hornbeam) ---
    fir:          { group: 'yellow', tint: '#c99b42', blendMode: 'color', baseBrightness: 1.05 },
    pine:         { group: 'yellow', tint: '#d4a348', blendMode: 'color', baseBrightness: 1.08 },
    larch:        { group: 'yellow', tint: '#c78c36', blendMode: 'color', baseBrightness: 1.05 },
    maple:        { group: 'yellow', tint: '#cf9840', blendMode: 'color', baseBrightness: 1.08 },
    poplar:       { group: 'yellow', tint: '#d9b35f', blendMode: 'color', baseBrightness: 1.10 },
    spruce:       { group: 'yellow', tint: '#cca049', blendMode: 'color', baseBrightness: 1.06 },
    willow:       { group: 'yellow', tint: '#bfa154', blendMode: 'color', baseBrightness: 1.05 },
    hawthorn:     { group: 'yellow', tint: '#b58d3d', blendMode: 'color', baseBrightness: 1.02 },
    hornbeam:     { group: 'yellow', tint: '#c29b4e', blendMode: 'color', baseBrightness: 1.05 },

    // --- LIGHT BROWN GROUP ---
    ash:          { group: 'light_brown', tint: '#b38b5d', blendMode: 'color', baseBrightness: 1.05 },
    yew:          { group: 'light_brown', tint: '#9e6b43', blendMode: 'color' },
    vine:         { group: 'light_brown', tint: '#8c6647', blendMode: 'color' },
    alder:        { group: 'light_brown', tint: '#a8744c', blendMode: 'color' },
    apple:        { group: 'light_brown', tint: '#ad794e', blendMode: 'color', baseBrightness: 1.03 },
    beech:        { group: 'light_brown', tint: '#ba8c63', blendMode: 'color', baseBrightness: 1.06 },
    hazel:        { group: 'light_brown', tint: '#a67b53', blendMode: 'color' },
    holly:        { group: 'light_brown', tint: '#cbb08a', blendMode: 'color', baseBrightness: 1.08 },
    rowan:        { group: 'light_brown', tint: '#a37149', blendMode: 'color' },
    acacia:       { group: 'light_brown', tint: '#99724d', blendMode: 'color' },
    laurel:       { group: 'light_brown', tint: '#9c7854', blendMode: 'color' },
    cypress:      { group: 'light_brown', tint: '#a17a56', blendMode: 'color' },
    dogwood:      { group: 'light_brown', tint: '#ab8059', blendMode: 'color', baseBrightness: 1.04 },
    chestnut:     { group: 'light_brown', tint: '#94633d', blendMode: 'color' },
    blackthorn:   { group: 'light_brown', tint: '#755843', blendMode: 'color', baseBrightness: 0.96 },
    english_oak:  { group: 'light_brown', tint: '#9c7248', blendMode: 'color' },
    oak:          { group: 'light_brown', tint: '#9c7248', blendMode: 'color' },
    silver_lime:  { group: 'light_brown', tint: '#bfb099', blendMode: 'color', baseBrightness: 1.06 },

    // --- RED BROWN GROUP (Pear, Cedar, Cherry, Red Oak, Redwood) ---
    pear:         { group: 'red_brown', tint: '#a6593a', blendMode: 'color', baseBrightness: 1.02 },
    cedar:        { group: 'red_brown', tint: '#91432b', blendMode: 'color' },
    cherry:       { group: 'red_brown', tint: '#8f3524', blendMode: 'color' },
    red_oak:      { group: 'red_brown', tint: '#8c422b', blendMode: 'color' },
    redwood:      { group: 'red_brown', tint: '#7d2b1d', blendMode: 'multiply', opacity: 0.60 },

    // --- DARK BROWN GROUP (Elm, Walnut, Black Walnut) ---
    elm:          { group: 'dark_brown', tint: '#735038', blendMode: 'multiply', opacity: 0.52, baseBrightness: 1.00 },
    walnut:       { group: 'dark_brown', tint: '#61412b', blendMode: 'multiply', opacity: 0.58, baseBrightness: 0.98 },
    black_walnut: { group: 'dark_brown', tint: '#4f3320', blendMode: 'multiply', opacity: 0.65, baseBrightness: 0.95 },

    // --- BLACK GROUP (Ebony, Elder) ---
    elder:        { group: 'black', tint: '#574c45', blendMode: 'multiply', opacity: 0.68, baseBrightness: 0.94 },
    ebony:        { group: 'black', tint: '#363331', blendMode: 'multiply', opacity: 0.76, baseBrightness: 0.90 },
};

const DEFAULT_WOOD: WoodStyle = {
    group: 'light_brown',
    tint: '#9c7248',
    blendMode: 'color',
};

export function normalizeHandleType(rawHandle?: string | null): WandHandleType {
    const val = (rawHandle || '').toLowerCase();
    if (val.includes('ball')) return 'ball';
    if (val.includes('rope') || val.includes('spiral')) return 'rope';
    return 'carved';
}

export function getWoodStyle(rawWood?: string | null): WoodStyle {
    if (!rawWood) return DEFAULT_WOOD;
    const key = rawWood
        .toLowerCase()
        .replace(/\s+wood$/i, '')
        .trim()
        .replace(/[\s-]+/g, '_');

    return WAND_WOOD_STYLES[key] ?? DEFAULT_WOOD;
}