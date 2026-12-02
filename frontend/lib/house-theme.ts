export type HouseSlug =
    | "hufflepuff"
    | "gryffindor"
    | "slytherin"
    | "ravenclaw";

export interface HouseThemeMeta {
    slug: HouseSlug;
    label: string;
    motto: string;
    heroBgUrl: string | null;
    /** Used seamlessly if heroBgUrl is null or still loading */
    fallbackGradient: string;
}

export const HOUSE_THEMES: Record<HouseSlug, HouseThemeMeta> = {
    hufflepuff: {
        slug: "hufflepuff",
        label: "Hufflepuff",
        motto: "Dedication · Patience · Loyalty",
        heroBgUrl:
            "https://www.harrypotter.com/_next/static/media/hufflepuff-hero-bg@2x.2hvb2-8_s5hxr.webp",
        fallbackGradient:
            "radial-gradient(ellipse at 80% 35%, rgba(196,143,36,0.45), rgba(46,32,12,0.85) 55%, rgba(18,14,10,0.98) 100%)",
    },
    gryffindor: {
        slug: "gryffindor",
        label: "Gryffindor",
        motto: "Courage · Bravery · Determination",
        heroBgUrl: "https://www.harrypotter.com/_next/static/media/gryffindor-hero-bg@2x.0zusllf7p3qnb.webp", // Drop Gryffindor hero-bg URL here once grabbed
        fallbackGradient:
            "radial-gradient(ellipse at 80% 35%, rgba(168,36,36,0.48), rgba(52,14,16,0.88) 55%, rgba(18,10,11,0.98) 100%)",
    },
    slytherin: {
        slug: "slytherin",
        label: "Slytherin",
        motto: "Ambition · Cunning · Resourcefulness",
        heroBgUrl: "https://www.harrypotter.com/_next/static/media/slytherin-hero-bg@2x.28ygfitzgw4rp.webp", // Drop Slytherin hero-bg URL here once grabbed
        fallbackGradient:
            "radial-gradient(ellipse at 80% 35%, rgba(26,118,82,0.46), rgba(12,42,32,0.88) 55%, rgba(9,17,14,0.98) 100%)",
    },
    ravenclaw: {
        slug: "ravenclaw",
        label: "Ravenclaw",
        motto: "Wit · Learning · Wisdom",
        heroBgUrl: "https://www.harrypotter.com/_next/static/media/ravenclaw-hero-bg@2x.05o89d6gxhjot.webp", // Drop Ravenclaw hero-bg URL here once grabbed
        fallbackGradient:
            "radial-gradient(ellipse at 80% 35%, rgba(36,88,168,0.48), rgba(14,26,56,0.88) 55%, rgba(10,13,22,0.98) 100%)",
    },
};

export function normalizeHouseSlug(houseName?: string | null): HouseSlug | null {
    if (!houseName) return null;
    const key = houseName.trim().toLowerCase();
    if (key in HOUSE_THEMES) return key as HouseSlug;
    return null;
}

export function getHouseTheme(houseName?: string | null): HouseThemeMeta | null {
    const slug = normalizeHouseSlug(houseName);
    return slug ? HOUSE_THEMES[slug] : null;
}