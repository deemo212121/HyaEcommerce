"use client";

/**
 * Compress an image in the browser before upload: resize to fit `maxSize`
 * and re-encode as WebP. Defaults keep text (e.g. GCash receipts) readable.
 */
export async function compressImage(
  file: File,
  { maxSize = 1600, quality = 0.8 }: { maxSize?: number; quality?: number } = {},
): Promise<File> {
  if (!file.type.startsWith("image/")) throw new Error("Please choose an image file.");
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not process image.");
  ctx.fillStyle = "#ffffff"; // flatten transparency
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const blob: Blob = await new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not compress image."))), "image/webp", quality),
  );
  // If the browser cannot encode WebP it silently falls back to PNG; keep whichever is smaller.
  const out = blob.size < file.size || blob.type === "image/webp" ? blob : file;
  const ext = out.type === "image/webp" ? "webp" : out.type === "image/png" ? "png" : "jpg";
  return new File([out], file.name.replace(/\.[^.]+$/, "") + "." + ext, { type: out.type });
}

export const PRODUCT_IMAGE_OPTS = { maxSize: 1200, quality: 0.75 };
export const RECEIPT_IMAGE_OPTS = { maxSize: 1600, quality: 0.82 };
