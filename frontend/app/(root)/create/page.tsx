"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
    AlertCircle,
    ArrowLeft,
    ArrowRight,
    CheckCircle2,
    Feather,
    Film,
    ImagePlus,
    Loader2,
    RotateCcw,
    Sparkles,
    UploadCloud,
    X,
} from "lucide-react";

import axiosInstance from "@/utils/axiosInstance";
import { uploadMediaToR2 } from "@/lib/r2-upload";
import { useUser } from "@/providers/UserContext";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";

const MAX_CAPTION_LENGTH = 5000;
const MAX_MEDIA_FILES = 6;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_VIDEO_BYTES = 100 * 1024 * 1024; // 100 MB

const ACCEPTED_MIME_TYPES = new Set([
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    // "video/mp4",
    // "video/webm",
    // "video/quicktime",
]);

const ACCEPT_ATTR = Array.from(ACCEPTED_MIME_TYPES).join(",");

type UploadStatus = "queued" | "uploading" | "done" | "error";

interface QueuedMedia {
    id: string;
    file: File;
    previewUrl: string;
    kind: "image" | "video";
    status: UploadStatus;
    progress: number;
    uploadedUrl?: string;
    error?: string;
}

function makeLocalId(): string {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
        return crypto.randomUUID();
    }
    return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function formatBytes(bytes: number): string {
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getInitials(name?: string): string {
    if (!name) return "DP";
    return name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase())
        .join("");
}

