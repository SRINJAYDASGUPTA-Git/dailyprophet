import axiosInstance from "@/utils/axiosInstance";

interface PresignResponse {
    uploadUrl: string;
    publicUrl: string;
    key: string;
}

// const VIDEO_EXT_RE = /\.(mp4|webm|mov|m4v)(\?.*)?$/i;
//
// export function isVideoUrl(url: string): boolean {
//     return VIDEO_EXT_RE.test(url);
// }

export async function uploadMediaToR2(
    file: File,
    onProgress?: (percent: number) => void,
    folder: "posts" | "avatars" = "posts"
): Promise<string> {
    const { data } = await axiosInstance.post<PresignResponse>("/r2/presign", {
        contentType: file.type,
        fileSize: file.size,
        folder
    });

    await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("PUT", data.uploadUrl, true);
        xhr.setRequestHeader("Content-Type", file.type);

        xhr.upload.onprogress = (e) => {
            if (e.lengthComputable && onProgress) {
                onProgress(Math.round((e.loaded / e.total) * 100));
            }
        };

        xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
                onProgress?.(100);
                resolve();
            } else {
                reject(new Error(`Upload failed (HTTP ${xhr.status})`));
            }
        };

        xhr.onerror = () =>
            reject(new Error("Upload blocked — verify your R2 bucket CORS policy."));

        xhr.send(file);
    });

    return data.publicUrl;
}