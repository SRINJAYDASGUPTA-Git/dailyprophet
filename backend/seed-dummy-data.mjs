/**
 * Daily Prophet Dummy Seeder
 *
 * Usage:
 *   1) node seed-dummy-data.mjs --register
 *   2) Enable the seeded users in PostgreSQL (SQL printed at end of step 1)
 *   3) node seed-dummy-data.mjs --seed
 *
 * Optional:
 *   API_BASE=http://localhost:8080/api/v1 node seed-dummy-data.mjs --seed
 */

const CONFIG = {
    // Change this to your Spring Boot base URL (or pass API_BASE env var)
    baseUrl: process.env.API_BASE ?? "http://localhost:8081/api/v1",

    // Adjust paths if your controllers differ
    endpoints: {
        register: "/auth/register",
        login: "/auth/login",
        createPost: "/posts", // e.g. POST /posts
        likePost: (postId) => `/posts/${postId}/like`,
        savePost: (postId) => `/posts/${postId}/save`,
        commentPost: (postId) => `/comments/${postId}`, // or /posts/${postId}/comments
        followUser: (userId) => `/users/follow/${userId}`,
    },

    // Set to true if your API wraps responses like { data: { access_token } }
    // Set to false if Spring Boot returns { access_token } directly
    extractToken: (json) =>
        json?.access_token ?? json?.data?.access_token ?? json?.token ?? null,

    extractPostId: (json) => json?.id ?? json?.data?.id ?? null,

    // Toggle optional secondary actions once you verify their routes
    seedInteractions: false,
};

const SHARED_PASSWORD = "Password@123";

const DUMMY_USERS = [
    {
        name: "Hermione Granger",
        username: "hgranger",
        email: "hermione.seed@dailyprophet.test",
        imageUrl: "https://api.dicebear.com/9.x/notionists/svg?seed=Hermione",
    },
    {
        name: "Luna Lovegood",
        username: "quibbler_luna",
        email: "luna.seed@dailyprophet.test",
        imageUrl: "https://api.dicebear.com/9.x/notionists/svg?seed=Luna",
    },
    {
        name: "Remus Lupin",
        username: "moony_archives",
        email: "remus.seed@dailyprophet.test",
        imageUrl: "https://api.dicebear.com/9.x/notionists/svg?seed=Remus",
    },
    {
        name: "Fred Weasley",
        username: "diagon_tricks",
        email: "fred.seed@dailyprophet.test",
        imageUrl: "https://api.dicebear.com/9.x/notionists/svg?seed=Fred",
    },
    {
        name: "Minerva McGonagall",
        username: "prof_mcgonagall",
        email: "minerva.seed@dailyprophet.test",
        imageUrl: "https://api.dicebear.com/9.x/notionists/svg?seed=Minerva",
    },
];

// Mix of text-only, 1-image, 2-image (diptych), 4-image (spread), and long-caption posts
const DUMMY_POSTS = [
    {
        authorUsername: "hgranger",
        caption:
            "Late-evening notes from the Restricted Section: the 1743 archive indices have finally been cross-referenced. Expect the full column in tomorrow morning's edition.",
        mediaUrls: [],
    },
    {
        authorUsername: "moony_archives",
        caption:
            "Rain against the library lancet windows, lukewarm tea, and a stack of parchment that refuses to grade itself.",
        mediaUrls: [
            "https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=1200&q=80",
        ],
    },
    {
        authorUsername: "quibbler_luna",
        caption:
            "Two sightings near the edge of the Forbidden Forest before dawn. Nobody believes the mist moves clockwise on Thursdays, yet here are both plates.",
        mediaUrls: [
            "https://images.unsplash.com/photo-1511497584788-876760111969?auto=format&fit=crop&w=1000&q=80",
            "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=1000&q=80",
        ],
    },
    {
        authorUsername: "diagon_tricks",
        caption:
            "Morning dispatch from 93 Diagon Alley: the prototype Extendable Ears survived three floor-drops, one teapot incident, and a very unimpressed owl. Full field report below.\n\nWe recalibrated the brass coils overnight so they no longer pick up static from nearby Floo fireplaces. Anyone testing batch #04 near Hogsmeade—send back your latency notes before Friday's print deadline so we can publish the errata.",
        mediaUrls: [
            "https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=1000&q=80",
            "https://images.unsplash.com/photo-1513542789411-b6a5d4f31634?auto=format&fit=crop&w=1000&q=80",
            "https://images.unsplash.com/photo-1481627834876-b7833e8f5570?auto=format&fit=crop&w=1000&q=80",
            "https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?auto=format&fit=crop&w=1000&q=80",
        ],
    },
    {
        authorUsername: "prof_mcgonagall",
        caption:
            "A brief reminder to all correspondents: Transfiguration essays are due at dawn, not whenever the Owlery happens to clear its backlog.",
        mediaUrls: [],
    },
    {
        authorUsername: "hgranger",
        caption:
            "Found an uncatalogued broadsheet clipping tucked inside an old copy of Hogwarts: A History. The typography from the 1890s press runs holds up remarkably well.",
        mediaUrls: [
            "https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&w=1200&q=80",
        ],
    },
];