export default function CreateDispatchPage() {
    const router = useRouter();
    const { user } = useUser();

    const [caption, setCaption] = useState("");
    const [mediaItems, setMediaItems] = useState<QueuedMedia[]>([]);
    const [isDragging, setIsDragging] = useState(false);
    const [isPublishing, setIsPublishing] = useState(false);
    const [publishStage, setPublishStage] = useState<
        "idle" | "uploading" | "saving"
    >("idle");

    const fileInputRef = useRef<HTMLInputElement>(null);
    const previewUrlsRef = useRef<Set<string>>(new Set());

    // Clean up all object URLs on unmount
    useEffect(() => {
        const urls = previewUrlsRef.current;
        return () => {
            urls.forEach((url) => URL.revokeObjectURL(url));
            urls.clear();
        };
    }, []);

    const addFiles = (incomingList: FileList | File[]) => {
        const incoming = Array.from(incomingList);
        if (incoming.length === 0) return;

        const remainingSlots = MAX_MEDIA_FILES - mediaItems.length;
        if (remainingSlots <= 0) {
            toast.add({
                title: `Limit of ${MAX_MEDIA_FILES} plates reached`,
                description: "Remove an existing plate before attaching another.",
                type: "info",
            });
            return;
        }

        const accepted: QueuedMedia[] = [];
        const rejectedMessages: string[] = [];

        for (const file of incoming) {
            if (accepted.length >= remainingSlots) {
                rejectedMessages.push(
                    `Only ${MAX_MEDIA_FILES} plates can be attached per dispatch.`
                );
                break;
            }

            const mime = file.type.toLowerCase();
            if (!ACCEPTED_MIME_TYPES.has(mime)) {
                rejectedMessages.push(`${file.name}: unsupported file format.`);
                continue;
            }

            const isVideo = mime.startsWith("video/");
            const maxSize = isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
            if (file.size > maxSize) {
                rejectedMessages.push(
                    `${file.name}: exceeds ${isVideo ? "100 MB video" : "10 MB image"} limit.`
                );
                continue;
            }

            const previewUrl = URL.createObjectURL(file);
            previewUrlsRef.current.add(previewUrl);

            accepted.push({
                id: makeLocalId(),
                file,
                previewUrl,
                kind: isVideo ? "video" : "image",
                status: "queued",
                progress: 0,
            });
        }

        if (accepted.length > 0) {
            setMediaItems((prev) => [...prev, ...accepted]);
        }

        if (rejectedMessages.length > 0) {
            toast.add({
                title: "Some files were skipped",
                description: rejectedMessages[0],
                type: "error",
            });
        }
    };

    const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files) {
            addFiles(e.target.files);
            e.target.value = "";
        }
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        if (!isPublishing) setIsDragging(true);
    };

    const handleDragLeave = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
        if (isPublishing) return;
        if (e.dataTransfer.files?.length) {
            addFiles(e.dataTransfer.files);
        }
    };

    const removeItem = (id: string) => {
        if (isPublishing) return;
        setMediaItems((prev) => {
            const target = prev.find((item) => item.id === id);
            if (target) {
                URL.revokeObjectURL(target.previewUrl);
                previewUrlsRef.current.delete(target.previewUrl);
            }
            return prev.filter((item) => item.id !== id);
        });
    };

    const moveItem = (index: number, direction: -1 | 1) => {
        if (isPublishing) return;
        const nextIdx = index + direction;
        if (nextIdx < 0 || nextIdx >= mediaItems.length) return;

        setMediaItems((prev) => {
            const copy = [...prev];
            const [moved] = copy.splice(index, 1);
            copy.splice(nextIdx, 0, moved);
            return copy;
        });
    };

    const updateMediaItem = (id: string, patch: Partial<QueuedMedia>) => {
        setMediaItems((prev) =>
            prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
        );
    };

    const uploadSingleItem = async (item: QueuedMedia): Promise<string> => {
        if (item.status === "done" && item.uploadedUrl) {
            return item.uploadedUrl;
        }

        updateMediaItem(item.id, { status: "uploading", progress: 0, error: undefined });

        try {
            const publicUrl = await uploadMediaToR2(item.file, (percent) => {
                updateMediaItem(item.id, { progress: percent });
            });

            updateMediaItem(item.id, {
                status: "done",
                progress: 100,
                uploadedUrl: publicUrl,
            });
            return publicUrl;
        } catch (err: any) {
            const message =
                err?.response?.data?.message || err?.message || "Upload failed";
            updateMediaItem(item.id, { status: "error", error: message });
            throw new Error(`${item.file.name}: ${message}`);
        }
    };

    const retrySingleUpload = async (item: QueuedMedia) => {
        if (isPublishing) return;
        try {
            await uploadSingleItem(item);
            toast.add({
                title: "Plate uploaded",
                description: `${item.file.name} is ready for print.`,
                type: "success",
            });
        } catch (err: any) {
            toast.add({
                title: "Retry failed",
                description: err?.message ?? "Could not upload media.",
                type: "error",
            });
        }
    };

    const trimmedCaption = caption.trim();
    const canPublish =
        !isPublishing && (trimmedCaption.length > 0 || mediaItems.length > 0);

    const handlePublish = async (e?: React.FormEvent) => {
        e?.preventDefault();
        if (!canPublish) return;

        setIsPublishing(true);

        try {
            let mediaUrls: string[] = [];

            // 1. Upload all pending/failed plates directly to Cloudflare R2
            if (mediaItems.length > 0) {
                setPublishStage("uploading");

                const settled = await Promise.allSettled(
                    mediaItems.map((item) => uploadSingleItem(item))
                );

                const failed = settled.filter(
                    (r): r is PromiseRejectedResult => r.status === "rejected"
                );

                if (failed.length > 0) {
                    toast.add({
                        title: `${failed.length} plate${failed.length > 1 ? "s" : ""} failed to upload`,
                        description:
                            "Fix or remove the failed plate(s) and publish again — completed plates are kept.",
                        type: "error",
                    });
                    return;
                }

                mediaUrls = settled.map(
                    (r) => (r as PromiseFulfilledResult<string>).value
                );
            }

            // 2. Save dispatch record to Spring Boot PostgreSQL
            setPublishStage("saving");
            await axiosInstance.post("/posts", {
                caption: trimmedCaption,
                mediaUrls,
            });

            toast.add({
                title: "Dispatch published",
                description: "Your column is now live on the Front Page.",
                type: "success",
            });

            router.push("/dashboard");
            router.refresh();
        } catch (err: any) {
            toast.add({
                title: "Could not publish dispatch",
                description:
                    err?.response?.data?.message ||
                    err?.message ||
                    "Please try again in a moment.",
                type: "error",
            });
        } finally {
            setIsPublishing(false);
            setPublishStage("idle");
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
        if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && canPublish) {
            e.preventDefault();
            void handlePublish();
        }
    };

    return (
        <div className="mx-auto w-full max-w-2xl space-y-6">
            {/* Masthead */}
            <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
                <div>
                    <p className="font-mono text-[10px] tracking-[0.22em] text-gold uppercase">
                        Typesetting Desk
                    </p>
                    <h1 className="mt-0.5 font-display text-2xl font-semibold tracking-wide text-foreground">
                        New Dispatch
                    </h1>
                </div>

                <Link
                    href="/dashboard"
                    className="inline-flex h-8 items-center gap-1.5 rounded-sm border border-border bg-card/70 px-3 font-mono text-[11px] tracking-wider text-muted-foreground uppercase transition-colors hover:border-gold/50 hover:text-foreground"
                >
                    <ArrowLeft className="size-3.5" />
                    Back to Feed
                </Link>
            </header>

            {/* Editorial Composer Card */}
            <form
                onSubmit={handlePublish}
                className="overflow-hidden rounded-sm border border-border bg-card text-card-foreground shadow-sm"
            >
                {/* Double Broadsheet Top Rule */}
                <div className="border-t-[3px] border-foreground/80 pt-[2px]">
                    <div className="border-t border-gold/60" />
                </div>

                <div className="space-y-5 p-5 sm:p-7">
                    {/* Correspondent Byline */}
                    <div className="flex items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                            <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-gold/70 bg-background p-[2px]">
                                {user?.imageUrl ? (
                                    <img
                                        src={user.imageUrl}
                                        alt={user.name ?? "Correspondent"}
                                        className="size-full rounded-full object-cover"
                                    />
                                ) : (
                                    <div className="flex size-full items-center justify-center rounded-full font-serif text-xs font-semibold text-gold">
                                        {getInitials(user?.name)}
                                    </div>
                                )}
                            </div>

                            <div className="min-w-0">
                                <p className="truncate font-serif text-[15px] font-semibold text-card-foreground">
                                    {user?.name ?? "Correspondent"}
                                </p>
                                <p className="truncate font-mono text-[11px] text-muted-foreground">
                                    @{user?.username ?? "wizard"} · Filing to Front Page
                                </p>
                            </div>
                        </div>

                        <span className="hidden items-center gap-1 rounded-sm border border-gold/35 bg-gold/10 px-2 py-0.5 font-mono text-[10px] tracking-widest text-gold uppercase sm:inline-flex">
              <Sparkles className="size-3" />
              Draft
            </span>
                    </div>

                    {/* Column Body Input */}
                    <div>
                        <label htmlFor="dispatch-caption" className="sr-only">
                            Dispatch text
                        </label>
                        <textarea
                            id="dispatch-caption"
                            value={caption}
                            onChange={(e) => setCaption(e.target.value)}
                            onKeyDown={handleKeyDown}
                            maxLength={MAX_CAPTION_LENGTH}
                            disabled={isPublishing}
                            rows={mediaItems.length > 0 ? 4 : 6}
                            placeholder="Write your dispatch for the Wizarding World..."
                            className={`w-full resize-y rounded-sm border border-border/80 bg-background/50 p-4 text-card-foreground placeholder:text-muted-foreground/70 focus:border-gold focus:outline-none disabled:opacity-60 ${
                                mediaItems.length === 0
                                    ? "border-l-2 border-l-gold font-serif text-[17px] leading-relaxed"
                                    : "text-[15px] leading-relaxed"
                            }`}
                        />
                        <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] tracking-wider text-muted-foreground">
                            <span>Ctrl / ⌘ + Enter to publish</span>
                            <span
                                className={`tabular-nums ${
                                    caption.length > MAX_CAPTION_LENGTH * 0.9 ? "text-gold" : ""
                                }`}
                            >
                {caption.length.toLocaleString()} /{" "}
                                {MAX_CAPTION_LENGTH.toLocaleString()}
              </span>
                        </div>
                    </div>

                    {/* Drag-and-Drop Media Plate Zone */}
                    <div className="space-y-3">
                        <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] tracking-[0.2em] text-muted-foreground uppercase">
                Photographic & Moving Plates ({mediaItems.length}/
                  {MAX_MEDIA_FILES})
              </span>
                            {mediaItems.length > 1 && (
                                <span className="font-mono text-[10px] text-muted-foreground">
                  Plate 01 leads the spread
                </span>
                            )}
                        </div>

                        <div
                            onDragOver={handleDragOver}
                            onDragLeave={handleDragLeave}
                            onDrop={handleDrop}
                            onClick={() => !isPublishing && fileInputRef.current?.click()}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                                if ((e.key === "Enter" || e.key === " ") && !isPublishing) {
                                    e.preventDefault();
                                    fileInputRef.current?.click();
                                }
                            }}
                            className={`group flex cursor-pointer flex-col items-center justify-center rounded-sm border border-dashed px-5 py-7 text-center transition-colors ${
                                isDragging
                                    ? "border-gold bg-gold/10"
                                    : "border-border bg-background/40 hover:border-gold/60 hover:bg-gold/5"
                            } ${isPublishing ? "pointer-events-none opacity-60" : ""}`}
                        >
                            <input
                                ref={fileInputRef}
                                type="file"
                                multiple
                                accept={ACCEPT_ATTR}
                                onChange={handleFileInputChange}
                                className="hidden"
                            />

                            <div className="flex size-10 items-center justify-center rounded-full border border-gold/40 bg-card text-gold transition-transform group-hover:scale-105">
                                <UploadCloud className="size-5" />
                            </div>

                            <p className="mt-3 font-serif text-sm font-medium text-foreground">
                                Drop images or videos here, or{" "}
                                <span className="text-gold underline underline-offset-4">
                  browse files
                </span>
                            </p>
                            <p className="mt-1 font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
                                JPEG · PNG · WebP · GIF (10 MB) · MP4 · WebM · MOV (100 MB)
                            </p>
                        </div>

                        {/* Queued Media Preview Grid */}
                        {mediaItems.length > 0 && (
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                {mediaItems.map((item, idx) => (
                                    <div
                                        key={item.id}
                                        className={`overflow-hidden rounded-sm border bg-background/70 ${
                                            item.status === "error"
                                                ? "border-destructive/60"
                                                : item.status === "done"
                                                    ? "border-gold/50"
                                                    : "border-border"
                                        }`}
                                    >
                                        {/* Preview Frame */}
                                        <div className="relative aspect-[16/10] w-full overflow-hidden bg-zinc-950">
                                            {item.kind === "video" ? (
                                                <video
                                                    src={item.previewUrl}
                                                    muted
                                                    playsInline
                                                    controls
                                                    className="size-full object-cover"
                                                />
                                            ) : (
                                                <img
                                                    src={item.previewUrl}
                                                    alt={`Plate ${idx + 1}`}
                                                    className="size-full object-cover"
                                                />
                                            )}

                                            {/* Top Left Plate Index & Kind */}
                                            <div className="pointer-events-none absolute top-2 left-2 flex items-center gap-1.5 rounded-xs border border-gold/40 bg-zinc-950/80 px-2 py-0.5 font-mono text-[10px] tracking-widest text-gold uppercase backdrop-blur">
                                                {item.kind === "video" ? (
                                                    <Film className="size-3" />
                                                ) : (
                                                    <ImagePlus className="size-3" />
                                                )}
                                                Fig. 0{idx + 1}
                                            </div>

                                            {/* Top Right Controls */}
                                            {!isPublishing && (
                                                <div className="absolute top-2 right-2 flex items-center gap-1">
                                                    {idx > 0 && (
                                                        <button
                                                            type="button"
                                                            onClick={() => moveItem(idx, -1)}
                                                            title="Move plate earlier"
                                                            className="inline-flex size-7 items-center justify-center rounded-xs border border-white/15 bg-zinc-950/80 text-zinc-200 backdrop-blur transition-colors hover:border-gold hover:text-gold"
                                                        >
                                                            <ArrowLeft className="size-3.5" />
                                                        </button>
                                                    )}
                                                    {idx < mediaItems.length - 1 && (
                                                        <button
                                                            type="button"
                                                            onClick={() => moveItem(idx, 1)}
                                                            title="Move plate later"
                                                            className="inline-flex size-7 items-center justify-center rounded-xs border border-white/15 bg-zinc-950/80 text-zinc-200 backdrop-blur transition-colors hover:border-gold hover:text-gold"
                                                        >
                                                            <ArrowRight className="size-3.5" />
                                                        </button>
                                                    )}
                                                    <button
                                                        type="button"
                                                        onClick={() => removeItem(item.id)}
                                                        title="Remove plate"
                                                        className="inline-flex size-7 items-center justify-center rounded-xs border border-white/15 bg-zinc-950/80 text-zinc-200 backdrop-blur transition-colors hover:border-destructive hover:text-destructive"
                                                    >
                                                        <X className="size-3.5" />
                                                    </button>
                                                </div>
                                            )}

                                            {/* Uploading Overlay */}
                                            {item.status === "uploading" && (
                                                <div className="absolute inset-0 flex flex-col items-center justify-center bg-zinc-950/65 px-4 backdrop-blur-[1px]">
                                                    <Loader2 className="size-5 animate-spin text-gold" />
                                                    <span className="mt-2 font-mono text-xs font-semibold text-gold tabular-nums">
                            {item.progress}%
                          </span>
                                                </div>
                                            )}
                                        </div>

                                        {/* File Meta + Live Progress Strip */}
                                        <div className="space-y-1.5 px-3 py-2">
                                            <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                        <span className="truncate text-foreground/90">
                          {item.file.name}
                        </span>
                                                <span className="shrink-0 text-muted-foreground tabular-nums">
                          {formatBytes(item.file.size)}
                        </span>
                                            </div>

                                            {item.status === "uploading" && (
                                                <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
                                                    <div
                                                        className="h-full bg-gold transition-all duration-150"
                                                        style={{ width: `${item.progress}%` }}
                                                    />
                                                </div>
                                            )}

                                            {item.status === "done" && (
                                                <p className="flex items-center gap-1 font-mono text-[10px] tracking-wider text-gold uppercase">
                                                    <CheckCircle2 className="size-3" />
                                                    Uploaded to R2
                                                </p>
                                            )}

                                            {item.status === "error" && (
                                                <div className="flex items-center justify-between gap-2">
                                                    <p className="flex min-w-0 items-center gap-1 truncate font-mono text-[10px] text-destructive">
                                                        <AlertCircle className="size-3 shrink-0" />
                                                        <span className="truncate">
                              {item.error ?? "Upload failed"}
                            </span>
                                                    </p>
                                                    {!isPublishing && (
                                                        <button
                                                            type="button"
                                                            onClick={() => void retrySingleUpload(item)}
                                                            className="inline-flex shrink-0 items-center gap-1 font-mono text-[10px] tracking-wider text-gold uppercase hover:underline"
                                                        >
                                                            <RotateCcw className="size-3" />
                                                            Retry
                                                        </button>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* Footer Action Bar */}
                <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-background/40 px-5 py-3.5 sm:px-7">
                    <p className="font-mono text-[10px] tracking-widest text-muted-foreground uppercase">
                        {publishStage === "uploading"
                            ? "Uploading plates directly to R2..."
                            : publishStage === "saving"
                                ? "Setting lead type & publishing..."
                                : "Ready for press"}
                    </p>

                    <div className="flex items-center gap-2">
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={isPublishing}
                            onClick={() => router.back()}
                            className="rounded-sm font-mono text-[11px] tracking-wider uppercase"
                        >
                            Cancel
                        </Button>

                        <Button
                            type="submit"
                            size="sm"
                            disabled={!canPublish}
                            className="h-9 gap-2 rounded-sm px-4 font-mono text-[11px] font-semibold tracking-wider uppercase"
                        >
                            {isPublishing ? (
                                <>
                                    <Loader2 className="size-3.5 animate-spin" />
                                    {publishStage === "uploading"
                                        ? "Uploading..."
                                        : "Publishing..."}
                                </>
                            ) : (
                                <>
                                    <Feather className="size-3.5" />
                                    Publish Dispatch
                                </>
                            )}
                        </Button>
                    </div>
                </footer>
            </form>
        </div>
    );
}