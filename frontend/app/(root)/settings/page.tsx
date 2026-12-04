"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
    AlertCircle,
    ArrowLeft,
    Camera,
    Check,
    CheckCircle2,
    Link2,
    Loader2,
    RotateCcw,
    Save,
    Shield,
    Trash2,
    User2,
    XCircle,
} from "lucide-react";

import axiosInstance from "@/utils/axiosInstance";
import { uploadMediaToR2 } from "@/lib/r2-upload";
import { useUser } from "@/providers/UserContext";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import type { UserFullResponse } from "@/types";

const MAX_NAME_LENGTH = 60;
const MAX_USERNAME_LENGTH = 30;
const MAX_BIO_LENGTH = 300;
const MAX_AVATAR_BYTES = 10 * 1024 * 1024; // 10 MB

const USERNAME_RE = /^[a-zA-Z0-9._]{3,30}$/;
const ALLOWED_AVATAR_TYPES = new Set([
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
]);

interface ProfileFormState {
    name: string;
    username: string;
    bio: string;
    imageUrl: string;
}

type UsernameStatus = "idle" | "invalid" | "checking" | "available" | "taken";

function getInitials(name?: string): string {
    if (!name) return "DP";
    return name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase())
        .join("");
}

function SettingsSkeleton() {
    return (
        <div className="animate-pulse overflow-hidden rounded-sm border border-border bg-card">
            <div className="border-t-[3px] border-border pt-0.5">
                <div className="border-t border-gold/25" />
            </div>
            <div className="space-y-6 p-6 sm:p-8">
                <div className="flex items-center gap-4">
                    <div className="size-24 shrink-0 rounded-full bg-muted" />
                    <div className="space-y-2.5">
                        <div className="h-4 w-36 rounded-xs bg-muted" />
                        <div className="h-3 w-52 rounded-xs bg-muted" />
                        <div className="h-8 w-28 rounded-sm bg-muted" />
                    </div>
                </div>
                <div className="space-y-4 border-t border-border pt-6">
                    <div className="h-10 w-full rounded-sm bg-muted" />
                    <div className="h-10 w-full rounded-sm bg-muted" />
                    <div className="h-24 w-full rounded-sm bg-muted" />
                </div>
            </div>
        </div>
    );
}