const SAMPLE_COMMENTS = [
    "Brilliant find—clipping this for later.",
    "Finally someone put this in print!",
    "Wait until the Owlery hears about this.",
    "The lighting on plate 01 is unreal.",
];

async function request(path, { method = "GET", body, token } = {}) {
    const headers = { "Content-Type": "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch(`${CONFIG.baseUrl}${path}`, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
    });

    const text = await res.text();
    let json = null;
    try {
        json = text ? JSON.parse(text) : null;
    } catch {
        json = { raw: text };
    }

    return { ok: res.ok, status: res.status, json };
}

async function registerUsers() {
    console.log(`\nRegistering ${DUMMY_USERS.length} dummy users at ${CONFIG.baseUrl}...\n`);

    for (const u of DUMMY_USERS) {
        const res = await request(CONFIG.endpoints.register, {
            method: "POST",
            body: {
                name: u.name,
                username: u.username,
                email: u.email,
                password: SHARED_PASSWORD,
                imageUrl: u.imageUrl,
            },
        });

        if (res.ok) {
            console.log(`  [OK]   Registered @${u.username} (${u.email})`);
        } else {
            console.log(
                `  [SKIP] @${u.username} -> HTTP ${res.status}:`,
                res.json?.message ?? res.json?.raw ?? res.json
            );
        }
    }

    const emailList = DUMMY_USERS.map((u) => `'${u.email}'`).join(", ");
    console.log("\nNext step: enable these users in your DB (adjust table/column name if needed):");
    console.log(
        `\n  UPDATE users SET enabled = true WHERE email IN (${emailList});\n`
    );
    console.log("Then run:  node seed-dummy-data.mjs --seed\n");
}

async function seedPosts() {
    console.log(`\nLogging in dummy users and seeding posts at ${CONFIG.baseUrl}...\n`);

    // 1. Login all dummy users
    const tokensByUsername = new Map();
    for (const u of DUMMY_USERS) {
        const res = await request(CONFIG.endpoints.login, {
            method: "POST",
            body: { email: u.email, password: SHARED_PASSWORD },
        });

        const token = CONFIG.extractToken(res.json);
        if (res.ok && token) {
            tokensByUsername.set(u.username, token);
            console.log(`  [AUTH] Logged in @${u.username}`);
        } else {
            console.log(
                `  [FAIL] Could not log in @${u.username} (HTTP ${res.status}) — is the account enabled?`,
                res.json?.message ?? ""
            );
        }
    }

    if (tokensByUsername.size === 0) {
        console.error("\nNo users could log in. Make sure you ran --register and enabled them in DB.");
        process.exit(1);
    }

    // 2. Create posts
    const createdPostIds = [];
    console.log("");
    for (const post of DUMMY_POSTS) {
        const token = tokensByUsername.get(post.authorUsername);
        if (!token) continue;

        const res = await request(CONFIG.endpoints.createPost, {
            method: "POST",
            token,
            body: {
                caption: post.caption,
                mediaUrls: post.mediaUrls,
            },
        });

        if (res.ok) {
            const id = CONFIG.extractPostId(res.json);
            if (id) createdPostIds.push(id);
            console.log(
                `  [POST] @${post.authorUsername} (${post.mediaUrls.length} media) -> id=${id ?? "created"}`
            );
        } else {
            console.log(
                `  [ERR]  Post by @${post.authorUsername} failed (HTTP ${res.status}):`,
                res.json?.message ?? res.json?.raw ?? res.json
            );
        }
    }

    // 3. Optional cross-likes & comments
    if (CONFIG.seedInteractions && createdPostIds.length > 0) {
        console.log("\nSeeding sample likes & comments...");
        const entries = [...tokensByUsername.entries()];

        for (const postId of createdPostIds) {
            for (const [username, token] of entries) {
                if (Math.random() < 0.7) {
                    await request(CONFIG.endpoints.likePost(postId), {
                        method: "POST",
                        token,
                    });
                }
                if (Math.random() < 0.35) {
                    const text =
                        SAMPLE_COMMENTS[Math.floor(Math.random() * SAMPLE_COMMENTS.length)];
                    await request(CONFIG.endpoints.commentPost(postId), {
                        method: "POST",
                        token,
                        body: { content: text },
                    });
                    console.log(`  [CMT]  @${username} commented on ${postId}`);
                }
            }
        }
    }

    console.log("\nDone! Dummy credentials (all enabled users):");
    console.log(`  Password: ${SHARED_PASSWORD}`);
    DUMMY_USERS.forEach((u) => console.log(`  - ${u.email} (@${u.username})`));
    console.log("");
}

const arg = process.argv[2];
if (arg === "--register") {
    registerUsers();
} else if (arg === "--seed") {
    seedPosts();
} else {
    console.log("Usage:");
    console.log("  node seed-dummy-data.mjs --register   # Step 1: register dummy accounts");
    console.log("  node seed-dummy-data.mjs --seed       # Step 2: create dummy posts");
}