
import sharp from "sharp";
import { createHash } from "node:crypto";

const ALLOWED_FORMATS = new Set(["png", "jpeg", "webp"]);

const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
const MAX_IMAGE_PIXELS = 40_000_000;

export async function processWesternBlotImage(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new Error("IMAGE_EMPTY");
  }

  if (buffer.length > MAX_IMAGE_BYTES) {
    throw new Error("IMAGE_TOO_LARGE");
  }

  let metadata;

  try {
    metadata = await sharp(buffer, {
      failOn: "error",
      limitInputPixels: MAX_IMAGE_PIXELS,
    }).metadata();
  } catch {
    throw new Error("IMAGE_DECODE_FAILED");
  }

  if (!ALLOWED_FORMATS.has(metadata.format)) {
    throw new Error("IMAGE_FORMAT_UNSUPPORTED");
  }

  if (
    !Number.isInteger(metadata.width) ||
    !Number.isInteger(metadata.height) ||
    metadata.width < 100 ||
    metadata.height < 100
  ) {
    throw new Error("IMAGE_DIMENSIONS_INVALID");
  }

  if (metadata.width * metadata.height > MAX_IMAGE_PIXELS) {
    throw new Error("IMAGE_PIXEL_LIMIT_EXCEEDED");
  }

  const normalizedBuffer = await sharp(buffer)
    .rotate()
    .png()
    .toBuffer();

  const imageHash = createHash("sha256")
    .update(buffer)
    .digest("hex");

  return {
    original: {
      sha256: imageHash,
      format: metadata.format,
      width: metadata.width,
      height: metadata.height,
      channels: metadata.channels,
      sizeBytes: buffer.length,
    },
    normalized: {
      format: "png",
      buffer: normalizedBuffer,
      width: metadata.width,
      height: metadata.height,
    },
    processing: {
      orientationApplied: true,
      normalization: "png",
      originalPreserved: true,
    },
  };
}
