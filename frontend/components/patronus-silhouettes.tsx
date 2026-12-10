import * as React from "react";
import { cn } from "@/lib/utils";

export const PATRONUS_CATEGORY_MAP = {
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
    "Basset Hound": "basset-hound",
    Beagle: "beagle",
    Bloodhound: "bloodhound",
    Borzoi: "borzoi",
    "Chow Dog": "chow-dog",
    Deerhound: "deerhound",
    "Fox Terrier": "fox-terrier",
    Greyhound: "greyhound",
    Husky: "husky",
    "Ibizan Hound": "ibizan-hound",
    "Irish Wolfhound": "irish-wolfhound",
    Mastiff: "mastiff",
    "Mongrel Dog": "mongrel",
    Newfoundland: "newfoundland",
    Rottweiler: "rottweiler",
    "St Bernard Dog": "st-bernard-dog",
    "West Highland Terrier": "west-highland-terrier",

    // cat — sleek shorthair (7)
    "Black And White Cat": "cat",
    "Calico Cat": "cat",
    "Ginger Cat": "cat",
    Ocicat: "cat",
    "Russian Blue Cat": "cat",
    "Tonkinese Cat": "cat",
    "Tortoiseshell Cat": "cat",

    // fluffy-cat — longhair with ruff & plumed tail (3)
    "Nebelung Cat": "fluffy-cat",
    "Ragdoll Cat": "fluffy-cat",
    "Siberian Cat": "fluffy-cat",

    // structurally distinct singletons (3)
    "Manx Cat": "manx-cat",
    "Sphynx Cat": "sphynx-cat",
    Wildcat: "wild-cat",

    // big-cat (8)
    Cheetah: "cheetah",
    Leopard: "leopard",
    Leopardess: "leopard",
    Lion: "lion",
    Lioness: "lioness",
    Lynx: "lynx",
    Tiger: "tigress",
    Tigress: "tigress",

    // songbird (4)
    Blackbird: "songbird",
    Nightjar: "songbird",
    Robin: "songbird",
    Sparrow: "songbird",

    // corvid (3)
    Crow: "corvid",
    Magpie: "corvid",
    Raven: "corvid",

    // swallow (2)
    Swallow: "swallow",
    Swift: "swallow",

    // distinctive birds (4)
    Hummingbird: "hummingbird",
    Kingfisher: "kingfisher",
    Peacock: "peacock",
    Pheasant: "pheasant",

    // raptor (7) & vulture (1)
    Buzzard: "raptor",
    Eagle: "raptor",
    Falcon: "raptor",
    Goshawk: "raptor",
    "Marsh Harrier": "raptor",
    Osprey: "raptor",
    Sparrowhawk: "raptor",
    Vulture: "vulture",

    // owl (4) & horned-owl (2)
    "Brown Owl": "owl",
    "Great Grey Owl": "owl",
    "Little Owl": "owl",
    "Snowy Owl": "owl",
    "Eagle Owl": "horned-owl",
    "Scops Owl": "horned-owl",

    // waterfowl & seabirds (4)
    "Black Swan": "swan",
    "White Swan": "swan",
    Heron: "heron",
    Albatross: "albatross",

    // rodent & insectivore (9)
    "Field Mouse": "mouse",
    Rat: "mouse",
    Vole: "mouse",
    "Wood Mouse": "mouse",
    "Grey Squirrel": "squirrel",
    "Red Squirrel": "squirrel",
    Hedgehog: "hedgehog",
    Mole: "mole",
    Shrew: "shrew",

    // mustelid (7)
    Mink: "weasel",
    "Pine Marten": "weasel",
    Polecat: "weasel",
    Stoat: "weasel",
    Weasel: "weasel",
    Otter: "otter",
    Badger: "badger",

    // snake (6)
    Adder: "snake",
    "Black Mamba": "snake",
    "Grass Snake": "snake",
    Python: "snake",
    "King Cobra": "cobra",
    Rattlesnake: "rattlesnake",

    // marine (5)
    Dolphin: "dolphin",
    Orca: "dolphin",
    Shark: "shark",
    Salmon: "salmon",
    Seal: "seal",

    // deer & antelope (4)
    Stag: "stag",
    Doe: "doe",
    Impala: "antelope",
    Oryx: "antelope",

    // bear (3)
    "Black Bear": "bear",
    "Brown Bear": "bear",
    "Polar Bear": "bear",

    // rabbit (3)
    "Brown Hare": "rabbit",
    "Mountain Hare": "rabbit",
    "Wild Rabbit": "rabbit",

    // canid & hyena (3)
    Wolf: "wolf",
    Fox: "fox",
    Hyena: "hyena",

    // rare & standalone fauna (19)
    Aardvark: "aardvark",
    "Abraxan Winged Horse": "abraxan-winged-horse",
    Bat: "bat",
    Buffalo: "buffalo",
    "Capuchin Monkey": "capuchin-monkey",
    Dragon: "dragon",
    Dragonfly: "dragonfly",
    Elephant: "elephant",
    Erumpent: "erumpent",
    "Fire Dwelling Salamander": "fire-dwelling-salamander",
    "Granian Winged Horse": "abraxan-winged-horse",
    Hippogriff: "hippogriff",
    Occamy: "occamy",
    Orangutan: "orangutan",
    Rhinoceros: "rhinoceros",
    Runespoor: "runespoor",
    Thestral: "thestral",
    Unicorn: "unicorn",
    "Wild Boar": "wild-boar",
} as const satisfies Record<string, string>;

