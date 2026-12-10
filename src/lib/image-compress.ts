/**
 * Client-side image compression for failed-print photos.
 * Runs in the browser with <canvas>: no upload is sent until the
 * compressed JPEG data URL is submitted with an analysis.
 */

export const MAX_PHOTO_WIDTH_PX = 1280;
export const PHOTO_JPEG_QUALITY = 0.8;
export const SUPPORTED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export function isSupportedImage(file: File): boolean {
  return (SUPPORTED_IMAGE_TYPES as readonly string[]).includes(file.type);
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read this image file."));
    };
    img.src = url;
  });
}

/**
 * Resize a JPG/PNG/WebP upload to at most `maxWidth` px wide and return
 * a compressed `data:image/jpeg;base64,...` URL at `quality` (default 0.8).
 * Small images are not upscaled. Throws on unsupported types or bad files.
 */
export async function compressImageToJpeg(
  file: File,
  maxWidth: number = MAX_PHOTO_WIDTH_PX,
  quality: number = PHOTO_JPEG_QUALITY,
): Promise<string> {
  if (!isSupportedImage(file)) {
    throw new Error("Please upload a JPG, PNG, or WebP photo.");
  }

  const img = await loadImage(file);
  const scale = Math.min(1, maxWidth / img.naturalWidth);
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas is not available in this browser.");
  }
  // JPEG has no transparency: paint white first so PNG/WebP look right.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);
  return canvas.toDataURL("image/jpeg", quality);
}
