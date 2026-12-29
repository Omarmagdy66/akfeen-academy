export interface AudioUploadResult {
  audioUrl: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
}

export const MAX_AUDIO_SIZE_BYTES = 15 * 1024 * 1024;

export async function uploadAudioRecording(
  blob: Blob,
  fallbackMime?: string,
): Promise<AudioUploadResult> {
  if (blob.size === 0) {
    throw new Error("الملف الصوتي فارغ");
  }
  if (blob.size > MAX_AUDIO_SIZE_BYTES) {
    throw new Error("حجم الملف الصوتي يتجاوز الحد الأقصى (15 ميجابايت)");
  }

  const rawMime = (blob.type || fallbackMime || "audio/webm")
    .split(";")[0]
    .trim()
    .toLowerCase();

  const base = import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "";
  const res = await fetch(`${base}/api/uploads/audio`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": rawMime,
      "X-Audio-Mime": rawMime,
    },
    body: blob,
  });

  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      (body as { error?: string }).error ??
        "تعذر رفع التسجيل الصوتي، حاول مرة أخرى",
    );
  }

  return body as AudioUploadResult;
}