export type PatronusIconKey =
    (typeof PATRONUS_CATEGORY_MAP)[keyof typeof PATRONUS_CATEGORY_MAP];

export const PATRONUS_CATEGORY_LABELS: Record<PatronusIconKey, string> = {
    horse: "Equine Spirit",
    "basset-hound": "Hound Guardian",
    beagle: "Hound Guardian",
    bloodhound: "Tracking Hound",
    borzoi: "Sighthound Spirit",
    "chow-dog": "Spitz Guardian",
    deerhound: "Sighthound Spirit",
    "fox-terrier": "Terrier Familiar",
    greyhound: "Sighthound Spirit",
    husky: "Nordic Canine",
    "ibizan-hound": "Sighthound Spirit",
    "irish-wolfhound": "Wolfhound Guardian",
    mastiff: "Molosser Guardian",
    mongrel: "Canine Guardian",
    newfoundland: "Water Dog Guardian",
    rottweiler: "Working Guardian",
    "st-bernard-dog": "Alpine Guardian",
    "west-highland-terrier": "Terrier Familiar",
    cat: "Feline Apparition",
    "fluffy-cat": "Longhair Feline",
    "manx-cat": "Tailless Feline",
    "sphynx-cat": "Hairless Feline",
    "wild-cat": "Forest Wildcat",
    cheetah: "Swift Pantherine",
    leopard: "Spotted Pantherine",
    lion: "Leonine Sovereign",
    lioness: "Leonine Huntress",
    lynx: "Tufted Lynx",
    tigress: "Striped Pantherine",
    songbird: "Woodland Songbird",
    corvid: "Corvid Sentinel",
    swallow: "Swift-Winged Avian",
    hummingbird: "Nectar Hoverer",
    kingfisher: "River Kingfisher",
    peacock: "Crested Peafowl",
    pheasant: "Plumed Gamebird",
    raptor: "Raptor Sentinel",
    vulture: "Soaring Scavenger",
    owl: "Nocturnal Owl",
    "horned-owl": "Tufted Owl",
    swan: "Graceful Waterfowl",
    heron: "Wading Heron",
    albatross: "Pelagic Glider",
    mouse: "Woodland Rodent",
    squirrel: "Arboreal Squirrel",
    hedgehog: "Spined Forager",
    mole: "Subterranean Burrower",
    shrew: "Tiny Insectivore",
    weasel: "Mustelid Spirit",
    otter: "River Mustelid",
    badger: "Earthbound Badger",
    snake: "Serpentine Spirit",
    cobra: "Hooded Serpent",
    rattlesnake: "Coiled Viper",
    dolphin: "Cetacean Spirit",
    shark: "Apex Pelagic",
    salmon: "River Swimmer",
    seal: "Pinniped Spirit",
    stag: "Antlered Stag",
    doe: "Cervine Spirit",
    antelope: "Horned Antelope",
    bear: "Ursine Guardian",
    rabbit: "Leporine Spirit",
    wolf: "Lupine Guardian",
    fox: "Vulpine Spirit",
    hyena: "Savanna Runner",
    aardvark: "Burrowing Forager",
    "abraxan-winged-horse": "Winged Equine",
    bat: "Nocturnal Chiropteran",
    buffalo: "Horned Bovid",
    "capuchin-monkey": "Arboreal Primate",
    dragon: "Draconic Guardian",
    dragonfly: "Iridescent Odonate",
    elephant: "Tusked Pachyderm",
    erumpent: "Horned Magical Beast",
    "fire-dwelling-salamander": "Flame-Born Amphibian",
    hippogriff: "Winged Hippogriff",
    occamy: "Serpentine Avian",
    orangutan: "Great Ape Guardian",
    rhinoceros: "Armored Pachyderm",
    runespoor: "Three-Headed Serpent",
    thestral: "Shadow-Winged Steed",
    unicorn: "Horned Equine Spirit",
    "wild-boar": "Tusker Boar",
};

export const ALL_PATRONUS_NAMES: string[] = Object.keys(
    PATRONUS_CATEGORY_MAP
).sort((a, b) => a.localeCompare(b));

export function getPatronusIconKey(
    name?: string | null
): PatronusIconKey | null {
    if (!name) return null;
    const trimmed = name.trim();
    if (Object.prototype.hasOwnProperty.call(PATRONUS_CATEGORY_MAP, trimmed)) {
        return PATRONUS_CATEGORY_MAP[trimmed as keyof typeof PATRONUS_CATEGORY_MAP];
    }
    return null;
}

export interface PatronusSilhouetteProps
    extends React.HTMLAttributes<HTMLSpanElement> {
    iconKey: PatronusIconKey;
}

export function PatronusSilhouette({
                                       iconKey,
                                       className,
                                       ...props
                                   }: PatronusSilhouetteProps) {
    const maskUrl = `url("/patronuses/${iconKey}.svg")`;

    return (
        <span
            aria-hidden="true"
            className={cn("inline-flex items-center justify-center", className)}
            {...props}
        >
      <span
          className="size-full bg-current"
          style={{
              WebkitMaskImage: maskUrl,
              maskImage: maskUrl,
              WebkitMaskRepeat: "no-repeat",
              maskRepeat: "no-repeat",
              WebkitMaskPosition: "center",
              maskPosition: "center",
              WebkitMaskSize: "contain",
              maskSize: "contain",
          }}
      />
    </span>
    );
}