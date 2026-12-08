import * as React from "react";

export type PatronusIconKey =
    | "bear"
    | "big-cat"
    | "bird"
    | "cat"
    | "deer"
    | "dog"
    | "horse"
    | "marine"
    | "mustelid"
    | "owl"
    | "rabbit"
    | "raptor"
    | "rodent"
    | "snake"
    | "waterfowl"
    | "wolf";

export const PATRONUS_CATEGORY_LABELS: Record<PatronusIconKey, string> = {
    horse: "Equine Spirit",
    dog: "Canine Guardian",
    cat: "Feline Apparition",
    "big-cat": "Pantherine Spirit",
    wolf: "Lupine Guardian",
    deer: "Cervine Spirit",
    bear: "Ursine Guardian",
    rabbit: "Leporine Spirit",
    rodent: "Woodland Familiar",
    mustelid: "Mustelid Spirit",
    bird: "Avian Messenger",
    raptor: "Raptor Sentinel",
    owl: "Nocturnal Owl",
    waterfowl: "Aquatic Avian",
    snake: "Serpentine Spirit",
    marine: "Pelagic Spirit",
};

export const PATRONUS_CATEGORY_MAP: Record<string, PatronusIconKey> = {
    // horse (14)
    "Bay Mare": "horse",
    "Bay Stallion": "horse",
    "Black Mare": "horse",
    "Black Stallion": "horse",
    "Chestnut Mare": "horse",
    "Chestnut Stallion": "horse",
    "Dapple Grey Mare": "horse",
    "Dapple Grey Stallion": "horse",
    "Dun Mare": "horse",
    "Dun Stallion": "horse",
    "Piebald Mare": "horse",
    "Piebald Stallion": "horse",
    "White Mare": "horse",
    "White Stallion": "horse",

    // dog (17)
    "Basset Hound": "dog",
    Beagle: "dog",
    Bloodhound: "dog",
    Borzoi: "dog",
    "Chow Dog": "dog",
    Deerhound: "dog",
    "Fox Terrier": "dog",
    Greyhound: "dog",
    Husky: "dog",
    "Ibizan Hound": "dog",
    "Irish Wolfhound": "dog",
    Mastiff: "dog",
    "Mongrel Dog": "dog",
    Newfoundland: "dog",
    Rottweiler: "dog",
    "St Bernard Dog": "dog",
    "West Highland Terrier": "dog",

    // cat (13)
    "Black And White Cat": "cat",
    "Calico Cat": "cat",
    "Ginger Cat": "cat",
    "Manx Cat": "cat",
    "Nebelung Cat": "cat",
    Ocicat: "cat",
    "Ragdoll Cat": "cat",
    "Russian Blue Cat": "cat",
    "Siberian Cat": "cat",
    "Sphynx Cat": "cat",
    "Tonkinese Cat": "cat",
    "Tortoiseshell Cat": "cat",
    Wildcat: "cat",

    // big-cat (8)
    Cheetah: "big-cat",
    Leopard: "big-cat",
    Leopardess: "big-cat",
    Lion: "big-cat",
    Lioness: "big-cat",
    Lynx: "big-cat",
    Tiger: "big-cat",
    Tigress: "big-cat",

    // bird (13)
    Blackbird: "bird",
    Crow: "bird",
    Hummingbird: "bird",
    Kingfisher: "bird",
    Magpie: "bird",
    Nightjar: "bird",
    Peacock: "bird",
    Pheasant: "bird",
    Raven: "bird",
    Robin: "bird",
    Sparrow: "bird",
    Swallow: "bird",
    Swift: "bird",

    // raptor (8)
    Buzzard: "raptor",
    Eagle: "raptor",
    Falcon: "raptor",
    Goshawk: "raptor",
    "Marsh Harrier": "raptor",
    Osprey: "raptor",
    Sparrowhawk: "raptor",
    Vulture: "raptor",

    // owl (6)
    "Brown Owl": "owl",
    "Eagle Owl": "owl",
    "Great Grey Owl": "owl",
    "Little Owl": "owl",
    "Scops Owl": "owl",
    "Snowy Owl": "owl",

    // waterfowl (4)
    Albatross: "waterfowl",
    "Black Swan": "waterfowl",
    Heron: "waterfowl",
    "White Swan": "waterfowl",

    // rodent (9)
    "Field Mouse": "rodent",
    "Grey Squirrel": "rodent",
    Hedgehog: "rodent",
    Mole: "rodent",
    Rat: "rodent",
    "Red Squirrel": "rodent",
    Shrew: "rodent",
    Vole: "rodent",
    "Wood Mouse": "rodent",

    // mustelid (7)
    Badger: "mustelid",
    Mink: "mustelid",
    Otter: "mustelid",
    "Pine Marten": "mustelid",
    Polecat: "mustelid",
    Stoat: "mustelid",
    Weasel: "mustelid",

    // snake (6)
    Adder: "snake",
    "Black Mamba": "snake",
    "Grass Snake": "snake",
    "King Cobra": "snake",
    Python: "snake",
    Rattlesnake: "snake",

    // marine (5)
    Dolphin: "marine",
    Orca: "marine",
    Salmon: "marine",
    Seal: "marine",
    Shark: "marine",

    // deer (4)
    Doe: "deer",
    Impala: "deer",
    Oryx: "deer",
    Stag: "deer",

    // bear (3)
    "Black Bear": "bear",
    "Brown Bear": "bear",
    "Polar Bear": "bear",

    // rabbit (3)
    "Brown Hare": "rabbit",
    "Mountain Hare": "rabbit",
    "Wild Rabbit": "rabbit",

    // wolf (3)
    Fox: "wolf",
    Hyena: "wolf",
    Wolf: "wolf",
};

