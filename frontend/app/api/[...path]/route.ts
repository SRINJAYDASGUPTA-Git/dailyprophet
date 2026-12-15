import { NextRequest, NextResponse } from "next/server";
import { proxyToBackend } from "@/lib/backend-proxy";

// Only expose intended Spring Boot namespaces (blocks probing e.g. /actuator)
const ALLOWED_PREFIXES = new Set([
    "auth",
    "users",
    "posts",
    "comments",
    "houses",
    "wands",
    "patronusCharms",
    "messages",
    "notifications",
]);

type RouteContext = { params: Promise<{ path: string[] }> };

async function handle(req: NextRequest, { params }: RouteContext) {
    const { path } = await params;

    if (!path.length || !ALLOWED_PREFIXES.has(path[0])) {
        return NextResponse.json({ message: "Not found" }, { status: 404 });
    }

    return proxyToBackend(req, `/${path.join("/")}`, req.method);
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;