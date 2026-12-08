import { NextRequest, NextResponse } from "next/server";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import crypto from "node:crypto";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_VIDEO_BYTES = 100 * 1024 * 1024; // 100 MB

const ALLOWED_TYPES: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
    // "video/mp4": "mp4",
    // "video/webm": "webm",
    // "video/quicktime": "mov",
};

const r2 = new S3Client({
    region: "auto",
    endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY_ID!,
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
    },
    // Prevents AWS SDK v3 from injecting CRC32 checksum headers that break browser PUTs to R2
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
});

const RAW_BACKEND_URL = (
    process.env.BACKEND_URL ?? "http://localhost:8081/api/v1"
).replace(/\/+$/, "");

const API_BASE = RAW_BACKEND_URL.endsWith("/api/v1")
    ? RAW_BACKEND_URL
    : `${RAW_BACKEND_URL}/api/v1`;

async function getAuthenticatedUserId(authHeader: string | null): Promise<string | null> {
    if (!authHeader) return null;
    try {
        const res = await fetch(`${API_BASE}/users/me`, {
            headers: { Authorization: authHeader },
            cache: "no-store",
        });
        if (!res.ok) return null;
        const json = await res.json();
        const user = json?.data ?? json;
        return user?.id ?? null;
    } catch {
        return null;
    }
}

export async function POST(req: NextRequest) {
    const userId = await getAuthenticatedUserId(req.headers.get("authorization"));
    if (!userId) {
        return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    let body: { contentType?: string; fileSize?: number; folder?: string };

    try {
        body = await req.json();
    } catch {
        return NextResponse.json({ message: "Invalid JSON body" }, { status: 400 });
    }

    const contentType = body.contentType?.trim().toLowerCase() ?? "";
    const fileSize = Number(body.fileSize ?? 0);
    const ext = ALLOWED_TYPES[contentType];

    if (!ext) {
        return NextResponse.json(
            { message: "Unsupported format. Use JPEG, PNG, WebP, GIF, MP4, WebM, or MOV." },
            { status: 400 }
        );
    }

    const isVideo = contentType.startsWith("video/");
    const maxBytes = isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
    if (fileSize <= 0 || fileSize > maxBytes) {
        return NextResponse.json(
            {
                message: isVideo
                    ? "Videos must be 100 MB or smaller."
                    : "Images must be 10 MB or smaller.",
            },
            { status: 413 }
        );
    }

    const folder = body.folder === "avatars" ? "avatars" : "posts";
    if (folder === "avatars" && !contentType.startsWith("image/")) {
        return NextResponse.json(
            { message: "Profile photos must be JPEG, PNG, WebP, or GIF." },
            { status: 400 }
        );
    }

    const key = `${folder}/${userId}/${crypto.randomUUID()}.${ext}`;

    const command = new PutObjectCommand({
        Bucket: process.env.R2_BUCKET_NAME!,
        Key: key,
        ContentType: contentType,
    });

    const uploadUrl = await getSignedUrl(r2, command, { expiresIn: 300 });
    const publicBase = (
        process.env.R2_PUBLIC_BASE_URL ?? "https://dailyprophet-posts.srinjaydg.in"
    ).replace(/\/+$/, "");

    return NextResponse.json({
        uploadUrl,
        publicUrl: `${publicBase}/${key}`,
        key,
    });
}