export const RARE_MEDALLION_PATRONUSES = [
    "Aardvark",
    "Abraxan Winged Horse",
    "Bat",
    "Buffalo",
    "Capuchin Monkey",
    "Dragon",
    "Dragonfly",
    "Elephant",
    "Erumpent",
    "Fire Dwelling Salamander",
    "Granian Winged Horse",
    "Hippogriff",
    "Occamy",
    "Orangutan",
    "Rhinoceros",
    "Runespoor",
    "Thestral",
    "Unicorn",
    "Wild Boar",
] as const;

export const ALL_PATRONUS_NAMES: string[] = [
    ...Object.keys(PATRONUS_CATEGORY_MAP),
    ...RARE_MEDALLION_PATRONUSES,
].sort((a, b) => a.localeCompare(b));

export function getPatronusIconKey(name?: string | null): PatronusIconKey | null {
    if (!name) return null;
    return PATRONUS_CATEGORY_MAP[name.trim()] ?? null;
}

const SILHOUETTE_PATHS: Record<PatronusIconKey, React.ReactNode> = {
    horse: (
        <path d="M35 16L39 24L45 18L44 27C52 31 58 39 60 48H79C87 48 92 52 94 58C102 58 108 65 107 78C105 87 99 93 93 96C96 86 96 76 91 69L88 83L95 102H88L81 84L76 102H69L74 81C73 76 72 72 70 70H48L45 84L47 102H40L38 82L39 68C35 66 32 63 30 59L20 69L27 80L21 84L12 70L24 54C24 47 26 40 30 35L20 33L19 27L31 23L35 16Z" />
    ),

    dog: (
        <path d="M32 18L36 27L42 19L42 29C46 33 48 39 48 46H78C83 46 87 48 89 51C95 47 101 41 104 33C107 43 102 54 92 59L90 74L96 102H89L82 77L77 102H70L74 74C67 71 57 70 48 70L46 102H39L39 70L35 102H28L31 66C27 61 26 53 28 45L17 42L16 36L28 31L32 18Z" />
    ),

    cat: (
        <path d="M41 18L46 26C49 25 53 25 56 26L61 18L63 29C66 33 66 39 63 44C69 51 73 62 73 76C73 84 71 91 68 96H75C85 96 92 89 92 80C92 72 86 67 86 58C86 50 92 44 98 44C94 49 93 54 94 59C96 66 101 72 100 82C99 95 88 103 73 103H37C35 103 34 100 36 98L40 95V68C37 62 37 53 41 46C37 41 37 34 40 29L41 18Z" />
    ),

    "big-cat": (
        <path d="M27 32C32 27 40 27 46 31C51 35 55 39 62 39H81C88 39 93 43 95 49C103 46 109 40 111 33C114 43 108 53 97 57L94 71L102 92H94L85 73L78 92H70L76 70C67 68 55 68 46 69L42 92H34L38 69L24 88L17 84L30 62C27 57 26 51 27 46L15 44L14 38L23 34L27 32Z" />
    ),

    wolf: (
        <path d="M28 13L38 22L44 16L45 26C51 32 55 41 56 51C63 57 68 67 69 79C77 77 86 79 94 86C88 94 79 99 69 101H36C34 101 33 98 36 96L40 93V67C35 60 34 50 37 41L25 27L22 19L28 13Z" />
    ),

    deer: (
        <path d="M31 10L34 19L40 13L37 22L43 18L39 27L35 30C38 34 39 40 39 47H76C81 47 85 49 88 53L95 49L92 57L87 60L84 74L89 104H83L77 75L73 104H67L71 72H48L51 104H45L42 74L39 104H33L36 70C32 64 31 55 32 45L19 41L18 36L29 31L31 10Z" />
    ),

    bear: (
        <path d="M29 31C32 29 36 30 38 33C43 29 50 28 57 30C65 32 74 33 82 36C90 39 95 46 95 56L92 73L97 98H87L82 76L76 98H67L70 74C61 74 52 74 45 73L47 98H38L35 73L31 98H22L25 68C22 63 21 57 22 52L13 49L13 43L23 38C24 34 26 32 29 31Z" />
    ),

    rabbit: (
        <path d="M44 13C47 13 49 21 48 33L52 34C55 21 59 14 62 15C65 16 63 26 57 38C68 43 77 54 79 68C84 68 89 72 89 78C89 83 85 87 80 88C79 94 74 99 67 99H36C33 99 32 95 36 93L43 90C41 85 41 79 42 73L33 82L28 78L37 64C32 59 30 52 32 45L26 42L27 37L36 35C38 33 40 32 42 32C41 21 42 13 44 13Z" />
    ),

    rodent: (
        <path d="M36 28L40 34C43 34 46 36 48 39C52 45 53 54 51 64C54 72 54 81 51 88C64 87 75 79 77 66C79 54 71 45 62 46C62 36 70 28 81 29C94 30 102 43 100 61C98 82 82 97 58 98H34C31 98 30 94 34 92L39 89C36 82 36 73 38 65L28 63L28 58L37 56C35 52 34 48 35 45L24 43L24 38L34 34L36 28Z" />
    ),

    mustelid: (
        <path d="M22 39C27 38 32 40 36 42C45 38 56 38 66 43C75 47 83 53 92 56C99 58 106 58 111 55C108 64 100 70 89 69C82 68 76 65 71 62L75 76H67L62 61C54 59 46 59 39 61L35 76H27L31 60C26 58 22 55 20 51L11 49L12 44L22 39Z" />
    ),

    bird: (
        <path d="M33 31C37 31 40 33 42 36C54 27 71 20 89 16C82 28 73 39 63 47C70 49 77 52 83 56C75 59 67 60 59 59L103 80L98 85L63 69L88 94L81 97L52 67C44 63 38 56 35 47L21 43L22 38L31 35C31 33 32 31 33 31Z" />
    ),

    raptor: (
        <path d="M60 22C64 22 67 25 68 29L74 33C86 24 100 19 113 18C107 32 97 44 84 52C88 56 91 61 92 67L75 63L79 96L66 89L60 100L54 89L41 96L45 63L28 67C29 61 32 56 36 52C23 44 13 32 7 18C20 19 34 24 46 33L52 29C53 25 56 22 60 22Z" />
    ),

    owl: (
        <path d="M43 18L50 24C56 22 64 22 70 24L77 18L78 29C84 36 86 47 83 60C80 72 74 82 67 89L60 101L53 89C46 82 40 72 37 60C34 47 36 36 42 29L43 18Z" />
    ),

    waterfowl: (
        <path d="M31 23C37 23 41 28 40 35C39 42 35 48 37 54C39 58 44 59 49 57C57 47 70 41 85 41C81 48 83 54 90 56C85 61 86 66 93 68C86 74 76 78 64 79H31C27 79 25 75 27 71C30 65 33 59 31 51C29 44 33 37 33 32C33 29 31 28 28 29L20 31L21 26C24 24 28 23 31 23ZM28 85H94V89H28V85ZM38 93H84V96H38V93Z" />
    ),

    snake: (
        <path d="M36 20C43 20 48 25 48 31C48 37 43 42 43 47C43 52 51 54 63 55C78 56 88 62 88 71C88 79 79 84 65 85C52 86 45 88 45 91C45 94 53 96 67 96C82 96 93 99 98 103C89 104 77 104 64 103C43 102 32 97 32 90C32 82 42 78 58 77C70 76 76 74 76 70C76 66 68 64 55 63C39 62 30 56 30 47C30 40 35 35 35 31C35 28 32 27 28 28L18 30L19 25C24 22 30 20 36 20Z" />
    ),

    marine: (
        <path d="M46 34C53 33 59 33 65 34L69 20L76 36C86 41 93 49 96 60L109 61L100 71L106 83L93 76C88 64 80 55 69 51C59 48 48 49 39 54L46 69L38 71L30 58C25 60 20 60 15 58L11 54L21 49C27 41 36 36 46 34Z" />
    ),
};

export interface PatronusSilhouetteProps extends React.SVGProps<SVGSVGElement> {
    iconKey: PatronusIconKey;
}

export function PatronusSilhouette({
                                       iconKey,
                                       className,
                                       ...props
                                   }: PatronusSilhouetteProps) {
    return (
        <svg
            viewBox="0 0 120 120"
            fill="currentColor"
            aria-hidden="true"
            className={className}
            {...props}
        >
            {SILHOUETTE_PATHS[iconKey]}
        </svg>
    );
}