export default function ProfileSettingsPage() {
    const router = useRouter();
    const userCtx = useUser() as ReturnType<typeof useUser> & {
        refreshUser?: () => Promise<void>;
        setUser?: (u: any) => void;
    };

    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [email, setEmail] = useState("");
    const [houseName, setHouseName] = useState<string | null>(null);

    const [initialForm, setInitialForm] = useState<ProfileFormState>({
        name: "",
        username: "",
        bio: "",
        imageUrl: "",
    });
    const [form, setForm] = useState<ProfileFormState>({
        name: "",
        username: "",
        bio: "",
        imageUrl: "",
    });

    // Staged avatar upload state
    const [pendingFile, setPendingFile] = useState<File | null>(null);
    const [pendingPreviewUrl, setPendingPreviewUrl] = useState<string | null>(
        null
    );
    const [avatarFailed, setAvatarFailed] = useState(false);
    const [uploadProgress, setUploadProgress] = useState<number>(0);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Username availability check state
    const [usernameStatus, setUsernameStatus] =
        useState<UsernameStatus>("idle");

    // Save state
    const [saving, setSaving] = useState(false);
    const [saveStage, setSaveStage] = useState<"idle" | "uploading" | "saving">(
        "idle"
    );

    // Clean up local object URL when replaced or unmounted
    useEffect(() => {
        return () => {
            if (pendingPreviewUrl) {
                URL.revokeObjectURL(pendingPreviewUrl);
            }
        };
    }, [pendingPreviewUrl]);

    const loadProfile = useCallback(async () => {
        setLoading(true);
        setLoadError(null);

        try {
            const res = await axiosInstance.get("/users/me");
            const data: UserFullResponse & { bio?: string } =
                res.data?.data ?? res.data;

            const loaded: ProfileFormState = {
                name: data.name ?? "",
                username: data.username ?? "",
                bio: data.bio ?? "",
                imageUrl: data.imageUrl ?? "",
            };

            setInitialForm(loaded);
            setForm(loaded);
            setEmail(data.email ?? "");
            setHouseName(
                typeof data.house === "string"
                    ? data.house
                    : (data.house?.name ?? null)
            );
            setAvatarFailed(false);
        } catch (err: any) {
            setLoadError(
                err?.response?.data?.message ||
                "Could not load your press credentials."
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadProfile();
    }, [loadProfile]);

    // Live debounced username validation & availability check
    useEffect(() => {
        const cleaned = form.username.trim();
        const original = initialForm.username.trim();

        if (!cleaned || cleaned.toLowerCase() === original.toLowerCase()) {
            setUsernameStatus(cleaned ? "idle" : "invalid");
            return;
        }

        if (!USERNAME_RE.test(cleaned)) {
            setUsernameStatus("invalid");
            return;
        }

        const controller = new AbortController();
        setUsernameStatus("checking");

        const timer = setTimeout(async () => {
            try {
                const res = await axiosInstance.get("/users/check-username", {
                    params: { username: cleaned },
                    signal: controller.signal,
                });

                const payload = res.data?.data ?? res.data;
                // Handles { available: bool }, { exists: bool }, or raw boolean (true = available)
                let isAvailable = true;
                if (typeof payload === "boolean") {
                    isAvailable = payload;
                } else if (typeof payload?.available === "boolean") {
                    isAvailable = payload.available;
                } else if (typeof payload?.exists === "boolean") {
                    isAvailable = !payload.exists;
                }

                setUsernameStatus(isAvailable ? "available" : "taken");
            } catch (err: any) {
                if (err?.name === "CanceledError" || err?.code === "ERR_CANCELED") {
                    return;
                }
                // Let server-side validation act as the final guard if check fails
                setUsernameStatus("idle");
            }
        }, 350);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [form.username, initialForm.username]);

    const handleSelectAvatar = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file) return;

        if (!ALLOWED_AVATAR_TYPES.has(file.type.toLowerCase())) {
            toast.add({
                title: "Unsupported image format",
                description: "Please choose a JPEG, PNG, WebP, or GIF image.",
                type: "error",
            });
            return;
        }

        if (file.size > MAX_AVATAR_BYTES) {
            toast.add({
                title: "Image too large",
                description: "Profile portraits must be 10 MB or smaller.",
                type: "error",
            });
            return;
        }

        if (pendingPreviewUrl) {
            URL.revokeObjectURL(pendingPreviewUrl);
        }

        setPendingFile(file);
        setPendingPreviewUrl(URL.createObjectURL(file));
        setAvatarFailed(false);
        setUploadProgress(0);
    };

    const handleClearPendingAvatar = () => {
        if (pendingPreviewUrl) {
            URL.revokeObjectURL(pendingPreviewUrl);
        }
        setPendingFile(null);
        setPendingPreviewUrl(null);
        setUploadProgress(0);
    };

    const handleRemoveAvatar = () => {
        handleClearPendingAvatar();
        setForm((prev) => ({ ...prev, imageUrl: "" }));
    };

    const handleResetForm = () => {
        handleClearPendingAvatar();
        setForm(initialForm);
        setAvatarFailed(false);
    };

    const trimmedName = form.name.trim();
    const trimmedUsername = form.username.trim();
    const trimmedBio = form.bio.trim();

    const isDirty =
        Boolean(pendingFile) ||
        trimmedName !== initialForm.name.trim() ||
        trimmedUsername !== initialForm.username.trim() ||
        trimmedBio !== initialForm.bio.trim() ||
        form.imageUrl !== initialForm.imageUrl;

    const canSave =
        !saving &&
        isDirty &&
        trimmedName.length > 0 &&
        USERNAME_RE.test(trimmedUsername) &&
        usernameStatus !== "checking" &&
        usernameStatus !== "taken";

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!canSave) return;

        setSaving(true);

        try {
            let finalImageUrl = form.imageUrl;

            // 1. Upload staged portrait directly to Cloudflare R2
            if (pendingFile) {
                setSaveStage("uploading");
                setUploadProgress(0);
                finalImageUrl = await uploadMediaToR2(
                    pendingFile,
                    (pct) => setUploadProgress(pct),
                    "avatars"
                );
            }

            // 2. Persist updated credentials via Spring Boot
            setSaveStage("saving");
            const res = await axiosInstance.put("/users/me", {
                name: trimmedName,
                username: trimmedUsername,
                bio: trimmedBio,
                imageUrl: finalImageUrl || null,
            });

            const updated: UserFullResponse & { bio?: string } =
                res.data?.data ?? res.data;

            const savedState: ProfileFormState = {
                name: updated?.name ?? trimmedName,
                username: updated?.username ?? trimmedUsername,
                bio: updated?.bio ?? trimmedBio,
                imageUrl: updated?.imageUrl ?? finalImageUrl,
            };

            setInitialForm(savedState);
            setForm(savedState);
            handleClearPendingAvatar();

            // Sync UserContext so sidebar name/avatar update immediately
            if (typeof userCtx.refreshUser === "function") {
                await userCtx.refreshUser();
            } else if (typeof userCtx.setUser === "function" && updated) {
                userCtx.setUser(updated);
            }

            toast.add({
                title: "Credentials updated",
                description: "Your press dossier has been saved.",
                type: "success",
            });

            router.refresh();
        } catch (err: any) {
            const status = err?.response?.status;
            toast.add({
                title:
                    status === 409
                        ? "Username already taken"
                        : "Could not save settings",
                description:
                    err?.response?.data?.message ||
                    err?.message ||
                    "Please try again in a moment.",
                type: "error",
            });
            if (status === 409) {
                setUsernameStatus("taken");
            }
        } finally {
            setSaving(false);
            setSaveStage("idle");
        }
    };

    const displayedAvatar = pendingPreviewUrl || form.imageUrl;

    return (
        <div className="mx-auto w-full max-w-2xl space-y-6">
            {/* Masthead */}
            <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
                <div>
                    <p className="font-mono text-[10px] tracking-[0.22em] text-gold uppercase">
                        Press Credentials
                    </p>
                    <h1 className="mt-0.5 font-display text-2xl font-semibold tracking-wide text-foreground">
                        Profile Settings
                    </h1>
                </div>

                <Link
                    href="/profile"
                    className="inline-flex h-8 items-center gap-1.5 rounded-sm border border-border bg-card/70 px-3 font-mono text-[11px] tracking-wider text-muted-foreground uppercase transition-colors hover:border-gold/50 hover:text-foreground"
                >
                    <ArrowLeft className="size-3.5" />
                    View Dossier
                </Link>
            </header>

            {loading ? (
                <SettingsSkeleton />
            ) : loadError ? (
                <div className="overflow-hidden rounded-sm border border-border bg-card text-center">
                    <div className="border-t-[3px] border-foreground/80 pt-0.5">
                        <div className="border-t border-gold/60" />
                    </div>
                    <div className="p-8">
                        <AlertCircle className="mx-auto mb-3 size-8 text-destructive" />
                        <h2 className="font-display text-lg font-semibold">
                            Could Not Load Settings
                        </h2>
                        <p className="mt-1 font-serif text-sm text-muted-foreground">
                            {loadError}
                        </p>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => void loadProfile()}
                            className="mt-5 rounded-sm font-mono text-xs uppercase"
                        >
                            Retry
                        </Button>
                    </div>
                </div>
            ) : (
                <>
                    {/* Main Profile Editor Card */}
                    <form
                        onSubmit={handleSubmit}
                        className="overflow-hidden rounded-sm border border-border bg-card text-card-foreground shadow-sm"
                    >
                        {/* Double Broadsheet Top Rule */}
                        <div className="border-t-[3px] border-foreground/80 pt-0.5">
                            <div className="border-t border-gold/60" />
                        </div>

                        <div className="space-y-6 p-6 sm:p-8">
                            {/* Portrait Section */}
                            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                                <div className="relative size-24 shrink-0">
                                    <div className="size-full overflow-hidden rounded-full border-2 border-gold/75 bg-background p-0.75">
                                        {displayedAvatar && !avatarFailed ? (
                                            <img
                                                src={displayedAvatar}
                                                alt={form.name || "Correspondent"}
                                                onError={() => setAvatarFailed(true)}
                                                className="size-full rounded-full object-cover"
                                            />
                                        ) : (
                                            <div className="flex size-full items-center justify-center rounded-full font-display text-2xl font-semibold text-gold">
                                                {getInitials(form.name)}
                                            </div>
                                        )}
                                    </div>

                                    <button
                                        type="button"
                                        disabled={saving}
                                        onClick={() => fileInputRef.current?.click()}
                                        aria-label="Upload profile portrait"
                                        className="absolute right-0 bottom-0 inline-flex size-8 items-center justify-center rounded-full border border-gold/60 bg-card text-gold shadow-md transition-colors hover:bg-gold hover:text-zinc-950 disabled:opacity-50"
                                    >
                                        <Camera className="size-4" />
                                    </button>
                                </div>

                                <div className="min-w-0 flex-1 space-y-2.5">
                                    <div>
                                        <p className="font-mono text-[10px] tracking-[0.2em] text-gold uppercase">
                                            Correspondent Portrait
                                        </p>
                                        <p className="mt-0.5 font-serif text-xs text-muted-foreground">
                                            JPEG, PNG, WebP, or GIF up to 10 MB. Uploaded
                                            directly to the Daily Prophet CDN on save.
                                        </p>
                                    </div>

                                    <input
                                        ref={fileInputRef}
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp,image/gif"
                                        onChange={handleSelectAvatar}
                                        className="hidden"
                                    />

                                    <div className="flex flex-wrap items-center gap-2">
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            disabled={saving}
                                            onClick={() => fileInputRef.current?.click()}
                                            className="h-8 gap-1.5 rounded-sm border-gold/45 font-mono text-[10px] tracking-wider text-gold uppercase hover:bg-gold/10 hover:text-gold"
                                        >
                                            <Camera className="size-3.5" />
                                            {displayedAvatar
                                                ? "Change Photo"
                                                : "Upload Photo"}
                                        </Button>

                                        {pendingFile && (
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                disabled={saving}
                                                onClick={handleClearPendingAvatar}
                                                className="h-8 gap-1 rounded-sm font-mono text-[10px] tracking-wider text-muted-foreground uppercase"
                                            >
                                                <RotateCcw className="size-3" />
                                                Undo
                                            </Button>
                                        )}

                                        {displayedAvatar && (
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                disabled={saving}
                                                onClick={handleRemoveAvatar}
                                                className="h-8 gap-1 rounded-sm font-mono text-[10px] tracking-wider text-destructive uppercase hover:bg-destructive/10 hover:text-destructive"
                                            >
                                                <Trash2 className="size-3" />
                                                Remove
                                            </Button>
                                        )}
                                    </div>

                                    {pendingFile && saveStage === "uploading" && (
                                        <div className="max-w-xs space-y-1">
                                            <div className="flex justify-between font-mono text-[10px] text-gold tabular-nums">
                                                <span>Uploading portrait...</span>
                                                <span>{uploadProgress}%</span>
                                            </div>
                                            <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
                                                <div
                                                    className="h-full bg-gold transition-all duration-150"
                                                    style={{
                                                        width: `${uploadProgress}%`,
                                                    }}
                                                />
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Divider */}
                            <div className="border-t border-border" />

                            {/* Identity Fields */}
                            <div className="space-y-5">
                                {/* Full Name */}
                                <div className="space-y-1.5">
                                    <div className="flex items-center justify-between">
                                        <label
                                            htmlFor="settings-name"
                                            className="font-mono text-[10px] tracking-[0.2em] text-muted-foreground uppercase"
                                        >
                                            Byline Name
                                        </label>
                                        <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
                                            {form.name.length}/{MAX_NAME_LENGTH}
                                        </span>
                                    </div>
                                    <div className="relative">
                                        <User2 className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                                        <input
                                            id="settings-name"
                                            type="text"
                                            required
                                            maxLength={MAX_NAME_LENGTH}
                                            disabled={saving}
                                            value={form.name}
                                            onChange={(e) =>
                                                setForm((prev) => ({
                                                    ...prev,
                                                    name: e.target.value,
                                                }))
                                            }
                                            placeholder="Your full name"
                                            className="h-10 w-full rounded-sm border border-border bg-background/60 pr-3 pl-9 font-serif text-[15px] text-foreground placeholder:text-muted-foreground/70 focus:border-gold focus:outline-none disabled:opacity-60"
                                        />
                                    </div>
                                </div>

                                {/* Username */}
                                <div className="space-y-1.5">
                                    <div className="flex items-center justify-between">
                                        <label
                                            htmlFor="settings-username"
                                            className="font-mono text-[10px] tracking-[0.2em] text-muted-foreground uppercase"
                                        >
                                            Correspondent Handle
                                        </label>
                                        <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
                                            {form.username.length}/{MAX_USERNAME_LENGTH}
                                        </span>
                                    </div>
                                    <div className="relative">
                                        <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 font-mono text-sm text-gold">
                                            @
                                        </span>
                                        <input
                                            id="settings-username"
                                            type="text"
                                            required
                                            autoCapitalize="none"
                                            autoCorrect="off"
                                            spellCheck={false}
                                            maxLength={MAX_USERNAME_LENGTH}
                                            disabled={saving}
                                            value={form.username}
                                            onChange={(e) =>
                                                setForm((prev) => ({
                                                    ...prev,
                                                    username: e.target.value
                                                        .replace(/^@+/, "")
                                                        .replace(/\s+/g, ""),
                                                }))
                                            }
                                            placeholder="correspondent_handle"
                                            className={`h-10 w-full rounded-sm border bg-background/60 pr-9 pl-8 font-mono text-xs text-foreground placeholder:text-muted-foreground/70 focus:outline-none disabled:opacity-60 ${
                                                usernameStatus === "taken" ||
                                                usernameStatus === "invalid"
                                                    ? "border-destructive focus:border-destructive"
                                                    : usernameStatus === "available"
                                                        ? "border-emerald-500/60 focus:border-emerald-500"
                                                        : "border-border focus:border-gold"
                                            }`}
                                        />

                                        {/* Inline Availability Indicator */}
                                        <div className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2">
                                            {usernameStatus === "checking" && (
                                                <Loader2 className="size-4 animate-spin text-gold" />
                                            )}
                                            {usernameStatus === "available" && (
                                                <CheckCircle2 className="size-4 text-emerald-500" />
                                            )}
                                            {(usernameStatus === "taken" ||
                                                usernameStatus === "invalid") && (
                                                <XCircle className="size-4 text-destructive" />
                                            )}
                                        </div>
                                    </div>

                                    <p className="font-mono text-[10px]">
                                        {usernameStatus === "invalid" ? (
                                            <span className="text-destructive">
                                                Use 3–30 letters, numbers, dots, or underscores.
                                            </span>
                                        ) : usernameStatus === "taken" ? (
                                            <span className="text-destructive">
                                                That handle is already claimed by another correspondent.
                                            </span>
                                        ) : usernameStatus === "available" ? (
                                            <span className="text-emerald-500">
                                                @{trimmedUsername} is available.
                                            </span>
                                        ) : (
                                            <span className="text-muted-foreground">
                                                Letters, numbers, dots (.) and underscores (_) only.
                                            </span>
                                        )}
                                    </p>
                                </div>

                                {/* Bio */}
                                <div className="space-y-1.5">
                                    <div className="flex items-center justify-between">
                                        <label
                                            htmlFor="settings-bio"
                                            className="font-mono text-[10px] tracking-[0.2em] text-muted-foreground uppercase"
                                        >
                                            Correspondent Bio
                                        </label>
                                        <span
                                            className={`font-mono text-[10px] tabular-nums ${
                                                form.bio.length > MAX_BIO_LENGTH * 0.9
                                                    ? "text-gold"
                                                    : "text-muted-foreground"
                                            }`}
                                        >
                                            {form.bio.length}/{MAX_BIO_LENGTH}
                                        </span>
                                    </div>
                                    <textarea
                                        id="settings-bio"
                                        rows={4}
                                        maxLength={MAX_BIO_LENGTH}
                                        disabled={saving}
                                        value={form.bio}
                                        onChange={(e) =>
                                            setForm((prev) => ({
                                                ...prev,
                                                bio: e.target.value,
                                            }))
                                        }
                                        placeholder="Introduce yourself to fellow readers — your Hogwarts beat, favorite spells, or latest investigations..."
                                        className="w-full resize-y rounded-sm border border-border bg-background/60 p-3.5 font-serif text-[15px] leading-relaxed text-foreground placeholder:text-muted-foreground/70 focus:border-gold focus:outline-none disabled:opacity-60"
                                    />
                                </div>

                                {/* Read-only Email */}
                                {email && (
                                    <div className="space-y-1.5">
                                        <span className="block font-mono text-[10px] tracking-[0.2em] text-muted-foreground uppercase">
                                            Registered Owl Address (Read-only)
                                        </span>
                                        <div className="flex h-10 items-center rounded-sm border border-border/60 bg-background/30 px-3 font-mono text-xs text-muted-foreground">
                                            {email}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Save Footer Bar */}
                        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-background/40 px-6 py-3.5 sm:px-8">
                            <p className="font-mono text-[10px] tracking-widest text-muted-foreground uppercase">
                                {saveStage === "uploading"
                                    ? "Uploading portrait to R2..."
                                    : saveStage === "saving"
                                        ? "Updating Ministry records..."
                                        : isDirty
                                            ? "Unsaved changes"
                                            : "All credentials up to date"}
                            </p>

                            <div className="flex items-center gap-2">
                                {isDirty && (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        disabled={saving}
                                        onClick={handleResetForm}
                                        className="rounded-sm font-mono text-[11px] tracking-wider uppercase"
                                    >
                                        Discard
                                    </Button>
                                )}

                                <Button
                                    type="submit"
                                    size="sm"
                                    disabled={!canSave}
                                    className="h-9 gap-1.5 rounded-sm px-4 font-mono text-[11px] font-semibold tracking-wider uppercase"
                                >
                                    {saving ? (
                                        <>
                                            <Loader2 className="size-3.5 animate-spin" />
                                            Saving...
                                        </>
                                    ) : isDirty ? (
                                        <>
                                            <Save className="size-3.5" />
                                            Save Changes
                                        </>
                                    ) : (
                                        <>
                                            <Check className="size-3.5" />
                                            Saved
                                        </>
                                    )}
                                </Button>
                            </div>
                        </footer>
                    </form>

                    {/* Wizarding World Identity Link Card */}
                    <section className="flex flex-wrap items-center justify-between gap-4 rounded-sm border border-border bg-card/85 px-6 py-4 shadow-sm">
                        <div className="flex items-center gap-3.5">
                            <div className="flex size-10 shrink-0 items-center justify-center rounded-sm border border-gold/40 bg-gold/10 text-gold">
                                <Shield className="size-5" />
                            </div>
                            <div>
                                <p className="font-mono text-[10px] tracking-[0.2em] text-gold uppercase">
                                    Wizarding World Registry
                                </p>
                                <p className="mt-0.5 font-serif text-sm text-foreground">
                                    {houseName
                                        ? `Synced with ${houseName} · Re-sync your House, Wand, and Patronus anytime.`
                                        : "Link your harrypotter.com profile to unlock House theming, Wand, and Patronus."}
                                </p>
                            </div>
                        </div>

                        <Link
                            href="/link-ww-account"
                            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-sm border border-gold/50 bg-background/60 px-3 font-mono text-[11px] font-medium tracking-wider text-gold uppercase transition-colors hover:bg-gold/15"
                        >
                            <Link2 className="size-3.5" />
                            {houseName ? "Re-sync" : "Link Account"}
                        </Link>
                    </section>
                </>
            )}
        </div>
    );
}