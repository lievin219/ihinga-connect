import { api } from "../api/client";

const MAX_SIDE = 1600;
const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];

/**
 * Makes a phone photo smaller before it is sent, to save mobile data: at most 1600 pixels on
 * the longest side, as JPEG. Falls back to the original file when the browser cannot do it.
 */
export async function shrinkPhoto(file: File): Promise<Blob> {
  if (typeof createImageBitmap !== "function" || typeof document === "undefined") return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.type === "image/jpeg" && file.size < 500_000) return file;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    if (!context) return file;
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.8));
    return blob && blob.size < file.size ? blob : file;
  } catch {
    return file;
  }
}

export function isAcceptedPhoto(file: File) {
  return ACCEPTED.includes(file.type);
}

/** Uploads a photo and returns the link to store, such as "/uploads/<name>". */
export async function uploadPhoto(file: File): Promise<string> {
  const body = await shrinkPhoto(file);
  const result = await api<{ upload: { url: string } }>("/api/uploads", { method: "POST", body });
  return result.upload.url;
}
